// Üç təqdimatın hər biri üçün ayrıca futuristik tema: rənglər, şriftlər, fon və motiv (SVG → PNG)

function dots(step, r, color, w = 1920, h = 1080) {
  const a = [];
  for (let x = step / 2; x < w; x += step) for (let y = step / 2; y < h; y += step)
    a.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`);
  return a.join("");
}

// ── 1. OSI: kiber-HUD, neon göy + bənövşəyi ─────────────────────────────
const cyber = {
  name: "cyber",
  family: "cyber",
  c: {
    bg: "060A1F", panel: "0D1535", panel2: "141E48", title: "F2F6FF", body: "CDD6F4",
    muted: "8D9AC6", line: "34437E", accent: "00E1FF", accent2: "A66BFF", hot: "FF4FD8", ink: "060A1F",
  },
  f: { head: "Bahnschrift SemiBold", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light" },
  kickerPrefix: "// ",
  titleCase: (s) => s,
  bg(v) {
    const hero = v === "hero";
    // perspektiv tor (aşağıda), iki neon parıltı
    const lines = [];
    for (let i = -12; i <= 12; i++) lines.push(`<line x1="${960 + i * 70}" y1="700" x2="${960 + i * 260}" y2="1080" stroke="#1B2A66" stroke-width="1.4"/>`);
    for (let k = 0; k < 9; k++) { const y = 700 + Math.pow(k / 8, 1.8) * 380; lines.push(`<line x1="0" y1="${y}" x2="1920" y2="${y}" stroke="#1B2A66" stroke-width="1.2"/>`); }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
<defs>
 <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050818"/><stop offset="0.65" stop-color="#080D27"/><stop offset="1" stop-color="#0B1236"/></linearGradient>
 <radialGradient id="g1" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#00E1FF" stop-opacity="${hero ? 0.22 : 0.10}"/><stop offset="1" stop-color="#00E1FF" stop-opacity="0"/></radialGradient>
 <radialGradient id="g2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A66BFF" stop-opacity="${hero ? 0.25 : 0.12}"/><stop offset="1" stop-color="#A66BFF" stop-opacity="0"/></radialGradient>
 <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080D27" stop-opacity="1"/><stop offset="1" stop-color="#080D27" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#b)"/>
${dots(60, 1.2, "#16224F")}
<g opacity="${hero ? 0.9 : 0.55}">${lines.join("")}</g>
<rect y="690" width="1920" height="120" fill="url(#fade)"/>
<circle cx="${hero ? 1500 : 1750}" cy="${hero ? 420 : 120}" r="${hero ? 520 : 420}" fill="url(#g1)"/>
<circle cx="${hero ? 300 : 120}" cy="${hero ? 900 : 1000}" r="${hero ? 560 : 420}" fill="url(#g2)"/>
<g fill="none" stroke="#2C3C86" stroke-width="2.5"><path d="M34 74 V34 H74"/><path d="M1886 1006 V1046 H1846"/><path d="M1846 34 H1886 V74"/></g>
<g fill="#00E1FF" opacity="0.8"><rect x="1800" y="30" width="16" height="4"/><rect x="1770" y="30" width="16" height="4" opacity="0.5"/></g>
</svg>`;
  },
  motif() {
    // altıbucaqlı şəbəkə düyünləri
    const pts = [[120, 120], [300, 80], [440, 220], [260, 300], [520, 380], [380, 480], [160, 420], [600, 160]];
    const edges = [[0, 1], [1, 2], [0, 3], [2, 3], [2, 4], [3, 5], [4, 5], [3, 6], [6, 5], [1, 7], [2, 7]];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="560">
<g stroke="#3A57B8" stroke-width="3" opacity="0.8">${edges.map(([a, b]) => `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}"/>`).join("")}</g>
${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 14 : 9}" fill="#060A1F" stroke="${i % 3 === 0 ? "#00E1FF" : "#A66BFF"}" stroke-width="4"/>`).join("")}
</svg>`;
  },
  motifSize: [1.55, 1.24],
  titleCorner: true,
};

// ── 2. Qeyri-səlis məntiq: qara + qızılı hologram ───────────────────────
const gold = {
  name: "gold",
  family: "gold",
  c: {
    bg: "0A0907", panel: "16130E", panel2: "211C14", title: "FFF5DE", body: "E9DFC9",
    muted: "A89878", line: "5A4C32", accent: "F2C14E", accent2: "E58A3A", hot: "FFE7A3", ink: "0A0907",
  },
  f: { head: "Bahnschrift Light", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light", math: "Cambria Math" },
  kickerPrefix: "— ",
  titleCase: (s) => s,
  bg(v) {
    const hero = v === "hero";
    // zəif Qauss əyriləri — mənsubiyyət funksiyası motivi
    const curves = [];
    for (let k = 0; k < 7; k++) {
      const mu = 300 + k * 230, s = 140 + (k % 3) * 40, a = 260 + (k % 2) * 120, base = 1040;
      let d = "";
      for (let x = 0; x <= 1920; x += 20) { const y = base - a * Math.exp(-((x - mu) ** 2) / (2 * s * s)); d += (x ? " L" : "M") + x + " " + y.toFixed(1); }
      curves.push(`<path d="${d}" fill="none" stroke="#F2C14E" stroke-opacity="${0.05 + (k % 3) * 0.03}" stroke-width="2"/>`);
    }
    const rings = [];
    for (let r = 120; r < 900; r += 70) rings.push(`<circle cx="${hero ? 1450 : 1820}" cy="${hero ? 470 : 140}" r="${r}" fill="none" stroke="#F2C14E" stroke-opacity="${(0.10 - r / 12000).toFixed(3)}" stroke-width="1.2"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
<defs>
 <radialGradient id="b" cx="0.3" cy="0.2" r="1"><stop offset="0" stop-color="#17130C"/><stop offset="0.6" stop-color="#0C0A07"/><stop offset="1" stop-color="#070605"/></radialGradient>
 <radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F2C14E" stop-opacity="${hero ? 0.20 : 0.09}"/><stop offset="1" stop-color="#F2C14E" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1920" height="1080" fill="url(#b)"/>
${rings.join("")}
${curves.join("")}
<circle cx="${hero ? 1450 : 1820}" cy="${hero ? 470 : 140}" r="${hero ? 560 : 380}" fill="url(#g)"/>
<g stroke="#8A6F37" stroke-width="2" fill="none"><path d="M40 60 H120"/><path d="M40 60 V100" opacity="0.5"/><path d="M1880 1020 H1800"/><path d="M1880 1020 V980" opacity="0.5"/></g>
</svg>`;
  },
  motif() {
    // üç kəsişən mənsubiyyət üçbucağı/trapesi
    return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="400">
<g fill="none" stroke-width="6" stroke-linejoin="round">
<path d="M20 380 L180 60 L340 380" stroke="#F2C14E"/>
<path d="M200 380 L330 60 L470 60 L600 380" stroke="#E58A3A" stroke-opacity="0.85"/>
<path d="M20 380 H680" stroke="#5A4C32"/>
</g>
<circle cx="180" cy="60" r="10" fill="#FFE7A3"/><circle cx="470" cy="60" r="10" fill="#FFE7A3"/>
</svg>`;
  },
  motifSize: [1.6, 0.91],
};

// ── 3. Yanğın: kömür fonu + od narıncısı, su üçün soyuq göy ──────────────
const ember = {
  name: "ember",
  family: "ember",
  c: {
    bg: "110907", panel: "1D120E", panel2: "2A1913", title: "FFF3EA", body: "F1DDD1",
    muted: "B69687", line: "5C392C", accent: "FF5A1F", accent2: "FFB020", hot: "3DC8FF", ink: "110907",
  },
  f: { head: "Bahnschrift SemiBold Condensed", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light Condensed" },
  kickerPrefix: "▲ ",
  titleCase: (s) => s,
  bg(v) {
    const hero = v === "hero";
    // aşağıdan qalxan közlər və diaqonal istilik xətləri
    let seed = hero ? 7 : 3; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const emb = [];
    for (let i = 0; i < (hero ? 110 : 60); i++) {
      const x = rnd() * 1920, y = 1080 - Math.pow(rnd(), 1.7) * 900, r = 1 + rnd() * 3.2;
      emb.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${rnd() > 0.5 ? "#FF7A2E" : "#FFB020"}" opacity="${(0.15 + rnd() * 0.5).toFixed(2)}"/>`);
    }
    const diag = [];
    for (let x = -1080; x < 1920; x += 46) diag.push(`<line x1="${x}" y1="1080" x2="${x + 1080}" y2="0" stroke="#2A1610" stroke-width="2"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
<defs>
 <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E0806"/><stop offset="0.7" stop-color="#160B08"/><stop offset="1" stop-color="#2A0F07"/></linearGradient>
 <radialGradient id="g" cx="0.5" cy="1" r="0.8"><stop offset="0" stop-color="#FF5A1F" stop-opacity="${hero ? 0.45 : 0.22}"/><stop offset="0.5" stop-color="#FF3A0F" stop-opacity="${hero ? 0.12 : 0.05}"/><stop offset="1" stop-color="#FF3A0F" stop-opacity="0"/></radialGradient>
 <radialGradient id="c" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#3DC8FF" stop-opacity="${hero ? 0.10 : 0.06}"/><stop offset="1" stop-color="#3DC8FF" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1920" height="1080" fill="url(#b)"/>
<g opacity="0.55">${diag.join("")}</g>
<rect width="1920" height="1080" fill="url(#g)"/>
<circle cx="1800" cy="80" r="420" fill="url(#c)"/>
${emb.join("")}
<g fill="#FF5A1F"><path d="M36 36 H96 L86 46 H36 Z"/><path d="M1884 1044 H1824 L1834 1034 H1884 Z" opacity="0.7"/></g>
</svg>`;
  },
  motif() {
    // stilizə olunmuş alov + altıbucaq
    return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="560">
<polygon points="250,20 460,140 460,400 250,520 40,400 40,140" fill="none" stroke="#5C392C" stroke-width="6"/>
<path d="M250 450 C150 450 120 360 160 290 C180 330 205 340 215 330 C190 260 230 170 290 120 C285 200 340 230 345 300 C360 280 365 260 362 240 C410 300 400 450 250 450 Z" fill="#FF5A1F" fill-opacity="0.85"/>
<path d="M250 450 C200 450 190 400 215 360 C225 385 240 390 245 380 C240 340 260 310 285 290 C285 330 315 350 310 395 C320 385 325 375 326 365 C340 400 320 450 250 450 Z" fill="#FFB020"/>
</svg>`;
  },
  motifSize: [1.1, 1.23],
};


// ── 4. Şəbəkə təhlükəsizliyi: qara + zümrüd yaşılı terminal, təhlükə üçün qırmızı; Morph üslubu ──
const emerald = {
  name: "emerald",
  family: "emerald",
  morph: true,
  c: {
    bg: "030B08", panel: "0A1A14", panel2: "10261D", title: "EAFFF5", body: "C7E6D8",
    muted: "7FA898", line: "1F4A3A", accent: "19F59A", accent2: "22D3EE", hot: "FF4D6D", ink: "03140D",
  },
  f: { head: "Bahnschrift SemiBold", body: "Segoe UI", mono: "Consolas", light: "Bahnschrift Light" },
  kickerPrefix: "> ",
  titleCase: (s) => s,
  bg(v) {
    const hero = v === "hero";
    // şaquli "məlumat axını" zolaqları + altıbucaqlı tor
    let seed = hero ? 11 : 5; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const rain = [];
    for (let i = 0; i < (hero ? 70 : 45); i++) {
      const x = Math.round(rnd() * 96) * 20, y = rnd() * 900, len = 60 + rnd() * 260;
      rain.push(`<rect x="${x}" y="${y.toFixed(0)}" width="2" height="${len.toFixed(0)}" fill="url(#r)" opacity="${(0.15 + rnd() * 0.35).toFixed(2)}"/>`);
    }
    const hex = [];
    const R = 46, hw = R * Math.sqrt(3);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 26; col++) {
      const cx = col * hw + (row % 2 ? hw / 2 : 0), cy = row * R * 1.5;
      if (cx < 1100 && !hero) continue;
      const pts = [0, 1, 2, 3, 4, 5].map((k) => { const a = Math.PI / 3 * k + Math.PI / 6; return `${(cx + R * Math.cos(a)).toFixed(0)},${(cy + R * Math.sin(a)).toFixed(0)}`; }).join(" ");
      hex.push(`<polygon points="${pts}" fill="none" stroke="#0F3326" stroke-width="1.3"/>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
<defs>
 <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#020806"/><stop offset="0.6" stop-color="#04100B"/><stop offset="1" stop-color="#061A12"/></linearGradient>
 <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#19F59A" stop-opacity="0"/><stop offset="1" stop-color="#19F59A" stop-opacity="0.9"/></linearGradient>
 <radialGradient id="m" cx="0.75" cy="0.35" r="0.7"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
</defs>
<rect width="1920" height="1080" fill="url(#b)"/>
<g opacity="${hero ? 0.6 : 0.35}">${hex.join("")}</g>
<g opacity="${hero ? 0.45 : 0.16}">${rain.join("")}</g>
<rect width="1920" height="1080" fill="url(#m)"/>
<g stroke="#19F59A" stroke-width="3" fill="none" opacity="0.8"><path d="M36 80 V36 H80"/><path d="M1884 1000 V1044 H1840"/></g>
<g fill="#19F59A"><rect x="1780" y="34" width="10" height="10"/><rect x="1798" y="34" width="10" height="10" opacity="0.6"/><rect x="1816" y="34" width="10" height="10" opacity="0.3"/></g>
</svg>`;
  },
  motif() {
    // qalxan + açar deşiyi
    return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="580">
<path d="M250 20 L460 100 V280 C460 420 360 510 250 560 C140 510 40 420 40 280 V100 Z" fill="#19F59A" fill-opacity="0.06" stroke="#19F59A" stroke-width="8" stroke-linejoin="round"/>
<path d="M250 70 L415 133 V280 C415 392 336 465 250 507 C164 465 85 392 85 280 V133 Z" fill="none" stroke="#22D3EE" stroke-width="3" stroke-opacity="0.6"/>
<circle cx="250" cy="250" r="48" fill="none" stroke="#19F59A" stroke-width="10"/><path d="M232 290 H268 L280 390 H220 Z" fill="#19F59A"/>
</svg>`;
  },
  motifSize: [1.0, 1.16],
  orb() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#19F59A" stop-opacity="0.30"/><stop offset="0.45" stop-color="#0FB98A" stop-opacity="0.12"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></radialGradient></defs><circle cx="400" cy="400" r="400" fill="url(#g)"/></svg>`;
  },
  fade() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="1080"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#030B08" stop-opacity="1"/><stop offset="1" stop-color="#030B08" stop-opacity="0"/></linearGradient></defs><rect width="440" height="1080" fill="url(#g)"/></svg>`;
  },
};

// ── 5. Kağız: açıq akademik səth, mürəkkəb və möhür. Morph üslubu ──
const paper = {
  name: "paper",
  family: "paper",
  morph: true,
  c: {
    bg: "F4EFE6", panel: "FFFBF4", panel2: "E6DFD2", title: "1E1A16", body: "3C342C",
    muted: "6E655C", line: "D4CBBC", accent: "8C3A2F", accent2: "2C5C4E", hot: "8C3A2F", ink: "1E1A16",
  },
  f: { head: "Georgia", body: "Calibri", mono: "Consolas", light: "Georgia" },
  kickerPrefix: "",
  titleCase: (s) => s,
  bg(v) {
    const hero = v === "hero";
    const rules = [];
    for (let y = 120; y < 1080; y += 48) rules.push(`<line x1="80" y1="${y}" x2="1840" y2="${y}" stroke="#E4DCCE" stroke-width="1"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
<defs>
 <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F3EB"/><stop offset="1" stop-color="#EFE8DC"/></linearGradient>
 <radialGradient id="m" cx="${hero ? 0.82 : 0.9}" cy="0.15" r="0.55"><stop offset="0" stop-color="#8C3A2F" stop-opacity="${hero ? 0.10 : 0.05}"/><stop offset="1" stop-color="#8C3A2F" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1920" height="1080" fill="url(#b)"/>
<g opacity="${hero ? 0.7 : 0.45}">${rules.join("")}</g>
<rect width="1920" height="1080" fill="url(#m)"/>
<rect x="0" y="0" width="14" height="1080" fill="#8C3A2F"/>
<rect x="72" y="48" width="120" height="3" fill="#2C5C4E"/>
</svg>`;
  },
  motif() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="560">
<rect x="70" y="40" width="180" height="460" rx="6" fill="#FFFBF4" stroke="#8C3A2F" stroke-width="8"/>
<rect x="250" y="40" width="180" height="460" rx="6" fill="#FFFBF4" stroke="#2C5C4E" stroke-width="8"/>
<line x1="250" y1="40" x2="250" y2="500" stroke="#1E1A16" stroke-width="6"/>
<g stroke="#D4CBBC" stroke-width="3"><line x1="100" y1="120" x2="220" y2="120"/><line x1="100" y1="160" x2="220" y2="160"/><line x1="100" y1="200" x2="200" y2="200"/><line x1="280" y1="120" x2="400" y2="120"/><line x1="280" y1="160" x2="400" y2="160"/><line x1="280" y1="200" x2="380" y2="200"/></g>
</svg>`;
  },
  motifSize: [1.05, 1.2],
  orb() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8C3A2F" stop-opacity="0.16"/><stop offset="0.5" stop-color="#E7D7C4" stop-opacity="0.08"/><stop offset="1" stop-color="#F4EFE6" stop-opacity="0"/></radialGradient></defs><circle cx="400" cy="400" r="400" fill="url(#g)"/></svg>`;
  },
  fade() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="1080"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#F4EFE6" stop-opacity="1"/><stop offset="1" stop-color="#F4EFE6" stop-opacity="0"/></linearGradient></defs><rect width="440" height="1080" fill="url(#g)"/></svg>`;
  },
};

// ── Access: cyber üslubu, Microsoft Access qırmızısı (#A4373A) və onun tonları ──
const ACCESS_RED = {
  "#1B2A66": "#4A1A20", "#050818": "#0A0405", "#080D27": "#12070A", "#0B1236": "#1C0A0E",
  "#00E1FF": "#A4373A", "#A66BFF": "#E5767A", "#16224F": "#3A1419", "#2C3C86": "#6B2A31",
  "#3A57B8": "#7A2E34", "#060A1F": "#0F0608",
};
const toRed = (svg) => svg.replace(/#[0-9A-F]{6}/gi, (h) => ACCESS_RED[h.toUpperCase()] || h);
const access = {
  ...cyber,
  name: "access",
  c: {
    bg: "0F0608", panel: "1E0C10", panel2: "2A1117", title: "FFF4F4", body: "EED6D8",
    muted: "B58C91", line: "5C2A31", accent: "A4373A", accentText: "E0575C", accent2: "E5767A", hot: "F4A6A8", ink: "FFFFFF",
  },
  bg: (v) => toRed(cyber.bg(v)),
  motif: () => toRed(cyber.motif()),
  morph: true,
  noProgDot: true,
  orb: () => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A4373A" stop-opacity="0.34"/><stop offset="0.45" stop-color="#7A2124" stop-opacity="0.14"/><stop offset="1" stop-color="#E5767A" stop-opacity="0"/></radialGradient></defs><circle cx="400" cy="400" r="400" fill="url(#g)"/></svg>`,
  fade: () => `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="1080"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#0F0608" stop-opacity="1"/><stop offset="1" stop-color="#0F0608" stop-opacity="0"/></linearGradient></defs><rect width="440" height="1080" fill="url(#g)"/></svg>`,
};

// ── Rəng köməkçiləri ───────────────────────────────────────────────────
function hexHsl(hex) {
  const n = parseInt(hex, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l), f = (k) => { const t = (k + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(t - 3, 9 - t, 1)))).toString(16).padStart(2, "0"); };
  return (f(0) + f(8) + f(4)).toUpperCase();
}
function lum(hex) {
  const ch = (i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
}
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
function orbSvg(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#${c.accent}" stop-opacity="0.32"/><stop offset="0.45" stop-color="#${c.accent2}" stop-opacity="0.12"/><stop offset="1" stop-color="#${c.accent2}" stop-opacity="0"/></radialGradient></defs><circle cx="400" cy="400" r="400" fill="url(#g)"/></svg>`;
}
function fadeSvg(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="1080"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#${c.bg}" stop-opacity="1"/><stop offset="1" stop-color="#${c.bg}" stop-opacity="0"/></linearGradient></defs><rect width="440" height="1080" fill="url(#g)"/></svg>`;
}

// ── Brend rəngi: istifadəçi bir rəng deyəndə (məs. Access qırmızısı #A4373A) ──
// Fon, panel və xətlər həmin çaların tünd tonlarıdır; vurğu rənginin özüdür;
// kiçik yazılar üçün eyni çaların oxunaqlı (kontrast ≥ 4.5) açıq tonu seçilir.
function brand(hex, style) {
  const h0 = String(hex || "").replace("#", "").toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(h0)) return null;
  const [h, s] = hexHsl(h0), sat = Math.max(35, Math.min(80, s));
  const bg = hslHex(h, Math.min(sat, 45), 4.5);
  let L = 55, text = hslHex(h, sat, L);
  while (contrast(text, bg) < 4.5 && L < 85) text = hslHex(h, sat, (L += 2));
  const c = {
    bg, panel: hslHex(h, 40, 9), panel2: hslHex(h, 38, 12), title: hslHex(h, 60, 97), body: hslHex(h, 40, 89),
    muted: hslHex(h, 18, 63), line: hslHex(h, 36, 26), accent: h0, accentText: text,
    accent2: hslHex(h, Math.min(sat + 5, 85), 68), hot: hslHex(h, 80, 80), ink: contrast("FFFFFF", h0) >= 4 ? "FFFFFF" : bg,
  };
  const base = { cyber, gold, ember, emerald }[style] || cyber;
  const map = { [base.c.bg]: c.bg, [base.c.accent]: c.accent, [base.c.accent2]: c.accent2, [base.c.line]: c.line, [base.c.panel]: c.panel, [base.c.panel2]: c.panel2 };
  const mapH = Object.fromEntries(Object.entries(map).map(([k, v]) => ["#" + k.toUpperCase(), "#" + v]));
  // qalan bütün rəngləri brendin çalarına çevir (işıqlığı saxla)
  const recolor = (svg) => svg.replace(/#[0-9A-F]{6}/gi, (x) => mapH[x.toUpperCase()] || "#" + hslHex(h, Math.min(sat, 55), hexHsl(x.slice(1).toUpperCase())[2]));
  return { ...base, name: "brand", family: base.family || base.name, c, bg: (v) => recolor(base.bg(v)), motif: () => recolor(base.motif()), morph: true, orb: () => orbSvg(c), fade: () => fadeSvg(c) };
}

const all = { cyber, gold, ember, emerald, paper, access, ...require("./colors") };
// Hər temada Morph: slaydlar arası ortaq obyektlər (işıq dairəsi, altıbucaq, zolaq, bölmə nömrəsi) hərəkət edir
for (const t of Object.values(all)) {
  if (t.morph) continue;
  t.morph = true;
  t.orb = () => orbSvg(t.c);
  t.fade = () => fadeSvg(t.c);
}
module.exports = { ...all, brand };
