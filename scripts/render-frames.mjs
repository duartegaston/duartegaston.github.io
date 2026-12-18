import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const framesDir = path.join(root, "frames");
const assetsDir = path.join(root, "assets");

const COUNT = 96;
const W = 900;
const H = 1200;
const SPINE = 300;

const NIGHT = "#101612";
const GOLD = "#f2c14e";
const MINT = "#8ee0b8";
const INK = "#e8f2ec";
const MUTED = "#8aa094";

const nodes = [
  { y: 250, name: "POST", detail: "/pagos" },
  { y: 400, name: "API", detail: "gateway" },
  { y: 550, name: "Java", detail: "Spring Boot" },
  { y: 700, name: "Kafka", detail: "eventos" },
  { y: 850, name: "Go", detail: "servicios" },
  { y: 1000, name: "PostgreSQL", detail: "datos" },
];

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function ease(value) {
  return value < 0.5 ? 2 * value * value : 1 - ((-2 * value + 2) ** 2) / 2;
}

function span(frame, start, end) {
  return ease(clamp01((frame - start) / (end - start)));
}

function pointAlong(t) {
  const last = nodes.length - 1;
  const scaled = clamp01(t) * last;
  const index = Math.min(last - 1, Math.floor(scaled));
  const local = scaled - index;
  const from = nodes[index];
  const to = nodes[index + 1];
  return {
    y: from.y + (to.y - from.y) * local,
    reached: scaled >= last ? last : index,
  };
}

function frameSvg(frame) {
  const outbound = span(frame, 4, 52);
  const inbound = span(frame, 54, 90);
  const goingBack = frame >= 54;
  const travel = goingBack ? 1 - inbound : outbound;
  const here = pointAlong(travel);
  const litUntil = goingBack ? nodes.length - 1 : here.reached;
  const packetColor = goingBack ? MINT : GOLD;
  const parts = [
    `<rect width="${W}" height="${H}" fill="${NIGHT}"/>`,
    `<defs>`,
    `<radialGradient id="glow">`,
    `<stop offset="0%" stop-color="${packetColor}" stop-opacity="0.9"/>`,
    `<stop offset="40%" stop-color="${packetColor}" stop-opacity="0.22"/>`,
    `<stop offset="100%" stop-color="${packetColor}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `</defs>`,
  ];

  for (let row = 0; row < 18; row += 1) {
    const y = 120 + row * 58;
    parts.push(`<line x1="120" y1="${y}" x2="780" y2="${y}" stroke="#1c2822" stroke-width="1"/>`);
  }

  const lineEnd = goingBack ? nodes[0].y + (1 - inbound) * (nodes.at(-1).y - nodes[0].y) : here.y;
  parts.push(
    `<line x1="${SPINE}" y1="${nodes[0].y}" x2="${SPINE}" y2="${nodes.at(-1).y}" stroke="#243028" stroke-width="2"/>`,
    `<line x1="${SPINE}" y1="${nodes[0].y}" x2="${SPINE}" y2="${lineEnd.toFixed(1)}" stroke="${packetColor}" stroke-width="2" opacity="0.9"/>`,
  );

  nodes.forEach((node, index) => {
    const on = index <= litUntil ? 1 : 0.28;
    const ring = on > 0.5 ? MINT : "#3d4f46";
    parts.push(
      `<circle cx="${SPINE}" cy="${node.y}" r="11" fill="${on > 0.5 ? "#17352c" : NIGHT}" stroke="${ring}" stroke-width="2" opacity="${on.toFixed(2)}"/>`,
      `<text x="340" y="${node.y - 4}" fill="${INK}" opacity="${on.toFixed(2)}" font-family="Menlo, ui-monospace, monospace" font-size="26">${node.name}</text>`,
      `<text x="340" y="${node.y + 22}" fill="${MUTED}" opacity="${on.toFixed(2)}" font-family="Menlo, ui-monospace, monospace" font-size="16">${node.detail}</text>`,
    );
  });

  for (let step = 8; step >= 1; step -= 1) {
    const trailT = goingBack ? travel + step * 0.035 : travel - step * 0.035;
    if (trailT <= 0 || trailT >= 1) continue;
    const trail = pointAlong(trailT);
    const alpha = (1 - step / 9) * 0.45;
    parts.push(
      `<circle cx="${SPINE}" cy="${trail.y.toFixed(1)}" r="${(4 + (8 - step) * 0.4).toFixed(1)}" fill="${packetColor}" opacity="${alpha.toFixed(3)}"/>`,
    );
  }

  parts.push(
    `<circle cx="${SPINE}" cy="${here.y.toFixed(1)}" r="78" fill="url(#glow)"/>`,
    `<circle cx="${SPINE}" cy="${here.y.toFixed(1)}" r="8" fill="#fffaf0"/>`,
    `<text x="360" y="112" fill="${goingBack ? MINT : GOLD}" font-family="Menlo, ui-monospace, monospace" font-size="18" letter-spacing="3">${goingBack ? "RESPONSE" : "REQUEST"}</text>`,
  );

  const card = span(frame, 76, 92);
  if (card > 0) {
    parts.push(
      `<g opacity="${card.toFixed(3)}">`,
      `<rect x="360" y="132" width="280" height="68" rx="10" fill="#14201a" stroke="${MINT}" stroke-width="1.5"/>`,
      `<text x="380" y="160" fill="${MINT}" font-family="Menlo, ui-monospace, monospace" font-size="22">200 OK</text>`,
      `<text x="380" y="184" fill="${INK}" font-family="Menlo, ui-monospace, monospace" font-size="15">liquidación lista</text>`,
      `</g>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
}

function ogSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f3efe6"/>
  <line x1="96" y1="150" x2="1104" y2="150" stroke="#16181a" stroke-width="4"/>
  <line x1="96" y1="164" x2="1104" y2="164" stroke="#16181a" stroke-width="1"/>
  <text x="96" y="280" fill="#16181a" font-family="Georgia, 'Iowan Old Style', serif" font-size="78">Gastón Andrés Duarte</text>
  <text x="96" y="360" fill="#5c615c" font-family="Menlo, ui-monospace, monospace" font-size="32">Sr. Software Engineer Backend</text>
  <g transform="translate(980 470) rotate(-8)" fill="none" stroke="#0c6b52">
    <circle r="78" stroke-width="6"/>
    <circle r="62" stroke-width="2"/>
    <text x="0" y="8" text-anchor="middle" fill="#0c6b52" stroke="none" font-family="Menlo, ui-monospace, monospace" font-size="16">DISPONIBLE</text>
  </g>
</svg>`;
}

await mkdir(framesDir, { recursive: true });
await mkdir(assetsDir, { recursive: true });

let bytes = 0;
for (let frame = 0; frame < COUNT; frame += 1) {
  const file = path.join(framesDir, `frame-${String(frame + 1).padStart(3, "0")}.webp`);
  await sharp(Buffer.from(frameSvg(frame))).webp({ quality: 62, effort: 5 }).toFile(file);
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
