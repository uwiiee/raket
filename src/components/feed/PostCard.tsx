import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, spacing, typography } from "../../theme/theme";
import { FeedPost } from "../../types";
import { formatSchedule, getTimeAgo } from "../../utils/format";
import Avatar from "../ui/Avatar";
import Card from "../ui/Card";
import StatusBadge, { resolveStatusKind } from "../ui/StatusBadge";

type PostCardProps = {
  post: FeedPost;
  onAction: (post: FeedPost) => void;
};

export default function PostCard({ post, onAction }: PostCardProps) {
  const isJob = post.postType === "job";
  const statusKind = resolveStatusKind(post.status);
  const isTaken = statusKind !== "available";

  return (
    <Card style={styles.card}>
      <TouchableOpacity
        style={styles.posterRow}
        onPress={() => router.push(`/profile/${post.postedBy._id}` as any)}
      >
        <Avatar name={post.postedBy.name} size={40} />
        <View style={styles.posterInfo}>
          <Text style={styles.posterName}>{post.postedBy.name}</Text>
          <Text style={styles.timeAgo}>{getTimeAgo(post.createdAt)}</Text>
        </View>
        <StatusBadge kind={statusKind} postType={post.postType} />
      </TouchableOpacity>

      <Text style={styles.description}>{post.description}</Text>

      <View style={styles.skillsRow}>
        {post.skills.map((skill, i) => (
          <View key={i} style={styles.skillBadge}>
            <Text style={styles.skillText}>{skill}</Text>
          </View>
        ))}
      </View>

      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={14} color={colors.textMuted} />
        <Text style={styles.metaText}>{post.location}</Text>
      </View>
      <View style={styles.metaRow}>
        <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
        <Text style={styles.metaText}>
          {formatSchedule(post.schedule).join(" · ")}
        </Text>
      </View>
      <Text style={styles.pay}>₱{post.pay}</Text>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionBtn}
          disabled={isTaken}
          onPress={() => onAction(post)}
        >
          <Ionicons
            name={isJob ? "send-outline" : "chatbubble-outline"}
            size={16}
            color={isTaken ? colors.textDisabled : colors.primary}
          />
          <Text
            style={[styles.actionText, isTaken && styles.actionTextDisabled]}
          >
            {isJob ? "Apply" : "Negotiate"}
          </Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.lg, marginBottom: spacing.md },
  posterRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  posterInfo: { flex: 1, marginLeft: spacing.sm },
  posterName: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.size.md,
    color: colors.text,
  },
  timeAgo: { fontSize: typography.size.xs, color: colors.textMuted },
  description: {
    fontSize: typography.size.md,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  skillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  skillBadge: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
  },
  skillText: {
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    fontFamily: typography.fontFamily.bold,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: 2,
  },
  metaText: { fontSize: typography.size.sm, color: colors.textSecondary },
  pay: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.size.lg,
    color: colors.primaryDark,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  actions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  actionText: {
    color: colors.primary,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
  },
  actionTextDisabled: { color: colors.textDisabled },
});
