"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RecordingCard, RecordingPermission } from "@mcc/features";
import { Button } from "@mcc/ui";
import {
  deleteAsGuardian,
  getGuardianRecordings,
  GuardianError,
  reviewAsGuardian,
  sendNewLink,
  setGuardianConsent,
  type GuardianRecordings as Data,
} from "./guardian.service";

type Load =
  | { phase: "loading" }
  | { phase: "error"; message: string; expired: boolean }
  | { phase: "ready"; data: Data };

/** What a guardian sees from the emailed link: the permission switch and the child's recordings. No account needed. */
export function GuardianRecordings() {
  const token = useSearchParams().get("token");
  const [load, setLoad] = useState<Load>(
    token ? { phase: "loading" } : { phase: "error", message: "This link isn't complete.", expired: false },
  );
  const [newLink, setNewLink] = useState<"idle" | "sending" | "sent" | string>("idle");

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      setLoad({ phase: "ready", data: await getGuardianRecordings(token) });
    } catch (e) {
      const code = e instanceof GuardianError ? e.code : undefined;
      setLoad({ phase: "error", message: e instanceof Error ? e.message : "Something went wrong.", expired: code === "LINK_EXPIRED" });
    }
  }, [token]);

  useEffect(() => {
    void refresh();
    // Signed addresses run out after five minutes, so fetch fresh ones before then.
    const timer = setInterval(() => void refresh(), 240_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const askForNewLink = async () => {
    if (!token) return;
    setNewLink("sending");
    try {
      await sendNewLink(token);
      setNewLink("sent");
    } catch (e) {
      setNewLink(e instanceof Error ? e.message : "We couldn't send a new link.");
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-4 px-4 py-10">
      <p className="text-sm font-bold text-primary">SmartLearnersHQ</p>

      {load.phase === "loading" && <p className="text-muted">Loading…</p>}

      {load.phase === "error" && (
        <>
          <h1 className="text-2xl font-bold">We couldn&apos;t open this link</h1>
          <p role="alert" className="text-muted">{load.message}</p>
          {load.expired &&
            (newLink === "sent" ? (
              <p role="status" className="font-semibold">A new link is on its way to your email.</p>
            ) : (
              <>
                <Button type="button" width="fit" loading={newLink === "sending"} onClick={askForNewLink}>
                  Email me a new link
                </Button>
                {newLink !== "idle" && newLink !== "sending" && <p role="alert" className="text-sm text-danger">{newLink}</p>}
              </>
            ))}
        </>
      )}

      {load.phase === "ready" && token && (
        <>
          <h1 className="text-2xl font-bold">{load.data.child_name}&apos;s voice recordings</h1>
          <RecordingPermission
            consent={load.data.consent}
            childName={load.data.child_name}
            retentionDays={load.data.retention_days}
            onChange={async (allowed) => {
              await setGuardianConsent(token, allowed);
              await refresh();
            }}
          />
          {load.data.recordings.length === 0 ? (
            <p className="text-sm text-muted">No recordings yet.</p>
          ) : (
            load.data.recordings.map((recording) => (
              <RecordingCard
                key={recording.recording_id}
                recording={recording}
                onStale={refresh}
                onDelete={
                  load.data.consent.needed
                    ? async () => {
                        await deleteAsGuardian(token, recording.recording_id);
                        await refresh();
                      }
                    : undefined
                }
                onReview={async (review) => {
                  await reviewAsGuardian(token, recording.recording_id, review);
                  await refresh();
                }}
              />
            ))
          )}
          <p className="text-xs text-muted">This link is private. Please don&apos;t forward it: anyone who has it can hear these recordings.</p>
        </>
      )}
    </main>
  );
}
