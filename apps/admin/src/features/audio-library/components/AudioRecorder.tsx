"use client";

import {useEffect, useRef, useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {extractApiError} from "@mcc/api";
import {useRecorder} from "@mcc/features";
import {Button, Icon} from "@mcc/ui";
import {AUDIO_KEY, audioKey} from "../hooks/useAudioLibrary";
import {nameProblem, recordedExtension, stemOf, suggestName, toLibraryBlob} from "../helper/recording";
import {planUpload, sendUpload} from "../helper/upload";
import type {ApiAudioFile} from "../services/audio.service";

/** A phrase or a sentence, with room to spare. */
const MAX_SECONDS = 60;

const PROBLEM = {
  denied: "The microphone is blocked. Allow it for this site in your browser's settings, then try again.",
  "no-microphone": "No microphone was found on this device.",
  unsupported: "This browser can't record. Use a current version of Chrome, Safari, Edge or Firefox, or upload a file instead.",
  other: "The microphone didn't start. Please try again.",
} as const;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

interface Props {
  lessonTitle: string;
  /** The phrase's place in the lesson, from 1. */
  position: number;
  /** The recordings on the lesson's other phrases, whose numbering the suggested name carries on. */
  otherAudioIds: string[];
  onSaved: (file: ApiAudioFile) => void;
  onClose: () => void;
}

/** Record, listen back, name it and save it to the audio library. Recording starts as soon as this opens. */
export default function AudioRecorder({lessonTitle, position, otherAudioIds, onSaved, onClose}: Props) {
  const {state, start, stop} = useRecorder(MAX_SECONDS);
  const queryClient = useQueryClient();
  const [name, setName] = useState(() => {
    const taken = otherAudioIds.flatMap((id) => {
      const file = queryClient.getQueryData<ApiAudioFile | null>(audioKey(id));
      return file ? [file.file_name] : [];
    });
    return suggestName(taken, lessonTitle, position);
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // Closing the panel while a save is on its way must not attach to a phrase that has moved on.
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    void start();
    box.current?.scrollIntoView?.({block: "nearest"});
    return () => {
      open.current = false;
    };
  }, [start]);

  async function save(clip: Blob) {
    const stem = stemOf(name);
    const problem = nameProblem(stem);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const fileName = `${stem}.${recordedExtension(clip)}`;
      const blob = await toLibraryBlob(clip);
      const {planned, errors} = await planUpload([{name: fileName, blob}]);
      if (planned[0]?.slot.exists) {
        setError(`${fileName} is already in the library. Give this recording a different name.`);
        return;
      }
      const sent = errors.length ? {saved: [], errors} : await sendUpload(planned, false);
      const file = sent.saved[0];
      if (!file) {
        setError(sent.errors[0]?.message ?? "The recording wasn't saved. Please try again.");
        return;
      }
      queryClient.invalidateQueries({queryKey: AUDIO_KEY});
      queryClient.setQueryData(audioKey(file.audio_id), file);
      if (open.current) onSaved(file);
    } catch (failure) {
      setError(extractApiError(failure, "Couldn't save the recording. Please try again."));
    } finally {
      if (open.current) setSaving(false);
    }
  }

  return (
    <div ref={box} className="space-y-2 rounded-lg border border-violet-200 bg-violet-50 p-3">
      {state.phase === "asking" && <p role="status" className="text-sm text-violet-800">Allow the microphone to start recording…</p>}

      {state.phase === "recording" && (
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-violet-800">
            <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-red-500" />
            Recording {clock(state.seconds)} <span className="font-normal opacity-70">of {clock(MAX_SECONDS)}</span>
          </p>
          <Button size="sm" width="fit" leftIcon={<Icon icon="lucide:square" />} onClick={stop}>Stop</Button>
        </div>
      )}

      {state.phase === "recorded" && (
        <>
          <audio controls src={state.url} aria-label="Your recording" className="h-9 w-full" />
          <label className="block text-xs font-medium text-violet-800">
            File name
            <span className="mt-1 flex items-center gap-1">
              <input
                value={name} lang="yo" maxLength={195} disabled={saving} aria-invalid={!!error}
                onChange={(e) => { setName(e.target.value); setError(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !saving) void save(state.blob); }}
                className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-violet-500"
              />
              <span className="text-sm font-normal">.{recordedExtension(state.blob)}</span>
            </span>
          </label>
        </>
      )}

      {state.phase === "failed" && <p role="alert" className="text-sm text-red-600">{PROBLEM[state.reason]}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {(state.phase === "recorded" || state.phase === "failed") && (
        <div className="flex flex-wrap items-center gap-2">
          {state.phase === "recorded" && (
            <Button size="sm" width="fit" disabled={saving} onClick={() => save(state.blob)}>
              {saving ? "Saving…" : "Save and use"}
            </Button>
          )}
          {!(state.phase === "failed" && state.reason === "unsupported") && (
            <Button size="sm" width="fit" variant="outline" disabled={saving} onClick={() => { setError(null); void start(); }}>
              {state.phase === "failed" ? "Try again" : "Record again"}
            </Button>
          )}
        </div>
      )}

      <button type="button" disabled={saving} onClick={onClose} className="text-xs font-semibold text-gray-500 hover:underline">
        {state.phase === "failed" ? "Close" : "Discard"}
      </button>
    </div>
  );
}
