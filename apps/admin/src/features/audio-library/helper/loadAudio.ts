/** Recordings by id, asked for together: a page of questions makes one request, not one per attached sound. */
import {lookupAudio, type ApiAudioFile} from "../services/audio.service";

const BATCH = 500;
let waiting = new Map<string, {resolve: (file: ApiAudioFile | null) => void; reject: (error: unknown) => void}[]>();

async function flush() {
  const batch = waiting;
  waiting = new Map();
  const ids = [...batch.keys()];
  for (let i = 0; i < ids.length; i += BATCH) {
    const part = ids.slice(i, i + BATCH);
    try {
      const found = new Map((await lookupAudio(part)).map((file) => [file.audio_id, file]));
      part.forEach((id) => batch.get(id)!.forEach((w) => w.resolve(found.get(id) ?? null)));
    } catch (error) {
      part.forEach((id) => batch.get(id)!.forEach((w) => w.reject(error)));
    }
  }
}

/** The recording, or null when it is no longer in the library. */
export function loadAudio(id: string): Promise<ApiAudioFile | null> {
  if (!waiting.size) setTimeout(flush, 0);
  return new Promise((resolve, reject) => {
    waiting.set(id, [...(waiting.get(id) ?? []), {resolve, reject}]);
  });
}
