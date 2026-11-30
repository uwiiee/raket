export type Availability = {
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
};

export type Coordinates = {
  latitude: number | null;
  longitude: number | null;
};

export type UserSummary = {
  _id: string;
  name: string;
  location?: string;
  jobsDone?: number;
};

export type User = UserSummary & {
  email: string;
  role: "worker" | "client" | "both";
  coordinates?: Coordinates;
  skills: string[];
  availability: Availability;
  jobsDone: number;
  workerRating: number;
  jobCompletion: number;
  jobsPosted: number;
  hires: number;
  clientRating: number;
  transactionCompletion: number;
};

export type ScheduleEntry = {
  date: string;
  day: string;
  shift: string;
};

export type JobStatus =
  | "open"
  | "in_progress"
  | "taken"
  | "completed"
  | "cancelled"
  | "not_completed";

export type PostType = "job" | "workerPost";

export type BasePost = {
  _id: string;
  description: string;
  skills: string[];
  location: string;
  schedule: ScheduleEntry[];
  pay: number;
  notes?: string;
  status: JobStatus;
  postedBy: UserSummary;
  coordinates?: Coordinates;
  createdAt: string;
  score?: number;
  cluster?: number;
};

export type Job = BasePost & {
  postType: "job";
  title?: string;
};

export type WorkerPost = BasePost & {
  postType: "workerPost";
};

export type FeedPost = Job | WorkerPost;

export type Conversation = {
  _id: string;
  participants: UserSummary[];
  jobRef?: string | null;
  workerPostRef?: string | null;
  lastMessage: string;
  lastMessageAt: string;
  createdAt: string;
};

export type MessageType =
  "text" | "application" | "negotiation" | "hire_request" | "system";

/** How satisfied one side was with the other when finishing a deal. */
export type Satisfaction = "satisfied" | "unsatisfied";

export type ApplicationData = {
  skills?: string[];
  jobsDone?: number;
  rating?: number;
  jobCompletion?: number;
  availability?: Availability;
  jobDescription?: string;
  jobSkills?: string[];
  jobPay?: number;
  jobLocation?: string;
  workerLocation?: string;
  employerNote?: string;
  actorName?: string;
  /** The job / availability post this card is about. */
  postId?: string;
  satisfaction?: Satisfaction;
};

export type Message = {
  _id: string;
  conversationId: string;
  sender: { _id: string; name: string };
  type: MessageType;
  content: string;
  applicationData?: ApplicationData;
  createdAt: string;
};
