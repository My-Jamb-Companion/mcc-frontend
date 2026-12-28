"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RecordingCard } from "@mcc/features";
import { getStudentRecordings, reviewRecording } from "./recordings.service";

const KEY = ["teacher", "recordings"];

/** What this teacher's students have recorded, newest first. */
export function StudentRecordings() {
  const queryClient = useQueryClient();
  // Signed addresses run out after five minutes, so fetch fresh ones before then.
  const { data, isLoading, isError } = useQuery({ queryKey: KEY, queryFn: getStudentRecordings, refetchInterval: 240_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Student recordings</h1>
        <p className="text-sm text-muted">
          Listen, then leave a star or a short, kind comment. These are your students&apos; voices: please don&apos;t copy or share them.
        </p>
      </div>
      {isLoading && <p className="text-sm text-muted">Loading…</p>}
      {isError && <p className="text-sm text-danger">Couldn&apos;t load the recordings.</p>}
      {data?.length === 0 && <p className="text-sm text-muted">Nothing to listen to yet.</p>}
      {data?.map((recording) => (
        <RecordingCard
          key={recording.recording_id}
          recording={recording}
          onStale={refresh}
          onReview={async (review) => {
            await reviewRecording(recording.recording_id, review);
            await refresh();
          }}
        />
      ))}
    </div>
  );
}
