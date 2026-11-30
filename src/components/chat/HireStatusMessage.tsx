import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../../theme/theme";
import { Message } from "../../types";

export default function HireStatusMessage({
  message,
  isMe,
}: {
  message: Message;
  isMe: boolean;
}) {
  const data = message.applicationData || {};
  const isCancelled = (data as any).cancelled;
  const isCompleted = (data as any).completed;
  const isNotCompleted = (data as any).notCompleted;
  const satisfaction = (data as any).satisfaction as string | undefined;
  const isUnsatisfied = isCompleted && satisfaction === "unsatisfied";
  const isNegative = isCancelled || isNotCompleted || isUnsatisfied;

  let text: string;
  if (isNotCompleted) {
    text = isMe
      ? "You marked the job as Not Completed."
      : `${(data as any).actorName} marked the job as Not Completed.`;
  } else if (isCompleted && satisfaction) {
    // Finishing the deal: each side says how it went with the OTHER person.
    const how = satisfaction === "unsatisfied" ? "Unsatisfied" : "Satisfied";
    text = isMe
      ? `You finished the deal and marked it ${how}.`
      : `${(data as any).actorName} finished the deal and marked it ${how}.`;
  } else if (isCompleted) {
    text = isMe ? "Transaction Completed!" : "Job Completed!";
  } else if (isCancelled) {
    text = isMe
      ? "You cancelled the hire."
      : `${(data as any).actorName} cancelled the hire.`;
  } else {
    // The actor could be either side now: the client hiring (job flow) or the
    // worker accepting a negotiation - word it correctly either way.
    const actorIsClient = (data as any).actorName === (data as any).clientName;
    if (actorIsClient) {
      text = isMe
        ? `You hired ${(data as any).workerName}!`
        : `You're hired by ${(data as any).clientName}!`;
    } else {
      text = isMe
        ? "You accepted the job!"
        : `${(data as any).workerName} accepted your offer!`;
    }
  }

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.pill,
          isNegative && styles.pillNegative,
          isCompleted && !isUnsatisfied && styles.pillPositive,
        ]}
      >
        <Ionicons
          name={
            isNegative ? "close-circle-outline" : "checkmark-circle-outline"
          }
          size={14}
          color={isNegative ? colors.danger : colors.success}
        />
        <Text
          style={[
            styles.text,
            isNegative && styles.textNegative,
            isCompleted && styles.textPositive,
          ]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", marginVertical: spacing.sm },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  pillNegative: { backgroundColor: colors.dangerBg },
  pillPositive: { backgroundColor: colors.successBg },
  text: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    fontFamily: typography.fontFamily.bold,
  },
  textNegative: { color: colors.danger },
  textPositive: { color: colors.success },
});
