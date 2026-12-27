/** One sound at a time across the whole app: starting a recording stops whatever was playing. */
import {useSyncExternalStore} from "react";

export const SLOW_RATE = 0.75;

let element: HTMLAudioElement | null = null;
let playing: {url: string; rate: number} | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

function audio(): HTMLAudioElement {
  if (!element) {
    element = new Audio();
    element.addEventListener("ended", () => {
      playing = null;
      notify();
    });
  }
  return element;
}

/** Plays from the start, at normal speed or slowly. Slow keeps the voice's pitch. */
export function playClip(url: string, rate = 1): void {
  const player = audio() as HTMLAudioElement & {webkitPreservesPitch?: boolean};
  player.pause();
  if (player.src !== url) player.src = url;
  player.preservesPitch = true;
  player.webkitPreservesPitch = true; // older iPhones
  // Setting a new source resets the rate to the default, so set both.
  player.defaultPlaybackRate = rate;
  player.playbackRate = rate;
  try {
    player.currentTime = 0;
  } catch {
    // Not loaded yet: it starts at the beginning anyway.
  }
  const current = {url, rate};
  playing = current;
  notify();
  Promise.resolve(player.play()).catch(() => {
    if (playing === current) {
      playing = null;
      notify();
    }
  });
}

export function stopClip(url?: string): void {
  if (!playing || (url && playing.url !== url)) return;
  element?.pause();
  playing = null;
  notify();
}

/** The speed `url` is playing at, or null when it is not. */
export function usePlayingRate(url: string): number | null {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => (playing?.url === url ? playing.rate : null),
    () => null,
  );
}
