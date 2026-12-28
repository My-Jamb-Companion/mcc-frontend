import { useQuery } from "@tanstack/react-query";
import { getOnboardingFormApi } from "../services/onboarding.service";

/** The questions to ask. Fetched once: they must not change under someone who is answering. */
export const useOnboardingForm = () =>
  useQuery({
    queryKey: ["onboarding", "form"],
    queryFn: getOnboardingFormApi,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
