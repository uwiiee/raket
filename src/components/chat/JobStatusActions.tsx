import React from "react";
import { StyleSheet, View } from "react-native";
import { spacing } from "../../theme/theme";
import Button from "../ui/Button";

type Role = "employer" | "employee";

type JobStatusActionsProps = {
  jobStatus: string | null;
  /** Has THIS viewer already finished their side (picked Satisfied / Unsatisfied)? */
  hasResolved: boolean;
  /** This viewer tapped Complete and now has to pick Satisfied / Unsatisfied. */
  completing: boolean;
  /** The current viewer's role - only changes the wording of the negative button. */
  role: Role;
  /** Can this viewer accept the pending request while the post is still open? */
  canAccept: boolean;
  acceptLabel: string;
  onAccept: () => void;
  onCancel: () => void;
  onStartComplete: () => void;
  onSatisfied: () => void;
  onUnsatisfied: () => void;
};

export default function JobStatusActions({
  jobStatus,
  hasResolved,
  completing,
  role,
  canAccept,
  acceptLabel,
  onAccept,
  onCancel,
  onStartComplete,
  onSatisfied,
  onUnsatisfied,
}: JobStatusActionsProps) {
  const isTaken =
    jobStatus === "taken" ||
    jobStatus === "completed" ||
    jobStatus === "not_completed";

  if (isTaken) {
    // Both sides go through their own steps independently. Once THIS viewer has
    // picked Satisfied / Unsatisfied, their buttons go away (the rating prompt
    // takes over elsewhere).
    if (hasResolved) return null;

    // Step 2: replaces Complete / Cancel after Complete is tapped.
    if (completing) {
      return (
        <View style={styles.actions}>
          <View style={styles.actionsRow}>
            <Button
              label="Satisfied"
              variant="primary"
              size="sm"
              onPress={onSatisfied}
              style={styles.actionBtn}
            />
            <Button
              label={role === "employer" ? "Not Satisfied" : "Unsatisfied"}
              variant="danger"
              size="sm"
              onPress={onUnsatisfied}
              style={styles.actionBtn}
            />
          </View>
        </View>
      );
    }

    // Step 1. Cancel only makes sense while the deal is still active - once the
    // other side has already finished, cancelling would wipe their rating.
    const canCancel = jobStatus === "taken";
    return (
      <View style={styles.actions}>
        <View style={styles.actionsRow}>
          <Button
            label="Complete"
            variant="primary"
            size="sm"
            onPress={onStartComplete}
            style={styles.actionBtn}
          />
          {canCancel ? (
            <Button
              label="Cancel"
              variant="outline"
              size="sm"
              onPress={onCancel}
              style={styles.actionBtn}
            />
          ) : null}
        </View>
      </View>
    );
  }

  if (!canAccept) return null;
  return (
    <View style={styles.actions}>
      <Button
        label={acceptLabel}
        variant="primary"
        size="sm"
        onPress={onAccept}
        fullWidth
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  actionsRow: { flexDirection: "row", gap: spacing.sm },
  actionBtn: { flex: 1 },
});
