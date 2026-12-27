"use client";

import {useEffect} from "react";
import {Icon} from "@mcc/ui";
import {playClip, SLOW_RATE, stopClip, usePlayingRate} from "./player";

/**
 * Big play, again and slow buttons for one recording, sized for small fingers. They never select anything, so a
 * learner can hear an option before choosing it. `data-audio` keeps the Smart Zone's Enter key off them.
 */
export default function ListenButtons({url, label, size = "md"}: {url: string; label: string; size?: "md" | "lg"}) {
  const rate = usePlayingRate(url);
  // Stop when this question or lesson leaves the screen.
  useEffect(() => () => stopClip(url), [url]);

  const button = `flex shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 ${
    size === "lg" ? "size-14" : "size-11"
  }`;
  const idle = "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20";
  const active = "border-primary bg-primary text-white";
  const iconSize = size === "lg" ? 26 : 20;

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <button
        type="button" data-audio aria-pressed={rate === 1} aria-label={rate === 1 ? `Stop ${label}` : `Play ${label}`}
        onClick={() => (rate === 1 ? stopClip(url) : playClip(url))}
        className={`${button} ${rate === 1 ? active : idle}`}
      >
        <Icon icon={rate === 1 ? "ph:stop-fill" : "ph:speaker-high-fill"} size={iconSize} />
      </button>
      <button type="button" data-audio aria-label={`Play ${label} again`} onClick={() => playClip(url)} className={`${button} ${idle}`}>
        <Icon icon="ph:arrow-counter-clockwise-bold" size={iconSize} />
      </button>
      <button
        type="button" data-audio aria-pressed={rate === SLOW_RATE} aria-label={`Play ${label} slowly`}
        onClick={() => playClip(url, SLOW_RATE)} className={`${button} ${rate === SLOW_RATE ? active : idle}`}
      >
        <Icon icon="mdi:tortoise" size={iconSize + 2} />
      </button>
    </span>
  );
}
