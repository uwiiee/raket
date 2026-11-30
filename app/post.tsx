import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import ScheduleBuilder from "../src/components/profile/ScheduleBuilder";
import SkillsEditor from "../src/components/profile/SkillsEditor";
import Button from "../src/components/ui/Button";
import Input from "../src/components/ui/Input";
import ScreenContainer from "../src/components/ui/ScreenContainer";
import TopBar from "../src/components/ui/TopBar";
import { usePost } from "../src/hooks/usePost";
import { colors, radius, spacing, typography } from "../src/theme/theme";

export default function PostScreen() {
  const {
    role,
    setRole,
    description,
    setDescription,
    skills,
    addSkill,
    removeSkill,
    location,
    setLocation,
    pay,
    setPay,
    schedule,
    addScheduleEntry,
    removeScheduleEntry,
    useCurrentLocation,
    submitting,
    submit,
  } = usePost();

  const handleSubmit = async () => {
    try {
      await submit();
      router.back();
    } catch (err) {
      console.log("Post submit error:", err);
    }
  };

  return (
    <ScreenContainer>
      <TopBar
        title="New Post"
        leftIcon={{ icon: "arrow-back-outline", onPress: () => router.back() }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.roleToggle}>
            <TouchableOpacity
              style={[styles.roleBtn, role === "job" && styles.roleBtnActive]}
              onPress={() => setRole("job")}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "job" && styles.roleTextActive,
                ]}
              >
                I need help (Job)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleBtn,
                role === "workerPost" && styles.roleBtnActive,
              ]}
              onPress={() => setRole("workerPost")}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "workerPost" && styles.roleTextActive,
                ]}
              >
                I'm available (Worker)
              </Text>
            </TouchableOpacity>
          </View>

          <Input
            label="Description"
            placeholder="Describe what you need or offer"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            style={{ height: 100, textAlignVertical: "top" }}
          />

          <View style={styles.locationRow}>
            <Input
              label="Location"
              placeholder="Where"
              value={location}
              onChangeText={setLocation}
              style={{ flex: 1 }}
            />
            <TouchableOpacity
              style={styles.locateBtn}
              onPress={async () => {
                try {
                  const label = await useCurrentLocation();
                  if (!label) {
                    Alert.alert(
                      "Couldn't find the place name",
                      "Your position was saved, but please type the location in manually.",
                    );
                  }
                } catch (err: any) {
                  Alert.alert(
                    "Couldn't get your location",
                    err?.message ?? "Please try again.",
                  );
                }
              }}
            >
              <Ionicons
                name="locate-outline"
                size={20}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>

          <Input
            label="Pay (PHP)"
            placeholder="0"
            keyboardType="numeric"
            value={pay}
            onChangeText={setPay}
          />

          <View style={styles.field}>
            <SkillsEditor
              skills={skills}
              onAdd={addSkill}
              onRemove={removeSkill}
            />
          </View>

          <View style={styles.field}>
            <ScheduleBuilder
              schedule={schedule}
              onAdd={addScheduleEntry}
              onRemove={removeScheduleEntry}
            />
          </View>

          <Button
            label={role === "job" ? "Post Job" : "Post Availability"}
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  roleToggle: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  roleBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  roleBtnActive: {
    backgroundColor: colors.primaryTint,
    borderColor: colors.primary,
  },
  roleText: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.size.sm,
    color: colors.textSecondary,
  },
  roleTextActive: {
    color: colors.primaryDark,
    fontFamily: typography.fontFamily.bold,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  locateBtn: { padding: spacing.sm, marginBottom: spacing.md },
  field: { marginBottom: spacing.xs },
});
