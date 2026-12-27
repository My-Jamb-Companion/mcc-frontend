"use client";

import {useState} from "react";
import {Button, Icon, Modal} from "@mcc/ui";
import {uid, type Phrase} from "@/src/features/question-editor/types";
import AudioAttach from "./AudioAttach";

const blank = (): Phrase => ({id: uid(), text: ""});

/** On a lesson's row: the words and sentences learners hear and repeat with that lesson. */
export default function PhrasesButton({
  lessonTitle, phrases, onChange,
}: {lessonTitle: string; phrases: Phrase[] | undefined; onChange: (phrases: Phrase[]) => void}) {
  const [draft, setDraft] = useState<Phrase[] | null>(null);
  const count = phrases?.length ?? 0;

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

      <Modal open={!!draft} onClose={() => setDraft(null)} maxWidth="max-w-2xl" x>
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
                    <AudioAttach value={phrase.audioId} label={`phrase ${i + 1}`} onChange={(audioId) => patch(phrase.id, {audioId})} />
                    <button
                      type="button" aria-label={`Remove phrase ${i + 1}`} className="text-gray-500 hover:text-red-600"
                      onClick={() => setDraft(draft.filter((r) => r.id !== phrase.id))}
                    >
                      <Icon icon="lucide:trash-2" size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="outline" width="fit" disabled={draft.length >= 200} onClick={() => setDraft([...draft, blank()])}>
              Add phrase
            </Button>
            <div className="flex justify-end gap-2">
              <Button width="fit" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
              <Button width="fit" onClick={() => { onChange(draft.filter((p) => p.text.trim())); setDraft(null); }}>
                Keep phrases
              </Button>
            </div>
            <p className="text-xs text-muted">They are saved when you save the content.</p>
          </div>
        )}
      </Modal>
    </>
  );
}
