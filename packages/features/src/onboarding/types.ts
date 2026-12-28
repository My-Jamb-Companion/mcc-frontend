export interface OnboardingPayload {
  username: string;
  preferred_language: string;
  self_description: string;
  referral_source: string;
  referral_source_other?: string;
  purpose: string[];
  purpose_other?: string;
  /** YYYY-MM-DD; needed unless a parent already recorded it. */
  date_of_birth?: string;
  /** Needed when the student is under 18 and no parent created the account. */
  guardian_email?: string;
  /** Answers to the questions the super admin added, by question id. */
  answers?: Record<string, OnboardingAnswer>;
}

export interface OnboardingAnswer {
  values: string[];
  text?: string;
}

export interface OnboardingChoice {
  value: string;
  label: string;
  icon?: string | null;
}

export type OnboardingQuestionType = "text" | "single" | "multi";

export interface OnboardingQuestion {
  /** "referral", "purpose", or q_... for one the super admin added. */
  id: string;
  type: OnboardingQuestionType;
  label: string;
  options: OnboardingChoice[];
  required: boolean;
  hidden: boolean;
}

/** The learner onboarding form as the super admin publishes it. */
export interface OnboardingForm {
  title: string;
  nickname: { label: string; placeholder: string };
  language: { label: string; options: OnboardingChoice[] };
  role: { label: string; options: OnboardingChoice[] };
  date_of_birth: { label: string };
  guardian_email: { label: string };
  first_screen_questions: OnboardingQuestion[];
  screens: OnboardingQuestion[];
  courses: { label: string };
}

export interface LiveOnboardingForm {
  version: number;
  form: OnboardingForm;
}

export interface OnboardingResponseData {
  redirect_url: string;
  enrollment_status: "none" | "enrolled" | string;
}
