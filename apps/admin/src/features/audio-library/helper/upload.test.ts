// @vitest-environment node
import {beforeEach, describe, expect, it, vi} from "vitest";
import {makeZip} from "./zip.test";
import {collectFiles, planUpload, sendUpload} from "./upload";

const api = vi.hoisted(() => ({requestUploadSlots: vi.fn(), putFile: vi.fn(), registerAudio: vi.fn()}));
vi.mock("../services/audio.service", () => api);

const file = (name: string, data = "x") => new File([data], name);

beforeEach(() => {
  vi.clearAllMocks();
  api.requestUploadSlots.mockImplementation(async (files: {file_name: string}[]) =>
    files.map((f) => ({file_name: f.file_name, signed_url: `https://s3/${f.file_name}`, object_key: `audio/${f.file_name}`, content_type: "audio/mpeg"})));
  api.registerAudio.mockImplementation(async (files: {file_name: string}[]) => ({items: files, errors: []}));
  api.putFile.mockResolvedValue(undefined);
});

describe("collectFiles", () => {
  it("opens zips, drops what computers add to them, and explains what was left out", async () => {
    const zip = new File([await makeZip([
      {name: "yf/yf_1_1_01.mp3", data: "a"},
      {name: "__MACOSX/yf/._yf_1_1_01.mp3", data: "junk"},
      {name: "yf/.DS_Store", data: "junk"},
      {name: "yf/notes.txt", data: "hi"},
    ]).arrayBuffer()], "unit1.zip");
    const {picked, errors} = await collectFiles([zip, file("b.m4a"), file("c.ogg")]);
    expect(picked.map((p) => p.name)).toEqual(["yf_1_1_01.mp3", "b.m4a"]);
    expect(errors.map((e) => e.file_name)).toEqual(["notes.txt", "c.ogg"]);
  });

  it("refuses a second file with the same name, ignoring case and accent typing", async () => {
    const {picked, errors} = await collectFiles([file("ọmọ́.mp3".normalize("NFC")), file("Ọmọ́.MP3".normalize("NFD"))]);
    expect(picked).toHaveLength(1);
    expect(errors[0].message).toContain("same name");
  });

  it("refuses files over 10 MB and unreadable zips", async () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.mp3");
    const {picked, errors} = await collectFiles([big, file("broken.zip")]);
    expect(picked).toEqual([]);
    expect(errors.map((e) => e.file_name)).toEqual(["big.mp3", "broken.zip"]);
  });
});

describe("planUpload and sendUpload", () => {
  const picked = (n: number) => Array.from({length: n}, (_, i) => ({name: `f${i}.mp3`, blob: new Blob(["x"])}));

  it("works in batches of 100 and records what arrived", async () => {
    const {planned} = await planUpload(picked(150));
    expect(api.requestUploadSlots).toHaveBeenCalledTimes(2);
    const progress: number[] = [];
    const {saved, errors} = await sendUpload(planned, false, (done) => progress.push(done));
    expect(saved).toHaveLength(150);
    expect(errors).toEqual([]);
    expect(api.registerAudio).toHaveBeenCalledTimes(2);
    expect(progress.at(-1)).toBe(150);
  });

  it("reports a failed upload and still records the others", async () => {
    api.putFile.mockImplementation(async (url: string) => {
      if (url.endsWith("f1.mp3")) throw new Error("network");
    });
    const {planned} = await planUpload(picked(3));
    const {saved, errors} = await sendUpload(planned, true);
    expect(saved.map((s) => s.file_name)).toEqual(expect.arrayContaining(["f0.mp3", "f2.mp3"]));
    expect(saved).toHaveLength(2);
    expect(errors).toEqual([{file_name: "f1.mp3", message: expect.stringContaining("upload failed")}]);
    expect(api.registerAudio.mock.calls[0][1]).toBe(true);
  });

  it("passes on why the server would not take a file", async () => {
    api.requestUploadSlots.mockResolvedValue([{file_name: "f0.mp3", error: "The file is empty."}]);
    const {planned, errors} = await planUpload(picked(1));
    expect(planned).toEqual([]);
    expect(errors).toEqual([{file_name: "f0.mp3", message: "The file is empty."}]);
  });
});
