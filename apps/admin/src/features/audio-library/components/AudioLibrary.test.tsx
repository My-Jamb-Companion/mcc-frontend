// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import AudioLibrary from "./AudioLibrary";

const api = vi.hoisted(() => ({
  listAudio: vi.fn(), requestUploadSlots: vi.fn(), putFile: vi.fn(), registerAudio: vi.fn(), getAudioUsage: vi.fn(), deleteAudio: vi.fn(),
}));
vi.mock("../services/audio.service", () => api);
vi.mock("@mcc/ui", async (real) => ({...(await real<object>()), showSuccess: vi.fn(), showError: vi.fn()}));

const recording = (over = {}) => ({
  audio_id: "a1", file_name: "yf_1_1_01.mp3", url: "https://cdn/a.mp3", content_type: "audio/mpeg", size_bytes: 20480,
  updated_at: "2026-12-27T10:00:00Z", used_in: 0, ...over,
});

const renderIt = () =>
  render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
      <AudioLibrary />
    </QueryClientProvider>,
  );

const pick = (label: string, names: string[]) =>
  fireEvent.change(screen.getByLabelText(label), {target: {files: names.map((n) => new File(["x"], n))}});

beforeEach(() => {
  api.listAudio.mockResolvedValue({items: [recording()], total: 1, limit: 50, offset: 0});
  api.requestUploadSlots.mockImplementation(async (files: {file_name: string}[]) =>
    files.map((f) => ({file_name: f.file_name, exists: f.file_name === "yf_1_1_01.mp3", signed_url: "u", object_key: `audio/${f.file_name}`, content_type: "audio/mpeg"})));
  api.registerAudio.mockImplementation(async (files: {file_name: string}[]) => ({items: files, errors: []}));
  api.putFile.mockResolvedValue(undefined);
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  window.HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AudioLibrary", () => {
  it("lists recordings and plays one", async () => {
    renderIt();
    expect(await screen.findByText("yf_1_1_01.mp3")).toBeInTheDocument();
    expect(screen.getByText("20 KB · not used yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "Play yf_1_1_01.mp3"}));
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getByRole("button", {name: "Stop yf_1_1_01.mp3"})).toHaveAttribute("aria-pressed", "true");
  });

  it("uploads new files straight away", async () => {
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    pick("Choose audio files or a zip", ["new.mp3"]);
    await waitFor(() => expect(api.registerAudio).toHaveBeenCalledWith([{file_name: "new.mp3", object_key: "audio/new.mp3"}], false));
  });

  it("asks before replacing, and can skip the names already there", async () => {
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    pick("Choose audio files or a zip", ["yf_1_1_01.mp3", "new.mp3"]);
    expect(await screen.findByText("Some names are already in the library")).toBeInTheDocument();
    expect(api.putFile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Skip them"}));
    await waitFor(() => expect(api.registerAudio).toHaveBeenCalledWith([{file_name: "new.mp3", object_key: "audio/new.mp3"}], false));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already in the library, so it was skipped.");
  });

  it("replaces them when told to", async () => {
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    pick("Choose audio files or a zip", ["yf_1_1_01.mp3"]);
    fireEvent.click(await screen.findByRole("button", {name: "Replace them"}));
    await waitFor(() => expect(api.registerAudio).toHaveBeenCalledWith(expect.anything(), true));
  });

  it("replaces one recording from its row, keeping its name", async () => {
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    fireEvent.click(screen.getByRole("button", {name: "Replace"}));
    pick("Choose the replacement file", ["take two.mp3"]);
    await waitFor(() => expect(api.registerAudio).toHaveBeenCalledWith([{file_name: "yf_1_1_01.mp3", object_key: "audio/yf_1_1_01.mp3"}], true));
  });

  it("warns where a recording is used before deleting it", async () => {
    api.getAudioUsage.mockResolvedValue({used_in: 1, places: [{kind: "lesson phrase", title: "Greetings"}]});
    api.deleteAudio.mockResolvedValue(undefined);
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    fireEvent.click(screen.getByRole("button", {name: "Delete"}));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("alert")).toHaveTextContent("lesson phrase: Greetings");
    expect(api.deleteAudio).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", {name: "Delete anyway"}));
    await waitFor(() => expect(api.deleteAudio).toHaveBeenCalledWith("a1", true));
  });

  it("deletes an unused recording without forcing", async () => {
    api.getAudioUsage.mockResolvedValue({used_in: 0, places: []});
    api.deleteAudio.mockResolvedValue(undefined);
    renderIt();
    await screen.findByText("yf_1_1_01.mp3");
    fireEvent.click(screen.getByRole("button", {name: "Delete"}));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", {name: "Delete"}));
    await waitFor(() => expect(api.deleteAudio).toHaveBeenCalledWith("a1", false));
  });
});
