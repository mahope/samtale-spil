import { describe, expect, it } from "vitest";
import { makeQr, qrSvgPath, reedSolomonGenerator, reedSolomonRemainder, type QrMatrix } from "@/lib/qr";

const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [1, 1, 2, 2, 4, 4, 4, 4, 5, 5];
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Independent reader: format info -> mask -> unmask -> codewords -> de-interleave -> check Reed-Solomon -> text. */
function decode(m: QrMatrix): string {
  const size = m.length;
  const ver = (size - 17) / 4;
  // format information, first copy: row 8 / column 8 around the top-left finder
  let fmt = 0;
  const pos1: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  pos1.forEach(([x, y], i) => {
    if (m[y][x]) fmt |= 1 << i;
  });
  fmt ^= 0x5412;
  expect(fmt >>> 13).toBe(0); // error correction level M
  const mask = (fmt >>> 10) & 7;

  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) fn[y][x] = true;
  };
  mark(0, 0, 9, 9);
  mark(size - 8, 0, 8, 9);
  mark(0, size - 8, 9, 8);
  mark(6, 0, 1, size);
  mark(0, 6, size, 1);
  const n = ver === 1 ? 0 : Math.floor(ver / 7) + 2;
  const step = n ? Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2 : 0;
  const al = n ? [6] : [];
  for (let p = size - 7; al.length < n; p -= step) al.splice(1, 0, p);
  al.forEach((ax, i) =>
    al.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
      mark(ax - 2, ay - 2, 5, 5);
    }),
  );
  if (ver >= 7) {
    mark(size - 11, 0, 3, 6);
    mark(0, size - 11, 6, 3);
  }

  const bits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fn[y][x]) bits.push(m[y][x] !== MASKS[mask](x, y) ? 1 : 0);
      }
  }
  const words: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));

  const nb = BLOCKS[ver - 1];
  const ecc = ECC[ver - 1];
  const numShort = nb - (words.length % nb);
  const shortLen = Math.floor(words.length / nb);
  const blocks: number[][] = Array.from({ length: nb }, () => []);
  let k = 0;
  for (let i = 0; i < shortLen + 1; i++)
    for (let j = 0; j < nb; j++) {
      if (i === shortLen - ecc && j < numShort) continue; // short blocks have no byte here
      blocks[j].push(words[k++]);
    }
  const data: number[] = [];
  const gen = reedSolomonGenerator(ecc);
  for (const b of blocks) {
    const body = b.slice(0, b.length - ecc);
    expect(reedSolomonRemainder(body, gen)).toEqual(b.slice(b.length - ecc)); // the error correction matches the data
    data.push(...body);
  }
  const bitStr = data.map((v) => v.toString(2).padStart(8, "0")).join("");
  expect(bitStr.slice(0, 4)).toBe("0100"); // byte mode
  const countBits = ver >= 10 ? 16 : 8;
  const len = parseInt(bitStr.slice(4, 4 + countBits), 2);
  const out: number[] = [];
  for (let i = 0; i < len; i++) out.push(parseInt(bitStr.slice(4 + countBits + i * 8, 12 + countBits + i * 8), 2));
  return new TextDecoder().decode(new Uint8Array(out));
}

describe("qr", () => {
  it("writes valid format information (BCH) for level M, and both copies agree", () => {
    const m = makeQr("https://snakkespil.dk/app/");
    const size = m.length;
    const copy1: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    const copy2: [number, number][] = [
      ...Array.from({ length: 8 }, (_, i) => [size - 1 - i, 8] as [number, number]),
      ...Array.from({ length: 7 }, (_, i) => [8, size - 7 + i] as [number, number]),
    ];
    const read = (cells: [number, number][]) => cells.reduce((v, [x, y], i) => (m[y][x] ? v | (1 << i) : v), 0);
    const fmt = read(copy1);
    expect(read(copy2)).toBe(fmt);
    const data = (fmt ^ 0x5412) >>> 10;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    expect(((data << 10) | rem) ^ 0x5412).toBe(fmt);
    expect(data >>> 3).toBe(0); // level M
  });

  it.each([
    "A",
    "https://snakkespil.dk/app/?ref=qr",
    "https://goodtalkcards.com/app/?ref=qr",
    "https://snakkespil.dk/spoergsmaal/parforhold/?utm_source=skaerm&utm_medium=qr&utm_campaign=app-side",
    "æøå Snakkespil".repeat(8),
    "x".repeat(150),
  ])("round-trips %s", (text) => {
    expect(decode(makeQr(text))).toBe(text);
  });

  it("makes a square, symmetric finder pattern and a dark module", () => {
    const m = makeQr("https://snakkespil.dk/app/");
    const size = m.length;
    expect((size - 17) % 4).toBe(0);
    for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      for (let i = 0; i < 7; i++) {
        expect(m[oy][ox + i]).toBe(true);
        expect(m[oy + 6][ox + i]).toBe(true);
        expect(m[oy + i][ox]).toBe(true);
        expect(m[oy + i][ox + 6]).toBe(true);
      }
      expect(m[oy + 1][ox + 1]).toBe(false);
      expect(m[oy + 3][ox + 3]).toBe(true);
    }
    expect(m[size - 8][8]).toBe(true);
  });

  it("refuses text that does not fit", () => {
    expect(() => makeQr("x".repeat(400))).toThrow();
  });

  it("draws an SVG path that covers every dark module once", () => {
    const m = makeQr("https://snakkespil.dk/app/");
    const { d, size } = qrSvgPath(m);
    expect(size).toBe(m.length + 8);
    const dark = m.flat().filter(Boolean).length;
    const cells = [...d.matchAll(/M\d+ \d+h(\d+)v1h-\d+z/g)].reduce((sum, r) => sum + Number(r[1]), 0);
    expect(cells).toBe(dark);
  });
});
