// What a WebP file says about itself in its first thirty bytes: its pixels, and
// whether it carries clear parts. The tests of the pictures read it, so a file
// of the wrong size is found without a library that decodes pictures.

export interface WebpHeader {
  width: number;
  height: number;
  /** The file has a channel for clear parts. A picture can have one and still be solid all over. */
  clear: boolean;
}

export function webpHeader(bytes: Uint8Array): WebpHeader | undefined {
  const word = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 30 || word(0) !== 'RIFF' || word(8) !== 'WEBP') return undefined;
  const three = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  const two = (at: number) => bytes[at] | (bytes[at + 1] << 8);
  switch (word(12)) {
    // The extended form: a byte of flags, then the canvas less one each way.
    case 'VP8X':
      return { width: three(24) + 1, height: three(27) + 1, clear: (bytes[20] & 0x10) !== 0 };
    // Lossy, and never clear.
    case 'VP8 ':
      return { width: two(26) & 0x3fff, height: two(28) & 0x3fff, clear: false };
    // Lossless: fourteen bits each for width and height less one, then one bit for clear parts.
    case 'VP8L': {
      const bits = (bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)) >>> 0;
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, clear: ((bits >>> 28) & 1) === 1 };
    }
  }
  return undefined;
}
