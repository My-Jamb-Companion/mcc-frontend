"use client";

import { useMemo } from "react";
import { FormProvider, useForm, useOnboardingForm, type OnboardingForm } from "@mcc/features";
import { Icon, LoadingCircle } from "@mcc/ui";
import { buildSteps } from "../constants/buildSteps";
import { extractDefaults } from "../constants/extract";
import { FormSteps, FormValues } from "../types/formTypes";
import {
  OnboardingProvider,
  useOnboardingContext,
} from "../context/OnboardingContext";
import { OnboardingContent } from "./OnboardingContent";
import { StepNavigation } from "./FormStepsNav";
import ProgressBar from "./progressBar";
import { PaymentRedirectModal } from "./PaymentRedirectModal";

function OnboardingInner({ steps }: { steps: FormSteps }) {
  const {
    step,
    totalSteps,
    nextStep,
    prevStep,
    handleSubmit,
    isSubmitting,
    isError,
    errorMessage,
    paidModalOpen,
    paidItemCount,
    confirmPaidEnrollment,
    closePaidModal,
  } = useOnboardingContext();

  const methods = useForm<FormValues>({
    defaultValues: extractDefaults(steps),
    mode: "onChange",
  });

  return (
    <div className="flex flex-col items-center pt-20 max-sm:pt-5">
      <div className="max-w-132.5 w-full flex flex-col gap-10">
        <div className="flex items-center relative max-sm:h-9">
          {step !== 0 && !isSubmitting && (
            <button
              type="button"
              onClick={prevStep}
              className="absolute top-0 left-0 z-10 rounded-full p-2 border-2 shadow-md border-muted/55 active:scale-95 w-fit sm:hidden"
            >
              <Icon icon="material-symbols:arrow-back-rounded" size={16} />
            </button>
          )}
          <ProgressBar
            step={isSubmitting ? totalSteps : step}
            totalSteps={totalSteps}
            className="w-full max-sm:w-[30%] max-sm:mx-auto"
          />
        </div>

        <FormProvider {...methods}>
          <form onSubmit={methods.handleSubmit(handleSubmit)}>
            <OnboardingContent step={step} steps={steps} />

            {isError && (
              <p className="text-red-500 text-sm text-center mt-4">
                {errorMessage}
              </p>
            )}

            {isSubmitting ? (
              <LoadingCircle className="mx-auto mt-8" />
            ) : (
              <StepNavigation
                step={step}
                totalSteps={totalSteps}
                currentStep={steps[step]}
                next={nextStep}
                back={prevStep}
              />
            )}
          </form>
        </FormProvider>
      </div>

      <PaymentRedirectModal
        open={paidModalOpen}
        paidItemCount={paidItemCount}
        isSubmitting={isSubmitting}
        onConfirm={confirmPaidEnrollment}
        onClose={closePaidModal}
      />
    </div>
  );
}

function Questions({ form }: { form: OnboardingForm }) {
  const steps = useMemo(() => buildSteps(form), [form]);
  return (
    <OnboardingProvider form={form} steps={steps}>
      <OnboardingInner steps={steps} />
    </OnboardingProvider>
  );
}

export default function Onboarding() {
  const { data, isError, isFetching, refetch } = useOnboardingForm();

  if (data) return <Questions form={data.form} />;
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 pt-20 text-center">
        <p>We couldn&apos;t load the questions. Check your connection and try again.</p>
        <button
          type="button" disabled={isFetching} onClick={() => refetch()}
          className="rounded-full bg-primary px-6 py-2.5 font-medium text-white disabled:opacity-60"
        >
          Try again
        </button>
      </div>
    );
  }
  return <LoadingCircle className="mx-auto mt-20" />;
}
