import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { authApi } from "../api";
import { User } from "../types";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const loadSession = useCallback(async () => {
    setCheckingSession(true);
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setUser(null);
        return;
      }
      const me = await authApi.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  /** Re-fetch the signed-in user in the background (no loading state, no logout on failure). */
  const refreshUser = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;
      setUser(await authApi.me());
    } catch {
      // keep the current user; a network blip shouldn't sign anyone out
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { token } = await authApi.login(email, password);
    await AsyncStorage.setItem("token", token);
    const me = await authApi.me();
    setUser(me);
    return me;
  }, []);

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      await authApi.signup(name, email, password);
    },
    [],
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem("token");
    setUser(null);
  }, []);

  return { user, checkingSession, login, signup, logout, refresh: refreshUser };
}
