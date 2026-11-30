import { useCallback, useEffect, useState } from "react";
import { reviewsApi, usersApi } from "../api";
import { Availability, User } from "../types";
import { useAuthContext } from "../context/AuthContext";
import { getCurrentPlace } from "../utils/location";

export function useProfile() {
  const { user, refresh: refreshAuth } = useAuthContext();
  const [reviews, setReviews] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadExtras = useCallback(async (u: User) => {
    try {
      const [rev, act] = await Promise.all([
        reviewsApi.forUser(u._id),
        usersApi.getActivity(u._id),
      ]);
      setReviews(rev);
      setActivities(act);
    } catch (err) {
      console.log("Profile extras error:", err);
    }
  }, []);

  useEffect(() => {
    if (user) loadExtras(user);
  }, [user, loadExtras]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await refreshAuth();
    setRefreshing(false);
  }, [refreshAuth]);

  /** Silent refetch (user stats, reviews, activity) - used when the tab regains focus. */
  const reload = useCallback(() => {
    refreshAuth();
  }, [refreshAuth]);

  const saveSkills = useCallback(
    async (skills: string[]) => {
      await usersApi.updateSkills(skills);
      await refreshAuth();
    },
    [refreshAuth],
  );

  const saveLocation = useCallback(
    async (location: string) => {
      await usersApi.updateLocation(location);
      await refreshAuth();
    },
    [refreshAuth],
  );

  const saveAvailability = useCallback(
    async (availability: Availability) => {
      await usersApi.updateAvailability(availability);
      await refreshAuth();
    },
    [refreshAuth],
  );

  /**
   * GPS button: reads where the phone is, saves the coordinates (used for matching
   * by distance) and fills in the place name as the profile's location.
   * Returns the place name, or null if only the coordinates could be saved.
   */
  const locateMe = useCallback(async (): Promise<string | null> => {
    const place = await getCurrentPlace();
    await usersApi.updateCoordinates(place.latitude, place.longitude);
    if (place.label) await saveLocation(place.label);
    return place.label;
  }, [saveLocation]);

  return {
    user,
    reviews,
    activities,
    refreshing,
    refresh,
    reload,
    saveSkills,
    saveLocation,
    saveAvailability,
    locateMe,
  };
}
