import {apiClient} from "@mcc/api";
import {ApiTopicPayload} from "../helper/content.mapper";

/**
 * Extracts a user-facing message from an Axios (or any) error without
 * resorting to `any` at every call site. A validation failure (422) carries
 * its real reasons in `error.details` (e.g. publishing a draft with no cover
 * image or topics) while `message` is only "Input validation failed", so the
 * reasons are appended when present.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const data = (
      err as {
        response?: {
          data?: {message?: string; error?: {details?: Record<string, unknown>}};
        };
      }
    ).response?.data;
    const message = data?.message;
    const reasons = Object.values(data?.error?.details ?? {})
      .flat()
      .filter((r): r is string => typeof r === "string" && r.length > 0);
    if (message && reasons.length > 0) return `${message}: ${reasons.join(". ")}.`;
    if (message) return message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

// ─────────────────────────────────────────────
// EXAM PROGRAM READS
// ─────────────────────────────────────────────

export interface ApiExamProgramSummary {
  program_id: string;
  teacher_id?: string | null;
  exam_name: string | null;
  subject_name: string;
  category_name: string;
  // Resolved via LEFT JOIN users_profile -- genuinely null for a program
  // whose teacher_id row predates the create-time requirement, or was
  // seeded directly.
  teacher_name: string | null;
  teacher_avatar?: string | null;
  /** The list thumbnail; null until a cover image is uploaded. */
  cover_image_url?: string | null;
  level: string;
  /** Backend sends this as a decimal string, e.g. "4500.00". */
  price: string;
  /** Backend sends this as a decimal string, e.g. "0.00". */
  rating: string;
  status: string;
  created_at: string;
}

export interface ListExamProgramsParams {
  page?: number;
  limit?: number;
  status?: "draft" | "published";
  teacher_id?: string;
  exam_id?: string;
  search?: string;
}

export interface ListExamProgramsMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ListExamProgramsResponse {
  data: ApiExamProgramSummary[];
  message: string;
  meta: ListExamProgramsMeta;
  success: boolean;
}

/**
 * Lists exam programs for the admin dashboard.
 * Endpoint: GET /admin/exams/programs
 */
export const listExamPrograms = async (
  params?: ListExamProgramsParams,
): Promise<ListExamProgramsResponse> => {
  const res = await apiClient.get<ListExamProgramsResponse>(
    "/admin/exams/programs",
    {params},
  );

  return res.data;
};

// ─────────────────────────────────────────────
// GET /admin/exams/programs/{program_id}
// ─────────────────────────────────────────────

export interface ApiExamQuestion {
  /** Practice only: the response for each option, aligned to `options` (null where none). */
  option_feedback?: (string | null)[] | null;
  audio?: import("@/src/features/question-editor/types").ApiQuestionAudio | null;
  question_id: string;
  question_text: string;
  description: string | null;
  /** A mock exam's own questions: directions and a reading passage. */
  instruction?: string | null;
  passage?: string | null;
  /** A mock exam's own questions: the topic the result groups the question under. */
  topic?: string | null;
  /** Practice only: the set the question belongs to (null: the default set, "Practice"). */
  set_name?: string | null;
  question_type: string;
  options: string[];
  correct_answers: string[];
  explanation: string;
  order_index: number;
  parent_id: string;
  parent_type: string;
  usage_type: "practice" | "exercise" | "mock";
  created_at: string;
}

export interface ApiExamLecture {
  lecture_id: string;
  module_id: string;
  title: string;
  video_url: string;
  content?: string | null;
  phrases?: import("@/src/features/question-editor/types").ApiPhrase[] | null;
  file_size_bytes: number;
  order_index: number;
  created_at: string;
}

export interface ApiExamModule {
  module_id: string;
  sub_topic_id: string;
  title: string;
  order_index: number;
  lectures: ApiExamLecture[];
  /** The module's Exercise. `quizzes` is the same list under the name it had before Quizzes became Exercises. */
  exercises?: ApiExamQuestion[];
  quizzes?: ApiExamQuestion[];
  practices: ApiExamQuestion[];
  /** The module Exercise's timer (minutes) and passing score (percent); null = unset. */
  quiz_timer_minutes?: number | null;
  quiz_passing_score?: number | null;
  created_at: string;
}

export interface ApiExamSubTopic {
  sub_topic_id: string;
  topic_id: string;
  title: string;
  description: string | null;
  order_index: number;
  modules: ApiExamModule[];
  /** The sub-topic's own (unit) Exercise. `test_exercises` is the same list under its old name. */
  unit_exercises?: ApiExamQuestion[];
  test_exercises?: ApiExamQuestion[];
  /** The unit Exercise's timer (minutes) and passing score (percent); null = unset. */
  test_timer_minutes?: number | null;
  test_passing_score?: number | null;
  created_at: string;
}

export interface ApiExamTopic {
  topic_id: string;
  program_id: string;
  title: string;
  order_index: number;
  sub_topics: ApiExamSubTopic[];
  created_at: string;
}

export interface ApiExamProgramDetail {
  program_id: string;
  exam_id: string;
  subject_id: string;
  category_id: string;
  teacher_id: string;
  description: string;
  price: string;
  /** Backend enum value, e.g. "intermediate". */
  level: string;
  tags: string[];
  learning_outcomes: string[];
  status: string;
  rating: string;
  cover_image_url: string | null;
  promo_video_url: string | null;
  topics: ApiExamTopic[];
  /** Raised by every content save; sent back as `base_content_version` so a stale editor is refused. */
  content_version?: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  // Joined display fields -- exam_programs itself has no title, these come
  // from exams_list/subjects/categories/users_profile, same as the list
  // endpoint's ApiExamProgramSummary.
  exam_name: string | null;
  subject_name: string | null;
  category_name: string | null;
  teacher_name: string | null;
  teacher_avatar: string | null;
}

/**
 * Fetches one exam program's full detail (topics, sub-topics, modules,
 * lectures, quizzes, practices, and test exercises included).
 * Endpoint: GET /admin/exams/programs/{program_id}
 */
export const getExamProgram = async (
  programId: string,
): Promise<ApiExamProgramDetail> => {
  const res = await apiClient.get<{
    success: boolean;
    message: string;
    data: ApiExamProgramDetail;
  }>(`/admin/exams/programs/${programId}`);

  return res.data.data;
};

export interface CreateExamProgramPayload {
  exam: string;
  subject: string;
  category: string;
  teacher_id: string;
  description: string;
  price: number;
  /** Backend enum value (`toApiLevel(...)` output), e.g. "all_levels". */
  level: string;
  tags: string[];
  learning_outcomes: string[];
}

export interface CreateExamProgramResponse {
  program_id: string;
}

/**
 * Creates an exam program's step-1 details (exam, subject, category,
 * instructor, description, price, level, tags, learning outcomes).
 * Endpoint: POST /admin/exams/programs
 */
export const createExamProgram = async (
  payload: CreateExamProgramPayload,
): Promise<CreateExamProgramResponse> => {
  const res = await apiClient.post<{
    success: boolean;
    message: string;
    data: CreateExamProgramResponse;
  }>("/admin/exams/programs", payload);

  return res.data.data;
};

export type UpdateExamProgramDetailsPayload = CreateExamProgramPayload;

/**
 * Saves a program's step-1 details after it exists (edit, or going back to
 * Details in the create wizard). `exam`, `subject` and `category` may be ids
 * or names. The backend refuses this for a published program (422), and
 * refuses a changed flat price once tier prices are published.
 * Endpoint: PATCH /admin/exams/programs/{program_id}
 */
export const updateExamProgramDetails = async (
  programId: string,
  payload: UpdateExamProgramDetailsPayload,
): Promise<UpdateExamProgramContentResponse> => {
  const res = await apiClient.patch<{
    success: boolean;
    message: string;
    data: UpdateExamProgramContentResponse;
  }>(`/admin/exams/programs/${programId}`, payload);

  return res.data.data;
};

export interface UpdateExamProgramContentPayload {
  topics: ApiTopicPayload[];
  cover_image_url?: string;
  promo_video_url?: string;
  /**
   * The `content_version` the editor holds. If the content has changed since (another tab, another admin), the server
   * refuses the save (409 CONTENT_CHANGED) rather than replace newer work with this older copy.
   */
  base_content_version?: number;
}

export interface UpdateExamProgramContentResponse {
  program_id: string;
  status: string;
  /** The content version after this save: the next save is made from it. */
  content_version?: number;
}

/**
 * Saves an exam program's Step2 content (topics, sub-topics, modules,
 * lectures, quizzes, practices, test exercises).
 * Endpoint: PATCH /admin/exams/programs/{program_id}
 */
export const updateExamProgramContent = async (
  programId: string,
  payload: UpdateExamProgramContentPayload,
): Promise<UpdateExamProgramContentResponse> => {
  const res = await apiClient.patch<{
    success: boolean;
    message: string;
    data: UpdateExamProgramContentResponse;
  }>(`/admin/exams/programs/${programId}`, payload);

  return res.data.data;
};

export interface PublishExamProgramResponse {
  program_id: string;
  status: string;
}

/**
 * Publishes an exam program (triggers final validation and flips status to
 * published).
 * Endpoint: POST /admin/exams/programs/{program_id}/publish
 */
export const publishExamProgram = async (
  programId: string,
): Promise<PublishExamProgramResponse> => {
  const res = await apiClient.post<{
    success: boolean;
    message: string;
    data: PublishExamProgramResponse;
  }>(`/admin/exams/programs/${programId}/publish`);

  return res.data.data;
};

export interface UnpublishExamProgramResponse {
  program_id: string;
  status: string;
}

/**
 * Unpublishes an exam program (reverts status back to draft).
 * Endpoint: POST /admin/exams/programs/{program_id}/unpublish
 */
export const unpublishExamProgram = async (
  programId: string,
): Promise<UnpublishExamProgramResponse> => {
  const res = await apiClient.post<{
    success: boolean;
    message: string;
    data: UnpublishExamProgramResponse;
  }>(`/admin/exams/programs/${programId}/unpublish`);

  return res.data.data;
};

/**
 * Permanently deletes an exam program, cascading to its topics, sub-topics,
 * modules, lectures, and quiz questions.
 * Endpoint: DELETE /admin/exams/programs/{program_id}
 */
export const deleteExamProgram = async (
  programId: string,
): Promise<{success: boolean; message: string}> => {
  const res = await apiClient.delete<{success: boolean; message: string}>(
    `/admin/exams/programs/${programId}`,
  );

  return res.data;
};

/**
 * CSV of students who enrolled in the last `days` days.
 * Endpoint: GET /admin/exams/programs/{program_id}/students/export
 */
export const exportProgramStudents = async (
  programId: string,
  days: number,
): Promise<Blob> => {
  const res = await apiClient.get<Blob>(
    `/admin/exams/programs/${programId}/students/export`,
    {params: {days}, responseType: "blob"},
  );

  return res.data;
};
