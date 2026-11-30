import { useCallback, useEffect, useState } from "react";
import { reviewsApi, usersApi } from "../api";
import { Review } from "../api/reviews.api";
import { User } from "../types";

export function useViewProfile(userId: string) {
  const [user, setUser] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const u = await usersApi.getById(userId);
      setUser(u);
      const [rev, act] = await Promise.all([
        reviewsApi.forUser(userId),
        usersApi.getActivity(userId),
      ]);
      setReviews(rev);
      setActivities(act);
    } catch (err) {
      console.log("View profile error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  return {
    user,
    reviews,
    activities,
    loading,
    refreshing,
    refresh,
    reload: load,
  };
}
