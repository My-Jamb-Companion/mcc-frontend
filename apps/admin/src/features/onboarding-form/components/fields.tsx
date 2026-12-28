"use client";

import type {OnboardingChoice, OnboardingQuestion} from "@mcc/features";
import {Icon} from "@mcc/ui";
import {isBuiltin, isNewChoice, move, newChoice, TYPE_LABELS} from "../helper/edit";

export const inputClass = "w-full rounded-lg border border-muted/30 bg-transparent px-3 py-2 text-sm outline-none focus:border-violet-400";
const iconButton = "rounded-md p-1.5 text-muted hover:bg-hint/20 disabled:opacity-30 disabled:hover:bg-transparent";

export function TextField({label, value, onChange, maxLength = 160}: {label: string; value: string; onChange: (v: string) => void; maxLength?: number}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
      {label}
      <input value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className={`${inputClass} font-normal text-foreground`} />
    </label>
  );
}

function Order({what, index, count, onMove}: {what: string; index: number; count: number; onMove: (by: -1 | 1) => void}) {
  return (
    <>
      <button type="button" aria-label={`Move ${what} up`} disabled={index === 0} onClick={() => onMove(-1)} className={iconButton}>
        <Icon icon="ri:arrow-up-line" size={16} />
      </button>
      <button type="button" aria-label={`Move ${what} down`} disabled={index === count - 1} onClick={() => onMove(1)} className={iconButton}>
        <Icon icon="ri:arrow-down-line" size={16} />
      </button>
    </>
  );
}

/** A question's answer choices: rename, reorder, remove, add. `typedOther` offers the "Other" choice with a text box. */
export function ChoiceList({
  name,
  options,
  onChange,
  typedOther = false,
}: {
  name: string;
  options: OnboardingChoice[];
  onChange: (options: OnboardingChoice[]) => void;
  typedOther?: boolean;
}) {
  const hasOther = options.some((o) => o.value === "other");
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-muted">Choices</span>
      <ul className="flex flex-col gap-1.5">
        {options.map((option, i) => (
          <li key={option.value} className="flex items-center gap-1">
            <input
              aria-label={`${name}, choice ${i + 1}`}
              value={option.label}
              maxLength={80}
              placeholder={isNewChoice(option) ? "New choice" : ""}
              onChange={(e) => onChange(options.map((o, at) => (at === i ? {...o, label: e.target.value} : o)))}
              className={inputClass}
            />
            {typedOther && option.value === "other" && <span className="shrink-0 text-xs text-muted">opens a text box</span>}
            <Order what={option.label || "choice"} index={i} count={options.length} onMove={(by) => onChange(move(options, i, by))} />
            <button
              type="button"
              aria-label={`Remove ${option.label || "choice"}`}
              onClick={() => onChange(options.filter((_, at) => at !== i))}
              className={iconButton}
            >
              <Icon icon="ri:close-line" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          disabled={options.length >= 30}
          // A typed "Other" stays at the end.
          onClick={() => onChange(hasOther && typedOther ? [...options.filter((o) => o.value !== "other"), newChoice(), ...options.filter((o) => o.value === "other")] : [...options, newChoice()])}
          className="text-sm font-medium text-violet-600 hover:underline disabled:opacity-40"
        >
          + Add choice
        </button>
        {typedOther && !hasOther && (
          <button
            type="button"
            onClick={() => onChange([...options, {value: "other", label: "Others (Tell us more)", icon: "line-md:cloud-filled"}])}
            className="text-sm font-medium text-violet-600 hover:underline"
          >
            + Add “Other” with a text box
          </button>
        )}
      </div>
    </div>
  );
}

/** One question: a built-in screen (wording, choices, order) or one the admin added. */
export function QuestionCard({
  question,
  index,
  count,
  onScreen,
  onChange,
  onMove,
  onRemove,
}: {
  question: OnboardingQuestion;
  index: number;
  count: number;
  /** On a screen of its own, rather than a box or drop-down on the first screen. */
  onScreen: boolean;
  onChange: (q: OnboardingQuestion) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const builtin = isBuiltin(question.id);
  const name = question.label.trim() || "new question";
  return (
    <section aria-label={name} className={`flex flex-col gap-3 rounded-xl border border-muted/20 p-4 ${question.hidden ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-hint/20 px-2.5 py-0.5 text-xs font-medium">{TYPE_LABELS[question.type]}</span>
        {builtin && <span className="text-xs text-muted">Always asked</span>}
        {question.hidden && <span className="text-xs font-medium text-amber-600">Hidden from learners</span>}
        <span className="ml-auto flex items-center">
          <Order what={name} index={index} count={count} onMove={onMove} />
          {!builtin && (
            <>
              <button
                type="button"
                aria-label={`${question.hidden ? "Show" : "Hide"} ${name}`}
                onClick={() => onChange({...question, hidden: !question.hidden})}
                className={iconButton}
              >
                <Icon icon={question.hidden ? "ri:eye-off-line" : "ri:eye-line"} size={16} />
              </button>
              <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className={iconButton}>
                <Icon icon="ri:delete-bin-line" size={16} />
              </button>
            </>
          )}
        </span>
      </div>

      <TextField label="Question" value={question.label} onChange={(label) => onChange({...question, label})} />

      {question.type !== "text" && (
        <ChoiceList name={name} options={question.options} typedOther={onScreen} onChange={(options) => onChange({...question, options})} />
      )}

      {!builtin && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={question.required} onChange={(e) => onChange({...question, required: e.target.checked})} />
          Learners must answer
        </label>
      )}
    </section>
  );
}
