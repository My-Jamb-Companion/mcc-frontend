// @vitest-environment node
import {deflateRawSync} from "node:zlib";
import {describe, expect, it} from "vitest";
import {readZip} from "./zip";

/** A minimal zip, built by hand: each entry stored (0) or deflated (8). The reader does not check CRCs. */
export function makeZip(entries: {name: string; data: string; method?: 0 | 8; flags?: number; declared?: number}[]): Blob {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const {name, data, method = 8, flags = 0, declared} of entries) {
    const nameBytes = Buffer.from(name, "utf-8");
    const raw = Buffer.from(data, "utf-8");
    const packed = method === 8 ? deflateRawSync(raw) : raw;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(declared ?? raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, packed);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(flags, 8);
    record.writeUInt16LE(method, 10);
    record.writeUInt32LE(packed.length, 20);
    record.writeUInt32LE(declared ?? raw.length, 24);
    record.writeUInt16LE(nameBytes.length, 28);
    record.writeUInt32LE(offset, 42);
    central.push(record, nameBytes);
    offset += 30 + nameBytes.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Blob([Buffer.concat([...locals, directory, end])]);
}

const text = async (blob: Blob) => Buffer.from(await blob.arrayBuffer()).toString("utf-8");

describe("readZip", () => {
  it("reads stored and deflated files, and skips folder entries", async () => {
    const entries = await readZip(makeZip([
      {name: "unit1/", data: "", method: 0},
      {name: "unit1/a.mp3", data: "aaaa".repeat(100)},
      {name: "b.wav", data: "bbbb", method: 0},
    ]));
    expect(entries.map((e) => e.name)).toEqual(["unit1/a.mp3", "b.wav"]);
    expect(await text(await entries[0].read(1000))).toBe("aaaa".repeat(100));
    expect(await text(await entries[1].read(1000))).toBe("bbbb");
  });

  it("keeps Yoruba names even when the zip does not say they are UTF-8", async () => {
    const [entry] = await readZip(makeZip([{name: "ọ̀kọ̀ ṣẹ́.mp3", data: "x", flags: 0}]));
    expect(entry.name).toBe("ọ̀kọ̀ ṣẹ́.mp3");
  });

  it("refuses a file that is larger than allowed, even when the zip understates it", async () => {
    const [honest, liar] = await readZip(makeZip([
      {name: "a.mp3", data: "a".repeat(2000)},
      {name: "b.mp3", data: "b".repeat(2000), declared: 10},
    ]));
    await expect(honest.read(1000)).rejects.toThrow("too large");
    await expect(liar.read(1000)).rejects.toThrow("too large");
  });

  it("says so for a password protected file or something that is not a zip", async () => {
    const [locked] = await readZip(makeZip([{name: "a.mp3", data: "x", flags: 1}]));
    await expect(locked.read(100)).rejects.toThrow("password");
    await expect(readZip(new Blob(["not a zip at all"]))).rejects.toThrow("zip");
  });
});
