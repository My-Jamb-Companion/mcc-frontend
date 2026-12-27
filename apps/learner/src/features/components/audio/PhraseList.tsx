"use client";

import type {PlayablePhrase} from "./types";
import ListenButtons from "./ListenButtons";

/** A lesson's words and sentences, each with its recording. */
export default function PhraseList({phrases}: {phrases: PlayablePhrase[] | null | undefined}) {
  if (!phrases?.length) return null;
  return (
    <section aria-label="Phrases" className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <h3 className="mb-3 text-sm font-bold text-foreground">Listen and repeat</h3>
      <ul className="space-y-3">
        {phrases.map((phrase, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-background px-4 py-3">
            <span className="min-w-0">
              <span className="block text-xl font-semibold text-foreground" lang="yo">{phrase.text}</span>
              {phrase.translation && <span className="block text-sm text-muted">{phrase.translation}</span>}
            </span>
            {phrase.audio_url && <ListenButtons url={phrase.audio_url} label={phrase.text} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
