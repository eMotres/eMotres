// Width and height of a picture in public/, read from the head of the file.
// For the tests: a page states these numbers so that the browser can keep the
// place free before the picture has arrived.
import { readFileSync } from 'node:fs';

export function pictureSize(path: string): [width: number, height: number] {
  const file = readFileSync(new URL(`../../public${path}`, import.meta.url));
  if (file.toString('latin1', 1, 4) === 'PNG') return [file.readUInt32BE(16), file.readUInt32BE(20)];
  if (file.toString('latin1', 8, 12) === 'WEBP') {
    const kind = file.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)];
    if (kind === 'VP8 ') return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
    const bits = file.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  // JPEG: a chain of blocks; the one that starts the picture carries the size.
  for (let at = 2; file[at] === 0xff; at += 2 + file.readUInt16BE(at + 2)) {
    if (file[at + 1] >= 0xc0 && file[at + 1] <= 0xc3) return [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)];
  }
  throw new Error(`${path}: neither PNG, WebP nor JPEG`);
}
