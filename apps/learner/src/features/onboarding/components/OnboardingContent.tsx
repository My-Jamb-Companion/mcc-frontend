import {useFormContext} from "@mcc/features";
import {FormSteps} from "../types/formTypes";
import OnboardingForm from "./OnboardingForm";

export function OnboardingContent({step, steps}: {step: number; steps: FormSteps}) {
  const {watch} = useFormContext();
  const name = watch("nickname");
  const currentStep = steps[step];

  return (
    <div className="flex flex-col gap-10">
      <div className="text-center">
        <p className="text-xl font-bold max-sm:*:text-lg">
          {currentStep?.inputType === "mixed" ? (
            <>
              Hey {name ? <span className="capitalize">{name}</span> : "there"}! {currentStep.title}
            </>
          ) : (
            currentStep?.question
          )}
        </p>
        <p className="text-sm text-muted">Help us customize SmartLearnersHQ for you</p>
      </div>

      <OnboardingForm step={step} data={steps} />
    </div>
  );
}
