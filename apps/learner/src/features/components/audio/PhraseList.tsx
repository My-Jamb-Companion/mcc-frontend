"use client";

import {useQuery} from "@tanstack/react-query";
import type {PlayablePhrase} from "./types";
import ListenButtons from "./ListenButtons";
import {getMyRecordings} from "../recording/recordings.service";
import {myRecordingsKey, SayIt, type SayItTarget} from "../recording/SayIt";

interface Props {
  phrases: PlayablePhrase[] | null | undefined;
  /** The lesson these belong to, so the learner can record them. Without it they are for listening only. */
  record?: SayItTarget;
}

/** A lesson's words and sentences, each with its recording. */
export default function PhraseList({phrases, record}: Props) {
  if (!phrases?.length) return null;
  return record ? <Recordable phrases={phrases} record={record} /> : <List phrases={phrases} />;
}

function Recordable({phrases, record}: {phrases: PlayablePhrase[]; record: SayItTarget}) {
  // Signed addresses run out after five minutes, so fetch fresh ones before then.
  const {data} = useQuery({
    queryKey: myRecordingsKey(record.lectureId),
    queryFn: () => getMyRecordings(record.lectureId),
    staleTime: 60_000,
    refetchInterval: 240_000,
  });
  return <List phrases={phrases} record={record} mine={data} />;
}

function List({phrases, record, mine}: {phrases: PlayablePhrase[]; record?: SayItTarget; mine?: Awaited<ReturnType<typeof getMyRecordings>>}) {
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
            {record && mine?.available && mine.permission !== "not_student" && (
              <SayIt phrase={phrase.text} target={record} mine={mine} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
