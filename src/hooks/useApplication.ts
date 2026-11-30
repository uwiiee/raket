import { useCallback } from "react";
import { conversationsApi } from "../api";
import { FeedPost, Message, User } from "../types";

/** The most recent apply / negotiate card in a chat - i.e. the current transaction. */
function latestCard(messages: Message[]): Message | undefined {
  return [...messages]
    .reverse()
    .find((m) => m.type === "application" || m.type === "negotiation");
}

/** Is this card about the given post? (older cards without a postId fall back to matching the text) */
function isCardFor(card: Message | undefined, post: FeedPost): boolean {
  const data = card?.applicationData;
  if (!data) return false;
  if (data.postId) return data.postId === post._id;
  return data.jobDescription === post.description && data.jobPay === post.pay;
}

/**
 * Starts (or reuses) a conversation with a job's owner and, if this is the
 * first time, attaches an "application" message carrying the applicant's
 * stats. Returns the conversation id to navigate to.
 */
export function useApplication(me: User | null) {
  const applyOrHire = useCallback(
    async (post: FeedPost): Promise<string> => {
      if (!me) throw new Error("Not signed in");

      const conversation = await conversationsApi.startOrGet(
        post.postedBy._id,
        post._id,
        undefined,
      );

      // Tapping Apply again on the post that is already the current transaction
      // doesn't need another card. A different post (or a new round) gets a new one.
      const existing = await conversationsApi.listMessages(conversation._id);
      const alreadyCurrent = isCardFor(latestCard(existing), post);

      if (!alreadyCurrent) {
        await conversationsApi.sendMessage(conversation._id, {
          type: "application",
          content: "",
          applicationData: {
            postId: post._id,
            skills: me.skills,
            jobsDone: me.jobsDone,
            rating: me.workerRating,
            jobCompletion: me.jobCompletion,
            availability: me.availability,
            jobDescription: post.description,
            jobSkills: post.skills,
            jobPay: post.pay,
            jobLocation: post.location,
            workerLocation: me.location,
          },
        });
      }

      return conversation._id;
    },
    [me],
  );

  /**
   * Starts (or reuses) a conversation with a worker-post's owner and sends a
   * "negotiation" message: the post's own details plus an optional free-text
   * note from the client (the "Employer's Info" section). The worker who owns
   * the post then Accepts it from the chat screen.
   */
  const negotiate = useCallback(
    async (post: FeedPost, note: string): Promise<string> => {
      if (!me) throw new Error("Not signed in");

      const conversation = await conversationsApi.startOrGet(
        post.postedBy._id,
        undefined,
        post._id,
      );

      const existing = await conversationsApi.listMessages(conversation._id);
      if (isCardFor(latestCard(existing), post)) {
        // This post is already the current transaction - don't repeat the card,
        // but don't lose what was typed either.
        if (note.trim()) {
          await conversationsApi.sendMessage(conversation._id, {
            type: "text",
            content: note.trim(),
          });
        }
        return conversation._id;
      }

      await conversationsApi.sendMessage(conversation._id, {
        type: "negotiation",
        content: "",
        applicationData: {
          postId: post._id,
          jobDescription: post.description,
          jobSkills: post.skills,
          jobPay: post.pay,
          jobLocation: post.location,
          employerNote: note,
        },
      });

      return conversation._id;
    },
    [me],
  );

  return { applyOrHire, negotiate };
}
