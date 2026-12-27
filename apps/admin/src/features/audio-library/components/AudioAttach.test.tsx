// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {useState, type ReactNode} from "react";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import AudioAttach from "./AudioAttach";
import PhrasesButton from "./PhrasesButton";
import type {Phrase} from "@/src/features/question-editor/types";

const api = vi.hoisted(() => ({listAudio: vi.fn(), lookupAudio: vi.fn()}));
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
