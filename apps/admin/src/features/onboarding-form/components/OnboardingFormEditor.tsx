"use client";

import {useEffect, useState, type ReactNode} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import type {OnboardingForm, OnboardingQuestion, OnboardingQuestionType} from "@mcc/features";
import {ConfirmModal, showError, showSuccess} from "@mcc/ui";
import {getApiErrorMessage} from "@/src/features/qa-testers/services/qaTesters.service";
import {move, newQuestion, problems, toPublish, TYPE_LABELS} from "../helper/edit";
import {AdminOnboardingForm, getAdminOnboardingForm, publishOnboardingForm} from "../services/onboardingForm.service";
import {ChoiceList, QuestionCard, TextField} from "./fields";

const KEY = ["admin-onboarding-form"];

/** The super admin's editor for the questions new learners are asked. */
export default function OnboardingFormEditor() {
  const {data, isError, error, refetch} = useQuery({
    queryKey: KEY,
    queryFn: getAdminOnboardingForm,
    refetchOnWindowFocus: false,
  });

  if (isError && !data) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-sm">{getApiErrorMessage(error, "Couldn't load the onboarding form.")}</p>
        <button type="button" onClick={() => refetch()} className="rounded-lg border border-muted/30 px-4 py-2 text-sm font-medium">
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <p className="py-10 text-center text-sm text-muted">Loading the form…</p>;
  // A new version (ours, or one loaded again) starts a fresh draft.
  return <Editor key={data.version} saved={data} />;
}

function Card({title, note, children}: {title: string; note?: string; children: ReactNode}) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-2xl border border-muted/20 p-5">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function AddQuestion({types, onAdd, disabled}: {types: OnboardingQuestionType[]; onAdd: (type: OnboardingQuestionType) => void; disabled: boolean}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">Add a question:</span>
      {types.map((type) => (
        <button
          key={type}
          type="button"
          disabled={disabled}
          onClick={() => onAdd(type)}
          className="rounded-full border border-violet-300 px-3 py-1 text-sm font-medium text-violet-600 hover:bg-violet-50 disabled:opacity-40"
        >
          {TYPE_LABELS[type]}
        </button>
      ))}
    </div>
  );
}

function Editor({saved}: {saved: AdminOnboardingForm}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<OnboardingForm>(saved.form);
  const [asking, setAsking] = useState<"publish" | "discard" | "original" | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved.form);
  const wrong = dirty ? problems(form) : [];
  const full = [...form.first_screen_questions, ...form.screens].filter((q) => q.id.startsWith("q_")).length >= 20;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const publish = useMutation({
    mutationFn: () => publishOnboardingForm(saved.version, toPublish(form)),
    onSuccess: (next) => {
      queryClient.setQueryData(KEY, next);
      queryClient.invalidateQueries({queryKey: ["admin-users", "onboarding-answers"]});
      showSuccess("Published. New learners see these questions from now on.");
    },
    onError: (e) => showError(getApiErrorMessage(e, "Couldn't publish the form. Your changes are still here.")),
  });

  const update = (part: Partial<OnboardingForm>) => setForm((current) => ({...current, ...part}));

  const list = (key: "first_screen_questions" | "screens", onScreen: boolean) =>
    form[key].map((question, i) => (
      <QuestionCard
        key={question.id}
        question={question}
        index={i}
        count={form[key].length}
        onScreen={onScreen}
        onChange={(q: OnboardingQuestion) => update({[key]: form[key].map((old) => (old.id === q.id ? q : old))})}
        onMove={(by) => update({[key]: move(form[key], i, by)})}
        onRemove={() => update({[key]: form[key].filter((old) => old.id !== question.id)})}
      />
    ));

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Onboarding form</h1>
        <p className="mt-1 text-sm text-muted">
          The questions a new learner answers after signing up. Nothing changes for learners until you publish, and
          answers already given are kept. Many learners are children, so don&apos;t ask for sensitive details such as
          health, religion or home address.
        </p>
        {saved.updated_at && (
          <p className="mt-1 text-xs text-muted">
            Last published {new Date(saved.updated_at).toLocaleString()}
            {saved.updated_by ? ` by ${saved.updated_by}` : ""}.
          </p>
        )}
      </div>

      <Card title="First screen">
        <TextField label="Heading, after “Hey (name)!”" value={form.title} onChange={(title) => update({title})} />
        <TextField label="Nickname question" value={form.nickname.label} onChange={(label) => update({nickname: {...form.nickname, label}})} />
        <TextField
          label="Example shown in the nickname box"
          maxLength={80}
          value={form.nickname.placeholder}
          onChange={(placeholder) => update({nickname: {...form.nickname, placeholder}})}
        />
        <div className="flex flex-col gap-3 rounded-xl border border-muted/20 p-4">
          <TextField label="“Who are you” question" value={form.role.label} onChange={(label) => update({role: {...form.role, label}})} />
          <ChoiceList name="Who are you" options={form.role.options} onChange={(options) => update({role: {...form.role, options}})} />
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-muted/20 p-4">
          <TextField label="Language question" value={form.language.label} onChange={(label) => update({language: {...form.language, label}})} />
          <ChoiceList name="Language" options={form.language.options} onChange={(options) => update({language: {...form.language, options}})} />
        </div>
        <TextField label="Date of birth question" value={form.date_of_birth.label} onChange={(label) => update({date_of_birth: {label}})} />
        <TextField label="Parent's email question (under 18s only)" value={form.guardian_email.label} onChange={(label) => update({guardian_email: {label}})} />
        {list("first_screen_questions", false)}
        <AddQuestion types={["text", "single"]} disabled={full} onAdd={(type) => update({first_screen_questions: [...form.first_screen_questions, newQuestion(type)]})} />
      </Card>

      <Card title="Following screens" note="One question to a screen, in this order.">
        {list("screens", true)}
        <AddQuestion types={["single", "multi", "text"]} disabled={full} onAdd={(type) => update({screens: [...form.screens, newQuestion(type)]})} />
      </Card>

      <Card title="Last screen" note="Learners pick a free course or program here.">
        <TextField label="Heading" value={form.courses.label} onChange={(label) => update({courses: {label}})} />
      </Card>

      <div className="sticky -bottom-4.5 -mb-4.5 flex flex-col gap-2 border-t border-muted/20 bg-white py-3">
        {wrong.length > 0 && (
          <ul role="alert" className="text-sm text-red-600">
            {[...new Set(wrong)].map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!dirty || wrong.length > 0 || publish.isPending}
            onClick={() => setAsking("publish")}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-40"
          >
            {publish.isPending ? "Publishing…" : "Save and publish"}
          </button>
          <button type="button" disabled={!dirty || publish.isPending} onClick={() => setAsking("discard")} className="rounded-lg border border-muted/30 px-4 py-2 text-sm font-medium disabled:opacity-40">
            Discard changes
          </button>
          <button type="button" disabled={publish.isPending} onClick={() => setAsking("original")} className="ml-auto text-sm font-medium text-muted hover:underline">
            Load the original questions
          </button>
        </div>
      </div>

      <ConfirmModal
        open={asking === "publish"}
        title="Publish these questions?"
        message="Learners who sign up from now on are asked these."
        confirmText="Publish"
        cancelText="Keep editing"
        onConfirm={() => {
          setAsking(null);
          publish.mutate();
        }}
        onCancel={() => setAsking(null)}
      />
      <ConfirmModal
        open={asking === "discard"}
        variant="danger"
        title="Discard your changes?"
        message="The form goes back to what is published now."
        confirmText="Discard"
        cancelText="Keep editing"
        onConfirm={() => {
          setForm(saved.form);
          setAsking(null);
        }}
        onCancel={() => setAsking(null)}
      />
      <ConfirmModal
        open={asking === "original"}
        variant="warning"
        title="Load the original questions?"
        message="This replaces what is in the editor, including questions you added. Learners see no change until you publish."
        confirmText="Load them"
        cancelText="Keep editing"
        onConfirm={() => {
          setForm(saved.default_form);
          setAsking(null);
        }}
        onCancel={() => setAsking(null)}
      />
    </div>
  );
}
