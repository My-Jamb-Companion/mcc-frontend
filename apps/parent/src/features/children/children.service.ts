import { apiClient } from "@mcc/api";

export interface ChildSummary {
  child_id: string;
  /** Null for a child who signs in with a username. */
  email: string | null;
  /** Set only for a child who signs in with it. */
  username?: string | null;
  full_name: string | null;
  relationship: string;
  linked_at: string;
}

export interface ProgramPerformance {
  program_id: string;
  program_name: string;
  level: string;
  average_performance: number;
  total_points: number;
}

export interface UpcomingSession {
  session_id: string;
  title: string;
  teacher_id: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_url: string | null;
  program_type: string | null;
  program_id: string | null;
}

export interface ProgramTeacher {
  teacher_id: string;
  teacher_name: string;
  subject: string;
  email: string;
}

export interface ChildBadge {
  badge_id: string;
  badge_name: string;
  description?: string;
  earned_at: string;
}

/** How ready the child is for one exam they are preparing for. */
export interface ChildExamReadiness {
  program_id: string;
  exam_name: string | null;
  subject_name: string | null;
  /** Percent: how much of the program they have mastered. */
  readiness_percent: number;
  answered: number;
  /** A percentage range the practice so far suggests; `available` is false until enough has been answered. */
  predicted: {available: boolean; low: number | null; high: number | null; confidence: string | null; message: string | null};
}

export interface ChildDetail {
  child_id: string;
  email: string | null;
  username?: string | null;
  full_name: string | null;
  has_active_enrollment: boolean;
  program_performance: ProgramPerformance[];
  /** Badges earned, newest first. */
  badges: ChildBadge[];
  /** Lifetime points earned and the level they give. */
  xp?: number;
  level?: number | null;
  level_name?: string | null;
  upcoming_sessions: UpcomingSession[];
  program_teachers: ProgramTeacher[];
  /** Absent from older servers. */
  exam_readiness?: ChildExamReadiness[];
}

export const getChildren = async (): Promise<ChildSummary[]> => {
  const res = await apiClient.get<{ success: boolean; data: { children: ChildSummary[] } }>(
    "/parent/children",
  );
  return res.data.data.children;
};

export const getChildDetail = async (childId: string): Promise<ChildDetail> => {
  const res = await apiClient.get<{ success: boolean; data: ChildDetail }>(
    `/parent/children/${childId}`,
  );
  return res.data.data;
};

export interface AddChildInput {
  /** The child's own email, or a username for a child without one: exactly one of the two. */
  child_email?: string;
  child_username?: string;
  child_password: string;
  child_full_name?: string;
  relationship: string;
  /** YYYY-MM-DD. How the platform knows whether the child is under 18. */
  child_date_of_birth: string;
  /** Must be true: the parent consents for the child. */
  guardian_consent: boolean;
}

/** Endpoint: POST /parent/children -- creates a new child account and links it. 409 when the email or username is taken. */
export const addChild = async (input: AddChildInput): Promise<ChildSummary> => {
  const res = await apiClient.post<{ data: ChildSummary }>("/parent/children", input);
  return res.data.data;
};

/** Endpoint: PUT /parent/children/<id>/password -- only for a child who signs in with a username. */
export const setChildPassword = async (childId: string, newPassword: string): Promise<void> => {
  await apiClient.put(`/parent/children/${childId}/password`, { new_password: newPassword });
};
