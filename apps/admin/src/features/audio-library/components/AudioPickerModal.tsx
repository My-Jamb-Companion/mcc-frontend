"use client";

import {useRef, useState} from "react";
import {Button, Icon, Modal} from "@mcc/ui";
import {useDebouncedValue} from "@/src/features/students/hooks/useDebouncedValue";
import {useAudioList} from "../hooks/useAudioLibrary";
import type {ApiAudioFile} from "../services/audio.service";

/** Choose a recording from the library: search by file name, listen, and use one. */
export default function AudioPickerModal({
  open, onClose, onPick,
}: {open: boolean; onClose: () => void; onPick: (file: ApiAudioFile) => void}) {
  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-lg" x>
      {open && <Picker onPick={onPick} />}
    </Modal>
  );
}

function Picker({onPick}: {onPick: (file: ApiAudioFile) => void}) {
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim());
  const {data, isLoading, isError} = useAudioList(search, 0);
  const player = useRef<HTMLAudioElement>(null);

  function play(url: string) {
    if (!player.current) return;
    player.current.src = url;
    Promise.resolve(player.current.play()).catch(() => {});
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Choose a recording</h2>
      <input
        type="search" value={query} autoFocus aria-label="Search recordings" placeholder="Search by file name"
        onChange={(e) => setQuery(e.target.value)}
        className="w-full rounded-full border border-muted/30 bg-background px-4 py-2 text-sm outline-none focus:border-primary"
      />
      <audio ref={player} />
      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : isError || !data ? (
        <p role="alert" className="text-sm text-red-600">Couldn&apos;t load the audio library.</p>
      ) : !data.items.length ? (
        <p className="text-sm text-muted">{search ? "No recording has that in its name." : "The library is empty."}</p>
      ) : (
        <ul className="max-h-72 divide-y divide-muted/20 overflow-y-auto">
          {data.items.map((file) => (
            <li key={file.audio_id} className="flex items-center gap-2 py-2">
              <button
                type="button" onClick={() => play(file.url)} aria-label={`Play ${file.file_name}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
              >
                <Icon icon="lucide:play" size={14} />
              </button>
              <span className="min-w-0 flex-1 truncate text-sm" lang="yo">{file.file_name}</span>
              <Button size="xs" width="fit" onClick={() => onPick(file)}>Use</Button>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > data.items.length && (
        <p className="text-xs text-muted">Showing {data.items.length} of {data.total}. Search to find the others.</p>
      )}
      <a href="/dashboard/audio" target="_blank" rel="noreferrer" className="text-xs font-semibold text-violet-600 hover:underline">
        Upload more in the audio library (opens a new tab)
      </a>
    </div>
  );
}
