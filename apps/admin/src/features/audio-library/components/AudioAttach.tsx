"use client";

import {useRef, useState} from "react";
import {useQuery, useQueryClient} from "@tanstack/react-query";
import {Icon} from "@mcc/ui";
import {loadAudio} from "../helper/loadAudio";
import {audioKey} from "../hooks/useAudioLibrary";
import type {ApiAudioFile} from "../services/audio.service";
import AudioPickerModal from "./AudioPickerModal";

/** The recording attached to one thing (a question, an option, a phrase): add, listen, change or remove it. */
export default function AudioAttach({
  value, onChange, label,
}: {value: string | undefined; onChange: (audioId: string | undefined) => void; label: string}) {
  const [picking, setPicking] = useState(false);
  return (
    <>
      {value ? (
        <Attached id={value} label={label} onChange={() => setPicking(true)} onRemove={() => onChange(undefined)} />
      ) : (
        <button
          type="button" onClick={() => setPicking(true)} aria-label={`Add audio to ${label}`}
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed border-muted/40 px-2.5 py-1 text-xs font-medium text-gray-500 hover:border-violet-400 hover:text-violet-600"
        >
          <Icon icon="lucide:volume-2" size={13} />
          Add audio
        </button>
      )}
      {picking && <Picking onClose={() => setPicking(false)} onPick={(id) => { onChange(id); setPicking(false); }} />}
    </>
  );
}

/** Puts the chosen recording in the cache, so its name shows at once. */
function Picking({onClose, onPick}: {onClose: () => void; onPick: (id: string) => void}) {
  const queryClient = useQueryClient();
  return (
    <AudioPickerModal
      open onClose={onClose}
      onPick={(file: ApiAudioFile) => {
        queryClient.setQueryData(audioKey(file.audio_id), file);
        onPick(file.audio_id);
      }}
    />
  );
}

function Attached({id, label, onChange, onRemove}: {id: string; label: string; onChange: () => void; onRemove: () => void}) {
  const {data: file, isLoading} = useQuery({queryKey: audioKey(id), queryFn: () => loadAudio(id), staleTime: 60_000});
  const player = useRef<HTMLAudioElement>(null);
  const missing = !isLoading && !file;

  return (
    <span
      className={`inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-1 text-xs ${
        missing ? "bg-red-50 text-red-700" : "bg-violet-50 text-violet-800"
      }`}
    >
      <button
        type="button" disabled={!file} aria-label={`Play audio of ${label}`}
        onClick={() => {
          if (!player.current || !file) return;
          player.current.src = file.url;
          Promise.resolve(player.current.play()).catch(() => {});
        }}
      >
        <Icon icon="lucide:play" size={13} />
      </button>
      <audio ref={player} />
      <button type="button" onClick={onChange} aria-label={`Change audio of ${label}`} className="max-w-56 truncate font-medium hover:underline">
        {file ? file.file_name : isLoading ? "Loading…" : "Recording was deleted"}
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove audio from ${label}`}>
        <Icon icon="lucide:x" size={13} />
      </button>
    </span>
  );
}
