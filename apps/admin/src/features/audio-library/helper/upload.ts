/** Turning what an admin picked (audio files and zips) into recordings in the library. */
import {putFile, registerAudio, requestUploadSlots, type ApiAudioFile, type ApiFileError, type ApiUploadSlot} from "../services/audio.service";
import {readZip} from "./zip";

export const AUDIO_EXTENSIONS = ["mp3", "m4a", "wav"] as const;
export const MAX_BYTES = 10 * 1024 * 1024;
const BATCH = 100;
const PARALLEL = 4;

export interface Picked {
  name: string;
  blob: Blob;
}

export const extensionOf = (name: string): string => (name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "");

const isAudio = (name: string) => (AUDIO_EXTENSIONS as readonly string[]).includes(extensionOf(name));
const baseName = (path: string) => path.split(/[\\/]/).pop() ?? "";
/** The server's matching, near enough to catch repeats before asking it: case and accent encoding don't matter. */
const nameKey = (name: string) => name.normalize("NFC").toLowerCase();

/** Audio files from the picked files and zips, plus why anything was left out. Names must be unique. */
export async function collectFiles(files: File[]): Promise<{picked: Picked[]; errors: ApiFileError[]}> {
  const picked: Picked[] = [];
  const errors: ApiFileError[] = [];
  const seen = new Set<string>();
  const add = (name: string, blob: Blob) => {
    const key = nameKey(name);
    if (seen.has(key)) errors.push({file_name: name, message: "Another file in this upload has the same name."});
    else if (blob.size > MAX_BYTES) errors.push({file_name: name, message: "The file is larger than 10 MB."});
    else {
      seen.add(key);
      picked.push({name, blob});
    }
  };

  for (const file of files) {
    if (extensionOf(file.name) !== "zip") {
      if (isAudio(file.name)) add(file.name, file);
      else errors.push({file_name: file.name, message: "Only MP3, M4A, WAV and zip files can be uploaded."});
      continue;
    }
    try {
      for (const entry of await readZip(file)) {
        const name = baseName(entry.name);
        // What Macs and Windows add to a zip without being asked.
        if (entry.name.startsWith("__MACOSX/") || name.startsWith(".") || name.toLowerCase() === "thumbs.db") continue;
        if (!isAudio(name)) {
          errors.push({file_name: name, message: `Not an audio file (in ${file.name}).`});
          continue;
        }
        try {
          add(name, await entry.read(MAX_BYTES));
        } catch (error) {
          errors.push({file_name: name, message: (error as Error).message});
        }
      }
    } catch (error) {
      errors.push({file_name: file.name, message: (error as Error).message});
    }
  }
  return {picked, errors};
}

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({length: Math.ceil(items.length / size)}, (_, i) => items.slice(i * size, (i + 1) * size));

export interface Planned {
  slot: ApiUploadSlot;
  blob: Blob;
}

/** Asks for an upload address for each file, which also says which names are already in the library. */
export async function planUpload(picked: Picked[]): Promise<{planned: Planned[]; errors: ApiFileError[]}> {
  const planned: Planned[] = [];
  const errors: ApiFileError[] = [];
  for (const batch of chunks(picked, BATCH)) {
    const slots = await requestUploadSlots(batch.map((f) => ({file_name: f.name, size_bytes: f.blob.size})));
    // The server answers in the order asked.
    slots.forEach((slot, i) => {
      if (slot.error) errors.push({file_name: slot.file_name, message: slot.error});
      else planned.push({slot, blob: batch[i].blob});
    });
  }
  return {planned, errors};
}

/** Uploads the planned files and records the ones that arrived. */
export async function sendUpload(
  planned: Planned[],
  replace: boolean,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<{saved: ApiAudioFile[]; errors: ApiFileError[]}> {
  const saved: ApiAudioFile[] = [];
  const errors: ApiFileError[] = [];
  const arrived: {file_name: string; object_key: string}[] = [];
  let done = 0;
  onProgress(0, planned.length);

  const queue = [...planned];
  await Promise.all(
    Array.from({length: Math.min(PARALLEL, queue.length)}, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const {slot, blob} = next;
        try {
          await putFile(slot.signed_url!, blob, slot.content_type!);
          arrived.push({file_name: slot.file_name, object_key: slot.object_key!});
        } catch {
          errors.push({file_name: slot.file_name, message: "The upload failed. Check your connection and try again."});
        }
        onProgress(++done, planned.length);
      }
    }),
  );

  for (const batch of chunks(arrived, BATCH)) {
    const result = await registerAudio(batch, replace);
    saved.push(...result.items);
    errors.push(...result.errors);
  }
  return {saved, errors};
}
