import type { Metadata } from "next";
import { Suspense } from "react";
import { GuardianRecordings } from "@/src/features/recordings/GuardianRecordings";

// A private link from an email: never indexed, and the address (with its token) is never sent on to other sites.
export const metadata: Metadata = {
  title: "A student's voice recordings",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <GuardianRecordings />
    </Suspense>
  );
}
