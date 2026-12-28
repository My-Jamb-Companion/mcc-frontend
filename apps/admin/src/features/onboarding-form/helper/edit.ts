import type {OnboardingChoice, OnboardingForm, OnboardingQuestion, OnboardingQuestionType} from "@mcc/features";

/** The two questions every form has. They can be reworded and moved, not hidden or removed. */
export const isBuiltin = (id: string) => id === "referral" || id === "purpose";

export const TYPE_LABELS: Record<OnboardingQuestionType, string> = {
  text: "Typed answer",
  single: "Pick one",
  multi: "Pick several",
};

const random = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0");

/** A choice not yet published. It gets its stored value, made from its words, when the form is published. */
export const newChoice = (): OnboardingChoice => ({value: `new:${random()}`, label: ""});
export const isNewChoice = (choice: OnboardingChoice) => choice.value.startsWith("new:");

export const newQuestion = (type: OnboardingQuestionType): OnboardingQuestion => ({
  id: `q_${random()}`,
  type,
  label: "",
  options: type === "text" ? [] : [newChoice(), newChoice()],
  required: true,
  hidden: false,
});

export function move<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

const slug = (label: string) =>
  label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");

/** Gives each new choice a value of its own. Published choices keep theirs, so earlier answers still count. */
function settle(options: OnboardingChoice[]): OnboardingChoice[] {
  const taken = new Set(options.filter((o) => !isNewChoice(o)).map((o) => o.value));
  return options.map((option) => {
    if (!isNewChoice(option)) return option;
    const base = slug(option.label) || `choice-${random().slice(0, 6)}`;
    let value = base;
    for (let n = 2; taken.has(value); n++) value = `${base}-${n}`;
    taken.add(value);
    return {...option, value};
  });
}

const settleQuestion = (q: OnboardingQuestion) => ({...q, options: settle(q.options)});

export const toPublish = (form: OnboardingForm): OnboardingForm => ({
  ...form,
  language: {...form.language, options: settle(form.language.options)},
  role: {...form.role, options: settle(form.role.options)},
  first_screen_questions: form.first_screen_questions.map(settleQuestion),
  screens: form.screens.map(settleQuestion),
});

/** What stops the form being published, in words for the admin. */
export function problems(form: OnboardingForm): string[] {
  const found: string[] = [];
  const need = (text: string, what: string) => {
    if (!text.trim()) found.push(`${what} is empty.`);
  };
  const choices = (options: OnboardingChoice[], what: string, least: number) => {
    if (options.length < least) found.push(`${what} needs at least ${least === 1 ? "one choice" : "two choices"}.`);
    if (options.some((o) => !o.label.trim())) found.push(`${what} has an empty choice.`);
    const labels = options.map((o) => o.label.trim().toLowerCase()).filter(Boolean);
    if (new Set(labels).size !== labels.length) found.push(`${what} has the same choice twice.`);
  };

  need(form.title, "The first screen's heading");
  need(form.nickname.label, "The nickname question");
  need(form.language.label, "The language question");
  choices(form.language.options, "The language question", 1);
  need(form.role.label, "The “who are you” question");
  choices(form.role.options, "The “who are you” question", 1);
  need(form.date_of_birth.label, "The date of birth question");
  need(form.guardian_email.label, "The parent's email question");
  need(form.courses.label, "The course picker's heading");
  for (const question of [...form.first_screen_questions, ...form.screens]) {
    need(question.label, "A question");
    if (question.type !== "text") choices(question.options, `“${question.label.trim() || "A question"}”`, 2);
  }
  return found;
}
