// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {useState, type ReactNode} from "react";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import AudioAttach from "./AudioAttach";
import PhrasesButton from "./PhrasesButton";
import type {Phrase} from "@/src/features/question-editor/types";

const api = vi.hoisted(() => ({
  listAudio: vi.fn(), lookupAudio: vi.fn(), requestUploadSlots: vi.fn(), putFile: vi.fn(), registerAudio: vi.fn(),
}));
vi.mock("../services/audio.service", () => api);

const file = (id: string) => ({audio_id: id, file_name: `${id}.mp3`, url: `https://cdn/${id}`, content_type: "audio/mpeg", size_bytes: 1, updated_at: "", used_in: 0});

const wrap = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>{node}</QueryClientProvider>);

function Holder({start}: {start?: string}) {
  const [value, setValue] = useState(start);
  return (<><AudioAttach value={value} onChange={setValue} label="option A" /><output>{value ?? "none"}</output></>);
}

beforeEach(() => {
  api.listAudio.mockResolvedValue({items: [file("yf_1")], total: 1, limit: 50, offset: 0});
  api.lookupAudio.mockImplementation(async (ids: string[]) => ids.filter((i) => i !== "gone").map(file));
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("AudioAttach", () => {
  it("picks a recording from the library, then removes it", async () => {
    wrap(<Holder />);
    fireEvent.click(screen.getByRole("button", {name: "Add audio to option A"}));
    fireEvent.click(await screen.findByRole("button", {name: "Use"}));
    expect(screen.getByRole("status")).toHaveTextContent("yf_1");
    expect(screen.getByRole("button", {name: "Change audio of option A"})).toHaveTextContent("yf_1.mp3");
    fireEvent.click(screen.getByRole("button", {name: "Remove audio from option A"}));
    expect(screen.getByRole("status")).toHaveTextContent("none");
  });

  it("asks for all the names on a page in one request, and says when one was deleted", async () => {
    wrap(<><Holder start="yf_1" /><Holder start="yf_2" /><Holder start="gone" /></>);
    expect(await screen.findByText("yf_2.mp3")).toBeInTheDocument();
    expect(await screen.findByText("Recording was deleted")).toBeInTheDocument();
    expect(api.lookupAudio).toHaveBeenCalledTimes(1);
  });
});

describe("PhrasesButton", () => {
  it("keeps the phrases written, leaving out empty rows", async () => {
    const onChange = vi.fn<(phrases: Phrase[]) => void>();
    wrap(<PhrasesButton lessonTitle="Hello" phrases={undefined} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", {name: "Phrases of Hello"}));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Phrase 1"), {target: {value: "Ẹ kú àárọ̀"}});
    fireEvent.change(within(dialog).getByLabelText("Meaning of phrase 1"), {target: {value: "Good morning"}});
    fireEvent.click(within(dialog).getByRole("button", {name: "Add phrase"}));
    fireEvent.click(within(dialog).getByRole("button", {name: "Keep phrases"}));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0][0]).toMatchObject([{text: "Ẹ kú àárọ̀", translation: "Good morning"}]);
    expect(onChange.mock.calls[0][0]).toHaveLength(1);
  });
});

describe("recording a phrase", () => {
  const released = vi.fn();
  const getUserMedia = vi.fn();

  class FakeRecorder {
    static isTypeSupported = (type: string) => type === "audio/mp4;codecs=mp4a.40.2";
    state = "inactive";
    mimeType: string;
    ondataavailable: ((e: {data: Blob}) => void) | null = null;
    onstop: (() => void) | null = null;
    constructor(_stream: unknown, options: {mimeType?: string}) {
      this.mimeType = options.mimeType ?? "";
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({data: new Blob(["sound"])});
      this.onstop?.();
    }
  }

  const phrases: Phrase[] = [{id: "a", text: "Ẹ káàárọ̀", audioId: "yf_1"}, {id: "b", text: "Káàárọ̀"}];
  const onChange = vi.fn<(rows: Phrase[]) => void>();

  beforeEach(() => {
    getUserMedia.mockReset().mockResolvedValue({getTracks: () => [{stop: released}]});
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    Object.defineProperty(navigator, "mediaDevices", {configurable: true, value: {getUserMedia}});
    URL.createObjectURL = vi.fn(() => "blob:clip");
    URL.revokeObjectURL = vi.fn();
    api.requestUploadSlots.mockImplementation(async (files: {file_name: string}[]) =>
      files.map((f) => ({file_name: f.file_name, exists: f.file_name === "taken.m4a", signed_url: "https://put", object_key: "audio/1.m4a", content_type: "audio/mp4"})));
    api.registerAudio.mockImplementation(async (files: {file_name: string}[]) => ({
      items: [{...file("new"), file_name: files[0].file_name}], errors: [],
    }));
  });

  async function record() {
    wrap(<PhrasesButton lessonTitle="Greetings" phrases={phrases} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", {name: "Phrases of Greetings"}));
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText("yf_1.mp3");
    fireEvent.click(dialog.getByRole("button", {name: "Record audio for phrase 2"}));
    fireEvent.click(await dialog.findByRole("button", {name: "Stop"}));
    return dialog;
  }

  it("records, names, saves to the library and attaches it", async () => {
    const dialog = await record();
    expect(released).toHaveBeenCalled();
    // The next number after the recording already on this lesson.
    expect(dialog.getByRole("textbox", {name: /File name/})).toHaveValue("yf_2");
    expect(dialog.getByRole("button", {name: "Keep phrases"})).toBeDisabled();
    expect(dialog.getByRole("button", {name: "Record audio for phrase 1"})).toBeDisabled();
    fireEvent.click(dialog.getByRole("button", {name: "Save and use"}));
    expect(await dialog.findByRole("button", {name: "Change audio of phrase 2"})).toHaveTextContent("yf_2.m4a");
    expect(api.putFile).toHaveBeenCalledWith("https://put", expect.any(Blob), "audio/mp4");
    expect(api.registerAudio).toHaveBeenCalledWith([{file_name: "yf_2.m4a", object_key: "audio/1.m4a"}], false);
    fireEvent.click(dialog.getByRole("button", {name: "Keep phrases"}));
    expect(onChange.mock.calls[0][0].map((p) => p.audioId)).toEqual(["yf_1", "new"]);
  });

  it("asks for another name when that one is taken, without replacing anything", async () => {
    const dialog = await record();
    fireEvent.change(dialog.getByRole("textbox", {name: /File name/}), {target: {value: "taken"}});
    fireEvent.click(dialog.getByRole("button", {name: "Save and use"}));
    expect(await dialog.findByRole("alert")).toHaveTextContent("taken.m4a is already in the library");
    expect(api.putFile).not.toHaveBeenCalled();
    expect(api.registerAudio).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", {name: "Discard"}));
    expect(dialog.getByRole("button", {name: "Keep phrases"})).toBeEnabled();
  });

  it("says when the microphone is blocked", async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error("no"), {name: "NotAllowedError"}));
    wrap(<PhrasesButton lessonTitle="Greetings" phrases={phrases} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", {name: "Phrases of Greetings"}));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", {name: "Record audio for phrase 2"}));
    expect(await dialog.findByRole("alert")).toHaveTextContent("microphone is blocked");
    expect(dialog.getByRole("button", {name: "Try again"})).toBeInTheDocument();
  });
});
