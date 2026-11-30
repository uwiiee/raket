import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { jobsApi, trendingApi, usersApi, workerPostsApi } from "../api";
import { Job, User, WorkerPost } from "../types";

const HISTORY_KEY = "searchHistory";

export type SearchTab = "Jobs" | "Workers";

export function useSearch() {
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchTab>("Jobs");
  const [history, setHistory] = useState<string[]>([]);
  const [trending, setTrending] = useState<string[]>([]);

  const [peopleResults, setPeopleResults] = useState<User[]>([]);
  const [jobResults, setJobResults] = useState<Job[]>([]);
  // Workers tab: matching availability posts (cards), plus people matching by name/skill
  const [workerPostResults, setWorkerPostResults] = useState<WorkerPost[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [suggestedJobs, setSuggestedJobs] = useState<Job[]>([]);
  const [suggestedWorkerPosts, setSuggestedWorkerPosts] = useState<
    WorkerPost[]
  >([]);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadHistory = useCallback(async () => {
    const stored = await AsyncStorage.getItem(HISTORY_KEY);
    if (stored) setHistory(JSON.parse(stored));
  }, []);

  const loadTrending = useCallback(async () => {
    try {
      setTrending(await trendingApi.top());
    } catch (err) {
      console.log("Trending error:", err);
    }
  }, []);

  const loadSuggested = useCallback(async () => {
    try {
      const [jobs, posts] = await Promise.all([
        jobsApi.suggested(),
        workerPostsApi.suggested(),
      ]);
      setSuggestedJobs(jobs);
      setSuggestedWorkerPosts(posts);
    } catch (err) {
      console.log("Suggested error:", err);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadTrending();
    loadSuggested();
  }, [loadHistory, loadTrending, loadSuggested]);

  const removeHistoryItem = useCallback(
    async (item: string) => {
      const updated = history.filter((h) => h !== item);
      setHistory(updated);
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    },
    [history],
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await AsyncStorage.removeItem(HISTORY_KEY);
  }, []);

  const saveToHistory = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      const updated = [text, ...history.filter((h) => h !== text)].slice(0, 10);
      setHistory(updated);
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      await trendingApi.record(text);
      loadTrending();
    },
    [history, loadTrending],
  );

  // Searches all three categories at once - there's no tab to pick just one anymore.
  const runSearch = useCallback(async (text: string) => {
    if (!text.trim()) return;
    try {
      // Searches everything at once; the tabs only decide which results are shown.
      const [people, jobs, workerPosts] = await Promise.all([
        usersApi.search(text),
        jobsApi.search(text),
        workerPostsApi.search(text),
      ]);
      setPeopleResults(people);
      setJobResults(jobs);
      setWorkerPostResults(workerPosts);
      setHasSearched(true);
    } catch (err) {
      console.log("Search error:", err);
    }
  }, []);

  const onChangeQuery = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (!text.trim()) {
        setHasSearched(false);
        return;
      }
      debounceRef.current = setTimeout(() => runSearch(text), 350);
    },
    [runSearch],
  );

  const submitSearch = useCallback(async () => {
    await saveToHistory(query);
    await runSearch(query);
  }, [query, saveToHistory, runSearch]);

  return {
    query,
    setQuery: onChangeQuery,
    activeTab,
    setActiveTab,
    history,
    trending,
    removeHistoryItem,
    clearHistory,
    submitSearch,
    hasSearched,
    peopleResults,
    jobResults,
    workerPostResults,
    suggestedJobs,
    suggestedWorkerPosts,
  };
}
