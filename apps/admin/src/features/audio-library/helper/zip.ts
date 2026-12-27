/**
 * Reads the files out of a .zip in the browser (stored or deflated entries), so a zip of recordings can be uploaded
 * file by file. It uses the browser's own decompression, so no zip library is needed.
 */
export interface ZipEntry {
  /** The path inside the zip. */
  name: string;
  /** Uncompressed size, as the zip declares it. */
  size: number;
  /** The entry's bytes; rejects if it turns out larger than `limit`. */
  read: (limit: number) => Promise<Blob>;
}

const END = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

const notZip = () => new Error("That isn't a zip file we can read.");

/** macOS writes accented names as UTF-8 without saying so, so UTF-8 is tried first whatever the zip claims. */
function decodeName(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", {fatal: true}).decode(bytes);
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

async function inflate(data: Blob, limit: number): Promise<Blob> {
  const reader = data.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts: BlobPart[] = [];
  let total = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    total += value.byteLength;
    // The declared size can lie (a "zip bomb"), so the limit is applied to what actually comes out.
    if (total > limit) {
      await reader.cancel();
      throw new Error("The file is too large.");
    }
    parts.push(value as BlobPart);
  }
  return new Blob(parts);
}

export async function readZip(zip: Blob): Promise<ZipEntry[]> {
  // The end-of-directory record sits at the very end, before an optional comment of up to 65,535 bytes.
  const tail = new DataView(await zip.slice(Math.max(0, zip.size - 65_557)).arrayBuffer());
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === END) {
      end = i;
      break;
    }
  }
  if (end < 0) throw notZip();
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  if (count === 0xffff || start === 0xffffffff) throw new Error("That zip is too large. Split it into smaller ones.");

  const directory = new DataView(await zip.slice(start, start + size).arrayBuffer());
  const entries: ZipEntry[] = [];
  let at = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > directory.byteLength || directory.getUint32(at, true) !== CENTRAL) throw notZip();
    const flags = directory.getUint16(at + 8, true);
    const method = directory.getUint16(at + 10, true);
    const compressed = directory.getUint32(at + 20, true);
    const uncompressed = directory.getUint32(at + 24, true);
    const nameLength = directory.getUint16(at + 28, true);
    const extraLength = directory.getUint16(at + 30, true);
    const commentLength = directory.getUint16(at + 32, true);
    const offset = directory.getUint32(at + 42, true);
    const name = decodeName(new Uint8Array(directory.buffer, at + 46, nameLength));
    at += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/")) continue;

    entries.push({
      name,
      size: uncompressed,
      read: async (limit: number) => {
        if (flags & 1) throw new Error("The file is password protected.");
        if (method !== 0 && method !== 8) throw new Error("The zip uses a compression we can't read.");
        if (uncompressed > limit) throw new Error("The file is too large.");
        const header = new DataView(await zip.slice(offset, offset + 30).arrayBuffer());
        if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL) throw notZip();
        const from = offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
        const data = zip.slice(from, from + compressed);
        return method === 0 ? data : inflate(data, limit);
      },
    });
  }
  return entries;
}
