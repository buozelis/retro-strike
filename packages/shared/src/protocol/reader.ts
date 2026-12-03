import { utf8Decode } from "./utf8";

export class ProtocolError extends Error {}

/** Bounds-checked little-endian reader. Every read throws ProtocolError on truncation. */
export interface Reader {
  bytes: Uint8Array;
  view: DataView;
  pos: number;
}

export function createReader(bytes: Uint8Array): Reader {
  return { bytes, view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), pos: 0 };
}

function need(r: Reader, n: number): void {
  if (r.pos + n > r.bytes.length) throw new ProtocolError("truncated message");
}

export function readU8(r: Reader): number {
  need(r, 1);
  const v = r.view.getUint8(r.pos);
  r.pos += 1;
  return v;
}

export function readU16(r: Reader): number {
  need(r, 2);
  const v = r.view.getUint16(r.pos, true);
  r.pos += 2;
  return v;
}

export function readU32(r: Reader): number {
  need(r, 4);
  const v = r.view.getUint32(r.pos, true);
  r.pos += 4;
  return v;
}

export function readF32(r: Reader): number {
  need(r, 4);
  const v = r.view.getFloat32(r.pos, true);
  r.pos += 4;
  return v;
}

export function readStr(r: Reader): string {
  const length = readU8(r);
  need(r, length);
  const text = utf8Decode(r.bytes, r.pos, r.pos + length);
  if (text === null) throw new ProtocolError("invalid UTF-8");
  r.pos += length;
  return text;
}

export function expectEnd(r: Reader): void {
  if (r.pos !== r.bytes.length) throw new ProtocolError("trailing bytes");
}
