"use client";

import { FieldError, FormInputs, UseFormRegisterReturn } from "@mcc/features";
import { ChildSignInMode, USERNAME_PATTERN, USERNAME_RULE } from "./childSignIn";

const CHOICES: { value: ChildSignInMode; title: string; detail: string }[] = [
  { value: "username", title: "A username", detail: "No email needed. Anything for your child comes to you." },
  { value: "email", title: "Their own email", detail: "Your child gets their own messages there." },
];

interface Props {
  mode: ChildSignInMode;
  onModeChange: (mode: ChildSignInMode) => void;
  registerUsername: (rules: object) => UseFormRegisterReturn;
  registerEmail: (rules: object) => UseFormRegisterReturn;
  usernameError?: FieldError;
  emailError?: FieldError;
  /** The parent's own address, which the child's cannot be. */
  parentEmail?: () => string | undefined;
}

export const ChildSignInFields = ({
  mode,
  onModeChange,
  registerUsername,
  registerEmail,
  usernameError,
  emailError,
  parentEmail,
}: Props) => (
  <div className="space-y-3">
    <fieldset>
      <legend className="text-sm mb-2">How will your child sign in?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {CHOICES.map((choice) => (
          <label
            key={choice.value}
            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${
              mode === choice.value ? "border-primary" : "border-muted/20"
            }`}
          >
            <input
              type="radio"
              name="child-sign-in"
              className="mt-1 accent-primary"
              checked={mode === choice.value}
              onChange={() => onModeChange(choice.value)}
            />
            <span>
              <span className="block font-medium">{choice.title}</span>
              <span className="block text-xs text-muted">{choice.detail}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>

    {mode === "username" ? (
      <div key="username">
        <FormInputs
          label="Child's username"
          placeholder="e.g. tolu.a"
          inputProps={{ autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "off" }}
          registration={registerUsername({
            required: "Required",
            validate: (v: string) => USERNAME_PATTERN.test(v.trim()) || USERNAME_RULE,
          })}
          errors={usernameError}
        />
        <p className="mt-1 text-xs text-muted">Pick something that isn&apos;t your child&apos;s full name.</p>
      </div>
    ) : (
      <div key="email">
        <FormInputs
          label="Child's email"
          type="email"
          registration={registerEmail({
            required: "Required",
            validate: (v: string) =>
              v.trim().toLowerCase() !== parentEmail?.()?.trim().toLowerCase() || "Must be different from your email",
          })}
          errors={emailError}
        />
      </div>
    )}
  </div>
);
