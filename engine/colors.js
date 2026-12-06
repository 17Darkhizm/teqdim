// 59 əlavə rəng. Beş əl teması ilə birlikdə mühərrikdə 64 rəng olur.
const FAMILIES = ["cyber", "gold", "ember", "emerald"];
const FONTS = {
  cyber: { head: "Bahnschrift SemiBold", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light" },
  gold: { head: "Bahnschrift Light", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light", math: "Cambria Math" },
  ember: { head: "Bahnschrift SemiBold Condensed", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light Condensed" },
  emerald: { head: "Bahnschrift SemiBold", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light" },
};
const KICKER = { cyber: "// ", gold: "— ", ember: "▲ ", emerald: "> " };
const SIZE = { cyber: [1.35, 1.08], gold: [1.45, 0.9], ember: [1.05, 1.12], emerald: [1.0, 1.08] };

function hsl(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n) => {
    const k = (n + hue / 30) % 12;
    const color = lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return (f(0) + f(8) + f(4)).toUpperCase();
}

function hash(id) {
  return [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
}

function rng(seed) {
  let state = seed % 233280;
  return () => ((state = (state * 9301 + 49297) % 233280) / 233280);
}

function channel(hex, start) {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(a, b) {
  const lum = (hex) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 2) + 0.0722 * channel(hex, 4);
  const left = lum(a);
  const right = lum(b);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function readable(hue, sat, ink, start, step, limit) {
  let level = start;
  let color = hsl(hue, sat, level);
  while (contrast(ink, color) < 4.5 && ((step > 0 && level < limit) || (step < 0 && level > limit))) {
    level += step;
    color = hsl(hue, sat, level);
  }
  return color;
}

function palette(hue, offset, sat, light) {
  if (light) {
    const ink = "F7F4EF";
    return {
      bg: hsl(hue, 26, 94),
      bg2: hsl(hue, 20, 88),
      panel: hsl(hue, 18, 98),
      panel2: hsl(hue, 14, 90),
      line: hsl(hue, 16, 76),
      title: hsl(hue, 22, 14),
      body: hsl(hue, 14, 28),
      muted: hsl(hue, 10, 40),
      accent: readable(hue, sat, ink, 32, -2, 18),
      accent2: readable(hue + offset, Math.max(sat - 8, 50), ink, 36, -2, 18),
      hot: readable(hue + offset + 36, 70, ink, 34, -2, 18),
      ink,
    };
  }
  const ink = "0C0D10";
  return {
    bg: hsl(hue, 36, 6),
    bg2: hsl(hue, 42, 11),
    panel: hsl(hue, 30, 10),
    panel2: hsl(hue, 26, 16),
    line: hsl(hue, 28, 30),
    title: hsl(hue, 18, 96),
    body: hsl(hue, 14, 82),
    muted: hsl(hue, 10, 62),
    accent: readable(hue, sat, ink, 56, 3, 78),
    accent2: readable(hue + offset, Math.max(sat - 6, 60), ink, 62, 3, 78),
    hot: readable(hue + offset + 28, 90, ink, 64, 3, 78),
    ink,
  };
}

function glow(id, color, hero) {
  return `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#${color}" stop-opacity="${hero ? 0.28 : 0.12}"/><stop offset="1" stop-color="#${color}" stop-opacity="0"/></radialGradient>`;
}

function background(family, id, c, hero) {
  const rand = rng(hash(id) + (hero ? 17 : 3));
  const defs = `<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#${c.bg}"/><stop offset="1" stop-color="#${c.bg2}"/></linearGradient>${glow(id + "g", c.accent, hero)}${glow(id + "h", c.accent2, hero)}`;
  let body = "";
  if (family === "cyber") {
    const lines = [];
    for (let i = -8; i <= 8; i++) lines.push(`<line x1="${960 + i * 90}" y1="640" x2="${960 + i * 280}" y2="1080" stroke="#${c.line}" stroke-width="1.2"/>`);
    body = `<g opacity="${hero ? 0.7 : 0.4}">${lines.join("")}</g>`;
  } else if (family === "gold") {
    const rings = [];
    for (let r = 80; r <= 520; r += 70) rings.push(`<circle cx="${hero ? 1500 : 1760}" cy="${hero ? 420 : 160}" r="${r}" fill="none" stroke="#${c.accent}" stroke-opacity="0.16" stroke-width="1.2"/>`);
    body = rings.join("");
  } else if (family === "ember") {
    const sparks = [];
    const count = hero ? 70 : 36;
    for (let i = 0; i < count; i++) {
      const x = Math.round(rand() * 1920);
      const y = Math.round(1080 - Math.pow(rand(), 1.6) * 900);
      sparks.push(`<circle cx="${x}" cy="${y}" r="${(1 + rand() * 2.4).toFixed(1)}" fill="#${rand() > 0.5 ? c.accent : c.accent2}" opacity="${(0.25 + rand() * 0.45).toFixed(2)}"/>`);
    }
    body = sparks.join("");
  } else {
    const bars = [];
    const count = hero ? 28 : 16;
    for (let i = 0; i < count; i++) {
      const x = Math.round(rand() * 96) * 20;
      const y = Math.round(rand() * 700);
      bars.push(`<rect x="${x}" y="${y}" width="2" height="${Math.round(80 + rand() * 220)}" fill="#${c.accent}" opacity="${(0.12 + rand() * 0.28).toFixed(2)}"/>`);
    }
    body = bars.join("");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><defs>${defs}</defs><rect width="1920" height="1080" fill="url(#${id}b)"/><circle cx="${hero ? 1480 : 1760}" cy="${hero ? 280 : 120}" r="460" fill="url(#${id}g)"/><circle cx="180" cy="920" r="380" fill="url(#${id}h)"/>${body}</svg>`;
}

function motif(family, c) {
  if (family === "cyber") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><g fill="none" stroke="#${c.accent}" stroke-width="8"><polygon points="220,40 420,40 500,180 420,320 220,320 140,180"/><polygon points="250,90 390,90 450,180 390,270 250,270 190,180" stroke="#${c.accent2}"/></g></svg>`;
  }
  if (family === "gold") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><g fill="none" stroke="#${c.accent}" stroke-width="6"><circle cx="320" cy="210" r="150"/><circle cx="320" cy="210" r="90" stroke="#${c.accent2}"/><circle cx="320" cy="210" r="28" fill="#${c.accent}" stroke="none"/></g></svg>`;
  }
  if (family === "ember") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="520"><polygon points="240,30 450,150 450,370 240,490 30,370 30,150" fill="none" stroke="#${c.line}" stroke-width="8"/><path d="M240 430 C150 430 130 340 170 270 C210 250 230 180 240 80 C270 190 330 240 340 310 C390 300 400 380 240 430 Z" fill="#${c.accent}"/><path d="M240 430 C190 430 185 370 220 330 C250 300 270 250 280 200 C300 280 340 340 240 430 Z" fill="#${c.accent2}"/></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="560"><path d="M250 24 L450 110 V290 C450 410 360 500 250 540 C140 500 50 410 50 290 V110 Z" fill="#${c.accent}" fill-opacity="0.08" stroke="#${c.accent}" stroke-width="8"/><circle cx="250" cy="250" r="46" fill="none" stroke="#${c.accent2}" stroke-width="8"/></svg>`;
}

function orb(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#${c.accent}" stop-opacity="0.30"/><stop offset="0.5" stop-color="#${c.accent2}" stop-opacity="0.10"/><stop offset="1" stop-color="#${c.accent2}" stop-opacity="0"/></radialGradient></defs><circle cx="400" cy="400" r="400" fill="url(#g)"/></svg>`;
}

function fade(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="1080"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#${c.bg}" stop-opacity="1"/><stop offset="1" stop-color="#${c.bg}" stop-opacity="0"/></linearGradient></defs><rect width="440" height="1080" fill="url(#g)"/></svg>`;
}

function make(index) {
  const id = "r" + String(index).padStart(2, "0");
  const family = FAMILIES[(index - 1) % FAMILIES.length];
  const light = index % 8 === 0;
  const hue = Math.round((index * 137.508) % 360);
  const offset = [42, 78, 128, 168, 210][index % 5];
  const sat = light ? 70 : [78, 90, 98][index % 3];
  const c = palette(hue, offset, sat, light);
  const theme = {
    name: id,
    family,
    c,
    f: FONTS[family],
    kickerPrefix: KICKER[family],
    titleCase: (value) => value,
    bg: (variant) => background(family, id, c, variant === "hero"),
    motif: () => motif(family, c),
    motifSize: SIZE[family],
  };
  if (family === "emerald") {
    theme.morph = true;
    theme.orb = () => orb(c);
    theme.fade = () => fade(c);
  }
  return theme;
}

const extra = {};
for (let index = 1; index <= 59; index += 1) {
  const theme = make(index);
  extra[theme.name] = theme;
}

module.exports = extra;
