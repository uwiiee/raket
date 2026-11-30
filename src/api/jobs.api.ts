import { Job, Satisfaction } from "../types";
import { apiRequest } from "./client";

export type JobDraft = {
  title?: string;
  description: string;
  skills: string[];
  location: string;
  schedule: { date: string; day: string; shift: string }[];
  pay: number;
  notes?: string;
  coordinates?: { latitude: number | null; longitude: number | null };
};

export const jobsApi = {
  create: (draft: JobDraft) =>
    apiRequest<{ message: string; job: Job }>("/jobs", {
      method: "POST",
      body: draft,
    }),

  suggested: () => apiRequest<Job[]>("/jobs/suggested"),

  search: (query: string) =>
    apiRequest<Job[]>(`/jobs/search?query=${encodeURIComponent(query)}`),

  listOpen: () => apiRequest<Job[]>("/jobs", { auth: false }),

  getById: (id: string) => apiRequest<Job>(`/jobs/${id}`, { auth: false }),

  updateStatus: (id: string, status: string, satisfaction?: Satisfaction) =>
    apiRequest<Job>(`/jobs/${id}/status`, {
      method: "PUT",
      body: { status, satisfaction },
    }),
};
