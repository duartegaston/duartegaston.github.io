import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const framesDir = path.join(root, "frames");
const assetsDir = path.join(root, "assets");

const COUNT = 96;
const W = 900;
const H = 1200;

const PAPER = "#f6f0e4";
const INK = "#1c1915";
const RULE = "#c9baa2";
const STAMP = "#145c38";

const GLYPHS = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
};

const LABELS = [
  "API",
  "EVENTO",
  "LIQUIDACION",
  "API",
  "EVENTO",
  "LIQUIDACION",
  "API",
  "EVENTO",
];

const ROW_RULES = [1, 3, 4, 6, 8, 9, 11, 12];
const RULE_COUNT = 13;
const RULE_TOP = 196;
const RULE_STEP = 70;

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function easeOut(value) {
  return 1 - (1 - value) ** 3;
}

function span(frame, start, end) {
  return easeOut(clamp01((frame - start) / (end - start)));
}

function mulberry32(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const specks = (() => {
  const random = mulberry32(2026);
  return Array.from({ length: 160 }, () => ({
    x: (80 + random() * 740).toFixed(1),
    y: (70 + random() * 1060).toFixed(1),
    r: (0.4 + random() * 1.1).toFixed(2),
    o: (0.05 + random() * 0.07).toFixed(3),
  }));
})();

function bitmapText(text, x, y, scale, opacity) {
  let cursor = x;
  let marks = "";
  for (const char of text) {
    const glyph = GLYPHS[char];
    if (!glyph) {
      cursor += 6 * scale;
      continue;
    }
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] !== "1") continue;
        marks += `<rect x="${(cursor + col * scale).toFixed(2)}" y="${(y + row * scale).toFixed(2)}" width="${scale}" height="${scale}" fill="${INK}" opacity="${opacity.toFixed(3)}"/>`;
      }
    }
    cursor += 6 * scale;
  }
  return marks;
}

function frameSvg(frame) {
  const parts = [`<rect width="${W}" height="${H}" fill="${PAPER}"/>`];

  for (const speck of specks) {
    parts.push(
      `<circle cx="${speck.x}" cy="${speck.y}" r="${speck.r}" fill="${INK}" opacity="${speck.o}"/>`,
    );
  }

  const margin = span(frame, 0, 16);
  parts.push(
    `<line x1="168" y1="96" x2="168" y2="${(96 + margin * 1008).toFixed(1)}" stroke="${STAMP}" stroke-width="2"/>`,
  );

  const header = span(frame, 0, 14);
  const headerX = 210 + (1 - header) * 80;
  parts.push(
    `<line x1="${headerX.toFixed(1)}" y1="128" x2="760" y2="128" stroke="${INK}" stroke-width="3" stroke-linecap="square"/>`,
    `<line x1="${headerX.toFixed(1)}" y1="138" x2="760" y2="138" stroke="${INK}" stroke-width="1"/>`,
  );

  for (let rule = 0; rule < RULE_COUNT; rule += 1) {
    const grow = span(frame, rule * 1.7, rule * 1.7 + 10);
    if (grow <= 0) continue;
    const y = RULE_TOP + rule * RULE_STEP;
    const x2 = 210 + grow * 550;
    parts.push(
      `<line x1="210" y1="${y}" x2="${x2.toFixed(1)}" y2="${y}" stroke="${RULE}" stroke-width="1.5"/>`,
    );
  }

  LABELS.forEach((label, index) => {
    const start = 30 + index * 6;
    const progress = span(frame, start, start + 12);
    if (progress <= 0) return;
    const y = RULE_TOP + ROW_RULES[index] * RULE_STEP;
    const textY = y - 28;
    parts.push(bitmapText(label, 214, textY, 3, Math.min(1, progress * 1.6)));

    const cells = 8;
    for (let cell = 0; cell < cells; cell += 1) {
      if ((index === 2 || index === 5) && cell === 5) continue;
      const cellProgress = clamp01(progress * cells - cell);
      if (cellProgress <= 0) continue;
      const x = 470 + cell * 28;
      parts.push(
        `<rect x="${x}" y="${y - 16}" width="${(16 * cellProgress).toFixed(2)}" height="8" fill="${INK}" opacity="0.82"/>`,
      );
    }

    if (progress > 0.82) {
      const mark = clamp01((progress - 0.82) / 0.18);
      parts.push(
        `<rect x="728" y="${y - 18}" width="14" height="14" fill="none" stroke="${INK}" stroke-width="1.5" opacity="${mark.toFixed(3)}"/>`,
        `<rect x="731" y="${y - 15}" width="8" height="8" fill="${STAMP}" opacity="${mark.toFixed(3)}"/>`,
      );
    }
  });

  const seal = span(frame, 76, 93);
  if (seal > 0) {
    const scale = 0.72 + seal * 0.28;
    const rotation = -14 + seal * 6;
    parts.push(
      `<g transform="translate(470 690) rotate(${rotation.toFixed(2)}) scale(${scale.toFixed(3)})" opacity="${seal.toFixed(3)}" fill="none" stroke="${STAMP}">`,
      `<circle r="108" stroke-width="7"/>`,
      `<circle r="86" stroke-width="2"/>`,
      `<circle r="9" fill="${STAMP}" stroke="none"/>`,
      `<path d="M-46 0 H46 M0 -46 V46" stroke-width="2"/>`,
      `</g>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
}

function ogSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPER}"/>
  <line x1="96" y1="150" x2="1104" y2="150" stroke="${INK}" stroke-width="4"/>
  <line x1="96" y1="164" x2="1104" y2="164" stroke="${INK}" stroke-width="1"/>
  <text x="96" y="280" fill="${INK}" font-family="Georgia, 'Iowan Old Style', serif" font-size="78">Gastón Andrés Duarte</text>
  <text x="96" y="360" fill="#5e584e" font-family="Menlo, ui-monospace, monospace" font-size="32">Sr. Software Engineer Backend</text>
  <g transform="translate(980 470) rotate(-8)" fill="none" stroke="${STAMP}">
    <circle r="78" stroke-width="6"/>
    <circle r="62" stroke-width="2"/>
    <text x="0" y="8" text-anchor="middle" fill="${STAMP}" stroke="none" font-family="Menlo, ui-monospace, monospace" font-size="16">DISPONIBLE</text>
  </g>
</svg>`;
}

await mkdir(framesDir, { recursive: true });
await mkdir(assetsDir, { recursive: true });

let bytes = 0;
for (let frame = 0; frame < COUNT; frame += 1) {
  const file = path.join(framesDir, `frame-${String(frame + 1).padStart(3, "0")}.webp`);
  const image = sharp(Buffer.from(frameSvg(frame))).webp({ quality: 52, effort: 5 });
  await image.toFile(file);
  const info = await sharp(file).metadata();
  bytes += (await sharp(file).toBuffer()).length;
  if (info.width !== W || info.height !== H) {
    throw new Error(`Frame ${frame + 1} has unexpected dimensions`);
  }
}

await sharp(Buffer.from(ogSvg())).png().toFile(path.join(assetsDir, "og.png"));

const megabytes = bytes / (1024 * 1024);
console.log(`frames=${COUNT} bytes=${bytes} mb=${megabytes.toFixed(2)}`);
if (megabytes > 4) {
  throw new Error(`Frame budget exceeded: ${megabytes.toFixed(2)} MB`);
}
