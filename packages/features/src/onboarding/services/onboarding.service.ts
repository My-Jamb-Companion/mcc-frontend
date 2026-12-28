import { apiClient, ApiSuccessBody } from "@mcc/api";
import { LiveOnboardingForm, OnboardingPayload, OnboardingResponseData } from "../types";

export const completeOnboardingApi = async (
  payload: OnboardingPayload
): Promise<OnboardingResponseData> => {
  const res = await apiClient.post<ApiSuccessBody<OnboardingResponseData>>(
    "/onboarding/complete",
    payload
  );
  return res.data.data;
};

export const getOnboardingFormApi = async (): Promise<LiveOnboardingForm> =>
  (await apiClient.get<ApiSuccessBody<LiveOnboardingForm>>("/onboarding/form")).data.data;
