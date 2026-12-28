"use client";

import {useState} from "react";
import {useMutation, useQueryClient} from "@tanstack/react-query";
import {extractApiError} from "@mcc/api";
import {reviewerLabel, type VoiceRecording} from "@mcc/features";
import {Icon} from "@mcc/ui";
import {askParentAboutRecording, sendRecording, type MyRecordings} from "./recordings.service";
import {MAX_SECONDS, useRecorder} from "./useRecorder";

export interface SayItTarget {
  purpose: "course" | "exam";
  targetId: string;
  lectureId: string;
}

export const myRecordingsKey = (lectureId: string) => ["recordings", "me", lectureId] as const;

const PROBLEM = {
  denied:
    "The microphone is blocked. Allow it for this site in your browser's settings (on an iPhone: Settings, Apps, Safari, Microphone), then try again.",
  "no-microphone": "We couldn't find a microphone on this device.",
  unsupported: "This browser can't record. Open SmartLearnersHQ in Safari or Chrome.",
  other: "The microphone didn't start. Please try again.",
} as const;

const big = "flex min-h-14 items-center justify-center gap-2 rounded-full border-2 px-6 text-base font-bold transition active:scale-95";
const primary = `${big} border-primary bg-primary text-white`;
const plain = `${big} border-primary/30 bg-primary/10 text-primary`;

/** "Say it" for one phrase: record, listen back, do it again or send it, and see what came back. */
export function SayIt({phrase, target, mine}: {phrase: string; target: SayItTarget; mine: MyRecordings}) {
  const [open, setOpen] = useState(false);
  const latest = mine.recordings.find((r) => r.phrase_text === phrase.normalize("NFC"));
  const stars = latest?.reviews.filter((r) => r.star).length ?? 0;

  return (
    <div className="w-full">
      <button
        type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary"
      >
        <Icon icon="ph:microphone-fill" size={18} />
        Say it
        {stars > 0 && (
          <span className="flex items-center gap-0.5 text-amber-600">
            <Icon icon="ph:star-fill" size={16} />
            {stars}
          </span>
        )}
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t border-primary/10 pt-3">
          {mine.permission === "allowed" ? <Recorder phrase={phrase} target={target} /> : <NotYet permission={mine.permission} />}
          {latest && <Sent recording={latest} retentionDays={mine.retention_days} />}
          {latest && mine.is_child && mine.permission === "allowed" && <AskParent label="Ask my parent to listen" />}
        </div>
      )}
    </div>
  );
}

function Recorder({phrase, target}: {phrase: string; target: SayItTarget}) {
  const {state, start, stop, reset} = useRecorder();
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: sendRecording,
    onSuccess: () => {
      reset();
      queryClient.invalidateQueries({queryKey: myRecordingsKey(target.lectureId)});
    },
  });

  if (state.phase === "recording") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={stop} className={`${big} border-red-600 bg-red-600 text-white`}>
          <Icon icon="ph:stop-fill" size={22} /> Stop
        </button>
        <span role="status" className="text-base font-semibold text-red-600">
          Recording… {state.seconds}s of {MAX_SECONDS}
        </span>
      </div>
    );
  }

  if (state.phase === "recorded") {
    const {blob, url, durationMs} = state;
    return (
      <div className="space-y-3">
        <audio controls src={url} aria-label="Your recording" className="w-full" />
        <div className="flex flex-wrap gap-3">
          <button
            type="button" disabled={send.isPending} className={plain}
            onClick={() => { send.reset(); reset(); }}
          >
            <Icon icon="ph:arrow-counter-clockwise-bold" size={22} /> Do it again
          </button>
          <button
            type="button" disabled={send.isPending} className={primary}
            onClick={() => send.mutate({...target, phrase, blob, durationMs})}
          >
            <Icon icon="ph:paper-plane-tilt-fill" size={22} />
            {send.isPending ? "Sending…" : send.isError ? "Try sending again" : "Send"}
          </button>
        </div>
        {send.isError && (
          <p role="alert" className="text-sm text-red-600">
            {extractApiError(send.error, "That didn't send. Check your connection and try again. Your recording is still here.")}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button" disabled={state.phase === "asking"} className={primary}
        onClick={() => { send.reset(); start(); }}
      >
        <Icon icon="ph:microphone-fill" size={22} />
        {state.phase === "asking" ? "Allow the microphone…" : "Record"}
      </button>
      {state.phase === "failed" && <p role="alert" className="text-sm text-red-600">{PROBLEM[state.reason]}</p>}
      {send.isSuccess && state.phase === "idle" && <p role="status" className="text-sm font-semibold text-primary">Sent. Well done!</p>}
    </div>
  );
}

function NotYet({permission}: {permission: MyRecordings["permission"]}) {
  if (permission === "needs_parent") {
    return (
      <div className="space-y-2">
        <p className="text-sm">A parent or guardian needs to turn recording on first.</p>
        <AskParent label="Ask my parent" />
      </div>
    );
  }
  return (
    <p className="text-sm">
      {permission === "needs_birth_date"
        ? "Add your date of birth first, using the box at the top of the page."
        : "A parent or guardian needs to approve your account before you can record."}
    </p>
  );
}

function AskParent({label}: {label: string}) {
  const ask = useMutation({mutationFn: askParentAboutRecording});
  if (ask.isSuccess) return <p role="status" className="text-sm font-semibold text-primary">We&apos;ve asked them.</p>;
  return (
    <div>
      <button type="button" disabled={ask.isPending} onClick={() => ask.mutate()} className="text-sm font-bold text-primary underline">
        {label}
      </button>
      {ask.isError && (
        <p role="alert" className="mt-1 text-sm text-red-600">{extractApiError(ask.error, "We couldn't send that. Please try again.")}</p>
      )}
    </div>
  );
}

/** What was last sent for this phrase, with any stars and comments. */
function Sent({recording, retentionDays}: {recording: VoiceRecording; retentionDays: number}) {
  return (
    <div className="rounded-xl bg-primary/5 p-3">
      <p className="mb-1 text-xs font-semibold text-muted">What you sent</p>
      {recording.audio_url && <audio controls preload="none" src={recording.audio_url} aria-label="What you sent" className="w-full" />}
      {recording.reviews.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {recording.reviews.map((review) => (
            <li key={`${review.reviewer_role}-${review.reviewed_at}`} className="flex gap-1.5">
              {review.star && <Icon icon="ph:star-fill" size={16} className="mt-0.5 shrink-0 text-amber-500" aria-label="Star" />}
              <span>
                <span className="font-semibold">{reviewerLabel(review)}</span>
                {review.comment ? `: ${review.comment}` : " gave you a star"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">Recordings are deleted after {retentionDays} days.</p>
    </div>
  );
}
