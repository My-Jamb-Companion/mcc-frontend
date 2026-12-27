"use client";

import { useState } from "react";
import { Controller, FormInputs, useForm } from "@mcc/features";
import { Button, LegalLink, TurnstileWidget } from "@mcc/ui";
import { extractApiError } from "@mcc/api";
import { useSignupParentAndChild } from "./useSignupParentAndChild";
import { ParentChildSignupInput } from "./signup.service";
import { ChildSignInFields } from "../children/ChildSignInFields";
import { ChildSignInMode, withSignIn } from "../children/childSignIn";

const RELATIONSHIPS = [
  { label: "Parent", value: "parent" },
  { label: "Guardian", value: "guardian" },
  { label: "Other", value: "other" },
];

export const SignUpForm = () => {
  const signup = useSignupParentAndChild();
  const [submitted, setSubmitted] = useState<{ parentEmail: string; childUsername?: string } | null>(null);
  const [mode, setMode] = useState<ChildSignInMode>("username");
  const { register, control, handleSubmit, formState, getValues } = useForm<ParentChildSignupInput>({
    defaultValues: { relationship: "parent", guardian_consent: false },
  });

  // The "are you a person?" check. Without a site key (not set up yet) the form works as before.
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  const onSubmit = (values: ParentChildSignupInput) => {
    const data = withSignIn(values, mode);
    signup.mutate({ ...data, captcha_token: captchaToken }, {
      onSuccess: () => setSubmitted({ parentEmail: data.parent_email, childUsername: data.child_username }),
      // A token works once, so after a failed attempt the check runs again.
      onError: () => setCaptchaReset((n) => n + 1),
    });
  };

  if (submitted) {
    return (
      <div className="text-center space-y-2">
        <h4 className="text-lg font-semibold">Check your email</h4>
        <p className="text-sm text-muted">
          We sent a verification link to <strong>{submitted.parentEmail}</strong>. Click it to
          activate your account
          {submitted.childUsername ? (
            <>
              . Then your child can sign in to the student app with the username{" "}
              <strong>{submitted.childUsername}</strong> and the password you set.
            </>
          ) : (
            " — your child can log in right away with the password you set."
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="mb-2">
        <h4 className="text-xl font-semibold">Create a parent account</h4>
        <p className="text-muted text-sm">One form sets up both your account and your child&apos;s.</p>
      </div>

      <p className="text-xs font-medium text-muted uppercase tracking-wide">Your details</p>
      <FormInputs
        label="Your full name"
        registration={register("parent_full_name")}
        errors={formState.errors.parent_full_name}
      />
      <FormInputs
        label="Your email"
        type="email"
        registration={register("parent_email", { required: "Required" })}
        errors={formState.errors.parent_email}
      />
      <FormInputs
        label="Your password"
        type="password"
        isPassword
        registration={register("parent_password", {
          required: "Required",
          minLength: { value: 6, message: "At least 6 characters" },
        })}
        errors={formState.errors.parent_password}
      />
      <Controller
        name="relationship"
        control={control}
        render={({ field }) => (
          <FormInputs
            label="Relationship to child"
            type="select"
            options={RELATIONSHIPS}
            value={field.value}
            onChange={field.onChange}
            errors={formState.errors.relationship}
          />
        )}
      />

      <p className="text-xs font-medium text-muted uppercase tracking-wide pt-2">Child&apos;s details</p>
      <FormInputs
        label="Child's full name"
        registration={register("child_full_name")}
        errors={formState.errors.child_full_name}
      />
      <ChildSignInFields
        mode={mode}
        onModeChange={setMode}
        registerUsername={(rules) => register("child_username", rules)}
        registerEmail={(rules) => register("child_email", rules)}
        usernameError={formState.errors.child_username}
        emailError={formState.errors.child_email}
        parentEmail={() => getValues("parent_email")}
      />
      <FormInputs
        label="Set a password for your child"
        type="password"
        isPassword
        registration={register("child_password", {
          required: "Required",
          minLength: { value: 6, message: "At least 6 characters" },
        })}
        errors={formState.errors.child_password}
      />
      <FormInputs
        label="Child's date of birth"
        type="text"
        inputProps={{ type: "date", max: new Date().toISOString().slice(0, 10) }}
        registration={register("child_date_of_birth", { required: "Required" })}
        errors={formState.errors.child_date_of_birth}
      />

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1 accent-primary"
          {...register("guardian_consent", { validate: (v) => v === true || "You need to give your consent to continue" })}
        />
        <span>
          I am this child&apos;s parent or legal guardian. I consent to them using SmartLearnersHQ and to their
          information being used as described in the{" "}
          <LegalLink doc="privacy">Privacy Policy</LegalLink>.
        </span>
      </label>
      {formState.errors.guardian_consent && (
        <p role="alert" className="text-xs text-red-500">{formState.errors.guardian_consent.message}</p>
      )}

      <TurnstileWidget siteKey={siteKey} onToken={setCaptchaToken} resetSignal={captchaReset} />

      {signup.isError && (
        <p className="text-red-500 text-sm text-center">
          {extractApiError(signup.error, "Something went wrong. Please try again.")}
        </p>
      )}

      <p className="text-center text-xs text-muted">
        By creating these accounts you accept the{" "}
        <LegalLink doc="terms">Terms of Use</LegalLink> and{" "}
        <LegalLink doc="privacy">Privacy Policy</LegalLink>, for you and your child.
      </p>

      <Button type="submit" width="full" loading={signup.isPending} disabled={!!siteKey && !captchaToken}>
        Create accounts
      </Button>
    </form>
  );
};
