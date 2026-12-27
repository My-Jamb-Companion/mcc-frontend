"use client";

import { useState } from "react";
import { FormInputs, useForm } from "@mcc/features";
import { Button } from "@mcc/ui";
import { extractApiError } from "@mcc/api";
import { useSetChildPassword } from "./useChildren";

/** For a child who signs in with a username: they have no email to reset a password with, so the parent does it. */
export const SetChildPassword = ({ childId, name }: { childId: string; name: string }) => {
  const [open, setOpen] = useState(false);
  const setPassword = useSetChildPassword(childId);
  const { register, handleSubmit, formState, reset } = useForm<{ new_password: string }>();

  const close = () => {
    setOpen(false);
    reset();
  };

  return (
    <section className="rounded-xl border border-muted/20 p-4">
      <h2 className="text-sm font-medium text-muted uppercase tracking-wide">Password</h2>
      <p className="mt-1 text-sm text-muted">If {name} forgets it, set a new one here.</p>

      {setPassword.isSuccess && !open && (
        <p role="status" className="mt-2 text-sm text-emerald-600">
          Password changed. {name} can sign in with the new one.
        </p>
      )}

      {open ? (
        <form
          onSubmit={handleSubmit(({ new_password }) => setPassword.mutate(new_password, { onSuccess: close }))}
          className="mt-3 max-w-sm space-y-3"
        >
          <FormInputs
            label="New password"
            type="password"
            isPassword
            inputProps={{ autoComplete: "new-password" }}
            registration={register("new_password", {
              required: "Required",
              minLength: { value: 6, message: "At least 6 characters" },
            })}
            errors={formState.errors.new_password}
          />
          {setPassword.isError && (
            <p role="alert" className="text-sm text-red-500">
              {extractApiError(setPassword.error, "We couldn't change the password. Please try again.")}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" width="fit" loading={setPassword.isPending}>
              Save password
            </Button>
            <button type="button" onClick={close} className="text-sm text-muted hover:text-primary cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setPassword.reset();
            setOpen(true);
          }}
          className="mt-3 text-sm font-medium text-primary hover:underline cursor-pointer"
        >
          Set a new password
        </button>
      )}
    </section>
  );
};
