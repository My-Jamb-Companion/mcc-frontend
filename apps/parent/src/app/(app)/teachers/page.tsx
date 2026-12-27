"use client";

import Link from "next/link";
import {Suspense, useState} from "react";
import {useSearchParams} from "next/navigation";
import {TeacherDirectory} from "@mcc/features";
import {useChildren} from "@/src/features/children/useChildren";
import {childName} from "@/src/features/children/childSignIn";

export default function TeachersPage() {
  return (
    <Suspense fallback={null}>
      <Teachers />
    </Suspense>
  );
}

/** Parents browse teachers and choose one for a child. With one child it is picked for them. */
function Teachers() {
  const params = useSearchParams();
  const {data: children, isLoading} = useChildren();
  const [picked, setChildId] = useState(params.get("child") ?? "");
  // With only one child there is nothing to pick.
  const childId = picked || (children?.length === 1 ? children[0].child_id : "");

  const child = children?.find((c) => c.child_id === childId);
  const selectedName = child ? childName(child) : undefined;

  const chooser = isLoading ? null : !children?.length ? (
    <p className="rounded-2xl border border-dashed border-muted/30 p-4 text-sm text-muted">
      Add your child first, then choose their teacher.{" "}
      <Link href="/children/new" className="font-medium text-primary hover:underline">Add a child</Link>
    </p>
  ) : (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="teacher-child" className="text-sm font-medium text-foreground">Choosing for</label>
      <select
        id="teacher-child"
        value={childId}
        onChange={(e) => setChildId(e.target.value)}
        className="rounded-full border border-muted/30 bg-background px-4 py-2 text-sm text-foreground outline-none focus:border-primary"
      >
        <option value="">Pick a child</option>
        {children.map((c) => (
          <option key={c.child_id} value={c.child_id}>{childName(c)}</option>
        ))}
      </select>
      {!childId && <span className="text-xs text-muted">Pick a child to choose a teacher for them.</span>}
    </div>
  );

  return (
    <TeacherDirectory
      key={childId || "none"}
      studentId={childId || undefined}
      studentName={selectedName}
      chooser={chooser}
      canChoose={!!childId}
    />
  );
}
