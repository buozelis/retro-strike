// Small UTF-8 codec so the shared package needs no TextEncoder/TextDecoder global.

export function utf8Encode(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    let cp = ch.codePointAt(0) as number;
    if (cp >= 0xd800 && cp <= 0xdfff) cp = 0xfffd;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
  }
  return out;
}

/** Strict decoder: returns null on malformed or overlong sequences. */
export function utf8Decode(bytes: Uint8Array, start: number, end: number): string | null {
  let out = "";
  let i = start;
  const cont = (): number => {
    const b = i < end ? (bytes[i++] as number) : -1;
    return (b & 0xc0) === 0x80 ? b & 0x3f : -1;
  };
  while (i < end) {
    const b0 = bytes[i++] as number;
    let cp: number;
    if (b0 < 0x80) cp = b0;
    else if (b0 >> 5 === 0x6) {
      const b1 = cont();
      if (b1 < 0) return null;
      cp = ((b0 & 0x1f) << 6) | b1;
      if (cp < 0x80) return null;
    } else if (b0 >> 4 === 0xe) {
      const b1 = cont();
      const b2 = cont();
      if (b1 < 0 || b2 < 0) return null;
      cp = ((b0 & 0x0f) << 12) | (b1 << 6) | b2;
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    } else if (b0 >> 3 === 0x1e) {
      const b1 = cont();
      const b2 = cont();
      const b3 = cont();
      if (b1 < 0 || b2 < 0 || b3 < 0) return null;
      cp = ((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3;
      if (cp < 0x10000 || cp > 0x10ffff) return null;
    } else return null;
    out += String.fromCodePoint(cp);
  }
  return out;
}
