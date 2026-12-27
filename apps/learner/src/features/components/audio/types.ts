/** A question's recordings as a learner gets them: option and response audio keyed by the option's text. */
export interface PlayableAudio {
  question?: string | null;
  options?: Record<string, string>;
  responses?: Record<string, string>;
}

export interface PlayablePhrase {
  text: string;
  translation?: string | null;
  audio_url?: string | null;
}
