// Təqdim dəst mühərriki: deck.json → PowerPoint. Şəxsi ad burada saxlanmır.
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const JSZip = require("jszip");
const fs = require("fs");
const path = require("path");
const { imageFile, inside } = require("./safe");

function familyOf(theme) {
  return theme && theme.family ? theme.family : theme.name;
}

const W = 10, H = 5.625;
const CX = 0.55, CW = 8.9, CB = 4.98; // məzmun sahəsi
let CY = 1.28; // slaydda lead (qısa nəzəri mətn) varsa aşağı sürüşür

async function svgPng(svg) {
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}

// Şəkli qutunun nisbətinə görə kəsir (cover) və data URI qaytarır
async function fitImage(file, w, h, pos = "centre", fitMode = "cover", bg = "#000000") {
  const pw = Math.round(w * 220), ph = Math.round(h * 220);
  const b = await sharp(file).rotate().resize(pw, ph, { fit: fitMode, position: pos, background: bg }).flatten({ background: bg }).jpeg({ quality: 86 }).toBuffer();
  return "image/jpeg;base64," + b.toString("base64");
}

// Mətnin qutuya sığması üçün şrift ölçüsü (Segoe UI üçün təqribi)
function lines(text, w, fs, k = 0.52) {
  const cpl = Math.max(4, Math.floor((w * 72) / (fs * k)));
  return String(text).split("\n").reduce((n, para) => {
    let l = 1, cur = 0;
    for (const word of para.split(/\s+/)) {
      const len = word.length + (cur ? 1 : 0);
      if (cur + len > cpl) { l++; cur = word.length; } else cur += len;
    }
    return n + l;
  }, 0);
}
// Lead (nəzəri giriş) qutusu: mətnin uzunluğuna görə şrift və hündürlük
function leadBox(t) {
  let fs = 13;
  const hh = (f) => lines(t, CW - 0.2, f, 0.5) * f * 1.22 / 72 + 0.08;
  while (fs > 10.5 && hh(fs) > 1.1) fs -= 0.5;
  return { fs, h: Math.max(0.54, hh(fs)) };
}
function fit(texts, w, h, max, min = 11, gap = 0.06, lh = 1.22) {
  for (let fs = max; fs > min; fs -= 0.5) {
    const tot = texts.reduce((s, t) => s + lines(t, w, fs) * fs * lh / 72 + gap, 0);
    if (tot <= h) return fs;
  }
  return min;
}

class Deck {
  constructor(theme, meta, imgDir) {
    this.t = theme; this.c = theme.c; this.f = theme.f; this.imgDir = imgDir;
    // Defolt: slaydda AIC yazısı, altbilgi, irəliləyiş çubuğu, «//» etiketi və səhifə nömrəsi yoxdur.
    // Dəstdə lazımdırsa meta.json-da false yazılır (məs. "hidePageNo": false).
    this.meta = { hideMark: true, hideFooter: true, hideProgress: true, hideKicker: true, hidePageNo: true, ...meta };
    this.p = new pptxgen(); this.p.layout = "LAYOUT_16x9"; this.p.title = meta.title;
    this.p.author = meta.student; this.p.theme = { headFontFace: this.f.head, bodyFontFace: this.f.body };
    this.n = 0; this.kinds = []; this.anim = 0;
  }
  async init() {
    this.A = { bg: await svgPng(this.t.bg("std")), hero: await svgPng(this.t.bg("hero")), motif: await svgPng(this.t.motif()) };
    if (this.t.morph) { this.A.orb = await svgPng(this.t.orb()); this.A.fade = await svgPng(this.t.fade()); }
  }
  img(key) {
    const m = this.meta.images[key];
    const file = m && imageFile(m.file);
    const full = file && path.resolve(this.imgDir, file);
    if (!m || !full || !inside(this.imgDir, full)) throw new Error("şəkil qovluqdan kənardadır: " + key);
    return { file: full, credit: m.hideCredit || /^A[İI] ilə yaradılmış/i.test(m.credit || "") ? "" : m.credit, pos: m.pos || "centre", fit: m.fit || "cover" };
  }
  // Animasiya qrupu adı: A{k}_ad → k ardıcıllığı ilə görünür
  a(name, k) { return `A${k}_${name}`; }

  slide(kind, hero) {
    const s = this.p.addSlide(); this.n++; this.kinds.push(kind);
    s.background = { data: hero ? this.A.hero : this.A.bg };
    if (this.t.morph) this.decor(s, kind);
    return s;
  }
  // Morph: hər slaydda eyni adlı (!!) obyektlər yerini, ölçüsünü, bucağını dəyişir → keçiddə axıcı hərəkət
  decor(s, kind) {
    const c = this.c, n = this.n;
    const O = [[5.6, -1.6, 5.2], [-1.8, 2.4, 4.6], [6.8, 2.6, 4.2], [2.6, -2.2, 4.0], [7.4, -0.8, 3.4], [-1.2, -1.4, 4.4], [4.2, 3.0, 4.8]];
    const [ox, oy, os] = kind === "title" || kind === "thanks" ? [4.4, -0.6, 6.4] : kind === "section" ? [3.2, -0.4, 6.0] : O[n % O.length];
    s.addImage({ data: this.A.orb, x: ox, y: oy, w: os, h: os, objectName: "!!Orb" });
    const X = [[8.9, 4.3, 1.5], [-0.6, 1.7, 1.2], [-0.45, 4.55, 1.0], [9.05, 3.9, 1.7], [-0.5, 3.0, 1.3]];
    const [hx, hy, hs] = kind === "section" ? [6.9, 1.4, 2.9] : kind === "title" ? [8.2, 3.7, 2.3] : X[n % X.length];
    s.addShape("hexagon", { x: hx, y: hy, w: hs, h: hs * 0.87, fill: { type: "none" }, line: { color: n % 2 ? c.accent2 : c.accent, width: 1.25, transparency: 35 }, rotate: (n * 37) % 360, objectName: "!!Hex" });
  }
  motif(s, i) {
    const [mw, mh] = this.t.motifSize;
    const P = [[8.55, 0.18, 0.55], [8.2, 4.1, 0.9], [0.1, 4.3, 0.6], [8.6, 0.2, 0.5], [7.9, 4.2, 0.7]];
    const [x, y, sc] = P[i % P.length];
    s.addImage({ data: this.A.motif, x, y, w: mw * sc, h: mh * sc, transparency: 55, objectName: "!!Motif" });
  }
  head(s, d) {
    const c = this.c, f = this.f;
    if (this.t.morph) s.addShape("rect", { x: CX, y: 0.2, w: 0.55, h: 0.04, fill: { color: c.accent2 }, line: { type: "none" }, objectName: "!!Bar" });
    if (d.kicker && !this.meta.hideKicker) s.addText(this.t.kickerPrefix + d.kicker.toUpperCase(), {
      x: CX, y: 0.3, w: 7.5, h: 0.26, fontFace: f.mono, fontSize: 10.5, color: (c.accentText || c.accent), charSpacing: 3, margin: 0, isTextBox: true, objectName: "kicker",
    });
    const fs = fit([d.title], 7.9, 0.7, 26, 18, 0, 1.1);
    s.addText(d.title, {
      x: CX, y: 0.56, w: 7.9, h: 0.66, fontFace: f.head, fontSize: fs, color: c.title, bold: familyOf(this.t) === "cyber" || familyOf(this.t) === "emerald",
      margin: 0, valign: "top", isTextBox: true, objectName: "title", fit: "shrink",
    });
    if (d.lead) {
      const c = this.c;
      const L = leadBox(d.lead);
      s.addShape("rect", { x: CX, y: 1.27, w: 0.04, h: L.h - 0.04, fill: { color: c.accent2 }, line: { type: "none" }, objectName: "leadbar" });
      this.text(s, d.lead, { x: CX + 0.16, y: 1.25, w: CW - 0.16, h: L.h, fontSize: L.fs, color: c.body, valign: "middle", lineSpacingMultiple: 1.0, objectName: "lead" });
    }
  }
  foot(s) {
    const c = this.c, f = this.f;
    if (!this.meta.hideFooter) s.addText(this.meta.hideStudent ? this.meta.short : `${this.meta.student}  ·  ${this.meta.short}`, { x: CX, y: 5.24, w: 4.9, h: 0.22, fontFace: f.body, fontSize: 9, color: c.muted, margin: 0, isTextBox: true, objectName: "footer" });
    this.mark(s);
    if (!this.meta.hidePageNo) s.addText(String(this.n).padStart(2, "0"), { x: 8.6, y: 5.2, w: 0.85, h: 0.26, fontFace: f.mono, fontSize: 11, color: (c.accentText || c.accent), align: "right", margin: 0, isTextBox: true, objectName: "pageno" });
    if (this.t.morph) {
      const pw = Math.max(0.12, W * this.n / (this.total || 30));
      if (!this.meta.hideProgress) s.addShape("rect", { x: 0, y: 5.585, w: W, h: 0.04, fill: { color: c.panel2 }, line: { type: "none" }, objectName: "!!ProgBg" });
      if (!this.meta.hideProgress) s.addShape("rect", { x: 0, y: 5.585, w: pw, h: 0.04, fill: { color: c.accent }, line: { type: "none" }, objectName: "!!Prog" });
      if (!this.t.noProgDot && !this.meta.hideProgress) s.addShape("ellipse", { x: pw - 0.07, y: 5.535, w: 0.14, h: 0.14, fill: { color: c.title }, line: { color: c.accent, width: 2 }, objectName: "!!ProgDot" });
      if (this.sec && this.kinds[this.kinds.length - 1] !== "section")
        s.addText(this.sec, { x: 8.3, y: 0.3, w: 0.9, h: 0.45, fontFace: this.f.head, fontSize: 24, bold: true, color: (c.accentText || c.accent), transparency: 30, align: "right", margin: 0, isTextBox: true, objectName: "!!Num" });
    }
  }
  notes(s, d) { if (d.notes) s.addNotes(d.notes); }
  mark(s) {
    if (this.meta.hideMark) return;
    s.addText("AIC tərəfindən hazırlanıb", { x: 5.6, y: 5.24, w: 2.9, h: 0.22, fontFace: this.f.body, fontSize: 9, color: this.c.muted, align: "right", margin: 0, isTextBox: true, objectName: "aic" });
  }

  // Panel (kart) — temaya görə künc vurğusu
  panel(s, x, y, w, h, name, k, opt = {}) {
    const c = this.c;
    s.addShape("rect", { x, y, w, h, fill: { color: opt.fill || c.panel, transparency: opt.tr ?? 8 }, line: { color: opt.line || c.line, width: 0.75 }, objectName: this.a(name, k) });
    const ac = opt.accent || c.accent;
    const family = familyOf(this.t);
    if (family === "cyber" || family === "emerald") {
      s.addShape("line", { x, y, w: 0.28, h: 0, line: { color: ac, width: 2 }, objectName: this.a(name + "_c1", k) });
      s.addShape("line", { x, y, w: 0, h: 0.2, line: { color: ac, width: 2 }, objectName: this.a(name + "_c2", k) });
    } else if (family === "gold" || family === "paper") {
      s.addShape("rect", { x, y: y + 0.14, w: 0.035, h: Math.min(0.42, h - 0.28), fill: { color: ac }, line: { type: "none" }, objectName: this.a(name + "_c1", k) });
    } else {
      s.addShape("rtTriangle", { x: x + w - 0.26, y, w: 0.26, h: 0.26, fill: { color: ac }, line: { type: "none" }, flipH: true, flipV: false, rotate: 0, objectName: this.a(name + "_c1", k) });
    }
  }
  text(s, str, o) {
    s.addText(str, { margin: 0, isTextBox: true, fontFace: this.f.body, color: this.c.body, valign: "top", paraSpaceAfter: 3, ...o });
  }
  // Şəkil + çərçivə + müəllif hüququ sətri
  async picture(s, key, x, y, w, h, k = 1) {
    const im = this.img(key), c = this.c;
    const mo = this.t.morph;
    s.addImage({ data: await fitImage(im.file, w, h, im.pos, im.fit, "#" + c.panel), x, y, w, h, objectName: mo ? "!!P_" + key : this.a("img", k), altText: key });
    s.addShape("rect", { x, y, w, h, fill: { type: "none" }, line: { color: c.line, width: 0.75 }, objectName: mo ? "!!Pf_" + key : this.a("imgframe", k) });
    const L = 0.22;
    for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y + h, -1, -1]]) {
      s.addShape("line", { x: Math.min(px, px + dx * L), y: py, w: L, h: 0, line: { color: c.accent, width: 2 }, objectName: this.a("ib", k) });
      s.addShape("line", { x: px, y: Math.min(py, py + dy * L), w: 0, h: L, line: { color: c.accent, width: 2 }, objectName: this.a("ib", k) });
    }
    if (im.credit) this.text(s, im.credit, { x, y: y + h + 0.03, w, h: 0.16, fontSize: 7, color: c.muted, objectName: this.a("credit", k) });
  }
  // Nöqtəli siyahı (string və ya {h,t})
  list(s, pts, x, y, w, h, k0 = 1, max = 17) {
    const c = this.c, f = this.f;
    const strs = pts.map((p) => (typeof p === "string" ? p : `${p.h}: ${p.t}`));
    const gap = 0.12;
    const fs = fit(strs, w - 0.3, h, max, 11, gap);
    let cy = y;
    pts.forEach((p, i) => {
      const hh = lines(strs[i], w - 0.3, fs) * fs * 1.22 / 72;
      const family = familyOf(this.t);
      const mk = family === "gold" ? "diamond" : family === "ember" ? "triangle" : "rect";
      s.addShape(mk, { x, y: cy + fs / 72 * 0.42, w: 0.1, h: 0.1, fill: { color: i % 2 ? c.accent2 : c.accent }, line: { type: "none" }, rotate: mk === "triangle" ? 90 : 0, objectName: this.a("dot" + i, k0 + i) });
      const runs = typeof p === "string" ? [{ text: p }] : [{ text: p.h + ": ", options: { bold: true, color: c.title } }, { text: p.t }];
      this.text(s, runs, { x: x + 0.24, y: cy, w: w - 0.26, h: hh + 0.04, fontSize: fs, objectName: this.a("li" + i, k0 + i) });
      cy += hh + gap;
    });
    return cy;
  }

  // ── Düzülüşlər ───────────────────────────────────────────────────────
  async title(d) {
    const s = this.slide("title", true), c = this.c, f = this.f;
    if (d.image) await this.picture(s, d.image, 6.15, 0.55, 3.35, 3.9, 1);
    if (!this.meta.hideKicker) s.addText(this.t.kickerPrefix + this.meta.subject.toUpperCase(), { x: CX, y: 0.75, w: 5.4, h: 0.3, fontFace: f.mono, fontSize: 11, color: (c.accentText || c.accent), charSpacing: 3, margin: 0, isTextBox: true, objectName: "kicker" });
    const fs = fit([d.title], 5.4, 1.9, 40, 24, 0, 1.08);
    s.addText(d.title, { x: CX, y: 1.15, w: 5.4, h: 1.95, fontFace: f.head, fontSize: fs, bold: familyOf(this.t) !== "gold" && familyOf(this.t) !== "paper", color: c.title, margin: 0, valign: "top", isTextBox: true, objectName: "title", lineSpacingMultiple: 0.95 });
    if (d.subtitle) this.text(s, d.subtitle, { x: CX, y: 3.15, w: 5.3, h: 0.55, fontSize: 13, color: c.accent2, objectName: this.a("sub", 1) });
    // meta.logo: universitet loqosu (images.json açarı) titulun yuxarı solunda
    if (this.meta.logo) {
      const im = this.img(this.meta.logo), lm = await sharp(im.file).metadata(), lh = 0.42;
      const lw = Math.min(5.4, lh * lm.width / lm.height);
      s.addImage({ path: im.file, x: CX, y: 0.2, w: lw, h: lw * lm.height / lm.width, objectName: "logo", altText: this.meta.logo });
    }
    const rows = [["Tələbə", this.meta.student], ...(this.meta.course ? [["Kurs", this.meta.course]] : []), [this.meta.teacher.includes(",") ? "Müəllimlər" : "Müəllim", this.meta.teacher], ["Fənn", this.meta.subject]];
    const ry = rows.length > 3 ? 3.74 : 3.86, rs = rows.length > 3 ? 0.29 : 0.31;
    s.addShape("rect", { x: CX, y: ry, w: 5.3, h: rows.length * rs + 0.15, fill: { color: c.panel, transparency: 15 }, line: { color: c.line, width: 0.75 }, objectName: this.a("meta", 2) });
    rows.forEach(([a, b], i) => {
      this.text(s, a.toUpperCase(), { x: CX + 0.2, y: ry + 0.11 + i * rs, w: 1.0, h: 0.26, fontSize: 9, fontFace: f.mono, color: c.muted, charSpacing: 2, valign: "middle", objectName: this.a("ml" + i, 2) });
      this.text(s, b, { x: CX + 1.25, y: ry + 0.11 + i * rs, w: 3.95, h: 0.26, fontSize: 12.5, color: i === 0 ? c.title : c.body, bold: i === 0, valign: "middle", objectName: this.a("mv" + i, 2) });
    });
    this.mark(s); this.notes(s, d);
  }
  agenda(d) {
    const s = this.slide("agenda"), c = this.c, f = this.f; this.head(s, d); this.motif(s, this.n);
    const items = d.items, half = Math.ceil(items.length / 2), rh = Math.min(0.62, (CB - CY) / half);
    items.forEach((it, i) => {
      const col = i < half ? 0 : 1, r = i % half, x = CX + col * 4.5, y = CY + 0.05 + r * rh;
      s.addText(String(i + 1).padStart(2, "0"), { x, y, w: 0.6, h: rh - 0.1, fontFace: f.head, fontSize: 22, color: i % 2 ? c.accent2 : (c.accentText || c.accent), margin: 0, valign: "middle", isTextBox: true, objectName: this.t.morph && i === 0 ? "!!Num" : this.a("n" + i, 1 + i) });
      this.text(s, it, { x: x + 0.7, y, w: 3.6, h: rh - 0.1, fontSize: fit([it], 3.6, rh - 0.1, 15, 11), valign: "middle", objectName: this.a("t" + i, 1 + i) });
      s.addShape("line", { x: x + 0.7, y: y + rh - 0.06, w: 3.6, h: 0, line: { color: c.line, width: 0.5 }, objectName: this.a("l" + i, 1 + i) });
    });
    this.foot(s); this.notes(s, d);
  }
  async section(d) {
    const s = this.slide("section", true), c = this.c, f = this.f; this.sec = d.num;
    if (d.image && this.t.morph) {
      const im = this.img(d.image);
      s.addImage({ data: await fitImage(im.file, 4.7, H, im.pos, "cover", "#" + c.bg), x: W - 4.7, y: 0, w: 4.7, h: H, objectName: "!!P_" + d.image });
      s.addImage({ data: this.A.fade, x: W - 4.7, y: 0, w: 2.2, h: H, objectName: "secfade" });
      if (im.credit) this.text(s, im.credit, { x: W - 4.55, y: 4.95, w: 4.4, h: 0.16, fontSize: 7, color: c.muted, align: "left", objectName: "credit" });
    }
    const tw = d.image && this.t.morph ? 4.6 : 8.2;
    s.addText(d.num || "", { x: CX, y: 1.0, w: 4, h: 1.6, fontFace: f.head, fontSize: 96, color: c.accent, transparency: 10, margin: 0, isTextBox: true, objectName: "!!Num", bold: familyOf(this.t) !== "gold" });
    const tfs = fit([d.title], tw, 1.0, 36, 22, 0, 1.1), th = Math.min(1.25, lines(d.title, tw, tfs) * tfs * 1.12 / 72 + 0.05);
    s.addText(d.title, { x: CX, y: 2.65, w: tw, h: th, fontFace: f.head, fontSize: tfs, color: c.title, margin: 0, valign: "top", isTextBox: true, objectName: "title", bold: familyOf(this.t) !== "gold" });
    if (d.sub) { const sy = Math.max(3.7, 2.65 + th + 0.15), sh = 5.05 - sy; this.text(s, d.sub, { x: CX, y: sy, w: Math.min(7.5, tw), h: sh, fontSize: fit([d.sub], Math.min(7.5, tw), sh, 15, 10.5), color: c.body, objectName: this.a("sub", 1) }); }
    s.addShape("rect", { x: CX, y: 2.52, w: 1.2, h: 0.06, fill: { color: c.accent2 }, line: { type: "none" }, objectName: "!!Bar" });
    this.motif(s, this.n + 1); this.foot(s); this.notes(s, d);
  }
  async bullets(d) {
    const s = this.slide("bullets"); this.head(s, d);
    if (d.image) {
      this.list(s, d.points, CX, CY + 0.08, 5.0, (d.note ? 4.4 : CB) - CY - 0.1);
      await this.picture(s, d.image, 5.85, CY + 0.05, 3.6, Math.min(d.note ? 3.0 : 3.45, (d.note ? 4.4 : CB) - CY - 0.25), d.points.length + 1);
    } else { this.motif(s, this.n); this.list(s, d.points, CX, CY + 0.08, CW, (d.note ? 4.4 : CB) - CY - 0.1, 1, 18); }
    if (d.note) this.callout(s, d.note, d.points.length + 2);
    this.foot(s); this.notes(s, d);
  }
  // Fokus (Morph üçün): eyni dairələr (!!F0..) ardıcıl slaydlarda yer dəyişir; focus=-1 → icmal, focus=i → i-ci dairə böyüyür
  focus(d) {
    const s = this.slide("focus"), c = this.c, f = this.f; this.head(s, d);
    const N = d.nodes, fi = d.focus ?? -1, cols = [c.accent, c.accent2, c.hot, c.title, c.accent, c.accent2];
    const top = CY + 0.05, avail = CB - top;
    if (fi < 0) {
      const n = N.length, g = 0.35, dd = Math.min(1.9, (CW - g * (n - 1)) / n, avail - 1.35), cw = (CW - g * (n - 1)) / n;
      N.forEach((q, i) => {
        const cx = CX + i * (cw + g) + cw / 2, x = cx - dd / 2;
        s.addShape("ellipse", { x, y: top, w: dd, h: dd, fill: { color: cols[i], transparency: 82 }, line: { color: cols[i], width: 2.25 }, objectName: "!!F" + i });
        s.addText(q.h, { x: x - 0.2, y: top, w: dd + 0.4, h: dd, fontFace: f.head, fontSize: fit([q.h], dd + 0.2, 0.6, 18, 10, 0, 1.05), bold: true, color: c.title, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: "!!FL" + i });
        if (q.t) this.text(s, q.t, { x: cx - cw / 2, y: top + dd + 0.15, w: cw, h: CB - top - dd - 0.15, fontSize: fit([q.t], cw, CB - top - dd - 0.2, 13.5, 9.5), align: "center", objectName: this.a("ft" + i, i + 1) });
      });
    } else {
      const big = Math.min(2.75, avail - 0.1), sm = Math.min(1.2, (avail - 0.15 * (N.length - 2)) / Math.max(1, N.length - 1));
      let j = 0;
      N.forEach((q, i) => {
        let x, y, dd, fs;
        if (i === fi) { x = CX; y = top + (avail - big) / 2; dd = big; fs = fit([q.h], big - 0.2, 0.9, 24, 12, 0, 1.05); }
        else { dd = sm; x = CX + CW - sm; y = top + j * (sm + 0.15); fs = fit([q.h], sm + 0.1, 0.3, 11, 7.5, 0, 1.0); j++; }
        s.addShape("ellipse", { x, y, w: dd, h: dd, fill: { color: cols[i], transparency: i === fi ? 70 : 88 }, line: { color: cols[i], width: i === fi ? 3 : 1.25 }, objectName: "!!F" + i });
        s.addText(q.h, { x: x - 0.12, y, w: dd + 0.24, h: dd, fontFace: f.head, fontSize: fs, bold: true, color: i === fi ? c.title : c.muted, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: "!!FL" + i });
      });
      const tx = CX + big + 0.35, tw = CW - big - 0.35 - sm - 0.3;
      const pts = d.points || [N[fi].t];
      this.list(s, pts, tx, top + 0.1, tw, avail - 0.15, 1, 16);
    }
    this.foot(s); this.notes(s, d);
  }
  // Nəzəri mətn: solda abzaslar, sağda (ixtiyari) tərif paneli
  theory(d) {
    const s = this.slide("theory"), c = this.c, f = this.f; this.head(s, d);
    const paras = Array.isArray(d.text) ? d.text : [d.text];
    const tw = d.image ? 5.3 : d.box ? 5.45 : CW, th = CB - CY - 0.15;
    let fs = 16.5;
    while (fs > 10.5 && paras.reduce((t, p) => t + lines(p, tw, fs, 0.47) * fs * 1.27 / 72 + 0.15, 0) > th) fs -= 0.5;
    const runs = paras.map((p, i) => ({ text: p, options: { breakLine: i < paras.length - 1, paraSpaceAfter: 10 } }));
    this.text(s, runs, { x: CX, y: CY + 0.06, w: tw, h: th, fontSize: fs, lineSpacingMultiple: 1.05, objectName: this.a("p", 1) });
    if (d.image) {
      const ix = CX + tw + 0.3;
      return this.picture(s, d.image, ix, CY + 0.08, CX + CW - ix, CB - CY - 0.35, 2).then(() => { this.foot(s); this.notes(s, d); });
    }
    if (d.box) {
      const bx = CX + tw + 0.3, bw = CW - tw - 0.3, k = 2;
      const fsB = fit([d.box.t], bw - 0.45, 2.6, 15, 10, 0, 1.25);
      const bh = Math.min(CB - CY - 0.1, lines(d.box.t, bw - 0.45, fsB) * fsB * 1.3 / 72 + 0.95);
      this.panel(s, bx, CY + 0.06, bw, bh, "box", k, { fill: c.panel2 });
      this.text(s, d.box.h.toUpperCase(), { x: bx + 0.25, y: CY + 0.22, w: bw - 0.4, h: 0.3, fontFace: f.mono, fontSize: 10, color: (c.accentText || c.accent), charSpacing: 2, objectName: this.a("bh", k) });
      this.text(s, d.box.t, { x: bx + 0.25, y: CY + 0.6, w: bw - 0.45, h: bh - 0.7, fontSize: fsB, color: c.title, lineSpacingMultiple: 1.08, objectName: this.a("bt", k) });
    } else this.motif(s, this.n);
    this.foot(s); this.notes(s, d);
  }
  callout(s, t, k) {
    const c = this.c;
    s.addShape("rect", { x: CX, y: 4.55, w: CW, h: 0.45, fill: { color: c.panel2, transparency: 5 }, line: { color: c.accent2, width: 0.75 }, objectName: this.a("co", k) });
    this.text(s, t, { x: CX + 0.18, y: 4.55, w: CW - 0.3, h: 0.45, fontSize: fit([t], CW - 0.3, 0.42, 13, 10), color: this.c.title, valign: "middle", objectName: this.a("cot", k) });
  }
  cards(d) {
    const s = this.slide("cards"), c = this.c, f = this.f; this.head(s, d); this.motif(s, this.n);
    const n = d.cards.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols);
    const gx = 0.2, gy = 0.2, bot = d.note ? 4.42 : CB;
    const cw = (CW - gx * (cols - 1)) / cols, chMax = (bot - CY - gy * (rows - 1)) / rows;
    const fsT = Math.min(...d.cards.map((q) => fit([q.t], cw - 0.4, chMax - 0.75, 15, 10.5)));
    const need = Math.max(...d.cards.map((q) => lines(q.t, cw - 0.4, fsT) * fsT * 1.22 / 72)) + 0.95;
    const ch = Math.min(chMax, Math.max(need, 1.3));
    const fsH = Math.min(...d.cards.map((q) => fit([q.h], cw - 1.0, 0.42, 16, 11, 0, 1.05)));
    d.cards.forEach((q, i) => {
      const x = CX + (i % cols) * (cw + gx), y = CY + Math.floor(i / cols) * (ch + gy), k = i + 1;
      this.panel(s, x, y, cw, ch, "card" + i, k, { accent: i % 2 ? c.accent2 : c.accent });
      s.addText(q.n || String(i + 1).padStart(2, "0"), { x: x + 0.2, y: y + (q.n ? 0.06 : 0.14), w: 0.6, h: q.n ? 0.58 : 0.42, fontFace: q.n ? f.head : f.mono, fontSize: q.n ? 34 : 15, bold: !!q.n, color: i % 2 ? c.accent2 : (c.accentText || c.accent), margin: 0, isTextBox: true, valign: "middle", objectName: this.a("cn" + i, k) });
      s.addText(q.h, { x: x + 0.78, y: y + 0.14, w: cw - 0.95, h: 0.46, fontFace: f.head, fontSize: fsH, color: c.title, bold: familyOf(this.t) !== "gold", margin: 0, isTextBox: true, valign: "middle", objectName: this.a("ch" + i, k) });
      this.text(s, q.t, { x: x + 0.2, y: y + 0.68, w: cw - 0.4, h: ch - 0.78, fontSize: fsT, objectName: this.a("ct" + i, k) });
    });
    if (d.note) this.callout(s, d.note, n + 1);
    this.foot(s); this.notes(s, d);
  }
  compare(d) {
    const s = this.slide("compare"), c = this.c, f = this.f; this.head(s, d);
    const bot = d.note ? 4.42 : CB, w = (CW - 0.3) / 2;
    [d.left, d.right].forEach((side, i) => {
      const x = CX + i * (w + 0.3), ac = i ? c.accent2 : c.accent, k = i * 2 + 1;
      this.panel(s, x, CY, w, bot - CY, "side" + i, k, { accent: ac });
      s.addText(side.h, { x: x + 0.25, y: CY + 0.14, w: w - 0.4, h: 0.45, fontFace: f.head, fontSize: 18, color: i ? ac : (c.accentText || c.accent), bold: familyOf(this.t) !== "gold", margin: 0, isTextBox: true, valign: "middle", objectName: this.a("sh" + i, k) });
      this.list(s, side.points, x + 0.25, CY + 0.72, w - 0.45, bot - CY - 0.85, k + 1, 15);
    });
    if (d.note) this.callout(s, d.note, 6);
    this.foot(s); this.notes(s, d);
  }
  table(d) {
    const s = this.slide("table"), c = this.c, f = this.f; this.head(s, d);
    const ncol = d.head.length, nrow = d.rows.length + 1;
    const bot = d.note ? 4.42 : CB, avail = bot - CY - 0.05;
    const longest = Math.max(...d.rows.flat().map((x) => String(x).length));
    let fs = Math.min(14, Math.max(9.5, avail / nrow * 72 / 1.9));
    if (longest > 60) fs = Math.min(fs, 12.5);
    const colW = d.colW || Array(ncol).fill(CW / ncol);
    const rows = [d.head.map((h) => ({ text: h, options: { bold: true, color: c.ink, fill: { color: c.accent }, fontFace: f.head, fontSize: fs + 0.5 } }))];
    d.rows.forEach((r, i) => rows.push(r.map((x, j) => ({ text: String(x), options: { color: j === 0 ? c.title : c.body, bold: j === 0, fill: { color: i % 2 ? c.panel2 : c.panel } } }))));
    const rowH = Math.min(0.62, Math.max(0.3, avail / nrow));
    s.addTable(rows, { x: CX, y: CY, w: CW, colW, rowH, fontFace: f.body, fontSize: fs, color: c.body, border: { type: "solid", color: c.line, pt: 0.5 }, margin: [3, 6, 3, 6], valign: "middle", objectName: this.a("tbl", 1), autoPage: false });
    if (d.note) this.callout(s, d.note, 2);
    this.foot(s); this.notes(s, d);
  }
  stats(d) {
    const s = this.slide("stats"), c = this.c, f = this.f; this.head(s, d); this.motif(s, this.n);
    const n = d.stats.length, gx = 0.25, w = (CW - gx * (n - 1)) / n, y = CY + 0.15, h = Math.min(2.5, CB - y - (d.note ? 0.55 : 0));
    d.stats.forEach((q, i) => {
      const x = CX + i * (w + gx), k = i + 1, ac = i % 2 ? c.accent2 : c.accent;
      this.panel(s, x, y, w, h, "st" + i, k, { accent: ac });
      s.addText(q.v, { x: x + 0.2, y: y + 0.25, w: w - 0.4, h: 1.0, fontFace: f.head, fontSize: fit([q.v], w - 0.4, 1.0, 44, 20, 0, 1.0), color: ac, bold: true, margin: 0, isTextBox: true, valign: "middle", objectName: this.a("sv" + i, k) });
      this.text(s, q.l, { x: x + 0.2, y: y + 1.35, w: w - 0.4, h: h - 1.5, fontSize: fit([q.l], w - 0.4, h - 1.5, 14, 10), objectName: this.a("sl" + i, k) });
    });
    if (d.note) this.text(s, d.note, { x: CX, y: y + h + 0.15, w: CW, h: Math.max(0.3, CB - y - h - 0.15), fontSize: fit([d.note], CW, Math.max(0.3, CB - y - h - 0.15), 14, 10), color: c.muted, objectName: this.a("note", n + 1) });
    this.foot(s); this.notes(s, d);
  }
  steps(d) {
    if (d.steps.length >= 5) return this.cards({ ...d, cards: d.steps.map((q) => ({ h: q.h, t: q.t })) });
    const s = this.slide("steps"), c = this.c, f = this.f; this.head(s, d);
    const n = d.steps.length, gx = 0.18, w = (CW - gx * (n - 1)) / n, y = CY + 0.1;
    const bot = d.note ? 4.42 : CB; let h = bot - y;
    s.addShape("line", { x: CX + w / 2, y: y + 0.32, w: CW - w, h: 0, line: { color: c.line, width: 1.5, dashType: "dash" }, objectName: this.a("rail", 1) });
    const fsT = Math.min(...d.steps.map((q) => fit([q.t], w - 0.2, h - 1.6, 14, 9.5)));
    const fsH = Math.min(...d.steps.map((q) => fit([q.h], w - 0.2, 0.55, 15, 10.5, 0, 1.05)));
    const need = Math.max(...d.steps.map((q) => lines(q.t, w - 0.2, fsT) * fsT * 1.22 / 72)) + 0.95;
    h = Math.min(h, Math.max(need + 0.82, 2.0));
    d.steps.forEach((q, i) => {
      const x = CX + i * (w + gx), k = i + 2, ac = i % 2 ? c.accent2 : c.accent;
      s.addShape("ellipse", { x: x + w / 2 - 0.32, y, w: 0.64, h: 0.64, fill: { color: c.bg }, line: { color: ac, width: 2 }, objectName: this.a("o" + i, k) });
      s.addText(String(i + 1), { x: x + w / 2 - 0.32, y, w: 0.64, h: 0.64, fontFace: f.head, fontSize: 18, bold: true, color: i % 2 ? ac : (c.accentText || c.accent), align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("on" + i, k) });
      this.panel(s, x, y + 0.82, w, h - 0.82, "sp" + i, k, { accent: ac });
      s.addText(q.h, { x: x + 0.1, y: y + 0.92, w: w - 0.2, h: 0.55, fontFace: f.head, fontSize: fsH, bold: familyOf(this.t) !== "gold", color: c.title, margin: 0, isTextBox: true, valign: "top", objectName: this.a("sh" + i, k) });
      this.text(s, q.t, { x: x + 0.1, y: y + 1.5, w: w - 0.2, h: h - 1.6, fontSize: fsT, objectName: this.a("st" + i, k) });
    });
    if (d.note) this.callout(s, d.note, n + 2);
    this.foot(s); this.notes(s, d);
  }
  async image(d) {
    const s = this.slide("image"), c = this.c; this.head(s, d);
    await this.picture(s, d.image, CX, CY + 0.02, 5.2, Math.min(3.5, CB - CY - 0.22), 1);
    let y = CY + 0.02;
    if (d.caption) { this.text(s, d.caption, { x: 6.0, y, w: 3.45, h: 0.8, fontSize: fit([d.caption], 3.45, 0.8, 15, 11), color: c.accent2, bold: true, objectName: this.a("cap", 2) }); y += 0.9; }
    if (d.points) this.list(s, d.points, 6.0, y, 3.45, CB - y, 3, 14);
    this.foot(s); this.notes(s, d);
  }
  formula(d) {
    const s = this.slide("formula"), c = this.c, f = this.f; this.head(s, d); this.motif(s, this.n);
    const fl = [].concat(d.formula), fh = 0.42 + fl.length * 0.5;
    this.panel(s, CX, CY + 0.05, CW, fh, "fp", 1, { fill: c.panel2 });
    s.addText(fl.join("\n"), { x: CX + 0.35, y: CY + 0.05, w: CW - 0.6, h: fh, fontFace: f.math || "Cambria Math", fontSize: fit(fl, CW - 0.6, fh - 0.2, 24, 13, 0, 1.25), color: c.accent, margin: 0, isTextBox: true, valign: "middle", objectName: this.a("fm", 1) });
    if (d.points) this.list(s, d.points, CX, CY + fh + 0.3, CW, CB - CY - fh - 0.3, 2, 16);
    this.foot(s); this.notes(s, d);
  }
  // Matrislər (qeyri-səlis münasibətlər) — ad, sütun/sətir başlıqları, xanalar
  matrix(d) {
    const s = this.slide("matrix"), c = this.c, f = this.f; this.head(s, d);
    const M = d.matrices, ops = d.ops || [];
    const bot = d.note || d.caption ? 4.25 : CB;
    const totalCols = M.reduce((a, m) => a + m.cols.length + 1, 0) + ops.length * 0.7;
    const maxRows = Math.max(...M.map((m) => m.rows.length)) + 1;
    const cell = Math.min(0.62, CW / totalCols, (bot - CY - 0.4) / maxRows);
    let x = CX + (CW - totalCols * cell) / 2;
    const fs = Math.max(9, Math.min(15, cell * 72 * 0.34));
    M.forEach((m, mi) => {
      const k = mi * 2 + 1, top = CY + 0.4, hl = m.hl || [];
      s.addText(m.name, { x, y: CY, w: (m.cols.length + 1) * cell, h: 0.35, fontFace: f.math || f.head, fontSize: 15, color: mi === M.length - 1 && d.resultLast ? c.accent2 : c.accent, align: "center", margin: 0, isTextBox: true, objectName: this.a("mn" + mi, k) });
      m.cols.forEach((h, j) => this.text(s, h, { x: x + (j + 1) * cell, y: top, w: cell, h: cell, fontSize: fs, color: c.muted, align: "center", valign: "middle", objectName: this.a("mc" + mi + j, k) }));
      m.rows.forEach((h, r) => {
        this.text(s, h, { x, y: top + (r + 1) * cell, w: cell, h: cell, fontSize: fs, color: c.muted, align: "center", valign: "middle", objectName: this.a("mr" + mi + r, k) });
        m.data[r].forEach((v, j) => {
          const on = hl.some(([a, b]) => a === r && b === j);
          s.addShape("rect", { x: x + (j + 1) * cell, y: top + (r + 1) * cell, w: cell, h: cell, fill: { color: on ? c.accent : c.panel, transparency: on ? 0 : 10 }, line: { color: c.line, width: 0.5 }, objectName: this.a("mx" + mi + r + j, k) });
          s.addText(String(v), { x: x + (j + 1) * cell, y: top + (r + 1) * cell, w: cell, h: cell, fontFace: f.mono, fontSize: fs, color: on ? c.ink : c.title, bold: on, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("mv" + mi + r + j, k) });
        });
      });
      x += (m.cols.length + 1) * cell;
      if (ops[mi]) { s.addText(ops[mi], { x, y: top + cell, w: cell * 0.7, h: m.rows.length * cell, fontFace: f.math || f.head, fontSize: 32, color: c.accent2, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("op" + mi, k + 1) }); x += cell * 0.7; }
    });
    const t = d.caption || d.note;
    if (t) {
      this.panel(s, CX, 4.32, CW, 0.66, "capp", M.length * 2 + 1, { fill: c.panel2 });
      this.text(s, t, { x: CX + 0.25, y: 4.32, w: CW - 0.4, h: 0.66, fontSize: fit([t], CW - 0.4, 0.62, 13.5, 9.5), color: c.title, valign: "middle", objectName: this.a("capt", M.length * 2 + 1) });
    }
    this.foot(s); this.notes(s, d);
  }
  // Əyri qrafiki (mənsubiyyət funksiyaları və s.)
  async curve(d) {
    const s = this.slide("curve"), c = this.c; this.head(s, d);
    const gw = d.points ? 5.4 : CW, gh = CB - CY - 0.05, PW = Math.round(gw * 200), PH = Math.round(gh * 200);
    const xs = d.series.flatMap((q) => q.pts.map((p) => p[0])), x0 = d.xmin ?? Math.min(...xs), x1 = d.xmax ?? Math.max(...xs);
    const L = 80, R = 30, T = 30, B = 80, sx = (x) => L + (x - x0) / (x1 - x0) * (PW - L - R), sy = (y) => PH - B - y * (PH - T - B);
    const cols = [c.accent, c.accent2, c.hot, c.body];
    let g = `<rect width="${PW}" height="${PH}" fill="#${c.panel}" fill-opacity="0.85" stroke="#${c.line}"/>`;
    for (let i = 0; i <= 4; i++) { const y = sy(i / 4); g += `<line x1="${L}" y1="${y}" x2="${PW - R}" y2="${y}" stroke="#${c.line}" stroke-width="1" stroke-dasharray="${i ? "4 6" : ""}"/><text x="${L - 14}" y="${y + 8}" font-family="Consolas" font-size="22" fill="#${c.muted}" text-anchor="end">${(i / 4).toFixed(2).replace(/0$/, "")}</text>`; }
    (d.ticks || []).forEach((t) => { g += `<text x="${sx(t)}" y="${PH - B + 34}" font-family="Consolas" font-size="22" fill="#${c.muted}" text-anchor="middle">${t}</text>`; });
    if (d.xlabel) g += `<text x="${PW - R}" y="${PH - 18}" font-family="Segoe UI" font-size="24" fill="#${c.body}" text-anchor="end">${d.xlabel}</text>`;
    g += `<text x="${L + 6}" y="${T + 4}" font-family="Segoe UI" font-size="24" fill="#${c.body}">μ</text>`;
    d.series.forEach((q, i) => {
      const dd = q.pts.map((p, j) => (j ? "L" : "M") + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1)).join(" ");
      g += `<path d="${dd}" fill="#${cols[i % 4]}" fill-opacity="0.08" stroke="none"/><path d="${dd}" fill="none" stroke="#${cols[i % 4]}" stroke-width="5" stroke-linejoin="round"/>`;
      const mid = q.pts[Math.floor(q.pts.length / 2)];
      g += `<text x="${sx(q.lx ?? mid[0])}" y="${sy(q.ly ?? 1) - 14}" font-family="Segoe UI" font-weight="bold" font-size="26" fill="#${cols[i % 4]}" text-anchor="middle">${q.name}</text>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}">${g}</svg>`;
    s.addImage({ data: await svgPng(svg), x: CX, y: CY, w: gw, h: gh, objectName: this.a("chart", 1) });
    if (d.points) this.list(s, d.points, CX + gw + 0.3, CY + 0.05, CW - gw - 0.3, gh, 2, 14);
    this.foot(s); this.notes(s, d);
  }
  // OSI: 7 səviyyəli yığın (icmal) və ya bir səviyyəni vurğulayan yan sütun
  stackBars(s, x, y, w, h, hl, names, k) {
    const c = this.c, f = this.f, n = 7, gh = 0.05, bh = (h - gh * (n - 1)) / n;
    for (let L = 7; L >= 1; L--) {
      const i = 7 - L, on = hl === L, yy = y + i * (bh + gh);
      const mix = ["A66BFF", "8C77FF", "7184FF", "5893FF", "3AA6FF", "1EC2FF", "00E1FF"][i];
      s.addShape("rect", { x, y: yy, w, h: bh, fill: { color: on ? mix : c.panel, transparency: on ? 0 : hl ? 25 : 5 }, line: { color: mix, width: on ? 1.5 : 0.75 }, objectName: on ? "!!Hl" : this.a("bar" + L, k) });
      s.addText([{ text: String(L) + "  ", options: { fontFace: f.mono, bold: true, color: on ? c.ink : mix } }, { text: names[L - 1], options: { color: on ? c.ink : c.body, bold: on } }], {
        x: x + 0.12, y: yy, w: w - 0.2, h: bh, fontFace: f.body, fontSize: Math.min(13, bh * 72 * 0.42), margin: 0, valign: "middle", isTextBox: true, objectName: this.a("bt" + L, k),
      });
    }
  }
  stack(d) {
    const s = this.slide("stack"), c = this.c, f = this.f; this.head(s, d);
    const n = 7, gh = 0.06, bh = (CB - CY - gh * 6) / n;
    const cols = [["Səviyyə", 2.6], ["Məlumat vahidi (PDU)", 1.9], ["Nümunələr", 4.4]];
    d.layers.slice().sort((a, b) => b.n - a.n).forEach((q, i) => {
      const y = CY + i * (bh + gh), k = i + 1;
      const mix = ["A66BFF", "8C77FF", "7184FF", "5893FF", "3AA6FF", "1EC2FF", "00E1FF"][i];
      s.addShape("rect", { x: CX, y, w: CW, h: bh, fill: { color: c.panel, transparency: 5 }, line: { color: mix, width: 0.75 }, objectName: this.a("r" + i, k) });
      s.addShape("rect", { x: CX, y, w: 0.5, h: bh, fill: { color: mix }, line: { type: "none" }, objectName: this.a("rn" + i, k) });
      s.addText(String(q.n), { x: CX, y, w: 0.5, h: bh, fontFace: f.head, fontSize: 18, bold: true, color: c.ink, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("rnt" + i, k) });
      s.addText(q.name, { x: CX + 0.65, y, w: 2.3, h: bh, fontFace: f.head, fontSize: 15, bold: true, color: c.title, valign: "middle", margin: 0, isTextBox: true, objectName: this.a("rname" + i, k) });
      this.text(s, q.pdu, { x: CX + 3.0, y, w: 1.8, h: bh, fontSize: 12.5, color: mix, valign: "middle", objectName: this.a("rp" + i, k) });
      this.text(s, q.ex, { x: CX + 4.85, y, w: CW - 5.0, h: bh, fontSize: fit([q.ex], CW - 5.0, bh, 12.5, 9.5), valign: "middle", objectName: this.a("re" + i, k) });
    });
    this.foot(s); this.notes(s, d);
  }
  layer(d) {
    const s = this.slide("layer"), c = this.c, f = this.f; this.head(s, d);
    this.stackBars(s, CX, CY, 2.55, CB - CY, d.layer, this.meta.layerNames, 1);
    const x = CX + 2.85, w = CW - 2.85;
    let y = CY;
    if (d.pdu) {
      s.addShape("rect", { x, y, w, h: 0.42, fill: { color: c.panel2 }, line: { color: c.accent, width: 0.75 }, objectName: this.a("pdu", 2) });
      s.addText([{ text: "PDU  ", options: { fontFace: f.mono, color: c.accent, bold: true } }, { text: d.pdu, options: { color: c.title } }], { x: x + 0.15, y, w: w - 0.3, h: 0.42, fontFace: f.body, fontSize: 13, valign: "middle", margin: 0, isTextBox: true, objectName: this.a("pdut", 2) });
      y += 0.55;
    }
    const chipsH = d.chips ? 0.75 : 0;
    y = this.list(s, d.points, x, y, w, CB - y - chipsH - 0.05, 3, 15);
    if (d.chips) {
      let cx = x, cy = CB - 0.62; const k = d.points.length + 3;
      s.addText((d.chipsLabel || "Protokollar və qurğular").toLocaleUpperCase("az"), { x, y: cy - 0.27, w, h: 0.24, fontFace: f.mono, fontSize: 9.5, color: c.muted, charSpacing: 2, margin: 0, isTextBox: true, objectName: this.a("chl", k) });
      d.chips.forEach((t, i) => {
        const cw = 0.28 + t.length * 0.085;
        if (cx + cw > x + w) return;
        s.addShape("roundRect", { x: cx, y: cy, w: cw, h: 0.36, rectRadius: 0.08, fill: { color: c.panel2 }, line: { color: i % 2 ? c.accent2 : c.accent, width: 1 }, objectName: this.a("chip" + i, k) });
        s.addText(t, { x: cx, y: cy, w: cw, h: 0.36, fontFace: f.mono, fontSize: 11, color: c.title, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("chipt" + i, k) });
        cx += cw + 0.1;
      });
    }
    this.foot(s); this.notes(s, d);
  }
  // Üçbucaq/tetraedr (yanma şərtləri və s.)
  async triangle(d) {
    const s = this.slide("triangle"), c = this.c, f = this.f; this.head(s, d);
    const gx = CX + 0.1, gy = CY + 0.05, gw = 4.4, gh = 3.6;
    const P = [[gx + gw / 2, gy + 0.2], [gx + 0.25, gy + gh - 0.15], [gx + gw - 0.25, gy + gh - 0.15]];
    const pts = P.map(([x, y]) => `${((x - gx) * 200).toFixed(0)},${((y - gy) * 200).toFixed(0)}`).join(" ");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gw * 200}" height="${gh * 200}"><polygon points="${pts}" fill="#${c.accent}" fill-opacity="0.10" stroke="#${c.accent}" stroke-width="8" stroke-linejoin="round"/>${d.center ? `<circle cx="${gw * 100}" cy="${((gy + gh * 0.62) - gy) * 200}" r="120" fill="#${c.accent2}" fill-opacity="0.14" stroke="#${c.accent2}" stroke-width="5" stroke-dasharray="14 10"/>` : ""}</svg>`;
    s.addImage({ data: await svgPng(svg), x: gx, y: gy, w: gw, h: gh, objectName: this.a("tri", 1) });
    const lab = [[gx + gw / 2 - 1.0, gy - 0.18, "center"], [gx - 0.05, gy + gh - 0.05, "left"], [gx + gw - 1.95, gy + gh - 0.05, "right"]];
    d.corners.forEach((q, i) => {
      const [x, y, al] = lab[i];
      s.addText(q.h, { x, y, w: 2.0, h: 0.32, fontFace: f.head, fontSize: 15, bold: true, color: [c.accent, c.accent2, c.hot][i], align: al, margin: 0, isTextBox: true, objectName: this.a("cl" + i, i + 2) });
    });
    if (d.center) s.addText(d.center, { x: gx + gw / 2 - 0.65, y: gy + gh * 0.62 - 0.35, w: 1.3, h: 0.7, fontFace: f.head, fontSize: 12.5, color: c.accent2, bold: true, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: this.a("cc", 5) });
    const x = CX + 4.85, w = CW - 4.85;
    this.list(s, d.corners.map((q) => ({ h: q.h, t: q.t })).concat(d.extra || []), x, CY + 0.1, w, CB - CY - 0.15, 2, 14);
    this.foot(s); this.notes(s, d);
  }
  define(d) {
    const s = this.slide("define"), c = this.c, f = this.f; this.head(s, d);
    const items = d.terms, n = items.length;
    const bot = d.note ? 4.42 : CB;
    const gap = 0.1;
    const h = Math.min(1.05, (bot - CY - gap * (n - 1)) / n);
    const calm = familyOf(this.t) === "gold" || familyOf(this.t) === "paper";
    items.forEach((q, i) => {
      const y = CY + i * (h + gap), k = i + 1, ac = i % 2 ? c.accent2 : c.accent;
      this.panel(s, CX, y, CW, h, "term" + i, k, { accent: ac });
      s.addText(q.h, { x: CX + 0.22, y, w: 2.35, h, fontFace: f.head, fontSize: fit([q.h], 2.35, h - 0.2, 18, 12, 0, 1.05), color: ac, bold: !calm, margin: 0, valign: "middle", isTextBox: true, objectName: this.a("th" + i, k) });
      this.text(s, q.t, { x: CX + 2.7, y: y + 0.08, w: CW - 2.95, h: h - 0.16, fontSize: fit([q.t], CW - 2.95, h - 0.2, 15, 11), valign: "middle", objectName: this.a("td" + i, k) });
    });
    if (d.note) this.callout(s, d.note, n + 1);
    this.foot(s); this.notes(s, d);
  }
  quote(d) {
    const s = this.slide("quote", true), c = this.c, f = this.f;
    s.addText("“", { x: CX, y: 0.55, w: 1.2, h: 1.3, fontFace: "Cambria", fontSize: 110, color: c.accent, margin: 0, isTextBox: true, objectName: this.a("qm", 1) });
    s.addText(d.text, { x: CX + 0.3, y: 1.6, w: 8.3, h: 2.2, fontFace: f.light, fontSize: fit([d.text], 8.3, 2.2, 28, 16, 0, 1.15), color: c.title, margin: 0, valign: "top", isTextBox: true, objectName: this.a("qt", 1) });
    if (d.source) this.text(s, "— " + d.source, { x: CX + 0.3, y: 3.95, w: 8.3, h: 0.5, fontSize: 13, color: c.accent2, objectName: this.a("qs", 2) });
    this.motif(s, this.n); this.foot(s); this.notes(s, d);
  }
  refs(d) {
    const s = this.slide("refs"), c = this.c, f = this.f; this.head(s, { kicker: d.kicker || "Ədəbiyyat", title: d.title || "İstifadə olunmuş ədəbiyyat" });
    const main = d.main || [], web = d.web || [];
    let y = CY;
    main.forEach((r, i) => {
      s.addText(`[${i + 1}]`, { x: CX, y, w: 0.5, h: 0.5, fontFace: f.mono, fontSize: 13, color: (c.accentText || c.accent), margin: 0, isTextBox: true, objectName: this.a("rn" + i, 1 + i) });
      this.text(s, r, { x: CX + 0.55, y, w: CW - 0.6, h: 0.5, fontSize: 14, color: c.title, objectName: this.a("rt" + i, 1 + i) });
      y += 0.5;
    });
    if (web.length) {
      y += 0.1;
      s.addText(main.length ? "ƏLAVƏ MƏNBƏLƏR" : "MƏNBƏLƏR", { x: CX, y, w: 4, h: 0.25, fontFace: f.mono, fontSize: 9.5, color: c.muted, charSpacing: 2, margin: 0, isTextBox: true, objectName: this.a("wl", 9) });
      y += 0.3;
      const fs = fit(web, CW, CB - y, 10.5, 7.5, 0.02);
      this.text(s, web.map((t) => ({ text: t, options: { breakLine: true } })), { x: CX, y, w: CW, h: CB - y, fontSize: fs, color: c.body, paraSpaceAfter: 1, objectName: this.a("wt", 9) });
    }
    this.foot(s); this.notes(s, d);
  }
  async thanks(d) {
    const s = this.slide("thanks", true), c = this.c, f = this.f;
    if (d.image) await this.picture(s, d.image, 6.15, 0.55, 3.35, 3.9, 1);
    s.addText(d.title || "Diqqətinizə görə təşəkkür edirəm!", { x: CX, y: 1.7, w: d.image ? 5.3 : 8.5, h: 1.2, fontFace: f.head, fontSize: 38, bold: familyOf(this.t) !== "gold" && familyOf(this.t) !== "paper", color: c.title, margin: 0, isTextBox: true, objectName: "title" });
    if (d.sub) this.text(s, d.sub, { x: CX, y: 2.95, w: 8, h: 0.6, fontSize: 16, color: c.accent2, objectName: this.a("sub", 1) });
    if (!this.meta.hideStudent) this.text(s, `${this.meta.student}  ·  ${this.meta.subject}`, { x: CX, y: 3.75, w: 8, h: 0.4, fontSize: 13, color: c.muted, objectName: this.a("who", 2) });
    s.addShape("rect", { x: CX, y: 1.55, w: 1.2, h: 0.06, fill: { color: c.accent2 }, line: { type: "none" }, objectName: "!!Bar" });
    this.motif(s, 1); this.mark(s); this.notes(s, d);
  }

  async build(slides, out) {
    this.total = slides.length;
    for (const d of slides) {
      CY = d.lead ? (this.t.morph ? 1.25 + leadBox(d.lead).h + 0.16 : 1.95) : 1.28;
      if (!this[d.type]) throw new Error("naməlum düzülüş: " + d.type);
      await this[d.type](d);
    }
    await this.p.writeFile({ fileName: out });
    await postprocess(out, this.kinds, this.t);
    return this.n;
  }
}

// ── Keçidlər və animasiyalar (XML) ─────────────────────────────────────
function transition(kind, theme, i) {
  const family = familyOf(typeof theme === "string" ? { name: theme } : theme);
  const morphAlways = typeof theme === "object" && theme.morph;
  const morph = `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main"><mc:Choice Requires="p159"><p:transition spd="slow" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="900"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
  const p14 = (inner, dur = 1200) => `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"><mc:Choice Requires="p14"><p:transition spd="slow" p14:dur="${dur}">${inner}</p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
  if (i === 1) return `<p:transition spd="slow"><p:fade/></p:transition>`;
  if (morphAlways || family === "emerald" || family === "paper") return morph;
  if (kind === "section" || kind === "thanks" || kind === "quote") {
    if (family === "cyber") return p14(`<p14:glitter dir="l" pattern="hexagon"/>`, 1600);
    if (family === "gold") return p14(`<p14:shred pattern="strip" dir="in"/>`, 1400);
    return p14(`<p14:flash/>`, 1000);
  }
  return morph;
}
function timing(ids) {
  // ids: [[spid,...] qrup 1, [..] qrup 2 ...] — slayd açılan kimi avtomatik, ardıcıl görünür
  let id = 3, delay = 0;
  const steps = ids.map((grp) => {
    const effs = grp.map((sp) => {
      const a = ++id, b = ++id, c = ++id;
      return `<p:par><p:cTn id="${a}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="${b}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${sp}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${c}" dur="450"/><p:tgtEl><p:spTgt spid="${sp}"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>`;
    }).join("");
    const st = `<p:par><p:cTn id="${++id}" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${effs}</p:childTnLst></p:cTn></p:par>`;
    delay += 260;
    return st;
  }).join("");
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>${steps}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}
async function postprocess(file, kinds, theme) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const names = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  for (const name of names) {
    const n = +name.match(/slide(\d+)\.xml/)[1];
    let xml = await zip.file(name).async("string");
    xml = xml.replace(/<p:transition[\s\S]*?<\/p:transition>|<p:transition[^>]*\/>/g, "").replace(/<p:timing>[\s\S]*?<\/p:timing>/g, "");
    const groups = {};
    for (const m of xml.matchAll(/<p:cNvPr id="(\d+)" name="A(\d+)_[^"]*"/g)) (groups[+m[2]] ||= []).push(m[1]);
    const ks = Object.keys(groups).map(Number).sort((a, b) => a - b);
    const tail = transition(kinds[n - 1], theme, n) + (ks.length ? timing(ks.map((k) => groups[k])) : "");
    if (xml.includes("</p:clrMapOvr>")) xml = xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + tail);
    else xml = xml.replace("</p:cSld>", "</p:cSld>" + tail);
    zip.file(name, xml);
  }
  const out = new JSZip();
  for (const [name, f] of Object.entries(zip.files)) if (!f.dir) out.file(name, await f.async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(file, await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

module.exports = { Deck };
