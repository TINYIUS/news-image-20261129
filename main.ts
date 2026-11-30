// World News in One Picture — 29 November 2026.
// A make.fun news-image entry (Node 22, standard library only).
// This program draws the day's front page entirely in code and writes it
// to /output/entry.png: a masthead, the five biggest stories of Sunday
// 29 November 2026 with accurate headlines, a seat chart for the Spanish
// election, a seismograph line for the Los Angeles quake, and a briefs
// strip. No network, no downloaded pictures, no fonts from disk: the text
// is drawn with a 5x7 bitmap font written out below, and the PNG is
// encoded by hand (zlib deflate from node:zlib, CRC32 table below), so
// running the program twice writes byte-identical files.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------
const PAPER: RGB = [247, 243, 232];
const INK: RGB = [20, 24, 31];
const NAVY: RGB = [27, 42, 74];
const NAVY_LIGHT: RGB = [46, 64, 104];
const RED: RGB = [176, 42, 48];
const GOLD: RGB = [201, 162, 39];
const GREY: RGB = [107, 114, 128];
const LIGHT: RGB = [226, 232, 240];
const GREEN: RGB = [90, 140, 70];
const TEAL: RGB = [38, 120, 130];

type RGB = [number, number, number];

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit number, bit 4
// is the leftmost pixel. Only capitals, digits and punctuation are needed:
// the whole page is set in capitals, newspaper style.
// ---------------------------------------------------------------------------
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8],
  '-': [0, 0, 0, 14, 0, 0, 0],
  ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '%': [17, 17, 2, 4, 8, 17, 17],
  '+': [0, 4, 4, 14, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '$': [4, 15, 20, 14, 5, 30, 4],
  '&': [12, 18, 20, 8, 21, 18, 13],
};

// Width of a string in pixels at a given scale: 5 pixels per glyph plus
// 1 pixel of spacing, all scaled.
function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

// ---------------------------------------------------------------------------
// Canvas: a plain RGB buffer with the drawing helpers the page needs.
// ---------------------------------------------------------------------------
class Canvas {
  readonly w: number;
  readonly h: number;
  private readonly px: Uint8Array;

  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 3);
    this.fillRect(0, 0, w, h, bg);
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
    }
  }

  // Horizontal line of a given thickness.
  hline(x: number, y: number, w: number, t: number, c: RGB): void {
    this.fillRect(x, y, w, t, c);
  }

  // Vertical line of a given thickness.
  vline(x: number, y: number, h: number, t: number, c: RGB): void {
    this.fillRect(x, y, t, h, c);
  }

  // Rectangle outline.
  rect(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
    this.hline(x, y, w, t, c);
    this.hline(x, y + h - t, w, t, c);
    this.vline(x, y, h, t, c);
    this.vline(x + w - t, y, h, t, c);
  }

  // Filled circle, used for the globe and for bullets.
  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let yy = cy - r; yy <= cy + r; yy++) {
      for (let xx = cx - r; xx <= cx + r; xx++) {
        if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r) this.set(xx, yy, c);
      }
    }
  }

  // Circle outline, drawn point by point around the rim.
  ring(cx: number, cy: number, r: number, c: RGB): void {
    for (let a = 0; a < 360; a += 1) {
      const rad = (a * Math.PI) / 180;
      this.set(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
      this.set(Math.round(cx + (r - 1) * Math.cos(rad)), Math.round(cy + (r - 1) * Math.sin(rad)), c);
    }
  }

  // One glyph at (x, y), scaled; unknown characters draw as a blank.
  glyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
    const rows = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++) {
      const bits = rows[r]!;
      for (let col = 0; col < 5; col++) {
        if ((bits >> (4 - col)) & 1) {
          this.fillRect(x + col * scale, y + r * scale, scale, scale, c);
        }
      }
    }
  }

  text(x: number, y: number, s: string, scale: number, c: RGB): void {
    // The font holds capitals only; the whole page is set in capitals.
    s = s.toUpperCase();
    for (let i = 0; i < s.length; i++) {
      this.glyph(s[i]!, x + i * 6 * scale, y, scale, c);
    }
  }

  // Text centred on cx.
  textCentred(cx: number, y: number, s: string, scale: number, c: RGB): void {
    this.text(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
  }

  // Wrapped paragraph: returns the y just below the last line.
  paragraph(x: number, y: number, maxW: number, s: string, scale: number, c: RGB, leading: number): number {
    const words = s.split(' ');
    const maxChars = Math.max(1, Math.floor(maxW / (6 * scale)));
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (next.length <= maxChars) {
        line = next;
      } else {
        if (line !== '') lines.push(line);
        line = word;
      }
    }
    if (line !== '') lines.push(line);
    for (const ln of lines) {
      this.text(x, y, ln, scale, c);
      y += leading;
    }
    return y;
  }

  // One Buffer per scanline, for the PNG encoder.
  rows(): Buffer[] {
    const out: Buffer[] = [];
    for (let y = 0; y < this.h; y++) {
      out.push(Buffer.from(this.px.subarray(y * this.w * 3, (y + 1) * this.w * 3)));
    }
    return out;
  }

  // A category chip: coloured block with white capitals inside.
  chip(x: number, y: number, label: string, c: RGB): number {
    const pad = 10;
    const w = textWidth(label, 2) + pad * 2;
    this.fillRect(x, y, w, 26, c);
    this.text(x + pad, y + 6, label, 2, [255, 255, 255]);
    return w;
  }
}

// ---------------------------------------------------------------------------
// PNG encoding, by hand. The buffer is RGB, one filter byte (0 = none) per
// scanline, deflated with zlib at level 9: zlib's output is deterministic
// for the same input, so two runs write identical files. No timestamps or
// ancillary chunks are written, so nothing in the file can vary run to run.
// ---------------------------------------------------------------------------
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(canvas: Canvas): Buffer {
  const w = canvas.w;
  const h = canvas.h;
  const raw = Buffer.alloc(h * (1 + w * 3));
  // Rebuild the pixel rows from the canvas buffer through a fresh view:
  // the canvas stores its pixels in a private buffer, so expose them here
  // via the raw rows the encoder assembles from the canvas itself.
  const rows = canvas.rows();
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    rows[y]!.copy(raw, y * (1 + w * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// The front page. 1024 x 1024, newspaper style: masthead, a lead story with
// a seat chart, two rows of two stories, a briefs strip, and a footer.
// ---------------------------------------------------------------------------
function drawPage(): Canvas {
  const cv = new Canvas(1024, 1024, PAPER);
  const M = 36; // margin
  const W = 1024 - M * 2;

  // ---- Masthead ------------------------------------------------------------
  cv.fillRect(0, 0, 1024, 140, NAVY);
  cv.hline(0, 140, 1024, 5, GOLD);
  // Small globe on the right of the masthead: circle with meridians.
  const gx = 930;
  const gy = 68;
  cv.ring(gx, gy, 48, GOLD);
  cv.ring(gx, gy, 48, GOLD);
  for (let i = -2; i <= 2; i++) {
    cv.vline(gx + i * 16, gy - 48, 96, 2, GOLD);
  }
  cv.hline(gx - 48, gy - 24, 96, 2, GOLD);
  cv.hline(gx - 48, gy + 24, 96, 2, GOLD);
  cv.hline(gx - 48, gy, 96, 2, GOLD);
  cv.text(M, 20, 'THE WORLD IN ONE PICTURE', 5, [255, 255, 255]);
  cv.text(M, 82, 'SUNDAY, 29 NOVEMBER 2026', 3, GOLD);
  cv.text(M, 112, 'THE DAY THE WORLD TURNED - IN ONE PAGE', 2, [200, 210, 228]);

  // ---- Lead story: Spain ---------------------------------------------------
  let y = 156;
  cv.chip(M, y, 'LEAD STORY - EUROPE', RED);
  cv.text(M, y + 34, 'SPAIN SWINGS RIGHT', 5, INK);
  y += 34 + 5 * 7 + 8;
  const deckY = y;
  y = cv.paragraph(M, deckY, W, 'Sanchez concedes as PP and Vox win a majority', 3, NAVY_LIGHT, 3 * 7 + 6);
  y += 6;
  y = cv.paragraph(
    M,
    y,
    W,
    'Pedro Sanchez conceded on Sunday after the People\'s Party won 134 seats and far-right Vox 52 - together 186 of 350, past the 176 needed to govern. Alberto Nunez Feijoo is set to become prime minister.',
    2,
    INK,
    2 * 7 + 6,
  );
  y += 8;
  // Seat chart: bars scaled to 186 seats across 640 px.
  const barX = M + 190;
  const barMax = 640;
  const seats: [string, number, RGB][] = [
    ['PP', 134, NAVY],
    ['PSOE', 116, RED],
    ['VOX', 52, GREEN],
  ];
  // Marker for the 176 seats needed for a majority, labelled above the bars.
  const markX = barX + Math.round((176 / 186) * barMax);
  const markLabel = '176 TO GOVERN';
  cv.text(markX - textWidth(markLabel, 2), y, markLabel, 2, [140, 110, 20]);
  y += 2 * 7 + 4;
  const chartTop = y;
  for (const [label, n, col] of seats) {
    cv.text(M, y + 3, label, 2, INK);
    cv.text(M + 70, y + 3, String(n), 2, INK);
    const bw = Math.round((n / 186) * barMax);
    cv.fillRect(barX, y, bw, 20, col);
    y += 24;
  }
  cv.vline(markX, chartTop, y - chartTop, 3, GOLD);
  y += 4;
  cv.hline(M, y, W, 2, INK);
  y += 10;

  // ---- Row of two stories --------------------------------------------------
  const colW = Math.floor((W - 24) / 2);
  const col2X = M + colW + 24;
  const rowTop = y;

  // Israel, left column. Tight leading throughout this row so the page
  // fits in 1024 px: chip to headline 34, headline leading 27, body 20.
  let ly = rowTop;
  cv.chip(M, ly, 'MIDDLE EAST', NAVY);
  ly += 34;
  ly = cv.paragraph(M, ly, colW, 'ISRAEL UNITY TALKS COLLAPSE', 3, INK, 3 * 7 + 6);
  ly += 4;
  ly = cv.paragraph(
    M,
    ly,
    colW,
    'Gadi Eisenkot called off unity talks with Benjamin Netanyahu after their meeting, ending a bid to share the premiership.',
    2,
    INK,
    2 * 7 + 6,
  );

  // Houthi missiles, right column.
  let ry = rowTop;
  cv.chip(col2X, ry, 'RED SEA', TEAL);
  ry += 34;
  ry = cv.paragraph(col2X, ry, colW, 'MISSILES OVER RIYADH', 3, INK, 3 * 7 + 6);
  ry += 4;
  ry = cv.paragraph(
    col2X,
    ry,
    colW,
    'Saudi-led defences intercepted three Houthi missiles aimed at Riyadh and the Eastern Province. Pakistan will send troops to help Saudi Arabia.',
    2,
    INK,
    2 * 7 + 6,
  );
  y = Math.max(ly, ry) + 10;
  cv.hline(M, y, W, 2, INK);
  y += 10;

  // ---- Second row of two stories -------------------------------------------
  const row2Top = y;

  // Los Angeles quake, left column, with a seismograph line. Same tight
  // leading as the row above.
  let qy = row2Top;
  cv.chip(M, qy, 'UNITED STATES', RED);
  qy += 34;
  qy = cv.paragraph(M, qy, colW, '5.0 QUAKE SHAKES LOS ANGELES', 3, INK, 3 * 7 + 6);
  qy += 4;
  // Seismograph: a jagged line in a light box.
  const seisX = M;
  const seisY = qy;
  const seisW = colW;
  const seisH = 40;
  cv.fillRect(seisX, seisY, seisW, seisH, [255, 255, 255]);
  cv.rect(seisX, seisY, seisW, seisH, 2, LIGHT);
  const mid = seisY + Math.floor(seisH / 2);
  const spikes = [0, 2, -3, 6, -14, 18, -10, 4, -2, 12, -16, 8, -4, 2, 0, -6, 10, -8, 3, -1, 0];
  for (let i = 0; i < spikes.length - 1; i++) {
    const x0 = seisX + 8 + Math.round((i * (seisW - 16)) / (spikes.length - 1));
    const x1 = seisX + 8 + Math.round(((i + 1) * (seisW - 16)) / (spikes.length - 1));
    const y0 = mid + spikes[i]!;
    const y1 = mid + spikes[i + 1]!;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      cv.set(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), RED);
      cv.set(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps) + 1, RED);
    }
  }
  qy = seisY + seisH + 10;
  qy = cv.paragraph(
    M,
    qy,
    colW,
    'A magnitude 5.0 quake off Manhattan Beach shattered windows at LAX and forced a Delta jet to abort its landing. More than 100 aftershocks followed.',
    2,
    INK,
    2 * 7 + 6,
  );

  // Albanese, right column.
  let ay = row2Top;
  cv.chip(col2X, ay, 'UNITED NATIONS', NAVY);
  ay += 34;
  ay = cv.paragraph(col2X, ay, colW, 'UN EXPERT LANDS IN MEXICO', 3, INK, 3 * 7 + 6);
  ay += 4;
  ay = cv.paragraph(
    col2X,
    ay,
    colW,
    'UN rapporteur Francesca Albanese arrived in Mexico after Costa Rica denied her entry over her remarks on Israel.',
    2,
    INK,
    2 * 7 + 6,
  );
  y = Math.max(qy, ay) + 10;
  cv.hline(M, y, W, 2, INK);
  y += 10;

  // ---- Also today: briefs strip --------------------------------------------
  // One line each, tight leading, so the strip and the footer fit.
  cv.text(M, y, 'ALSO TODAY', 3, RED);
  y += 3 * 7 + 7;
  const briefs = [
    'PERU: 8 killed in a military helicopter crash in the VRAEM region.',
    'RUSSIA: Magnitude 6.2 quake strikes the Kamchatka Peninsula.',
    'SHOPPING: Black Friday online spending hits $13.1 billion.',
  ];
  for (const b of briefs) {
    cv.disc(M + 5, y + 7, 4, GOLD);
    y = cv.paragraph(M + 20, y, W - 20, b, 2, INK, 2 * 7 + 6);
    y += 2;
  }

  // ---- Footer ----------------------------------------------------------------
  y += 6;
  cv.hline(M, y, W, 2, INK);
  cv.textCentred(
    512,
    y + 10,
    'SOURCES: BBC, AL JAZEERA, ANADOLU, THE TIMES, AFP REPORTS - 29 NOV 2026',
    2,
    GREY,
  );
  return cv;
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const canvas = drawPage();
  const png = encodePng(canvas);
  const outPath = join(outDir, 'entry.png');
  writeFileSync(outPath, png);
  const hash = createHash('sha256').update(png).digest('hex');
  const gateOk = png.length <= 1048576 && canvas.w <= 1024 && canvas.h <= 1024;
  console.log(`wrote ${outPath}: ${png.length} bytes, ${canvas.w}x${canvas.h}, sha256 ${hash}`);
  console.log(`gate: ${gateOk ? 'PASS' : 'FAIL'} (max 1048576 bytes, 1024x1024)`);
}

main();
