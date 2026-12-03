import {apiClient} from "@mcc/api";

export type FullyBookedReason = "capacity" | "no_times";

export interface ApiTeacherCard {
  teacher_id: string;
  name: string;
  photo_url?: string | null;
  tagline?: string | null;
  has_intro_video: boolean;
  /** Subject keys, e.g. "mathematics", "english_language". */
  subjects: string[];
  curricula: string[];
  grade_levels: string[];
  teaching_style: string[];
  /** lt1, 1to2, 3to5, 6to10, 10plus */
  experience?: string | null;
  highest_qualification?: string | null;
  max_weekly_students: number;
  /** Can take another weekly student. */
  available: boolean;
  fully_booked_reason?: FullyBookedReason | null;
  /** One-hour weekly times still free. */
  open_times: number;
  spaces_left: number;
}

export interface ApiWeeklyTime {
  /** 1 = Monday ... 7 = Sunday */
  day_of_week: number;
  start_time: string;
  open: boolean;
}

export interface ApiTeacherProfile extends ApiTeacherCard {
  bio?: string | null;
  intro_video_url?: string | null;
  institution?: string | null;
  graduation_year?: number | null;
  experience_summary?: string | null;
  weekly_times: ApiWeeklyTime[];
  similar: ApiTeacherCard[];
}

export interface ApiOwnTeacherProfile extends ApiTeacherProfile {
  listed: boolean;
  not_listed_reason?: "not_approved" | "hidden" | null;
  hidden_reason?: string | null;
  chosen_by: number;
}

export interface ApiTeacherChoice {
  id: string;
  teacher_id: string;
  teacher_name: string;
  photo_url?: string | null;
  purpose?: "course" | "exam" | null;
  target_id?: string | null;
  program_title?: string | null;
  chosen_at: string;
  still_listed: boolean;
  available: boolean;
  open_times: number;
}

export interface ApiTeacherChoices {
  student_id: string;
  items: ApiTeacherChoice[];
}

export interface TeacherDirectoryFilters {
  subject?: string;
  q?: string;
}

/** Endpoint: GET /teachers */
export const getTeacherDirectory = async (filters: TeacherDirectoryFilters = {}): Promise<ApiTeacherCard[]> => {
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const res = await apiClient.get<{data: {items: ApiTeacherCard[]}}>("/teachers", {params});
  return res.data.data.items;
};

/** Endpoint: GET /teachers/<id> */
export const getTeacherProfile = async (teacherId: string): Promise<ApiTeacherProfile> =>
  (await apiClient.get<{data: ApiTeacherProfile}>(`/teachers/${teacherId}`)).data.data;

/** Endpoint: GET /teachers/choices (a parent passes the child) */
export const getTeacherChoices = async (studentId?: string): Promise<ApiTeacherChoices> =>
  (await apiClient.get<{data: ApiTeacherChoices}>("/teachers/choices", {params: studentId ? {student_id: studentId} : {}})).data.data;

/**
 * Endpoint: POST /teachers/<id>/choose. 409 TEACHER_FULLY_BOOKED, with `error.details.similar`, when the teacher has
 * no room.
 */
export const chooseTeacher = async (teacherId: string, studentId?: string): Promise<ApiTeacherChoices> =>
  (await apiClient.post<{data: ApiTeacherChoices}>(`/teachers/${teacherId}/choose`, studentId ? {student_id: studentId} : {})).data.data;

/** Endpoint: DELETE /teachers/choices/<id> */
export const removeTeacherChoice = async (choiceId: string): Promise<ApiTeacherChoices> =>
  (await apiClient.delete<{data: ApiTeacherChoices}>(`/teachers/choices/${choiceId}`)).data.data;

/** Endpoint: GET /teacher/profile (a teacher's own) */
export const getOwnTeacherProfile = async (): Promise<ApiOwnTeacherProfile> =>
  (await apiClient.get<{data: ApiOwnTeacherProfile}>("/teacher/profile")).data.data;

export interface OwnTeacherProfileUpdate {
  tagline?: string;
  bio?: string;
  /** An https link; empty removes the video. */
  intro_video_url?: string;
  max_weekly_students?: number;
}

/** Endpoint: PUT /teacher/profile */
export const updateOwnTeacherProfile = async (update: OwnTeacherProfileUpdate): Promise<ApiOwnTeacherProfile> =>
  (await apiClient.put<{data: ApiOwnTeacherProfile}>("/teacher/profile", update)).data.data;

/** Endpoint: POST /teacher/profile/intro-video-upload-url, then PUT the file straight to storage. */
export const uploadIntroVideo = async (file: File): Promise<string> => {
  const {signed_url, public_url} = (
    await apiClient.post<{data: {signed_url: string; public_url: string}}>("/teacher/profile/intro-video-upload-url", {
      filename: file.name, content_type: file.type, size_bytes: file.size,
    })
  ).data.data;
  const put = await fetch(signed_url, {method: "PUT", headers: {"Content-Type": file.type}, body: file});
  if (!put.ok) throw new Error("The video upload failed. Please try again.");
  return public_url;
};

/** The similar teachers a "fully booked" refusal carries, or none. */
export function similarFromError(error: unknown): ApiTeacherCard[] {
  const response = (error as {response?: {data?: {error?: {code?: string; details?: {similar?: ApiTeacherCard[]}}}}})?.response;
  const body = response?.data?.error;
  return body?.code === "TEACHER_FULLY_BOOKED" ? body.details?.similar ?? [] : [];
}
