import {apiClient} from "@mcc/api";
import type {OnboardingForm} from "@mcc/features";

export interface AdminOnboardingForm {
  version: number;
  form: OnboardingForm;
  /** The original questions, to start over from. */
  default_form: OnboardingForm;
  updated_at: string | null;
  updated_by: string | null;
}

/** Endpoint: GET /admin/onboarding-form (super admins only). */
export const getAdminOnboardingForm = async (): Promise<AdminOnboardingForm> =>
  (await apiClient.get<{data: AdminOnboardingForm}>("/admin/onboarding-form")).data.data;

/** Endpoint: PUT /admin/onboarding-form. 409 when someone else published since `baseVersion`. */
export const publishOnboardingForm = async (baseVersion: number, form: OnboardingForm): Promise<AdminOnboardingForm> =>
  (await apiClient.put<{data: AdminOnboardingForm}>("/admin/onboarding-form", {base_version: baseVersion, form})).data.data;
