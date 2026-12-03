"use client";

import {TeacherDirectory} from "@mcc/features";

/** Students choose their own teacher for live sessions. */
export default function Teachers() {
  return (
    <div className="px-4 py-6 sm:px-6">
      <TeacherDirectory />
    </div>
  );
}
