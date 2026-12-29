import {describe, expect, it} from "vitest";
import {encodeWav, nameProblem, recordedExtension, stemOf, suggestName, toLibraryBlob} from "./recording";

describe("recorded files", () => {
  it("keeps AAC as an m4a and makes everything else a wav", async () => {
    const aac = new Blob(["x"], {type: "audio/mp4;codecs=mp4a.40.2"});
    expect(recordedExtension(aac)).toBe("m4a");
    expect(await toLibraryBlob(aac)).toBe(aac);
    for (const type of ["audio/webm;codecs=opus", "audio/ogg", "audio/mp4", "audio/mp4;codecs=opus"]) {
      expect(recordedExtension(new Blob([], {type}))).toBe("wav");
    }
  });

  it("writes a 16-bit mono wav", async () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]), 22_050);
    expect(wav.type).toBe("audio/wav");
    const view = new DataView(await wav.arrayBuffer());
    const text = (at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));
    expect([text(0), text(8), text(36)]).toEqual(["RIFF", "WAVE", "data"]);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(22_050);
    expect(view.getUint32(40, true)).toBe(8);
    expect([view.getInt16(44, true), view.getInt16(46, true), view.getInt16(48, true), view.getInt16(50, true)])
      .toEqual([0, 32767, -32767, 32767]);
  });
});

describe("names", () => {
  it("carries on the numbering of the lesson's other recordings", () => {
    expect(suggestName(["yf_1_1_02.mp3", "yf_1_1_04.mp3", "yf_1_1_03.mp3"], "Hello", 4)).toBe("yf_1_1_05");
    expect(suggestName(["take9.wav"], "Hello", 2)).toBe("take10");
  });

  it("otherwise uses the lesson's title and the phrase's place, keeping tone marks", () => {
    expect(suggestName([], "Lesson 1.1: Good morning", 4)).toBe("lesson-1-1-good-morning_04");
    expect(suggestName(["greeting.mp3"], "Ẹ kú àárọ̀", 1)).toBe("ẹ-kú-àárọ̀_01".normalize("NFC"));
    expect(suggestName([], "???", 1)).toBe("phrase_01");
  });

  it("drops a typed ending and refuses names that can't be saved", () => {
    expect(stemOf("  yf_1.M4A ")).toBe("yf_1");
    expect(stemOf("Lesson 1.1")).toBe("Lesson 1.1");
    expect(nameProblem("")).toBeTruthy();
    expect(nameProblem("a/b")).toBeTruthy();
    expect(nameProblem(".hidden")).toBeTruthy();
    expect(nameProblem("Ẹ kú àárọ̀")).toBeNull();
  });
});
