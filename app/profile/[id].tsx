import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import ActivityFeed from "../../src/components/feed/ActivityFeed";
import AvailabilityGrid from "../../src/components/profile/AvailabilityGrid";
import ProfileHeader from "../../src/components/profile/ProfileHeader";
import ReviewsList from "../../src/components/profile/ReviewsList";
import SkillsEditor from "../../src/components/profile/SkillsEditor";
import {
  PostActionModals,
  ScreenContainer,
  TopBar,
} from "../../src/components/ui";
import { useAuthContext } from "../../src/context/AuthContext";
import { usePostActions } from "../../src/hooks/usePostActions";
import { useViewProfile } from "../../src/hooks/useViewProfile";
import { colors, spacing } from "../../src/theme/theme";

export default function ViewProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user: me } = useAuthContext();
  const { user, reviews, activities, loading, refreshing, refresh, reload } =
    useViewProfile(String(id));
  const postActions = usePostActions(me);

  // Re-fetch whenever this screen is shown again (e.g. coming back from a chat).
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <ScreenContainer>
      <TopBar
        title=""
        leftIcon={{ icon: "arrow-back-outline", onPress: () => router.back() }}
      />

      {loading || !user ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          <ProfileHeader
            name={user.name}
            location={user.location}
            jobsDone={user.jobsDone}
            workerRating={user.workerRating}
            jobCompletion={user.jobCompletion}
            hires={user.hires}
            clientRating={user.clientRating}
            transactionCompletion={user.transactionCompletion}
          />

          <View style={styles.section}>
            <SkillsEditor
              skills={user.skills}
              onAdd={() => {}}
              onRemove={() => {}}
              editable={false}
            />
          </View>

          <View style={styles.section}>
            <AvailabilityGrid
              availability={user.availability}
              onChange={() => {}}
              editable={false}
            />
          </View>

          <View style={styles.section}>
            <ReviewsList reviews={reviews} />
          </View>

          <View style={styles.section}>
            <ActivityFeed
              activities={activities}
              onAction={postActions.onAction}
            />
          </View>
        </ScrollView>
      )}

      <PostActionModals {...postActions} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  section: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
});
