import * as THREE from "../../vendor/three.module.js";

// Every texture in the room is drawn procedurally on a canvas at runtime.
// No image files, no font files: the whole prototype works offline.

const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Cascadia Mono", Consolas, "Courier New", monospace';

let ANISO = 8;
export function setAnisotropy(n) {
  ANISO = Math.max(1, Math.min(16, n));
}

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function makeTex(canvas, { repeat = null, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  } else {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }
  t.needsUpdate = true;
  return t;
}

function seeded(seed) {
  let s = seed % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function wrapLines(g, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (g.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawGrain(g, w, h, amount, rnd) {
  for (let i = 0; i < amount; i++) {
    const a = rnd() * 0.05;
    g.fillStyle = `rgba(70, 48, 24, ${a})`;
    const s = 1 + rnd() * 2;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

/* ---------------------------------------------------------------- surfaces */

export function woodTexture({ size = 1024, planks = 7 } = {}) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const rand = seeded(77);
  const shades = ["#6a4630", "#5b3a26", "#704a33", "#533323", "#63412c", "#4d3122"];
  const ph = size / planks;

  g.fillStyle = "#553524";
  g.fillRect(0, 0, size, size);

  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    g.fillStyle = shades[i % shades.length];
    g.fillRect(0, y, size, ph);
    // grain
    for (let k = 0; k < 16; k++) {
      const gy = y + 6 + rand() * (ph - 12);
      g.strokeStyle = `rgba(30, 17, 10, ${0.05 + rand() * 0.1})`;
      g.lineWidth = 0.8 + rand() * 1.6;
      g.beginPath();
      g.moveTo(0, gy);
      const steps = 8;
      for (let s = 1; s <= steps; s++) {
        g.lineTo((size / steps) * s, gy + Math.sin(s * 1.7 + i) * 2.5 + (rand() - 0.5) * 3);
      }
      g.stroke();
    }
    // highlight along the top of the plank
    const hl = g.createLinearGradient(0, y, 0, y + ph);
    hl.addColorStop(0, "rgba(255, 220, 170, 0.10)");
    hl.addColorStop(0.18, "rgba(255, 220, 170, 0)");
    hl.addColorStop(1, "rgba(0, 0, 0, 0.16)");
    g.fillStyle = hl;
    g.fillRect(0, y, size, ph);
    // seam
    g.fillStyle = "rgba(20, 11, 6, 0.8)";
    g.fillRect(0, y + ph - 2, size, 2);
    // occasional knot
    if (rand() > 0.72) {
      const kx = rand() * size;
      const ky = y + ph * 0.5;
      g.strokeStyle = "rgba(35, 20, 11, 0.35)";
      for (let r = 2; r < 12; r += 3) {
        g.beginPath();
        g.ellipse(kx, ky, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }
  return makeTex(c, { repeat: [1, 1] });
}

export function plasterTexture(color = "#e4d5bd", size = 512) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const rand = seeded(21);
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 40; i++) {
    const r = 30 + rand() * 140;
    const grd = g.createRadialGradient(
      rand() * size, rand() * size, 0,
      rand() * size, rand() * size, r
    );
    grd.addColorStop(0, `rgba(255, 248, 230, ${0.03 + rand() * 0.04})`);
    grd.addColorStop(1, "rgba(255,248,230,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(90, 70, 45, ${rand() * 0.035})`;
    g.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  return makeTex(c, { repeat: [2, 1] });
}

export function panelTexture(color = "#33443c", size = 512) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const rand = seeded(53);
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  const step = size / 4;
  for (let i = 0; i < 4; i++) {
    const x = i * step;
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(x + 10, 14, step - 20, size - 28);
    g.fillStyle = "rgba(255,255,255,0.05)";
    g.fillRect(x + 16, 20, step - 32, size - 40);
    g.fillStyle = "rgba(0,0,0,0.10)";
    g.fillRect(x + 20, 24, step - 40, size - 48);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,255,255,${rand() * 0.03})`;
    g.fillRect(rand() * size, rand() * size, 1, 1);
  }
  return makeTex(c, { repeat: [4, 1] });
}

export function rugTexture(size = 1024) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const rand = seeded(9);
  const cx = size / 2;
  const cy = size / 2;
  g.fillStyle = "#5e342f";
  g.fillRect(0, 0, size, size);
  const rings = [
    [0.49, "#6d3d37"], [0.45, "#7e4a40"], [0.42, "#6a3a34"],
    [0.38, "#5a302c"], [0.33, "#7a463c"], [0.29, "#663830"],
    [0.24, "#835043"], [0.19, "#5f352f"], [0.13, "#7b473d"],
    [0.07, "#6b3a32"],
  ];
  for (const [r, col] of rings) {
    g.beginPath();
    g.arc(cx, cy, size * r, 0, Math.PI * 2);
    g.fillStyle = col;
    g.fill();
  }
  // thin woven accent rings
  g.strokeStyle = "rgba(232, 204, 158, 0.28)";
  for (const r of [0.47, 0.41, 0.35, 0.27, 0.21, 0.1]) {
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, size * r, 0, Math.PI * 2);
    g.stroke();
  }
  // weave noise
  for (let i = 0; i < 6000; i++) {
    const a = rand() * Math.PI * 2;
    const rr = rand() * size * 0.5;
    g.fillStyle = `rgba(0,0,0,${rand() * 0.05})`;
    g.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2, 1);
  }
  return makeTex(c);
}

export function windowTexture(w = 512, h = 512) {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  const rand = seeded(33);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#ffe9c4");
  sky.addColorStop(0.45, "#ffd49a");
  sky.addColorStop(1, "#f5b478");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // soft sun
  const sun = g.createRadialGradient(w * 0.68, h * 0.3, 0, w * 0.68, h * 0.3, w * 0.42);
  sun.addColorStop(0, "rgba(255, 252, 236, 0.95)");
  sun.addColorStop(0.3, "rgba(255, 240, 200, 0.55)");
  sun.addColorStop(1, "rgba(255, 230, 180, 0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  // blurred suggestion of buildings / foliage
  for (let i = 0; i < 16; i++) {
    const bw = 40 + rand() * 120;
    const bh = 60 + rand() * 220;
    const x = rand() * w;
    const y = h - bh;
    g.fillStyle = `rgba(${90 + rand() * 40}, ${70 + rand() * 40}, ${60 + rand() * 30}, ${0.10 + rand() * 0.16})`;
    g.fillRect(x, y, bw, bh);
  }
  for (let i = 0; i < 9; i++) {
    const x = rand() * w;
    const y = h * 0.55 + rand() * h * 0.4;
    const r = 30 + rand() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, "rgba(74, 96, 62, 0.30)");
    grd.addColorStop(1, "rgba(74, 96, 62, 0)");
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = "rgba(255,255,255,0.06)";
  g.fillRect(0, 0, w, h);
  return makeTex(c);
}

export function radialGlowTexture(size = 128, color = "255, 240, 214") {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color}, 0.9)`);
  grd.addColorStop(0.35, `rgba(${color}, 0.35)`);
  grd.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return makeTex(c);
}

export function steamTexture(size = 128) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grd.addColorStop(0, "rgba(255, 250, 240, 0.55)");
  grd.addColorStop(0.5, "rgba(255, 246, 232, 0.18)");
  grd.addColorStop(1, "rgba(255, 246, 232, 0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return makeTex(c);
}

/* ------------------------------------------------------------------- paper */

export function chalkboardTexture(w = 760, h = 520, title = "THE MENU", lines = []) {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  const rand = seeded(15);
  g.fillStyle = "#1e2a26";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(235, 240, 230, ${rand() * 0.05})`;
    g.fillRect(rand() * w, rand() * h, 1.4, 1.4);
  }
  g.strokeStyle = "rgba(230, 236, 224, 0.65)";
  g.lineWidth = 2;
  g.strokeRect(18, 18, w - 36, h - 36);
  g.textAlign = "center";
  g.fillStyle = "#eee8d5";
  g.font = `italic 600 ${Math.round(w * 0.06)}px ${SERIF}`;
  g.fillText(title, w / 2, h * 0.17);
  g.strokeStyle = "rgba(233, 198, 138, 0.55)";
  g.beginPath();
  g.moveTo(w * 0.28, h * 0.22);
  g.lineTo(w * 0.72, h * 0.22);
  g.stroke();
  g.textAlign = "left";
  g.font = `400 ${Math.round(w * 0.032)}px ${SANS}`;
  let y = h * 0.33;
  for (const line of lines) {
    g.fillStyle = "rgba(238, 232, 213, 0.9)";
    g.fillText(line, w * 0.12, y);
    y += h * 0.085;
  }
  return makeTex(c);
}

// A wall poster: simple, quiet geometric art.
export function posterTexture(w = 512, h = 700, label = "SLOW / DOWN") {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  g.fillStyle = "#e7d9c2";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#b4643f";
  g.beginPath();
  g.arc(w * 0.5, h * 0.42, w * 0.28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e7d9c2";
  g.beginPath();
  g.arc(w * 0.42, h * 0.38, w * 0.28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2f4038";
  g.fillRect(w * 0.16, h * 0.66, w * 0.68, 3);
  g.fillStyle = "#2a2620";
  g.textAlign = "center";
  g.font = `600 ${Math.round(w * 0.085)}px ${SERIF}`;
  g.fillText(label, w / 2, h * 0.78);
  g.font = `400 ${Math.round(w * 0.032)}px ${SANS}`;
  g.fillStyle = "rgba(42, 38, 32, 0.65)";
  g.fillText("THE READING ROOM · EST. 2026", w / 2, h * 0.86);
  return makeTex(c);
}

/* ------------------------------------------------------------------- books */

function fitFont(g, text, maxWidth, startPx, family, weight = 600) {
  let px = startPx;
  do {
    g.font = `${weight} ${px}px ${family}`;
    if (g.measureText(text).width <= maxWidth) break;
    px -= 2;
  } while (px > 12);
  return px;
}

export function coverTexture(book, w = 600, h = 820) {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  const accent = book.accent || "#e9c68a";
  g.fillStyle = book.color;
  g.fillRect(0, 0, w, h);

  // cloth texture
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  // frame
  g.strokeStyle = accent;
  g.globalAlpha = 0.7;
  g.lineWidth = 2;
  g.strokeRect(w * 0.09, h * 0.07, w * 0.82, h * 0.86);
  g.globalAlpha = 1;

  // emblem
  g.strokeStyle = accent;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(w / 2, h * 0.22, w * 0.1, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(w / 2 - w * 0.07, h * 0.22);
  g.lineTo(w / 2 + w * 0.07, h * 0.22);
  g.stroke();

  // title
  g.fillStyle = "#f7ecd7";
  g.textAlign = "center";
  const maxW = w * 0.72;
  const lines = [];
  let px = Math.round(w * 0.115);
  const words = book.title.split(" ");
  let line = "";
  const measure = (txt, size) => {
    g.font = `600 ${size}px ${SERIF}`;
    return g.measureText(txt).width;
  };
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (measure(test, px) > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  lines.push(line);
  let y = h * 0.44;
  for (const l of lines) {
    g.font = `600 ${px}px ${SERIF}`;
    g.fillText(l, w / 2, y);
    y += px * 1.15;
  }

  g.font = `italic 400 ${Math.round(w * 0.042)}px ${SERIF}`;
  g.fillStyle = accent;
  const sub = book.subtitle || "";
  const subLines = wrapLines(g, sub, maxW);
  let sy = y + h * 0.05;
  for (const l of subLines.slice(0, 2)) {
    g.fillText(l, w / 2, sy);
    sy += w * 0.06;
  }

  // author
  g.font = `500 ${Math.round(w * 0.045)}px ${SANS}`;
  g.fillStyle = "rgba(247, 236, 215, 0.9)";
  g.fillText(String(book.author || "").toUpperCase(), w / 2, h * 0.88);

  // spine shading on the left
  const sh = g.createLinearGradient(0, 0, w * 0.08, 0);
  sh.addColorStop(0, "rgba(0,0,0,0.33)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = sh;
  g.fillRect(0, 0, w * 0.08, h);

  return makeTex(c);
}

export function spineTexture(book, w = 160, h = 640) {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  const accent = book.accent || "#e9c68a";
  const color = book.color || "#5a3a2c";

  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  // rounded spine highlight
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "rgba(0,0,0,0.35)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.7, "rgba(255,255,255,0.03)");
  grad.addColorStop(1, "rgba(0,0,0,0.30)");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // bands
  g.fillStyle = accent;
  g.globalAlpha = 0.85;
  g.fillRect(0, h * 0.06, w, 4);
  g.fillRect(0, h * 0.94 - 4, w, 4);
  g.globalAlpha = 1;

  // horizontal title
  const title = book.title || "";
  g.save();
  g.translate(w / 2, h * 0.9);
  g.rotate(-Math.PI / 2);
  g.textAlign = "left";
  g.textBaseline = "middle";
  const maxLen = h * 0.72;
  let px = 40;
  g.font = `600 ${px}px ${SERIF}`;
  while (g.measureText(title).width > maxLen && px > 16) {
    px -= 2;
    g.font = `600 ${px}px ${SERIF}`;
  }
  g.fillStyle = "#f6ead2";
  g.fillText(title, 0, 0);
  g.restore();

  if (book.author && w >= 120) {
    g.save();
    g.translate(w / 2 + 32, h * 0.9);
    g.rotate(-Math.PI / 2);
    g.font = `400 19px ${SANS}`;
    g.fillStyle = "rgba(246, 234, 210, 0.7)";
    g.fillText(String(book.author).toUpperCase(), 0, 0);
    g.restore();
  }
  return makeTex(c);
}

function paperBase(g, w, h, seed) {
  const rand = seeded(seed);
  const grd = g.createRadialGradient(w * 0.45, h * 0.4, 80, w * 0.5, h * 0.5, w * 0.95);
  grd.addColorStop(0, "#fbf3e3");
  grd.addColorStop(0.7, "#f5ead5");
  grd.addColorStop(1, "#e9dcc2");
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(120, 92, 58, ${rand() * 0.035})`;
    g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
}

export function pageTexture(book, index, side = "right") {
  const W = 1024;
  const H = 1360;
  const M = 112;
  const c = makeCanvas(W, H);
  const g = c.getContext("2d");
  paperBase(g, W, H, 17 + index * 13 + book.id.length * 7);

  // gutter shadow on the inner edge
  const inner = side === "left" ? W : 0;
  const dir = side === "left" ? -1 : 1;
  const sh = g.createLinearGradient(inner, 0, inner + dir * 90, 0);
  sh.addColorStop(0, "rgba(60, 40, 20, 0.20)");
  sh.addColorStop(1, "rgba(60, 40, 20, 0)");
  g.fillStyle = sh;
  g.fillRect(Math.min(inner, inner + dir * 90), 0, 90, H);

  // outer edge shade
  const outer = side === "left" ? 0 : W;
  const d2 = side === "left" ? 1 : -1;
  const sh2 = g.createLinearGradient(outer, 0, outer + d2 * 40, 0);
  sh2.addColorStop(0, "rgba(80, 56, 30, 0.12)");
  sh2.addColorStop(1, "rgba(80, 56, 30, 0)");
  g.fillStyle = sh2;
  g.fillRect(side === "left" ? 0 : W - 40, 0, 40, H);

  const page = book.pages[index];

  if (!page) {
    g.fillStyle = "#d8c9ad";
    g.textAlign = "center";
    g.font = `italic 40px ${SERIF}`;
    g.fillText("— end of book —", W / 2, H / 2);
    g.font = `400 26px ${SANS}`;
    g.fillText("Return the book to the shelf", W / 2, H / 2 + 60);
    return makeTex(c);
  }

  if (page.type === "plan") {
    drawPlanPage(g, W, H, M, page.plan);
    drawFooter(g, W, H, book, index);
    return makeTex(c);
  }

  const chapter = [...book.chapters].reverse().find((ch) => ch.page <= index);
  const isStart = chapter && chapter.page === index;

  // running head
  g.textAlign = "left";
  g.font = `500 21px ${SANS}`;
  g.fillStyle = "rgba(110, 88, 60, 0.85)";
  const eyebrow = String(book.title).toUpperCase();
  g.fillText(eyebrow, M, 92);

  if (chapter) {
    g.textAlign = "right";
    g.fillText(String(chapter.title).toUpperCase(), W - M, 92);
  }
  g.strokeStyle = "rgba(120, 96, 64, 0.28)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(M, 118);
  g.lineTo(W - M, 118);
  g.stroke();

  let y = isStart ? 220 : 190;

  if (isStart) {
    const chIndex = book.chapters.indexOf(chapter) + 1;
    g.textAlign = "left";
    g.font = `600 22px ${SANS}`;
    g.fillStyle = "rgba(150, 96, 62, 0.95)";
    g.fillText(`CHAPTER ${chIndex}`, M, y);
    y += 62;
    g.fillStyle = "#2f2a22";
    let size = 52;
    g.font = `600 ${size}px ${SERIF}`;
    while (g.measureText(chapter.title).width > W - M * 2 && size > 30) {
      size -= 2;
      g.font = `600 ${size}px ${SERIF}`;
    }
    g.fillText(chapter.title, M, y);
    y += 52;
    g.strokeStyle = "rgba(150, 96, 62, 0.55)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(M, y);
    g.lineTo(M + 120, y);
    g.stroke();
    y += 62;
  }

  if (page.quote) {
    // pull quote
    g.font = `italic 400 34px ${SERIF}`;
    const qLines = wrapLines(g, page.quote, W - M * 2 - 60);
    const qH = qLines.length * 48 + 44;
    g.fillStyle = "rgba(124, 62, 54, 0.055)";
    g.fillRect(M - 26, y - 34, W - M * 2 + 20, qH);
    g.fillStyle = book.accent || "#b08a4f";
    g.fillRect(M - 26, y - 34, 5, qH);
    g.fillStyle = "#3b3227";
    let qy = y + 8;
    for (const line of qLines) {
      g.fillText(line, M, qy);
      qy += 48;
    }
    y += qH + 44;
  }

  // body
  g.fillStyle = "#2f2a22";
  g.font = `400 29px ${SERIF}`;
  const lineH = 45;
  const maxW = W - M * 2;
  const bottom = H - 150;

  for (const para of page.body) {
    const lines = wrapLines(g, para, maxW);
    for (const line of lines) {
      if (y > bottom) break;
      g.fillText(line, M, y);
      y += lineH;
    }
    y += 20;
    if (y > bottom) break;
  }

  drawFooter(g, W, H, book, index);
  return makeTex(c);
}

function drawFooter(g, W, H, book, index) {
  g.textAlign = "center";
  g.font = `400 22px ${SANS}`;
  g.fillStyle = "rgba(110, 88, 60, 0.7)";
  g.fillText(String(index + 1), W / 2, H - 88);
  g.strokeStyle = "rgba(120, 96, 64, 0.25)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(W / 2 - 70, H - 108);
  g.lineTo(W / 2 + 70, H - 108);
  g.stroke();
  g.font = `400 18px ${SANS}`;
  g.fillStyle = "rgba(110, 88, 60, 0.5)";
  g.fillText(String(book.title).toUpperCase(), W / 2, H - 58);
}

function drawPlanPage(g, W, H, M, plan) {
  g.textAlign = "left";
  g.font = `600 22px ${SANS}`;
  g.fillStyle = "rgba(150, 96, 62, 0.95)";
  g.fillText("THE READING ROOM", M, 100);
  g.textAlign = "right";
  g.fillStyle = "rgba(110, 88, 60, 0.8)";
  g.fillText(plan.dateLabel, W - M, 100);
  g.textAlign = "left";

  g.fillStyle = "#2f2a22";
  g.font = `600 62px ${SERIF}`;
  g.fillText("Today’s Syllabus", M, 215);
  g.font = `italic 400 28px ${SERIF}`;
  g.fillStyle = "rgba(80, 66, 48, 0.85)";
  g.fillText(plan.rule, M, 262);

  let y = 330;
  for (const b of plan.blocks) {
    // checkbox
    g.strokeStyle = b.rest ? "rgba(120, 96, 64, 0.5)" : "#7c3e36";
    g.lineWidth = 2.5;
    roundRect(g, M, y - 30, 34, 34, 6);
    g.stroke();
    if (b.rest) {
      g.fillStyle = "rgba(120, 96, 64, 0.18)";
      g.fill();
    }

    g.fillStyle = b.rest ? "rgba(120, 96, 64, 0.95)" : "#7c3e36";
    g.font = `600 23px ${SANS}`;
    g.fillText(b.time.toUpperCase(), M + 58, y - 4);

    g.fillStyle = "#2f2a22";
    g.font = `600 34px ${SERIF}`;
    g.fillText(b.title, M + 58, y + 42);

    g.fillStyle = "rgba(80, 66, 48, 0.78)";
    g.font = `400 25px ${SERIF}`;
    g.fillText(b.unit, M + 58, y + 80);

    y += 150;
    g.strokeStyle = "rgba(120, 96, 64, 0.18)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(M, y - 58);
    g.lineTo(W - M, y - 58);
    g.stroke();
  }

  // footnote
  const noteY = H - 190;
  g.fillStyle = "rgba(124, 62, 54, 0.06)";
  g.fillRect(M, noteY, W - M * 2, 96);
  g.fillStyle = "rgba(60, 50, 38, 0.8)";
  g.font = `italic 400 26px ${SERIF}`;
  g.fillText("A plan is a suggestion. The timer is the promise.", M + 26, noteY + 56);
}

/* ---------------------------------------------------------------------- UI */

export function buttonTexture(label, opts = {}) {
  const {
    w = 360,
    h = 120,
    bg = "rgba(28, 21, 16, 0.88)",
    fg = "#f4e8d2",
    border = "rgba(233, 198, 138, 0.5)",
    accent = "#e9c68a",
    radius = 22,
    size = 34,
    weight = 600,
    family = SANS,
    icon = null,
  } = opts;
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.fillStyle = bg;
  roundRect(g, 6, 6, w - 12, h - 12, radius);
  g.fill();
  g.strokeStyle = border;
  g.lineWidth = 2;
  g.stroke();
  if (accent) {
    g.fillStyle = accent;
    roundRect(g, 6, 6, 5, h - 12, 3);
    g.fill();
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = fg;
  g.font = `${weight} ${size}px ${family}`;
  const cx = w / 2 + (icon ? 8 : 0);
  g.fillText(label, cx, h / 2 + 1);
  if (icon) {
    g.fillStyle = fg;
    g.font = `400 ${size + 4}px ${SANS}`;
    g.textAlign = "left";
    g.fillText(icon, w * 0.1, h / 2);
  }
  return makeTex(c);
}

export function iconButtonTexture(glyph, opts = {}) {
  const {
    size = 128,
    bg = "rgba(28, 21, 16, 0.82)",
    fg = "#f4e8d2",
    border = "rgba(233, 198, 138, 0.45)",
    fontSize = 56,
  } = opts;
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  g.clearRect(0, 0, size, size);
  g.fillStyle = bg;
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = border;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `400 ${fontSize}px ${SANS}`;
  g.fillText(glyph, size / 2, size / 2 + 2);
  return makeTex(c);
}

export function hoverCardTexture(title, author) {
  const w = 720;
  const h = 200;
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(22, 16, 12, 0.90)";
  roundRect(g, 4, 4, w - 8, h - 8, 20);
  g.fill();
  g.strokeStyle = "rgba(233, 198, 138, 0.45)";
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = "#e9c68a";
  roundRect(g, 4, 4, 6, h - 8, 3);
  g.fill();

  g.textAlign = "left";
  g.fillStyle = "#f6ead2";
  let px = 52;
  g.font = `600 ${px}px ${SERIF}`;
  while (g.measureText(title).width > w - 90 && px > 26) {
    px -= 2;
    g.font = `600 ${px}px ${SERIF}`;
  }
  g.fillText(title, 40, 86);
  g.font = `400 27px ${SANS}`;
  g.fillStyle = "rgba(214, 194, 164, 0.8)";
  g.fillText(author, 40, 132);
  g.font = `500 22px ${SANS}`;
  g.fillStyle = "rgba(233, 198, 138, 0.8)";
  g.textAlign = "right";
  g.fillText("OPEN  ›", w - 40, 132);
  return makeTex(c);
}

export function signTexture(text, sub) {
  const w = 1024;
  const h = 256;
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.textAlign = "center";
  g.fillStyle = "rgba(233, 198, 138, 0.9)";
  g.font = `500 24px ${SANS}`;
  g.fillText(sub, w / 2, 74);
  g.fillStyle = "#f3e6cf";
  g.font = `600 76px ${SERIF}`;
  g.fillText(text, w / 2, 156);
  g.strokeStyle = "rgba(233, 198, 138, 0.55)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(w * 0.3, 196);
  g.lineTo(w * 0.7, 196);
  g.stroke();
  return makeTex(c);
}

export function timerPanelTexture({ mode, remaining, total }) {
  const w = 640;
  const h = 230;
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(20, 15, 11, 0.90)";
  roundRect(g, 4, 4, w - 8, h - 8, 26);
  g.fill();
  g.strokeStyle =
    mode === "done" ? "rgba(150, 214, 150, 0.7)" : "rgba(233, 198, 138, 0.55)";
  g.lineWidth = 2;
  g.stroke();

  const accent = mode === "done" ? "#a8d5a2" : mode === "paused" ? "#e0b070" : "#e9c68a";
  g.fillStyle = accent;
  g.beginPath();
  g.arc(48, 48, 8, 0, Math.PI * 2);
  g.fill();

  g.textAlign = "left";
  g.fillStyle = "rgba(230, 214, 190, 0.85)";
  g.font = `600 22px ${SANS}`;
  const label =
    mode === "done"
      ? "SESSION COMPLETE"
      : mode === "paused"
      ? "PAUSED · TOUCH TO RESUME"
      : mode === "running"
      ? "FOCUS SESSION"
      : "READY";
  g.fillText(label, 68, 56);

  const secs = Math.max(0, Math.ceil(remaining));
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  g.fillStyle = "#f6ead2";
  g.font = `500 88px ${MONO}`;
  g.fillText(`${mm}:${ss}`, 42, 148);

  // progress bar
  const pct = total > 0 ? 1 - remaining / total : 0;
  g.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(g, 42, 176, w - 84, 8, 4);
  g.fill();
  g.fillStyle = accent;
  roundRect(g, 42, 176, Math.max(6, (w - 84) * Math.min(1, Math.max(0, pct))), 8, 4);
  g.fill();

  g.fillStyle = "rgba(214, 194, 164, 0.55)";
  g.font = `400 19px ${SANS}`;
  g.textAlign = "right";
  g.fillText(mode === "running" ? "touch to pause" : "touch to start", w - 44, 56);
  return makeTex(c);
}
