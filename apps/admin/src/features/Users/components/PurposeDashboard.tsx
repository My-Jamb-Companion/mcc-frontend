"use client";

import TagBreakdownChart from "./TagBreakdownChart";
import OtherResponsesList from "./OtherResponsesList";
import {usePurposeBreakdown, useOnboardingAnswers, useOnboardingOtherResponses} from "../hooks/useUsers";

// Short names for the original choices. Choices the super admin adds are named by the server.
const PURPOSE_LABELS: Record<string, string> = {
  brainy: "Study with Brainy",
  skill: "Learn a skill",
  exam: "Prepare for an exam",
  other: "Other",
};

export default function PurposeDashboard() {
  const {purposes, totalRespondents, totalUsers, isLoading} = usePurposeBreakdown();
  const {purpose, isLoading: otherLoading} = useOnboardingOtherResponses();
  const {data: answers} = useOnboardingAnswers();
  const labelFor = (value: string) => PURPOSE_LABELS[value] ?? answers?.labels.purpose?.[value] ?? value;

  return (
    <div className="flex flex-col gap-6">
      <TagBreakdownChart
        title="What would you like to use SmartLearnersHQ for?"
        items={purposes.map((p) => ({key: p.purpose, count: p.count}))}
        labelFor={labelFor}
        totalRespondents={totalRespondents}
        totalUsers={totalUsers}
        isLoading={isLoading}
        emptyMessage="No onboarding answers yet -- this fills in as students complete onboarding."
      />
      <OtherResponsesList title="Other responses" items={purpose} isLoading={otherLoading} />
    </div>
  );
}
