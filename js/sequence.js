const COUNT = 96;
const PAPER = "#f6f0e4";
const FRAME_WIDTH = 900;
const FRAME_HEIGHT = 1200;

const canvas = document.querySelector(".sequence-canvas");
const context = canvas.getContext("2d", { alpha: false });
const images = new Array(COUNT);
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopQuery = window.matchMedia("(min-width: 900px)");

let progress = motionQuery.matches ? 1 : 0;
let dirty = true;
let lastGood = -1;
let pending = false;

function frameSrc(index) {
  return `frames/frame-${String(index + 1).padStart(3, "0")}.webp`;
}

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

function measure() {
  if (motionQuery.matches) {
    progress = 1;
    dirty = true;
    return;
  }

  if (desktopQuery.matches) {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    progress = maxScroll <= 0 ? 1 : clamp(window.scrollY / maxScroll);
  } else {
    const pin = document.querySelector(".pin");
    const distance = pin.offsetHeight - window.innerHeight;
    const traveled = -pin.getBoundingClientRect().top;
    progress = distance <= 0 ? 1 : clamp(traveled / distance);
  }
  dirty = true;
}

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    dirty = true;
  }
}

function paint(image, alpha) {
  if (!image) return;
  const scale = Math.max(canvas.width / FRAME_WIDTH, canvas.height / FRAME_HEIGHT);
  const width = FRAME_WIDTH * scale;
  const height = FRAME_HEIGHT * scale;
  context.globalAlpha = alpha;
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}

function draw() {
  const exact = progress * (COUNT - 1);
  let index = Math.floor(exact);
  let blend = exact - index;
  if (index >= COUNT - 1) {
    index = COUNT - 1;
    blend = 0;
  }

  context.globalAlpha = 1;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const current = images[index];
  const next = images[index + 1];
  if (current) {
    paint(current, 1);
    lastGood = index;
  } else if (lastGood >= 0) {
    paint(images[lastGood], 1);
  }
  if (next && blend > 0.001) {
    paint(next, blend);
  }
  context.globalAlpha = 1;
}

function render() {
  if (!dirty) return;
  resize();
  draw();
  dirty = false;
}

function requestRender() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    render();
  });
}

function load(index) {
  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    images[index] = image;
    dirty = true;
    requestRender();
  };
  image.src = frameSrc(index);
}

load(0);
for (let index = 1; index < COUNT; index += 1) load(index);

function start() {
  resize();
  measure();
  requestRender();
}

window.addEventListener("scroll", () => {
  measure();
  requestRender();
}, { passive: true });
window.addEventListener("resize", () => {
  resize();
  measure();
  requestRender();
}, { passive: true });
desktopQuery.addEventListener("change", () => {
  resize();
  measure();
  requestRender();
});
motionQuery.addEventListener("change", () => {
  resize();
  measure();
  requestRender();
});

if (document.readyState === "complete") start();
else window.addEventListener("load", start, { once: true });
start();
