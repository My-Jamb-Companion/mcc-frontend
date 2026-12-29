"use client";

/** The microphone: ask for it, record a short clip, and hand it back to play or send. */
import {useCallback, useEffect, useRef, useState} from "react";

export const MAX_SECONDS = 30;

// AAC in MP4 first: every phone can play it. WebM is for browsers that can't record that. Plain "audio/mp4" comes
// last because some browsers put Opus inside it, which older iPhones can't play.
const FORMATS = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

export type RecorderState =
  | {phase: "idle"}
  | {phase: "asking"}
  | {phase: "recording"; seconds: number}
  | {phase: "recorded"; blob: Blob; url: string; durationMs: number}
  | {phase: "failed"; reason: "denied" | "no-microphone" | "unsupported" | "other"};

export const recordingSupported = () =>
  typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

const failureOf = (error: unknown) => {
  const name = (error as {name?: string} | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "no-microphone";
  return "other";
};

export function useRecorder(maxSeconds: number = MAX_SECONDS) {
  const [state, setState] = useState<RecorderState>({phase: "idle"});
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const clip = useRef<string | null>(null);
  // Moves on with every start and on leaving, so a microphone that is granted late is let go, not left open.
  const session = useRef(0);

  /** Lets go of the microphone, so the phone's recording light goes out. */
  const release = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const forget = useCallback(() => {
    if (clip.current) URL.revokeObjectURL(clip.current);
    clip.current = null;
  }, []);

  useEffect(() => {
    return () => {
      session.current += 1;
      if (recorder.current && recorder.current.state !== "inactive") {
        recorder.current.onstop = null;
        recorder.current.stop();
      }
      release();
      forget();
    };
  }, [release, forget]);

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (!recordingSupported()) {
      setState({phase: "failed", reason: "unsupported"});
      return;
    }
    const mine = ++session.current;
    forget();
    setState({phase: "asking"});
    try {
      const media = await navigator.mediaDevices.getUserMedia({audio: true});
      if (mine !== session.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
      const next = new MediaRecorder(media, {...(mimeType ? {mimeType} : {}), audioBitsPerSecond: 64_000});
      const chunks: Blob[] = [];
      const startedAt = Date.now();
      next.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      next.onstop = () => {
        release();
        const blob = new Blob(chunks, {type: next.mimeType || mimeType || "audio/webm"});
        if (!blob.size) {
          setState({phase: "failed", reason: "other"});
          return;
        }
        clip.current = URL.createObjectURL(blob);
        setState({phase: "recorded", blob, url: clip.current, durationMs: Math.min(Date.now() - startedAt, maxSeconds * 1000)});
      };
      recorder.current = next;
      next.start();
      setState({phase: "recording", seconds: 0});
      timer.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        if (seconds >= maxSeconds) stop();
        else setState({phase: "recording", seconds});
      }, 250);
    } catch (error) {
      if (mine !== session.current) return;
      release();
      setState({phase: "failed", reason: failureOf(error)});
    }
  }, [forget, release, stop, maxSeconds]);

  const reset = useCallback(() => {
    forget();
    setState({phase: "idle"});
  }, [forget]);

  return {state, start, stop, reset};
}
