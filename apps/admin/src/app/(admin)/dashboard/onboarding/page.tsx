"use client";

import {useMyAccess} from "@/src/features/admin-access/hooks/useAdminAccess";
import OnboardingFormEditor from "@/src/features/onboarding-form/components/OnboardingFormEditor";

export default function OnboardingFormPage() {
  const {data: access} = useMyAccess();
  // The server refuses everyone else; this only says so plainly.
  if (access && !access.is_super) return <p className="text-sm">Only a super admin can edit the onboarding form.</p>;
  return <OnboardingFormEditor />;
}
