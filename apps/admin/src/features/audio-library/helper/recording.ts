/** Turning a microphone clip into a file the audio library takes, and naming it. */
import {extensionOf} from "./upload";

/** Speech needs no more than this, and it keeps a WAV small. */
const WAV_RATE = 22_050;

/** AAC in MP4 is already an M4A. Anything else a browser records (WebM, Ogg) is turned into WAV when saved. */
export const recordedExtension = (blob: Blob): "m4a" | "wav" => (/mp4a/i.test(blob.type) ? "m4a" : "wav");

/** 16-bit mono WAV from samples between -1 and 1. */
export function encodeWav(samples: Float32Array, rate: number): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view.buffer], {type: "audio/wav"});
}

async function toWav(blob: Blob): Promise<Blob> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * WAV_RATE), WAV_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return encodeWav((await offline.startRendering()).getChannelData(0), WAV_RATE);
  } finally {
    await context.close();
  }
}

export const toLibraryBlob = (blob: Blob): Promise<Blob> =>
  recordedExtension(blob) === "m4a" ? Promise.resolve(blob) : toWav(blob);

/** The name without an audio ending the admin may have typed, since the right one is added for them. */
export const stemOf = (typed: string) => typed.trim().replace(/\.(mp3|m4a|wav)$/i, "").trim();

/** Why this name cannot be used, or null. The server has the last word. */
export function nameProblem(stem: string): string | null {
  if (!stem) return "Give the recording a name.";
  if (/[\\/]/.test(stem)) return "A name can't have / or \\ in it.";
  if (stem.startsWith(".")) return "A name can't start with a full stop.";
  if (stem.length > 190) return "That name is too long.";
  return null;
}

const NUMBERED = /^(.*?)(\d+)$/;

/**
 * A name to start from. When the lesson's other recordings are numbered (yf_1_1_02, yf_1_1_03), the next number;
 * otherwise the lesson's title and the phrase's place in it.
 */
export function suggestName(taken: string[], lessonTitle: string, position: number): string {
  const numbered = taken
    .map((name) => (extensionOf(name) ? name.slice(0, name.lastIndexOf(".")) : name).match(NUMBERED))
    .filter((match): match is RegExpMatchArray => match !== null);
  const last = numbered.at(-1);
  if (last) {
    const [, prefix, digits] = last;
    const highest = Math.max(...numbered.filter((m) => m[1] === prefix).map((m) => Number(m[2])));
    return `${prefix}${String(highest + 1).padStart(digits.length, "0")}`;
  }
  const title = lessonTitle.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `${title || "phrase"}_${String(position).padStart(2, "0")}`;
}
