import { Satisfaction, User, WorkerPost } from "../types";
import { apiRequest } from "./client";

export type WorkerPostDraft = {
  description: string;
  skills: string[];
  location: string;
  schedule: { date: string; day: string; shift: string }[];
  pay: number;
  notes?: string;
  coordinates?: { latitude: number | null; longitude: number | null };
};

export const workerPostsApi = {
  create: (draft: WorkerPostDraft) =>
    apiRequest<{ message: string; post: WorkerPost }>("/workerposts", {
      method: "POST",
      body: draft,
    }),

  suggested: () => apiRequest<WorkerPost[]>("/workerposts/suggested"),

  search: (query: string) =>
    apiRequest<WorkerPost[]>(
      `/workerposts/search?query=${encodeURIComponent(query)}`,
    ),

  listOpen: () => apiRequest<WorkerPost[]>("/workerposts", { auth: false }),

  getById: (id: string) =>
    apiRequest<WorkerPost>(`/workerposts/${id}`, { auth: false }),

  updateStatus: (id: string, status: string, satisfaction?: Satisfaction) =>
    apiRequest<WorkerPost>(`/workerposts/${id}/status`, {
      method: "PUT",
      body: { status, satisfaction },
    }),
};

export const workersApi = {
  search: (query: string) =>
    apiRequest<User[]>(`/workers/search?query=${encodeURIComponent(query)}`),
};
