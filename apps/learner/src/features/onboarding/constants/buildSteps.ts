import type {OnboardingAnswer, OnboardingChoice, OnboardingForm, OnboardingQuestion} from "@mcc/features";
import type {Field, FormStep, FormSteps, FormValues} from "../types/formTypes";

/** The two questions with places of their own in the answers. Their field ids are their question ids. */
const BUILTIN = ["referral", "purpose"];

const REQUIRED = {required: "This field is required"};

const choices = (options: OnboardingChoice[]) => options.map((o) => ({value: o.value, label: o.label, icon: o.icon ?? undefined}));

const labelOf = (question: OnboardingQuestion) => (question.required ? question.label : `${question.label} (optional)`);

const hasOther = (question: OnboardingQuestion) => question.options.some((o) => o.value === "other");

const otherFieldOf = (question: OnboardingQuestion) =>
  BUILTIN.includes(question.id) ? `${question.id}Other` : `${question.id}_other`;

/** A question the admin put on the first screen: a text box or a drop-down. */
function firstScreenField(question: OnboardingQuestion): Field {
  const common = {id: question.id, question: labelOf(question), validation: question.required ? REQUIRED : {}};
  return question.type === "text"
    ? {...common, inputType: "text"}
    : {...common, inputType: "select", options: choices(question.options), placeholder: "Choose one"};
}

function screen(question: OnboardingQuestion): FormStep {
  if (question.type === "text") {
    return {
      id: question.id, inputType: "long-text", fieldId: question.id, question: labelOf(question),
      validation: question.required ? REQUIRED : {},
    };
  }
  return {
    id: question.id,
    inputType: "tile-multi",
    fieldId: question.id,
    otherFieldId: hasOther(question) ? otherFieldOf(question) : undefined,
    question: labelOf(question),
    options: choices(question.options),
    single: question.type === "single",
    optional: !question.required,
    validation: question.required ? {required: "Please select at least one"} : {},
  };
}

/** The screens a learner goes through, from the published form. */
export function buildSteps(form: OnboardingForm): FormSteps {
  const languages = choices(form.language.options);
  return [
    {
      id: "about",
      title: form.title,
      inputType: "mixed",
      fields: [
        {
          id: "nickname", inputType: "text", question: form.nickname.label,
          placeholder: form.nickname.placeholder, validation: REQUIRED,
        },
        {
          id: "language", inputType: "select", question: form.language.label, options: languages,
          default: languages.some((o) => o.value === "en-gb") ? "en-gb" : languages[0]?.value, validation: {},
        },
        // Nothing is chosen for them: a child should not be saved as whatever happens to be first.
        {
          id: "role", inputType: "select", question: form.role.label, options: choices(form.role.options),
          placeholder: "Choose one", validation: REQUIRED,
        },
        {
          id: "dateOfBirth", inputType: "date-of-birth", question: form.date_of_birth.label,
          validation: {required: "Please enter your date of birth"},
        },
        {id: "guardianEmail", inputType: "guardian-email", question: form.guardian_email.label, validation: {}},
        ...form.first_screen_questions.map(firstScreenField),
      ],
    },
    ...form.screens.map(screen),
    {
      id: "courses", inputType: "course-select", fieldId: "selectedItems", question: form.courses.label,
      validation: {required: "Select at least one free item to continue"},
    },
  ];
}

/** The answers to the added questions, as the API takes them. */
export function collectAnswers(form: OnboardingForm, data: FormValues): Record<string, OnboardingAnswer> {
  const values = data as unknown as Record<string, string | string[] | undefined>;
  const added = [...form.first_screen_questions, ...form.screens].filter((q) => !BUILTIN.includes(q.id));
  return Object.fromEntries(
    added.map((question) => {
      const raw = values[question.id];
      if (question.type === "text") return [question.id, {values: [], text: String(raw ?? "").trim()}];
      const picked = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const other = picked.includes("other") ? String(values[otherFieldOf(question)] ?? "").trim() : "";
      return [question.id, {values: picked, ...(other ? {text: other} : {})}];
    }),
  );
}
