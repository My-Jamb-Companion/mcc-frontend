import type {PlayableAudio} from "@/src/features/components/audio/types";
import type {ApiGamificationUpdate} from "@/src/features/rewards/services/rewards.service";
import {apiClient} from "@mcc/api";

export interface ApiModuleQuestion {
  question_id: string;
  question_text: string;
  description?: string | null;
  question_type: "single_choice" | "multiple_choice" | "long_short_answer";
  options: string[];
  correct_answers: string[];
  explanation?: string | null;
  image_url?: string | null;
  order_index: number;
  /** Practice only: the teacher's response for each option, aligned to `options`. */
  option_feedback?: (string | null)[] | null;
  audio?: PlayableAudio;
}

export interface ApiModuleGradedAnswer {
  question_id: string;
  your_answer: string[];
  correct_answer: string[];
  /** Null for a long_short_answer question with no recorded correct_answers
   * to match against -- not auto-gradable, excluded from score_percent. */
  is_correct: boolean | null;
  explanation?: string | null;
  /** The author's response to each option, aligned to the question's own option order: for review after submitting. */
  option_feedback?: (string | null)[] | null;
  audio?: PlayableAudio;
}

export interface ApiModuleQuizResult {
  score_percent: number;
  /** Set when this was a quiz with a passing score. */
  passing_score?: number | null;
  /** score_percent >= passing_score; null/absent without a pass mark. */
  passed?: boolean | null;
  graded_count: number;
  results: ApiModuleGradedAnswer[];
  /** What passing a quiz did for the student: points, level, badges. Quiz sets only. */
  gamification?: ApiGamificationUpdate | null;
}

/**
 * Endpoint: GET /courses/<course_id>/modules/<module_id>/questions
 * The module's Practice quiz (practice questions) by default; pass an exercise
 * or quiz set name for one of its named sets instead (neither is part of the
 * Practice quiz).
 */
export const getModuleQuestions = async (
  courseId: string,
  moduleId: string,
  set?: {exercise?: string; quiz?: string},
): Promise<ApiModuleQuestion[]> => {
  const res = await apiClient.get<{data: {questions: ApiModuleQuestion[]}}>(
    `/courses/${courseId}/modules/${moduleId}/questions`,
    {params: set?.exercise !== undefined ? {exercise: set.exercise} : set?.quiz !== undefined ? {quiz: set.quiz} : undefined},
  );
  return res.data.data.questions;
};

/** Endpoint: POST /courses/<course_id>/modules/<module_id>/questions/submit */
export const submitModuleAnswers = async (
  courseId: string,
  moduleId: string,
  answers: Record<string, string[]>,
): Promise<ApiModuleQuizResult> => {
  const res = await apiClient.post<{data: ApiModuleQuizResult}>(
    `/courses/${courseId}/modules/${moduleId}/questions/submit`,
    {answers},
  );
  return res.data.data;
};

export interface ApiQuizAttempt {
  attempt_id: string;
  score_percent: number;
  correct: number;
  total: number;
  passed: boolean | null;
  taken_at: string;
}

/** The learner's grades on one Practice quiz, Smart Zone or Test. */
export interface ApiQuizGrade {
  module_id: string;
  /** practice | exercise (Smart Zone) | quiz (Test). */
  kind: "practice" | "exercise" | "quiz";
  /** Empty for a module's Practice quiz. */
  set_name: string;
  passing_score: number | null;
  attempts: number;
  best_percent: number;
  last_percent: number;
  last_at: string;
  passed: boolean | null;
  /** Newest first, up to ten. */
  history: ApiQuizAttempt[];
}

/** Endpoint: GET /courses/<course_id>/quiz-grades -- every Practice quiz, Smart Zone and Test taken in the course. */
export const getQuizGrades = async (courseId: string): Promise<ApiQuizGrade[]> => {
  const res = await apiClient.get<{data: {items: ApiQuizGrade[]}}>(`/courses/${courseId}/quiz-grades`);
  return res.data.data.items;
};
