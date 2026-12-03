import { utf8Encode } from "./utf8";

/** Reusable little-endian byte writer. Call `resetWriter` before each message. */
export interface Writer {
  bytes: Uint8Array<ArrayBuffer>;
  view: DataView;
  pos: number;
}

export function createWriter(capacity = 512): Writer {
  const bytes = new Uint8Array(capacity);
  return { bytes, view: new DataView(bytes.buffer), pos: 0 };
}

export function resetWriter(w: Writer): void {
  w.pos = 0;
}

/** View of the bytes written so far (shares the writer's buffer). */
export function writtenBytes(w: Writer): Uint8Array<ArrayBuffer> {
  return w.bytes.subarray(0, w.pos);
}

function ensure(w: Writer, extra: number): void {
  const needed = w.pos + extra;
  if (needed <= w.bytes.length) return;
  const grown = new Uint8Array(Math.max(needed, w.bytes.length * 2));
  grown.set(w.bytes.subarray(0, w.pos));
  w.bytes = grown;
  w.view = new DataView(grown.buffer);
}

export function writeU8(w: Writer, value: number): void {
  ensure(w, 1);
  w.view.setUint8(w.pos, value);
  w.pos += 1;
}

export function writeU16(w: Writer, value: number): void {
  ensure(w, 2);
  w.view.setUint16(w.pos, value, true);
  w.pos += 2;
}

export function writeU32(w: Writer, value: number): void {
  ensure(w, 4);
  w.view.setUint32(w.pos, value >>> 0, true);
  w.pos += 4;
}

export function writeF32(w: Writer, value: number): void {
  ensure(w, 4);
  w.view.setFloat32(w.pos, value, true);
  w.pos += 4;
}

/** u8 byte length + UTF-8 bytes. Throws if longer than 255 bytes. */
export function writeStr(w: Writer, text: string): void {
  const encoded = utf8Encode(text);
  if (encoded.length > 255) throw new Error("string too long");
  writeU8(w, encoded.length);
  ensure(w, encoded.length);
  w.bytes.set(encoded, w.pos);
  w.pos += encoded.length;
}
