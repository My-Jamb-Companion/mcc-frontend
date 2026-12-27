"use client";

import Link from "next/link";
import { useChildren } from "./useChildren";
import { childName, signInLine } from "./childSignIn";

export const ChildList = () => {
  const { data: children, isLoading, isError } = useChildren();

  if (isLoading) {
    return <p className="text-sm text-muted">Loading your children…</p>;
  }

  if (isError) {
    return <p className="text-sm text-danger">Couldn&apos;t load your children. Try again shortly.</p>;
  }

  if (!children || children.length === 0) {
    return (
      <p className="text-sm text-muted">
        No children linked to your account yet. Use &ldquo;Add another child&rdquo; to create an account for one.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {children.map((child) => (
        <li key={child.child_id}>
          <Link
            href={`/children/${child.child_id}`}
            className="flex items-center justify-between rounded-lg border border-muted/20 px-4 py-3 hover:border-primary/40 transition-colors"
          >
            <div>
              <p className="font-medium">{childName(child)}</p>
              <p className="text-sm text-muted">{signInLine(child)}</p>
            </div>
            <span className="text-xs rounded-full px-2 py-0.5 bg-muted/10 text-muted capitalize">
              {child.relationship}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};
