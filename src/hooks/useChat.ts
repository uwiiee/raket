import { useCallback, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { conversationsApi, jobsApi, reviewsApi, workerPostsApi } from "../api";
import { API_BASE } from "../../constants/config";
import { Conversation, Message, Satisfaction, UserSummary } from "../types";

const SOCKET_URL = API_BASE.replace(/\/api\/?$/, "");

type PostKind = "job" | "workerPost" | null;

/**
 * Has THIS user already made their own Done/Not-done call for the CURRENT
 * transaction round? Walks the chat backward, skipping the other person's
 * verdict, and stops at the start of the round: a cancel, a fresh hire, or a
 * brand-new application / negotiation card (a new transaction with the same
 * person - the previous round's verdict and review must not carry over).
 */
function findMyResolution(
  messages: Message[],
  currentUserId: string | null,
): "completed" | "not_completed" | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];

    if (m.type === "application" || m.type === "negotiation") return null;
    if (m.type !== "hire_request") continue;

    const d: any = m.applicationData || {};
    if (m.sender?._id === currentUserId && (d.completed || d.notCompleted)) {
      return d.completed ? "completed" : "not_completed";
    }
    if (d.cancelled || (!d.completed && !d.notCompleted)) return null;
    // otherwise it was the OTHER participant's verdict - keep looking
  }
  return null;
}

export function useChat(
  conversationId: string,
  currentUserId: string | null,
  currentUserName?: string | null,
) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [otherUser, setOtherUser] = useState<UserSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [jobLabel, setJobLabel] = useState<string>("");
  const [postKind, setPostKind] = useState<PostKind>(null);
  const [isClient, setIsClient] = useState(false);
  // I tapped Complete and now have to choose Satisfied / Unsatisfied.
  const [completing, setCompleting] = useState(false);
  const [text, setText] = useState("");
  const [alreadyReviewed, setAlreadyReviewed] = useState(true); // default true until proven otherwise, avoids a flash of the prompt
  const socketRef = useRef<Socket | null>(null);

  // The id of whichever post (job or worker post) this conversation is about - same
  // concept either way, just a different backend collection/endpoint underneath.
  const postRef =
    conversation?.jobRef || conversation?.workerPostRef || undefined;

  const checkReviewStatus = useCallback(
    async (revieweeId: string, ref: string) => {
      try {
        const { reviewed } = await reviewsApi.checkReviewed(revieweeId, ref);
        setAlreadyReviewed(reviewed);
      } catch {
        // if the check fails, err on the side of not nagging the user
        setAlreadyReviewed(true);
      }
    },
    [],
  );

  const load = useCallback(async () => {
    try {
      const conv = await conversationsApi.getById(conversationId);
      setConversation(conv);

      const other =
        conv.participants.find((p) => p._id !== currentUserId) || null;
      setOtherUser(other);

      let ref: string | undefined;

      if (conv.jobRef) {
        ref = conv.jobRef;
        try {
          const job = await jobsApi.getById(conv.jobRef);
          setPostKind("job");
          setJobStatus(job.status);
          setJobLabel(job.title?.trim() || job.description);
          setIsClient(job.postedBy._id === currentUserId); // job poster is the client
        } catch {
          // job may have been removed; chat still works without it
        }
      } else if (conv.workerPostRef) {
        ref = conv.workerPostRef;
        try {
          const post = await workerPostsApi.getById(conv.workerPostRef);
          setPostKind("workerPost");
          setJobStatus(post.status);
          setJobLabel(post.description);
          setIsClient(post.postedBy._id !== currentUserId); // post's author is the WORKER, so the other side is the client
        } catch {
          // worker post may have been removed; chat still works without it
        }
      }

      const msgs = await conversationsApi.listMessages(conversationId);
      setMessages(msgs);

      // Have I (specifically) already resolved my side of this transaction? Only
      // then is it worth checking whether I've also already left a review.
      const myResolvedAlready = findMyResolution(msgs, currentUserId) !== null;
      if (myResolvedAlready && other && ref) {
        checkReviewStatus(other._id, ref);
      }
    } catch (err) {
      console.log("Load chat error:", err);
    }
  }, [conversationId, currentUserId, checkReviewStatus]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;
    socket.emit("joinRoom", conversationId);
    socket.on("receiveMessage", (message: Message) => {
      const senderId = (message.sender as any)?._id ?? message.sender;
      if (senderId === currentUserId) return;

      setMessages((prev) => [...prev, message]);

      // Keep the shared jobStatus in sync live (for badges/feed/etc.) - but
      // do NOT touch alreadyReviewed here. Whether *I* can leave a review
      // depends only on whether *I* have resolved my own side (see
      // myResolution below), never on what the other participant just did.
      if (message.type === "hire_request") {
        const data: any = message.applicationData || {};
        if (data.completed) {
          setJobStatus((prev) => (prev === "taken" ? "completed" : prev));
        } else if (data.notCompleted) {
          setJobStatus((prev) => (prev === "taken" ? "not_completed" : prev));
        } else if (data.cancelled) {
          setJobStatus("open");
        } else {
          setJobStatus("taken");
        }
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [conversationId, currentUserId]);

  const postMessage = useCallback(
    async (payload: Parameters<typeof conversationsApi.sendMessage>[1]) => {
      const message = await conversationsApi.sendMessage(
        conversationId,
        payload,
      );
      setMessages((prev) => [...prev, message]);
      socketRef.current?.emit("sendMessage", { ...message, conversationId });
      return message;
    },
    [conversationId],
  );

  const sendText = useCallback(async () => {
    if (!text.trim()) return;
    await postMessage({ type: "text", content: text });
    setText("");
  }, [text, postMessage]);

  const updateStatus = useCallback(
    async (status: string, satisfaction?: Satisfaction) => {
      if (!postRef || !postKind) return;
      if (postKind === "job")
        await jobsApi.updateStatus(postRef, status, satisfaction);
      else await workerPostsApi.updateStatus(postRef, status, satisfaction);
    },
    [postRef, postKind],
  );

  // Correctly attribute names by actual role, not by who happened to tap the
  // button - the employee can now trigger these too (e.g. Accept on a
  // negotiation), so "whoever clicked = client" is no longer a safe assumption.
  const workerName = isClient ? otherUser?.name : currentUserName;
  const clientName = isClient ? currentUserName : otherUser?.name;

  const hire = useCallback(async () => {
    if (!postRef) return;
    await updateStatus("taken");
    setJobStatus("taken");
    await postMessage({
      type: "hire_request",
      applicationData: {
        workerName,
        clientName,
        actorName: currentUserName,
      } as any,
    });
  }, [
    postRef,
    workerName,
    clientName,
    currentUserName,
    postMessage,
    updateStatus,
  ]);

  const cancel = useCallback(async () => {
    if (!postRef) return;
    await updateStatus("open");
    setJobStatus("open");
    await postMessage({
      type: "hire_request",
      applicationData: {
        workerName,
        clientName,
        actorName: currentUserName,
        cancelled: true,
      } as any,
    });
  }, [
    postRef,
    workerName,
    clientName,
    currentUserName,
    postMessage,
    updateStatus,
  ]);

  // Step 1: I tapped Complete - nothing is saved yet, I just have to say how it went.
  const startComplete = useCallback(() => setCompleting(true), []);

  // Step 2: Satisfied (100% credit) or Unsatisfied (50% credit) for the other person.
  const submitSatisfaction = useCallback(
    async (satisfaction: Satisfaction) => {
      if (!postRef) return;
      await updateStatus("completed", satisfaction);
      setCompleting(false);
      setJobStatus((prev) => (prev === "taken" ? "completed" : prev));
      setAlreadyReviewed(false); // I just finished my side - I haven't reviewed yet
      await postMessage({
        type: "hire_request",
        applicationData: {
          workerName,
          clientName,
          actorName: currentUserName,
          completed: true,
          satisfaction,
        } as any,
      });
    },
    [
      postRef,
      workerName,
      clientName,
      currentUserName,
      postMessage,
      updateStatus,
    ],
  );

  // A fresh or cancelled deal always starts back at "Complete / Cancel".
  useEffect(() => {
    if (jobStatus === null || jobStatus === "open") setCompleting(false);
  }, [jobStatus]);

  // Have *I* already made my own Done/Not-done call for the CURRENT round?
  const myResolution = findMyResolution(messages, currentUserId);

  const canReview = !!postRef && !!otherUser && myResolution !== null;

  const submitReview = useCallback(
    async (rating: number, reviewText: string) => {
      if (!postRef || !otherUser || rating < 1) return;
      // otherUser played the opposite role from me in this transaction.
      const revieweeRole = isClient ? "worker" : "client";
      await reviewsApi.submit({
        revieweeId: otherUser._id,
        job: jobLabel || "Job",
        jobRef: postRef,
        review: reviewText.trim(),
        rating,
        revieweeRole,
      });
      setAlreadyReviewed(true);
    },
    [postRef, otherUser, jobLabel, isClient],
  );

  return {
    otherUser,
    messages,
    jobStatus,
    isClient,
    text,
    setText,
    sendText,
    hire,
    cancel,
    completing,
    startComplete,
    submitSatisfaction,
    hasResolved: myResolution !== null,
    canReview,
    alreadyReviewed,
    submitReview,
  };
}
