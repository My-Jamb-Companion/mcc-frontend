import {Suspense} from "react";
import Teachers from "@/src/features/Teachers/components/Teachers";

export default function page() {
  // Teachers reads the address (a shared link names the teacher to open), which needs a Suspense boundary.
  return (
    <Suspense>
      <Teachers />
    </Suspense>
  );
}
