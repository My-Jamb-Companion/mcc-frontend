"use client";

import {useState} from "react";
import {Button, Icon, Modal} from "@mcc/ui";
import {uid, type Phrase} from "@/src/features/question-editor/types";
import AudioAttach from "./AudioAttach";
import AudioRecorder from "./AudioRecorder";

const blank = (): Phrase => ({id: uid(), text: ""});

/** On a lesson's row: the words and sentences learners hear and repeat with that lesson. */
export default function PhrasesButton({
  lessonTitle, phrases, onChange,
}: {lessonTitle: string; phrases: Phrase[] | undefined; onChange: (phrases: Phrase[]) => void}) {
  const [draft, setDraft] = useState<Phrase[] | null>(null);
  const count = phrases?.length ?? 0;
  // The phrase being recorded. One at a time, so starting another can't throw away an unsaved clip.
  const [recording, setRecording] = useState<string | null>(null);

  const close = () => { setDraft(null); setRecording(null); };

  const patch = (id: string, change: Partial<Phrase>) => setDraft((rows) => rows!.map((r) => (r.id === id ? {...r, ...change} : r)));

  return (
    <>
      <button
        type="button" onClick={() => setDraft(count ? phrases! : [blank()])} aria-label={`Phrases of ${lessonTitle}`}
        className={`relative z-10 flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium ${
          count ? "border-violet-200 bg-violet-50 text-violet-700" : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
        }`}
      >
        <Icon icon="lucide:volume-2" size={13} />
        {count ? `${count} ${count === 1 ? "phrase" : "phrases"}` : "Phrases"}
      </button>

      <Modal open={!!draft} onClose={close} maxWidth="max-w-2xl" x>
        {draft && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Phrases: {lessonTitle}</h2>
              <p className="text-sm text-muted">Words and sentences learners can hear and repeat. Keep every tone mark and underdot.</p>
            </div>
            <ul className="max-h-[50vh] space-y-3 overflow-y-auto">
              {draft.map((phrase, i) => (
                <li key={phrase.id} className="space-y-2 rounded-xl border border-muted/20 p-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={phrase.text} lang="yo" maxLength={500} aria-label={`Phrase ${i + 1}`} placeholder="Phrase, e.g. Ẹ kú àárọ̀"
                      onChange={(e) => patch(phrase.id, {text: e.target.value})}
                      className="min-w-40 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500"
                    />
                    <input
                      value={phrase.translation ?? ""} maxLength={500} aria-label={`Meaning of phrase ${i + 1}`} placeholder="Meaning in English"
                      onChange={(e) => patch(phrase.id, {translation: e.target.value})}
                      className="min-w-40 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <AudioAttach value={phrase.audioId} label={`phrase ${i + 1}`} onChange={(audioId) => patch(phrase.id, {audioId})} />
                      {recording !== phrase.id && (
                        <button
                          type="button" disabled={!!recording} aria-label={`Record audio for phrase ${i + 1}`} onClick={() => setRecording(phrase.id)}
                          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed border-muted/40 px-2.5 py-1 text-xs font-medium text-gray-500 hover:border-violet-400 hover:text-violet-600 disabled:opacity-40"
                        >
                          <Icon icon="lucide:mic" size={13} />
                          Record
                        </button>
                      )}
                    </div>
                    <button
                      type="button" aria-label={`Remove phrase ${i + 1}`} className="text-gray-500 hover:text-red-600"
                      onClick={() => {
                        setDraft(draft.filter((r) => r.id !== phrase.id));
                        if (recording === phrase.id) setRecording(null);
                      }}
                    >
                      <Icon icon="lucide:trash-2" size={16} />
                    </button>
                  </div>
                  {recording === phrase.id && (
                    <AudioRecorder
                      lessonTitle={lessonTitle} position={i + 1}
                      otherAudioIds={draft.flatMap((p) => (p.id !== phrase.id && p.audioId ? [p.audioId] : []))}
                      onSaved={(file) => { patch(phrase.id, {audioId: file.audio_id}); setRecording(null); }}
                      onClose={() => setRecording(null)}
                    />
                  )}
                </li>
              ))}
            </ul>
            <Button size="sm" variant="outline" width="fit" disabled={draft.length >= 200} onClick={() => setDraft([...draft, blank()])}>
              Add phrase
            </Button>
            <div className="flex justify-end gap-2">
              <Button width="fit" variant="ghost" onClick={close}>Cancel</Button>
              <Button width="fit" disabled={!!recording} onClick={() => { onChange(draft.filter((p) => p.text.trim())); close(); }}>
                Keep phrases
              </Button>
            </div>
            <p className="text-xs text-muted">
              {recording ? "Save or discard the recording before keeping the phrases." : "They are saved when you save the content."}
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
