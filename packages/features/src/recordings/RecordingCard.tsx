"use client";

import { useState } from "react";
import { Button, ConfirmModal, Icon } from "@mcc/ui";
import type { RecordingReview, ReviewInput, VoiceRecording } from "./types";

const REVIEWER = { parent: "Parent", guardian: "Guardian", teacher: "Teacher" } as const;
const MAX_COMMENT = 300;

export const reviewerLabel = (review: RecordingReview) =>
  review.reviewer_name ? `${REVIEWER[review.reviewer_role]} ${review.reviewer_name.split(" ")[0]}` : REVIEWER[review.reviewer_role];

interface Props {
  recording: VoiceRecording;
  /** Leave out to show the recording without a way to review it. */
  onReview?: (review: ReviewInput) => Promise<unknown>;
  /** Called when the audio won't load, usually because its signed address has run out. */
  onStale?: () => void;
  /** Leave out for someone who may not delete it. */
  onDelete?: () => Promise<unknown>;
}

/** One recording: the words, the model to compare with, the learner's voice, and a star and comment. */
export function RecordingCard({ recording, onReview, onStale, onDelete }: Props) {
  const mine = recording.reviews.find((r) => r.mine);
  const others = recording.reviews.filter((r) => !r.mine);
  const [star, setStar] = useState(mine?.star ?? false);
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [broken, setBroken] = useState<string | null>(null);
  const [deletion, setDeletion] = useState<"idle" | "deleting" | "error">("idle");

  const details = [
    recording.child_name,
    recording.course_title,
    recording.created_at ? new Date(recording.created_at).toLocaleDateString() : null,
  ].filter(Boolean);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!onReview) return;
    setStatus("saving");
    try {
      await onReview({ star, comment: comment.trim() || null });
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  const remove = async () => {
    if (!onDelete) return;
    setDeletion("deleting");
    try {
      await onDelete();
    } catch {
      setDeletion("error");
    }
  };

  return (
    <article className="rounded-xl border border-muted/20 p-4">
      <p className="text-lg font-semibold" lang="yo">{recording.phrase_text}</p>
      {recording.translation && <p className="text-sm text-muted">{recording.translation}</p>}
      {details.length > 0 && <p className="mt-1 text-xs text-muted">{details.join(" · ")}</p>}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-muted">
          The recording
          {recording.audio_url && (
            <audio
              controls preload="none" src={recording.audio_url} className="mt-1 w-full"
              onError={() => {
                setBroken(recording.audio_url);
                onStale?.();
              }}
            />
          )}
        </label>
        {recording.model_audio_url && (
          <label className="text-xs font-medium text-muted">
            How it should sound
            <audio controls preload="none" src={recording.model_audio_url} className="mt-1 w-full" />
          </label>
        )}
      </div>
      {broken !== null && broken === recording.audio_url && (
        <p role="alert" className="mt-2 text-sm text-danger">
          This recording wouldn&apos;t play on this device. Reload the page and try again, or try another device.
        </p>
      )}

      {others.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {others.map((review) => (
            <li key={`${review.reviewer_role}-${review.reviewed_at}`} className="flex gap-1.5">
              {review.star && <Icon icon="ph:star-fill" size={16} className="mt-0.5 shrink-0 text-amber-500" aria-label="Star" />}
              <span>
                <span className="font-medium">{reviewerLabel(review)}</span>
                {review.comment ? `: ${review.comment}` : " gave a star"}
              </span>
            </li>
          ))}
        </ul>
      )}

      {onReview && (
        <form onSubmit={save} className="mt-3 space-y-2 border-t border-muted/10 pt-3">
          <button
            type="button" aria-pressed={star}
            onClick={() => { setStar(!star); setStatus("idle"); }}
            className={`flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold ${
              star ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "border-muted/30 text-muted"
            }`}
          >
            <Icon icon={star ? "ph:star-fill" : "ph:star"} size={20} />
            {star ? "Star given" : "Give a star"}
          </button>
          <label className="block text-sm">
            A short comment (optional)
            <textarea
              value={comment} maxLength={MAX_COMMENT} rows={2}
              onChange={(e) => { setComment(e.target.value); setStatus("idle"); }}
              className="mt-1 w-full rounded-lg border border-muted/30 bg-transparent px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" width="fit" loading={status === "saving"} disabled={!star && !comment.trim()}>
              Save
            </Button>
            {status === "saved" && <span role="status" className="text-sm text-muted">Saved</span>}
            {status === "error" && <span role="alert" className="text-sm text-danger">We couldn&apos;t save that. Please try again.</span>}
          </div>
        </form>
      )}

      {onDelete && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-muted/10 pt-3">
          <ConfirmModal
            variant="danger"
            title="Delete this recording?"
            message={`“${recording.phrase_text}” will be deleted for good, with its stars and comments. This can't be undone.`}
            confirmText="Delete"
            cancelText="Keep it"
            onConfirm={remove}
            trigger={
              <button
                type="button" disabled={deletion === "deleting"}
                className="flex items-center gap-1.5 text-sm font-semibold text-danger disabled:opacity-50"
              >
                <Icon icon="lucide:trash-2" size={16} />
                {deletion === "deleting" ? "Deleting…" : "Delete recording"}
              </button>
            }
          />
          {deletion === "error" && <span role="alert" className="text-sm text-danger">We couldn&apos;t delete that. Please try again.</span>}
        </div>
      )}
    </article>
  );
}
