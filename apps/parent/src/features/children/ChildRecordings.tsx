"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RecordingCard, RecordingPermission } from "@mcc/features";
import { deleteChildRecording, getChildRecordings, reviewChildRecording, setRecordingConsent } from "./recordings.service";

/** A child's voice recording: the parent's switch, then what the child has sent, to hear and praise. */
export function ChildRecordings({ childId, name }: { childId: string; name: string }) {
  const queryClient = useQueryClient();
  const key = ["parent", "children", childId, "recordings"];
  // Signed addresses run out after five minutes, so fetch fresh ones before then.
  const { data, isError } = useQuery({ queryKey: key, queryFn: () => getChildRecordings(childId), refetchInterval: 240_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  if (isError) return <p className="text-sm text-danger">Couldn&apos;t load {name}&apos;s recordings.</p>;
  if (!data?.available) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted uppercase tracking-wide">Voice recordings</h2>
      <RecordingPermission
        consent={data.consent}
        childName={name}
        retentionDays={data.retention_days}
        onChange={async (allowed) => {
          await setRecordingConsent(childId, allowed);
          await refresh();
        }}
      />
      {data.recordings.length === 0 ? (
        <p className="text-sm text-muted">No recordings yet.</p>
      ) : (
        data.recordings.map((recording) => (
          <RecordingCard
            key={recording.recording_id}
            recording={recording}
            onStale={refresh}
            onDelete={
              data.consent.needed
                ? async () => {
                    await deleteChildRecording(childId, recording.recording_id);
                    await refresh();
                  }
                : undefined
            }
            onReview={async (review) => {
              await reviewChildRecording(childId, recording.recording_id, review);
              await refresh();
            }}
          />
        ))
      )}
    </section>
  );
}
