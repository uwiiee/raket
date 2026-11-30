import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../../theme/theme";

export type StatusKind =
  "available" | "taken" | "completed" | "notCompleted" | "cancelled";

const STATUS_MAP: Record<
  StatusKind,
  { label: string; bg: string; text: string }
> = {
  available: { label: "Available", bg: colors.infoBg, text: colors.info },
  taken: { label: "Taken", bg: colors.warningBg, text: colors.warning },
  completed: { label: "Completed", bg: colors.successBg, text: colors.success },
  notCompleted: {
    label: "Not Completed",
    bg: colors.dangerBg,
    text: colors.danger,
  },
  cancelled: { label: "Cancelled", bg: colors.dangerBg, text: colors.danger },
};

/** Same mapping for job posts and availability posts. */
export function resolveStatusKind(status: string | undefined): StatusKind {
  switch (status) {
    case "taken":
    case "in_progress":
      return "taken";
    case "completed":
      return "completed";
    case "not_completed":
      return "notCompleted";
    case "cancelled":
      return "cancelled";
    default:
      return "available";
  }
}

type StatusBadgeProps = {
  kind: StatusKind;
  /** When given, an open post is labelled by what it is: "Available Job" / "Available Worker". */
  postType?: "job" | "workerPost";
};

export default function StatusBadge({ kind, postType }: StatusBadgeProps) {
  const info = STATUS_MAP[kind];
  let { label, bg, text } = info;

  if (kind === "available" && postType) {
    label = postType === "job" ? "Available Job" : "Available Worker";
    if (postType === "workerPost") {
      bg = colors.primaryLight;
      text = colors.primaryDark;
    }
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radius.pill,
    paddingVertical: spacing.xs / 2,
    paddingHorizontal: spacing.sm + 2,
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  text: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
  },
});
