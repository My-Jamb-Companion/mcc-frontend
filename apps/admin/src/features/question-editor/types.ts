/** How a question is answered. The editor writes "single" / "multiple"; questions
 * loaded from the API carry the API's spelling, so both are accepted. */
export type QuestionKind =
  | "single"
  | "multiple"
  | "single_choice"
  | "multi_choice"
  | "long_short_answer";

export type Option = {
  id: string;
  text: string;
  isCorrect: boolean;
  /** Practice only: what the student reads after choosing this option, whether it is right or wrong. */
  response?: string;
  /** Recordings from the audio library, for the option and for its response. They move with the option. */
  audioId?: string;
  responseAudioId?: string;
};

export type CreatPracticeQuestionType = {
  id: string;
  type: QuestionKind;
  question: string;
  description?: string;
  /** A mock exam's questions only: directions shown above the question, and a reading passage it refers to.
   * Questions that carry the same text share it (a passage with five questions under it). */
  instruction?: string;
  passage?: string;
  /** A mock exam's questions only: the topic the result groups this question under. */
  topic?: string;
  options: Option[];
  explanation?: string;
  /** A recording from the audio library that reads or goes with the question. */
  audioId?: string;
};

/** A question's recordings as the API stores them: `options` and `responses` line up with its options. */
export interface ApiQuestionAudio {
  question?: string | null;
  options?: (string | null)[];
  responses?: (string | null)[];
}

/** A word or sentence on a lesson, to hear and repeat. */
export type Phrase = {
  id: string;
  text: string;
  translation?: string;
  audioId?: string;
};

export interface ApiPhrase {
  text: string;
  translation?: string | null;
  audio_id?: string | null;
}

export const isMultiple = (type: QuestionKind): boolean => type === "multiple" || type === "multi_choice";

export function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

/** A blank question with two empty options, as "Add question" creates. */
export function blankQuestion(): CreatPracticeQuestionType {
  return {
    id: uid(),
    type: "single",
    question: "",
    options: [
      {id: uid(), text: "", isCorrect: false},
      {id: uid(), text: "", isCorrect: false},
    ],
  };
}

/** The responses of a question's options, in option order (null where none was written). */
export function optionResponses(question: CreatPracticeQuestionType): (string | null)[] {
  return question.options.map((o) => o.response?.trim() || null);
}

/** True when at least one option has a response written. */
export const hasResponses = (question: CreatPracticeQuestionType): boolean =>
  question.options.some((o) => !!o.response?.trim());

/** The `audio` to send with a question, or undefined when nothing is attached. Response recordings go only where the
 * written responses do. */
export function questionAudio(question: CreatPracticeQuestionType, withResponses = true): ApiQuestionAudio | undefined {
  const options = question.options.map((o) => o.audioId ?? null);
  const responses = question.options.map((o) => (withResponses ? (o.responseAudioId ?? null) : null));
  if (!question.audioId && !options.some(Boolean) && !responses.some(Boolean)) return undefined;
  return {question: question.audioId ?? null, options, responses};
}

/** The recording fields of the option at `index`, from a question's stored audio. */
export function optionAudio(audio: ApiQuestionAudio | null | undefined, index: number, withResponses = true): Pick<Option, "audioId" | "responseAudioId"> {
  const own = audio?.options?.[index];
  const response = withResponses ? audio?.responses?.[index] : undefined;
  return {...(own ? {audioId: own} : {}), ...(response ? {responseAudioId: response} : {})};
}

/** Phrases to send with a lesson; rows with no text yet are left out. */
export function toApiPhrases(phrases: Phrase[] | undefined): ApiPhrase[] | undefined {
  const written = (phrases ?? []).filter((p) => p.text.trim());
  if (!written.length) return undefined;
  return written.map((p) => ({text: p.text.trim(), translation: p.translation?.trim() || null, audio_id: p.audioId ?? null}));
}

export function fromApiPhrases(phrases: ApiPhrase[] | null | undefined): Phrase[] | undefined {
  if (!phrases?.length) return undefined;
  return phrases.map((p) => ({
    id: uid(), text: p.text, ...(p.translation ? {translation: p.translation} : {}), ...(p.audio_id ? {audioId: p.audio_id} : {}),
  }));
}
