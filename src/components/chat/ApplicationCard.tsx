import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../../theme/theme";
import { Message } from "../../types";
import JobStatusActions from "./JobStatusActions";

type Props = {
  message: Message;
  isMe: boolean;
  /** Only the newest card (the current transaction) shows action buttons. */
  isLatest: boolean;
  /** Whether the current viewer is the client who can act on this application. */
  canAct: boolean;
  jobStatus: string | null;
  hasResolved: boolean;
  onHire: () => void;
  onCancel: () => void;
  completing: boolean;
  onStartComplete: () => void;
  onSatisfied: () => void;
  onUnsatisfied: () => void;
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {typeof value === "string" || typeof value === "number" ? (
        <Text style={styles.value}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

export default function ApplicationCard({
  message,
  isMe,
  isLatest,
  canAct,
  jobStatus,
  hasResolved,
  onHire,
  onCancel,
  completing,
  onStartComplete,
  onSatisfied,
  onUnsatisfied,
}: Props) {
  const data = message.applicationData || {};

  return (
    <View
      style={[styles.wrapper, isMe ? styles.wrapperMe : styles.wrapperThem]}
    >
      {!isLatest ? <Text style={styles.earlier}>Earlier request</Text> : null}
      {data.jobDescription ? (
        <View style={styles.card}>
          <Text style={styles.title}>Applied for</Text>
          <View style={styles.divider} />
          <Row label="Description" value={data.jobDescription} />
          <Row label="Location" value={data.jobLocation || "—"} />
          <Row
            label="Skills"
            value={
              <View style={styles.skillsWrap}>
                {data.jobSkills?.map((s, i) => (
                  <View key={i} style={styles.skillBadge}>
                    <Text style={styles.skillText}>{s}</Text>
                  </View>
                ))}
              </View>
            }
          />
          <Row label="Pay" value={`₱${data.jobPay ?? "N/A"}`} />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>Applicant's Info</Text>
        <View style={styles.divider} />
        <Row
          label="Skills"
          value={
            <View style={styles.skillsWrap}>
              {data.skills?.map((s, i) => (
                <View key={i} style={styles.skillBadge}>
                  <Text style={styles.skillText}>{s}</Text>
                </View>
              ))}
            </View>
          }
        />
        <Row label="Location" value={data.workerLocation || "No location"} />
        <Row label="Jobs Done" value={data.jobsDone || 0} />
        <Row label="Rating" value={data.rating || 0} />
        <Row label="Completion" value={`${data.jobCompletion || 0}%`} />

        {isLatest ? (
          <JobStatusActions
            jobStatus={jobStatus}
            hasResolved={hasResolved}
            role={canAct ? "employer" : "employee"}
            canAccept={canAct}
            acceptLabel="Hire"
            onAccept={onHire}
            onCancel={onCancel}
            completing={completing}
            onStartComplete={onStartComplete}
            onSatisfied={onSatisfied}
            onUnsatisfied={onUnsatisfied}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { maxWidth: "85%", marginBottom: spacing.md },
  earlier: {
    fontSize: typography.size.xs,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  wrapperMe: { alignSelf: "flex-end" },
  wrapperThem: { alignSelf: "flex-start" },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.size.sm,
    color: colors.primaryDark,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  row: { marginBottom: spacing.sm },
  label: {
    fontSize: typography.size.xs,
    color: colors.textMuted,
    marginBottom: 2,
  },
  value: { fontSize: typography.size.sm, color: colors.text },
  skillsWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  skillBadge: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
  },
  skillText: { fontSize: typography.size.xs, color: colors.primaryDark },
});
