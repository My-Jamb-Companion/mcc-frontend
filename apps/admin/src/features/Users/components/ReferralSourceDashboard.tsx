"use client";

import TagBreakdownChart from "./TagBreakdownChart";
import OtherResponsesList from "./OtherResponsesList";
import {useReferralSources, useOnboardingAnswers, useOnboardingOtherResponses} from "../hooks/useUsers";

// Short names for the original choices. Choices the super admin adds are
// named by the server. "infuencer" is a long-standing typo in the stored value.
const SOURCE_LABELS: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  "google search": "Google Search",
  chatgpt: "ChatGPT",
  advertisement: "Advertisement",
  infuencer: "Influencer or Creator",
  friend: "Friend or Colleague",
  other: "Other",
};

export default function ReferralSourceDashboard() {
  const {sources, totalRespondents, totalUsers, isLoading} = useReferralSources();
  const {referral, isLoading: otherLoading} = useOnboardingOtherResponses();
  const {data: answers} = useOnboardingAnswers();
  const labelFor = (source: string) => SOURCE_LABELS[source] ?? answers?.labels.referral?.[source] ?? source;

  return (
    <div className="flex flex-col gap-6">
      <TagBreakdownChart
        title="How did you hear about us?"
        items={sources.map((s) => ({key: s.source, count: s.count}))}
        labelFor={labelFor}
        totalRespondents={totalRespondents}
        totalUsers={totalUsers}
        isLoading={isLoading}
        emptyMessage="No onboarding answers yet -- this fills in as students complete onboarding."
      />
      <OtherResponsesList title="Other responses" items={referral} isLoading={otherLoading} />
    </div>
  );
}
