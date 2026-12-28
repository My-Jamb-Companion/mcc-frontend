import {useFormContext} from "@mcc/features";
import {TextStep} from "../types/formTypes";

export function TextStepRenderer({step}: {step: TextStep}) {
  const {register} = useFormContext();
  return (
    <textarea
      aria-label={step.question}
      rows={4}
      maxLength={1000}
      placeholder="Type your answer"
      {...register(step.fieldId, step.validation)}
      className="w-full rounded-xl border border-hint/40 px-5 py-3.5 text-sm shadow-md outline-none focus:border-primary/50 dark:border-hint dark:shadow-hint"
    />
  );
}
