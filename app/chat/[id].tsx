import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useRef } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ApplicationCard from "../../src/components/chat/ApplicationCard";
import HireStatusMessage from "../../src/components/chat/HireStatusMessage";
import MessageBubble from "../../src/components/chat/MessageBubble";
import NegotiationCard from "../../src/components/chat/NegotiationCard";
import ReviewPrompt from "../../src/components/chat/ReviewPrompt";
import { Avatar, ScreenContainer } from "../../src/components/ui";
import { useAuthContext } from "../../src/context/AuthContext";
import { useChat } from "../../src/hooks/useChat";
import { colors, radius, spacing, typography } from "../../src/theme/theme";
import { Message } from "../../src/types";

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthContext();
  const insets = useSafeAreaInsets();
  const {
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
    hasResolved,
    canReview,
    alreadyReviewed,
    submitReview,
  } = useChat(String(id), user?._id ?? null, user?.name ?? null);

  // Only the newest apply / negotiate card (the current transaction) gets live
  // buttons. Earlier ones stay in the history, but read-only.
  const latestCardId = [...messages]
    .reverse()
    .find((m) => m.type === "application" || m.type === "negotiation")?._id;
  const listRef = useRef<FlatList<Message>>(null);

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.sender?._id === user?._id;

    if (item.type === "application") {
      return (
        <ApplicationCard
          message={item}
          isLatest={item._id === latestCardId}
          isMe={isMe}
          canAct={isClient}
          jobStatus={jobStatus}
          hasResolved={hasResolved}
          onHire={hire}
          onCancel={cancel}
          completing={completing}
          onStartComplete={startComplete}
          onSatisfied={() => submitSatisfaction("satisfied")}
          onUnsatisfied={() => submitSatisfaction("unsatisfied")}
        />
      );
    }

    if (item.type === "negotiation") {
      return (
        <NegotiationCard
          message={item}
          isLatest={item._id === latestCardId}
          isMe={isMe}
          senderName={item.sender?.name}
          canAct={isClient}
          canAccept={!isClient}
          jobStatus={jobStatus}
          hasResolved={hasResolved}
          onAccept={hire}
          onCancel={cancel}
          completing={completing}
          onStartComplete={startComplete}
          onSatisfied={() => submitSatisfaction("satisfied")}
          onUnsatisfied={() => submitSatisfaction("unsatisfied")}
        />
      );
    }

    if (item.type === "hire_request") {
      return <HireStatusMessage message={item} isMe={isMe} />;
    }

    return <MessageBubble message={item} isMe={isMe} />;
  };

  return (
    <ScreenContainer>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back-outline" size={26} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerInfo}
          onPress={() =>
            otherUser && router.push(`/profile/${otherUser._id}` as any)
          }
        >
          <Avatar name={otherUser?.name} size={36} />
          <Text style={styles.headerName}>{otherUser?.name}</Text>
        </TouchableOpacity>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: false })
          }
          data={messages}
          keyExtractor={(item) => item._id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: spacing.lg }}
        />

        {canReview && !alreadyReviewed && (
          <ReviewPrompt
            otherUserName={otherUser?.name}
            onSubmit={submitReview}
          />
        )}

        <View
          style={[
            styles.inputRow,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <TextInput
            style={styles.input}
            placeholder="Type a message"
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={sendText}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={sendText}>
            <Ionicons name="send" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerInfo: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerName: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.size.md,
    color: colors.text,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
