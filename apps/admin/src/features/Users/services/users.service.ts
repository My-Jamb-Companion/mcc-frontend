import {apiClient} from "@mcc/api";

export interface ApiUser {
  user_id: string;
  email: string;
  role: "student" | "teacher" | "admin" | "parent" | "cra";
  is_active: boolean;
  email_verified: boolean;
  auth_provider: string;
  full_name?: string | null;
  username?: string | null;
  phone_number?: string | null;
  created_at: string;
  /** Most recent sign-in; null if the account has none on record. */
  last_login_at?: string | null;
  /** A QA tester account (free enrolment, no rewards, not counted in company numbers). */
  is_qa_tester?: boolean;
}

interface ListUsersParams {
  role?: string;
  search?: string;
  is_active?: string;
  page?: number;
  limit?: number;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const message = (err as {response?: {data?: {message?: string}}}).response
      ?.data?.message;
    if (message) return message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Lists platform users for the admin Users table.
 * Endpoint: GET /admin/users
 */
export const listUsers = async (params?: ListUsersParams): Promise<ApiUser[]> => {
  const res = await apiClient.get<{data: {users: ApiUser[]; total: number}}>(
    "/admin/users",
    {params},
  );

  return res.data.data.users;
};

export interface UpdateUserPayload {
  full_name?: string;
  phone_number?: string;
}

/**
 * Updates a user's profile fields (any role). email and role aren't here --
 * email is a login-identity change and role changes have cross-table
 * consequences, neither belongs in a generic profile edit.
 * Endpoint: PATCH /admin/users/<id>
 */
export const updateUser = async (
  userId: string,
  payload: UpdateUserPayload,
): Promise<void> => {
  await apiClient.patch(`/admin/users/${userId}`, payload);
};

/**
 * Deactivates (soft-deletes) a user account. Hard deletion isn't supported
 * by design -- reason is required and recorded to the account's status
 * history.
 * Endpoint: PATCH /admin/users/<id>/deactivate
 */
export const deactivateUser = async (userId: string, reason: string): Promise<void> => {
  await apiClient.patch(`/admin/users/${userId}/deactivate`, {reason});
};

/**
 * Reactivates a previously deactivated user account.
 * Endpoint: PATCH /admin/users/<id>/activate
 */
export const activateUser = async (userId: string): Promise<void> => {
  await apiClient.patch(`/admin/users/${userId}/activate`);
};

export interface ReferralSourceCount {
  source: string;
  count: number;
}

export interface ReferralSourceBreakdown {
  sources: ReferralSourceCount[];
  total_respondents: number;
  total_users: number;
}

/**
 * Counts of each "how did you hear about us?" onboarding answer, split
 * server-side so a multi-pick answer contributes to each of its options'
 * counts, plus a respondents-vs-total-users count for a response-rate stat.
 * Endpoint: GET /admin/users/referral-sources
 */
export const getReferralSourceBreakdown = async (
  role?: string,
): Promise<ReferralSourceBreakdown> => {
  const res = await apiClient.get<{data: ReferralSourceBreakdown}>(
    "/admin/users/referral-sources",
    {params: role ? {role} : undefined},
  );
  return res.data.data;
};

export interface PurposeCount {
  purpose: string;
  count: number;
}

export interface PurposeBreakdown {
  purposes: PurposeCount[];
  total_respondents: number;
  total_users: number;
}

/**
 * Same shape as getReferralSourceBreakdown, for the "What would you like
 * to use SmartLearnersHQ for?" onboarding answer.
 * Endpoint: GET /admin/users/purpose-breakdown
 */
export const getPurposeBreakdown = async (role?: string): Promise<PurposeBreakdown> => {
  const res = await apiClient.get<{data: PurposeBreakdown}>(
    "/admin/users/purpose-breakdown",
    {params: role ? {role} : undefined},
  );
  return res.data.data;
};

export interface OnboardingOtherResponse {
  user_id: string;
  full_name?: string | null;
  email: string;
  text: string;
  created_at: string;
}

export interface OnboardingOtherResponses {
  referral: OnboardingOtherResponse[];
  purpose: OnboardingOtherResponse[];
}

/**
 * The verbatim free text behind each "Others" pick on both onboarding
 * questions, newest first.
 * Endpoint: GET /admin/users/onboarding-other-responses
 */
export const getOnboardingOtherResponses = async (
  role?: string,
): Promise<OnboardingOtherResponses> => {
  const res = await apiClient.get<{data: OnboardingOtherResponses}>(
    "/admin/users/onboarding-other-responses",
    {params: role ? {role} : undefined},
  );
  return res.data.data;
};


export interface DeletionCheck {
  user_id: string;
  email: string;
  role: string;
  can_delete: boolean;
  /** Why not, when `can_delete` is false. */
  reasons: string[];
}

/**
 * Whether an account can be deleted for good (only a test-looking one can) and, if not, why.
 * Endpoint: GET /admin/users/<id>/deletion-check
 */
export const getDeletionCheck = async (userId: string): Promise<DeletionCheck> => {
  const res = await apiClient.get<{data: DeletionCheck}>(`/admin/users/${userId}/deletion-check`);
  return res.data.data;
};

/**
 * Deletes a test account for good. The account's own email must be typed back.
 * Endpoint: DELETE /admin/users/<id>
 */
export const deleteUser = async (userId: string, confirmEmail: string): Promise<void> => {
  await apiClient.delete(`/admin/users/${userId}`, {data: {confirm_email: confirmEmail}});
};

export interface LabelledCount {
  value: string;
  label: string;
  count: number;
}

export interface OnboardingQuestionAnswers {
  id: string;
  question: string;
  type: "text" | "single" | "multi";
  /** False when it has since been hidden or removed. */
  on_form: boolean;
  respondents: number;
  counts: LabelledCount[];
  texts: OnboardingOtherResponse[];
}

export interface OnboardingAnswers {
  roles: LabelledCount[];
  /** question id -> value -> the words to show, including choices since removed. */
  labels: Record<string, Record<string, string>>;
  questions: OnboardingQuestionAnswers[];
}

/** Endpoint: GET /admin/users/onboarding-answers */
export const getOnboardingAnswers = async (): Promise<OnboardingAnswers> =>
  (await apiClient.get<{data: OnboardingAnswers}>("/admin/users/onboarding-answers")).data.data;
