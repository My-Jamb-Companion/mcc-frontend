"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useChildDetail } from "./useChildren";
import { childName, signInLine } from "./childSignIn";
import { SetChildPassword } from "./SetChildPassword";
import { ChildRecordings } from "./ChildRecordings";
import { ChildCheckout } from "../payments/ChildCheckout";
import { ChildAdvisor } from "../advisor/ChildAdvisor";
import { ExamReadinessList } from "./ExamReadinessList";

const formatWhen = (iso: string) => new Date(iso).toLocaleString();

export const ChildDetail = () => {
  const { childId } = useParams<{ childId: string }>();
  const { data: child, isLoading, isError } = useChildDetail(childId);

  return (
    <div>
      <Link href="/children" className="text-sm text-muted hover:text-primary">
        ← My children
      </Link>

      {isLoading && <p className="text-sm text-muted mt-4">Loading…</p>}
      {isError && <p className="text-sm text-danger mt-4">Couldn&apos;t load this child&apos;s details.</p>}

      {child && (
        <div className="mt-2 space-y-8">
          <div>
            <h1 className="text-xl font-semibold">{childName(child)}</h1>
            <p className="text-sm text-muted">{signInLine(child)}</p>
          </div>

          {child.username && (
            <SetChildPassword childId={child.child_id} name={child.full_name?.split(" ")[0] || child.username} />
          )}

          <ChildRecordings childId={child.child_id} name={child.full_name?.split(" ")[0] || child.username || "your child"} />

          <ChildCheckout childId={child.child_id} childName={child.full_name || "Your child"} />

          <ChildAdvisor childId={child.child_id} childName={child.full_name || "your child"} />

          <section>
            <h2 className="text-sm font-medium text-muted uppercase tracking-wide mb-3">
              Level and badges
            </h2>
            <p className="font-medium">
              {child.level ? `Level ${child.level} · ${child.level_name}` : "No level yet"}
              <span className="ml-2 text-sm font-normal text-muted">{(child.xp ?? 0).toLocaleString()} XP</span>
            </p>
            {(child.badges ?? []).length === 0 ? (
              <p className="text-sm text-muted mt-2">No badges earned yet.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {child.badges.map((badge) => (
                  <li
                    key={badge.badge_id}
                    title={badge.description}
                    className="rounded-full border border-muted/20 px-3 py-1 text-sm"
                  >
                    {badge.badge_name}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!child.has_active_enrollment ? (
            <p className="text-sm text-muted rounded-lg border border-muted/20 p-4">
              {`${child.full_name || "Your child"} hasn't enrolled in a course or exam-prep program yet — progress and sessions will show up here once they do.`}
            </p>
          ) : (
            <>
              <section>
                <h2 className="text-sm font-medium text-muted uppercase tracking-wide mb-3">
                  Program performance
                </h2>
                {child.program_performance.length === 0 ? (
                  <p className="text-sm text-muted">No activity recorded yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {child.program_performance.map((program) => (
                      <li
                        key={program.program_id}
                        className="flex items-center justify-between rounded-lg border border-muted/20 px-4 py-3"
                      >
                        <div>
                          <p className="font-medium">{program.program_name}</p>
                          <p className="text-xs text-muted capitalize">{program.level}</p>
                        </div>
                        <div className="text-right text-sm">
                          <p>{program.average_performance}% avg</p>
                          <p className="text-muted">{program.total_points} pts</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {(child.exam_readiness ?? []).length > 0 && (
                <section>
                  <h2 className="text-sm font-medium text-muted uppercase tracking-wide mb-3">
                    Exam readiness
                  </h2>
                  <ExamReadinessList programs={child.exam_readiness ?? []} childName={child.full_name || "Your child"} />
                </section>
              )}

              <section>
                <h2 className="text-sm font-medium text-muted uppercase tracking-wide mb-3">
                  Upcoming sessions
                </h2>
                {child.upcoming_sessions.length === 0 ? (
                  <p className="text-sm text-muted">Nothing scheduled right now.</p>
                ) : (
                  <ul className="space-y-2">
                    {child.upcoming_sessions.map((session) => (
                      <li
                        key={session.session_id}
                        className="rounded-lg border border-muted/20 px-4 py-3"
                      >
                        <p className="font-medium">{session.title}</p>
                        <p className="text-sm text-muted">{formatWhen(session.scheduled_at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h2 className="text-sm font-medium text-muted uppercase tracking-wide mb-3">
                  Teachers
                </h2>
                {child.program_teachers.length === 0 ? (
                  <p className="text-sm text-muted">
                    No teacher assigned yet.{" "}
                    <Link href={`/teachers?child=${child.child_id}`} className="font-medium text-primary hover:underline">
                      Choose a teacher
                    </Link>
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {child.program_teachers.map((teacher) => (
                      <li
                        key={teacher.teacher_id}
                        className="rounded-lg border border-muted/20 px-4 py-3"
                      >
                        <p className="font-medium">{teacher.teacher_name}</p>
                        <p className="text-sm text-muted">{teacher.subject}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
};
