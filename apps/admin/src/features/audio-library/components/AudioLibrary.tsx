"use client";

import {useRef, useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {Button, Icon, Modal, showError, showSuccess} from "@mcc/ui";
import {extractApiError} from "@mcc/api";
import {useDebouncedValue} from "@/src/features/students/hooks/useDebouncedValue";
import {AUDIO_KEY, PAGE_SIZE, useAudioList} from "../hooks/useAudioLibrary";
import {deleteAudio, getAudioUsage, type ApiAudioFile, type ApiAudioPlace, type ApiFileError} from "../services/audio.service";
import {collectFiles, extensionOf, planUpload, sendUpload, type Planned} from "../helper/upload";

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function AudioLibrary() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const search = useDebouncedValue(query.trim());
  const {data, isLoading, isError} = useAudioList(search, page);

  const [busy, setBusy] = useState<string | null>(null);
  const [problems, setProblems] = useState<ApiFileError[]>([]);
  // Files waiting for the admin to say what to do about names already in the library.
  const [clash, setClash] = useState<Planned[] | null>(null);
  const [waiting, setWaiting] = useState<ApiFileError[]>([]);
  const [doomed, setDoomed] = useState<{file: ApiAudioFile; places: ApiAudioPlace[]} | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replacing = useRef<ApiAudioFile | null>(null);

  const refresh = () => queryClient.invalidateQueries({queryKey: AUDIO_KEY});

  async function send(planned: Planned[], replace: boolean, earlier: ApiFileError[]) {
    const skipped = replace ? [] : planned.filter((p) => p.slot.exists).map((p) => ({
      file_name: p.slot.file_name, message: "Already in the library, so it was skipped.",
    }));
    const going = replace ? planned : planned.filter((p) => !p.slot.exists);
    try {
      const {saved, errors} = await sendUpload(going, replace, (done, total) => setBusy(`Uploading ${done} of ${total}…`));
      setProblems([...earlier, ...skipped, ...errors]);
      if (saved.length) showSuccess(`${plural(saved.length, "recording")} saved.`);
    } catch (error) {
      setProblems([...earlier, ...skipped]);
      showError(extractApiError(error, "Couldn't finish the upload. Please try again."));
    } finally {
      setBusy(null);
      refresh();
    }
  }

  async function upload(files: File[]) {
    if (!files.length || busy) return;
    setProblems([]);
    setBusy("Reading the files…");
    try {
      const collected = await collectFiles(files);
      const {planned, errors} = await planUpload(collected.picked);
      const earlier = [...collected.errors, ...errors];
      if (planned.some((p) => p.slot.exists)) {
        setWaiting(earlier);
        setClash(planned);
        setBusy(null);
        return;
      }
      await send(planned, false, earlier);
    } catch (error) {
      setBusy(null);
      showError(extractApiError(error, "Couldn't start the upload. Please try again."));
    }
  }

  async function replaceFile(file: File | undefined) {
    const target = replacing.current;
    replacing.current = null;
    if (!file || !target) return;
    if (extensionOf(file.name) !== extensionOf(target.file_name)) {
      showError(`Choose a .${extensionOf(target.file_name)} file to replace ${target.file_name}.`);
      return;
    }
    setProblems([]);
    setBusy(`Replacing ${target.file_name}…`);
    try {
      // The new file takes the old one's name: the name is what lessons and CSV files know it by.
      const {planned, errors} = await planUpload([{name: target.file_name, blob: file}]);
      await send(planned, true, errors);
    } catch (error) {
      setBusy(null);
      showError(extractApiError(error, "Couldn't replace the recording. Please try again."));
    }
  }

  async function askDelete(file: ApiAudioFile) {
    try {
      const {places} = await getAudioUsage(file.audio_id);
      setDoomed({file, places});
    } catch (error) {
      showError(extractApiError(error, "Couldn't check where this recording is used."));
    }
  }

  async function confirmDelete() {
    if (!doomed) return;
    try {
      await deleteAudio(doomed.file.audio_id, doomed.places.length > 0);
      showSuccess(`${doomed.file.file_name} deleted.`);
      refresh();
    } catch (error) {
      showError(extractApiError(error, "Couldn't delete the recording. Please try again."));
    } finally {
      setDoomed(null);
    }
  }

  function toggle(file: ApiAudioFile) {
    const player = audioRef.current;
    if (!player) return;
    if (playing === file.audio_id) {
      player.pause();
      setPlaying(null);
      return;
    }
    player.src = file.url;
    setPlaying(file.audio_id);
    Promise.resolve(player.play()).catch(() => {
      setPlaying(null);
      showError("Couldn't play that recording.");
    });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Audio library</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            MP3, M4A or WAV files up to 10 MB, one at a time, many at once or in a zip. Lessons and question files refer to a
            recording by its file name, so give each one its own name, e.g. yf_1_1_01.mp3.
          </p>
        </div>
        <Button width="fit" disabled={!!busy} leftIcon={<Icon icon="lucide:upload" />} onClick={() => pickRef.current?.click()}>
          Upload audio
        </Button>
        <input
          ref={pickRef} type="file" multiple hidden accept=".mp3,.m4a,.wav,.zip,audio/*,application/zip"
          aria-label="Choose audio files or a zip"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            upload(files);
          }}
        />
        <input
          ref={replaceRef} type="file" hidden accept=".mp3,.m4a,.wav,audio/*" aria-label="Choose the replacement file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            replaceFile(file);
          }}
        />
      </div>

      {busy && <p role="status" className="rounded-xl bg-primary/5 px-4 py-3 text-sm text-primary">{busy}</p>}

      {problems.length > 0 && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">{plural(problems.length, "file")} not saved</p>
            <button type="button" className="text-xs underline" onClick={() => setProblems([])}>Dismiss</button>
          </div>
          <ul className="mt-1 max-h-40 overflow-y-auto">
            {problems.map((p, i) => <li key={`${p.file_name}-${i}`}><b>{p.file_name}</b>: {p.message}</li>)}
          </ul>
        </div>
      )}

      <input
        type="search" value={query} aria-label="Search recordings" placeholder="Search by file name"
        onChange={(e) => { setQuery(e.target.value); setPage(0); }}
        className="w-full max-w-sm rounded-full border border-muted/30 bg-background px-4 py-2 text-sm outline-none focus:border-primary"
      />

      {/* One player for the whole list, so only one recording is ever playing. */}
      <audio ref={audioRef} onEnded={() => setPlaying(null)} />

      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : isError || !data ? (
        <p role="alert" className="text-sm text-red-600">Couldn&apos;t load the audio library. Please try again.</p>
      ) : data.items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-muted/30 p-8 text-center text-sm text-muted">
          {search ? "No recording has that in its name." : "No recordings yet. Upload some to get started."}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted">{plural(data.total, "recording")}</p>
          <ul className="divide-y divide-muted/20 rounded-2xl border border-muted/20">
            {data.items.map((file) => (
              <li key={file.audio_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <button
                  type="button" onClick={() => toggle(file)} aria-pressed={playing === file.audio_id}
                  aria-label={`${playing === file.audio_id ? "Stop" : "Play"} ${file.file_name}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20"
                >
                  <Icon icon={playing === file.audio_id ? "lucide:square" : "lucide:play"} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold" lang="yo">{file.file_name}</p>
                  <p className="text-xs text-muted">
                    {size(file.size_bytes)} · {file.used_in ? `used in ${plural(file.used_in, "place")}` : "not used yet"}
                  </p>
                </div>
                <Button size="sm" variant="outline" width="fit" disabled={!!busy}
                  onClick={() => { replacing.current = file; replaceRef.current?.click(); }}>
                  Replace
                </Button>
                <Button size="sm" variant="ghost" width="fit" className="text-red-500" disabled={!!busy} onClick={() => askDelete(file)}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center gap-3 text-sm">
              <Button size="sm" variant="outline" width="fit" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-muted">Page {page + 1} of {pages}</span>
              <Button size="sm" variant="outline" width="fit" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}

      <Modal open={!!clash} onClose={() => setClash(null)} maxWidth="max-w-md" x>
        {clash && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Some names are already in the library</h2>
            <p className="text-sm text-muted">
              Replacing changes the recording everywhere it is used:
            </p>
            <ul className="max-h-40 overflow-y-auto text-sm">
              {clash.filter((p) => p.slot.exists).map((p) => <li key={p.slot.file_name}>{p.slot.file_name}</li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button width="fit" onClick={() => { const files = clash; setClash(null); setBusy("Uploading…"); send(files, true, waiting); }}>
                Replace them
              </Button>
              <Button width="fit" variant="outline" onClick={() => { const files = clash; setClash(null); setBusy("Uploading…"); send(files, false, waiting); }}>
                Skip them
              </Button>
              <Button width="fit" variant="ghost" onClick={() => setClash(null)}>Cancel upload</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!doomed} onClose={() => setDoomed(null)} maxWidth="max-w-md" x>
        {doomed && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Delete {doomed.file.file_name}?</h2>
            {doomed.places.length > 0 ? (
              <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                <p className="font-semibold">It is used in {plural(doomed.places.length, "place")}. They will have no sound:</p>
                <ul className="mt-1 max-h-40 overflow-y-auto">
                  {doomed.places.map((p, i) => <li key={i}>{p.kind}: {p.title}</li>)}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-muted">Nothing uses it. This can&apos;t be undone.</p>
            )}
            <div className="flex gap-2">
              <Button width="fit" variant="danger" onClick={confirmDelete}>{doomed.places.length ? "Delete anyway" : "Delete"}</Button>
              <Button width="fit" variant="ghost" onClick={() => setDoomed(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
