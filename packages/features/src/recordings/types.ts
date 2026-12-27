export interface RecordingReview {
  reviewer_role: "parent" | "guardian" | "teacher";
  reviewer_name: string | null;
  star: boolean;
  comment: string | null;
  reviewed_at: string | null;
  /** Written by whoever is looking. */
  mine: boolean;
}

export interface VoiceRecording {
  recording_id: string;
  purpose: "course" | "exam";
  target_id: string;
  lecture_id: string;
  course_title: string | null;
  phrase_text: string;
  translation: string | null;
  model_audio_url: string | null;
  /** A signed address that lasts a few minutes. */
  audio_url: string | null;
  duration_ms: number | null;
  created_at: string | null;
  reviews: RecordingReview[];
  /** Teacher lists only. */
  child_name?: string | null;
}

export interface RecordingConsent {
  /** False for an adult, who records without anyone's permission. */
  needed: boolean;
  allowed: boolean;
  decided_at: string | null;
}

export interface ReviewInput {
  star: boolean;
  comment: string | null;
}
