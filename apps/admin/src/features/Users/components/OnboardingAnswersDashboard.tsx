"use client";

import TagBreakdownChart from "./TagBreakdownChart";
import OtherResponsesList from "./OtherResponsesList";
import {useOnboardingAnswers} from "../hooks/useUsers";
import type {LabelledCount} from "../services/users.service";

function Counts({title, counts, respondents}: {title: string; counts: LabelledCount[]; respondents: number}) {
  return (
    <TagBreakdownChart
      title={title}
      items={counts.map((c) => ({key: c.value, count: c.count}))}
      labelFor={(value) => counts.find((c) => c.value === value)?.label ?? value}
      totalRespondents={respondents}
      isLoading={false}
      emptyMessage="No answers yet."
    />
  );
}

/** Who learners say they are, and what they answered to the questions the super admin added. */
export default function OnboardingAnswersDashboard() {
  const {data} = useOnboardingAnswers();
  if (!data) return null;

  return (
    <div className="flex flex-col gap-6">
      <Counts title="Who learners say they are" counts={data.roles} respondents={data.roles.reduce((sum, r) => sum + r.count, 0)} />
      {data.questions.map((q) => {
        const title = q.on_form ? q.question : `${q.question} (no longer asked)`;
        return (
          <div key={q.id} className="flex flex-col gap-3">
            {q.type !== "text" && <Counts title={title} counts={q.counts} respondents={q.respondents} />}
            {(q.type === "text" || q.texts.length > 0) && (
              <OtherResponsesList
                title={q.type === "text" ? title : `${title}: typed answers`}
                items={q.texts}
                isLoading={false}
                emptyMessage="No answers yet."
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
