// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {act, cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import PhraseList from "../audio/PhraseList";
import {MAX_SECONDS} from "@mcc/features";
import type {MyRecordings} from "./recordings.service";

const api = vi.hoisted(() => ({getMyRecordings: vi.fn(), sendRecording: vi.fn(), askParentAboutRecording: vi.fn()}));
vi.mock("./recordings.service", () => api);

const PHRASE = "Ẹ kú àárọ̀";
const state = (over: Partial<MyRecordings> = {}): MyRecordings =>
  ({available: true, permission: "allowed", is_child: true, retention_days: 90, recordings: [], ...over});

const stopped = vi.fn();
let supported: string[] = [];
let used = "";

class FakeRecorder {
  static isTypeSupported = (type: string) => supported.includes(type);
  state = "inactive";
  mimeType: string;
  ondataavailable: ((e: {data: Blob}) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_stream: unknown, options: {mimeType?: string}) {
    this.mimeType = options.mimeType ?? "";
    used = this.mimeType;
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({data: new Blob(["voice"])});
    this.onstop?.();
  }
}

const getUserMedia = vi.fn();

beforeEach(() => {
  supported = ["audio/webm;codecs=opus", "audio/webm"];
  getUserMedia.mockReset().mockResolvedValue({getTracks: () => [{stop: stopped}]});
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", {configurable: true, value: {getUserMedia}});
  URL.createObjectURL = vi.fn(() => "blob:clip");
  URL.revokeObjectURL = vi.fn();
  api.getMyRecordings.mockResolvedValue(state());
  api.sendRecording.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function openSayIt() {
  render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}})}>
      <PhraseList phrases={[{text: PHRASE}]} record={{purpose: "course", targetId: "c1", lectureId: "l1"}} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", {name: "Say it"}));
}

const record = async () => {
  fireEvent.click(screen.getByRole("button", {name: "Record"}));
  fireEvent.click(await screen.findByRole("button", {name: "Stop"}));
  await screen.findByRole("button", {name: "Send"});
};

describe("Say it", () => {
  it("records, plays back, redoes and sends", async () => {
    await openSayIt();
    await record();
    expect(screen.getByLabelText("Your recording").getAttribute("src")).toBe("blob:clip");
    expect(stopped).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", {name: "Do it again"}));
    await record();
    fireEvent.click(screen.getByRole("button", {name: "Send"}));

    await waitFor(() => expect(api.sendRecording).toHaveBeenCalledTimes(1));
    expect(api.sendRecording.mock.calls[0][0]).toMatchObject({purpose: "course", targetId: "c1", lectureId: "l1", phrase: PHRASE});
    expect(await screen.findByText("Sent. Well done!")).toBeTruthy();
  });

  it("prefers AAC, which every phone plays, and falls back to WebM", async () => {
    supported = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4"];
    await openSayIt();
    await record();
    expect(used).toBe("audio/mp4;codecs=mp4a.40.2");
    cleanup();

    supported = ["audio/webm;codecs=opus", "audio/mp4"];
    await openSayIt();
    await record();
    expect(used).toBe("audio/webm;codecs=opus");
  });

  it("stops by itself after 30 seconds", async () => {
    await openSayIt();
    vi.useFakeTimers({shouldAdvanceTime: true});
    fireEvent.click(screen.getByRole("button", {name: "Record"}));
    await screen.findByRole("button", {name: "Stop"});

    await act(async () => {
      await vi.advanceTimersByTimeAsync(MAX_SECONDS * 1000 + 500);
    });

    expect(screen.getByRole("button", {name: "Send"})).toBeTruthy();
  });

  it("says how to unblock a refused microphone", async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error("no"), {name: "NotAllowedError"}));
    await openSayIt();
    fireEvent.click(screen.getByRole("button", {name: "Record"}));
    expect((await screen.findByRole("alert")).textContent).toContain("The microphone is blocked");
  });

  it("keeps the recording when sending fails, to try again", async () => {
    api.sendRecording.mockRejectedValueOnce(new Error("offline"));
    await openSayIt();
    await record();
    fireEvent.click(screen.getByRole("button", {name: "Send"}));

    fireEvent.click(await screen.findByRole("button", {name: "Try sending again"}));

    await waitFor(() => expect(api.sendRecording).toHaveBeenCalledTimes(2));
    expect(api.sendRecording.mock.calls[1][0].blob).toBe(api.sendRecording.mock.calls[0][0].blob);
  });

  it("offers to ask a parent instead of recording when recording is off", async () => {
    api.getMyRecordings.mockResolvedValue(state({permission: "needs_parent"}));
    api.askParentAboutRecording.mockResolvedValue(undefined);
    await openSayIt();

    expect(screen.queryByRole("button", {name: "Record"})).toBeNull();
    fireEvent.click(screen.getByRole("button", {name: "Ask my parent"}));
    expect(await screen.findByText("We've asked them.")).toBeTruthy();
  });

  it("shows the stars and comments that came back", async () => {
    api.getMyRecordings.mockResolvedValue(state({recordings: [{
      recording_id: "r1", purpose: "course", target_id: "c1", lecture_id: "l1", course_title: null, phrase_text: PHRASE,
      translation: null, model_audio_url: null, audio_url: "https://a.test/x.m4a", duration_ms: 1, created_at: null,
      reviews: [{reviewer_role: "teacher", reviewer_name: "Tunde Ade", star: true, comment: "Lovely tones", reviewed_at: "t", mine: false}],
    }]}));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PhraseList phrases={[{text: PHRASE}]} record={{purpose: "course", targetId: "c1", lectureId: "l1"}} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", {name: /Say it/}));
    expect(screen.getByText("Teacher Tunde").parentElement?.textContent).toContain("Lovely tones");
  });

  it("is not offered when the server cannot keep recordings", async () => {
    api.getMyRecordings.mockResolvedValue(state({available: false}));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PhraseList phrases={[{text: PHRASE}]} record={{purpose: "course", targetId: "c1", lectureId: "l1"}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(api.getMyRecordings).toHaveBeenCalled());
    expect(screen.queryByRole("button", {name: "Say it"})).toBeNull();
  });
});
