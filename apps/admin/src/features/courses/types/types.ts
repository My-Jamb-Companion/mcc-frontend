// FORM TYPES

export const LEVELS = [
  {id: "all", label: "All levels", fill: 0},
  {id: "beginner", label: "Beginner", fill: 0.33},
  {id: "intermediate", label: "Intermediate", fill: 0.66},
  {id: "advanced", label: "Advanced", fill: 1},
] as const;

export type CourseLevel = (typeof LEVELS)[number]["id"];

export type Step1Values = {
  id: string;
  status: string;
  courseName: string;
  category: string;
  instructorName: string;
  price: string;
  level: CourseLevel;
  description: string;
  learnItems: string[];
  tags: string[];
};

export type CoursesFormValues = Step1Values & {
  /** The content version this editor opened the course with (see the PATCH `base_content_version`). */
  contentVersion?: number | null;
  content: {
    topics: Topic[];
  };
  upload: {
    coverImage: UploadedFile | null;
    promoVideo: UploadedFile | null;
    coverImageUrl?: string;
    promoVideoUrl?: string;
  };
};

export type AdditionalCourseTypes = {
  stats?: {
    students?: number;
    practiceTests?: number;
    additionalResources?: number;
    downloadableResources?: number;
    rating?: number;
    enrolledStudents?: number;
    reviewCount?: number;
    totalHours?: number;
  };
  features?: {
    assignments?: boolean;
    mobileAndTVAccess?: boolean;
    fullLifetimeAccess?: boolean;
    certificateOnCompletion?: boolean;
  };

  currency?: string;
  originalPrice?: number;
  modulePrice?: number;
  instructor?: {
    id: string;
    name: string;
    bio: string;
    avatar: string;
    role: string;
    social: {name: string; link: string}[];
  };
  availableLanguage?: string[];
  certificate?: string;
  lastUpdated?: string;
  cover_image_url?: string;
  promo_video_url?: string;
};

// STEP 2 TYPES
export type PracticeSet = {
  id: string;
  name: string;
  questions: CreatPracticeQuestionType[];
};

// A lesson entry in a module's content IS the file itself.
export type LessonModuleContent = FileRow & {
  type: "lesson";
  /** Playback progress, read by calculateModuleProgress in hooks/useLesson.ts. */
  completed?: boolean;
  currentTime?: number;
};

// A practice entry in a module's content IS the named practice set itself.
export type PracticeModuleContent = PracticeSet & {type: "practice"};

// A quiz entry in a module's content IS the quiz itself (no separate
// wrapper id/title — this object's own id/title are what's used).
export type QuizModuleContent = {
  id: string;
  type: "quiz";
  title: string;
  questions: CreatPracticeQuestionType[];
  settings: {
    timer?: number;
    passingScore?: number;
  };
};

export type ExerciseSet = {
  id: string;
  name: string;
  questions: CreatPracticeQuestionType[];
  /** The Smart Zone's countdown; untimed when empty. */
  settings?: {
    timer?: number;
  };
};

export type ExerciseModuleContent = ExerciseSet & {type: "exercise"};

export type ModuleContent =
  | LessonModuleContent
  | PracticeModuleContent
  | QuizModuleContent
  | ExerciseModuleContent;

export type MakeModule = {
  id: string;
  label: string;
  description?: string;
  content: ModuleContent[];
};

export type Topic = {
  id: string;
  label: string;
  description?: string;
  modules: MakeModule[];
};

export type ContentFormValues = {
  content: {
    topics: Topic[];
  };
};

export type FileRow = {
  id: string;
  title: string;
  format: string;
  size: string;
  fileSizeBytes?: number;
  progress?: number;
  previewUrl?: string;
  src?: string;
  thumbnailUrl?: string;
  duration?: number;
  file?: File;
  /** Admin-authored lesson HTML (format === "HTML"). Mutually exclusive
   * with src/previewUrl -- a lesson is either media or text, never both. */
  content?: string;
  /** Words and sentences to hear and repeat, shown with the lesson. */
  phrases?: import("@/src/features/question-editor/types").Phrase[];
};

// Course structure strictly matching Step2 data models
export interface CourseDetail {
  id: string;
  title: string;
  description?: string;
  topics: Topic[];
}

// STEP 3 TYPES

export type UploadedFile = {
  file?: File;
  previewUrl: string;
  remoteUrl?: string;
};

// PRACTICE TYPES
export interface Question {
  id: string;
  question: string;
  answers: string[];
  /** Practice only: the teacher's response for each answer, aligned to `answers` (null where none). */
  optionFeedback?: (string | null)[];
  correctAnswer: string | string[];
  explanation: string;
  multiSelect?: boolean;
}

export interface SubmittedAnswer {
  id: string;
  question: string;
  answer: string | string[];
  correctAnswer: string | string[];
  explanation?: string;
}

export interface PracticeCardProps {
  questions: Question[];
  /** What the student is doing, shown above each question; "Practice Quiz" by default. */
  label?: string;
  /** Minutes allowed; the quiz is submitted automatically at zero. Omit for untimed. */
  timerMinutes?: number | null;
  /** Percent needed to pass; adds a pass/fail result. Omit for none. */
  passingScore?: number | null;
  /** Practice mode: check each answer as you go and read the teacher's response for your choice. */
  showFeedback?: boolean;
  onComplete?: (answers: SubmittedAnswer[]) => void;
  reviewMode?: boolean;
  submittedAnswers?: SubmittedAnswer[];
  endReview?: () => void;
  onDone?: () => void;
}

export interface QuizItem {
  id: string;
  question: string;
  answer: string | string[];
  correctAnswer: string | string[];
}

export interface QuizResultsProps {
  review: QuizItem[];
  passingScore?: number | null;
  onRetry?: () => void;
  onReview?: () => void;
  onDone?: () => void;
}

import type {CreatPracticeQuestionType, Option} from "@/src/features/question-editor/types";
export type {CreatPracticeQuestionType, Option};

export type QuestionTypeApi =
  | "single_choice"
  | "multi_choice"
  | "long_short_answer";


// API PAYLOAD TYPES MATCHING BACKEND SCHEMA
export interface ApiLecturePayload {
  /** The lecture's id. Sent back on save so the same lecture is kept (students' progress, notes and
   * bookmarks follow it); the editor's own id for a lecture it just created is accepted too. */
  lecture_id?: string;
  title: string;
  content?: string;
  video_url?: string;
  file_format?: string;
  file_size_bytes?: number;
  duration_seconds?: number;
  thumbnail_url?: string;
  phrases?: import("@/src/features/question-editor/types").ApiPhrase[] | null;
}

/** What kind of set a question belongs to. Practice and quiz questions are a
 * student's module "Practice quiz"; each exercise set is its own entry. */
export type QuestionUsage = "practice" | "quiz" | "exercise";

export interface ApiQuizQuestionPayload {
  question_text: string;
  description?: string;
  question_type: QuestionTypeApi;
  options?: string[];
  correct_answers?: string[];
  explanation?: string;
  image_url?: string;
  /** The set this question belongs to; omitted = practice. */
  usage_type?: QuestionUsage;
  /** The authored name of that set. */
  set_name?: string | null;
  /** Practice only: the response for each option, aligned to `options` (null where none). */
  option_feedback?: (string | null)[] | null;
  audio?: import("@/src/features/question-editor/types").ApiQuestionAudio | null;
}

/** Timer and passing score of one quiz set, matched to its questions by set_name. */
export interface ApiQuizSettings {
  set_name: string;
  /** Which kind of set: a Test (`quiz`, the default) or a Smart Zone (`exercise`). */
  usage_type?: "quiz" | "exercise";
  timer_minutes?: number | null;
  passing_score?: number | null;
}

export interface ApiModulePayload {
  /** The module's id, sent back on save for the same reason as `lecture_id`. */
  module_id?: string;
  title: string;
  lectures: ApiLecturePayload[];
  quizzes: ApiQuizQuestionPayload[];
  quiz_settings?: ApiQuizSettings[];
}

export interface UpdateCoursePayload {
  title?: string;
  category?: string;
  teacher_id?: string;
  price?: number;
  level?: string;
  description?: string;
  learning_outcomes?: string[];
  tags?: string[];
  cover_image_url?: string;
  promo_video_url?: string;
  modules?: ApiModulePayload[];
  /**
   * The `content_version` the editor holds. Sent with `modules`: if the content has changed since (another tab, another
   * admin) the server refuses the save (409 CONTENT_CHANGED) rather than replace newer work with this older copy.
   */
  base_content_version?: number;
}

// ─────────────────────────────────────────────
// GET /admin/courses & GET /admin/courses/{id}
// ─────────────────────────────────────────────

export interface ApiEnvelope<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface PaginatedEnvelope<T> extends ApiEnvelope<T[]> {
  meta: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

// Query params match app/features/admin/courses/router.py:list_courses exactly
// — note it's `limit`/`teacher_id`/`category_id`/`search`, not `per_page`/`category`.
export interface ListCoursesParams {
  page?: number;
  limit?: number;
  status?: "draft" | "published";
  teacher_id?: string;
  category_id?: string;
  search?: string;
}

export interface ApiTeacher {
  user_id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
}

export interface ApiCourseSummary {
  course_id: string;
  title: string;
  category: string | null;
  level: string;
  price: string;
  status: "draft" | "published";
  tags: string[];
  cover_image_url: string | null;
  modules_count: number;
  rating: string | null;
  teacher: ApiTeacher | null;
  created_at: string;
}

export interface ApiCourseDetail extends Omit<ApiCourseSummary, "category"> {
  category: {category_id: string; name: string} | null;
  description: string;
  learning_outcomes: string[];
  promo_video_url: string | null;
  modules: ApiModulePayload[];
  /** Raised by every content save; sent back as `base_content_version` so a stale editor is refused. */
  content_version?: number;
  updated_at: string;
}

