const fs = require("fs");
const path = require("path");
const { imageFile } = require("./safe");

const TYPES = new Set([
  "title", "agenda", "section", "bullets", "cards", "compare", "table", "stats",
  "steps", "image", "formula", "matrix", "curve", "stack", "layer", "triangle",
  "quote", "refs", "thanks", "focus", "theory", "define",
]);

const VISUAL = new Set(["image", "steps", "matrix", "curve", "stack", "layer", "triangle", "stats", "table"]);
const NO_LEAD = new Set(["title", "agenda", "section", "refs", "thanks", "theory"]);

function chars(value) {
  return [...String(value ?? "")].length;
}

function pointText(point) {
  if (typeof point === "string") return point;
  if (point && typeof point.t === "string") return point.t;
  return "";
}

function validateDeck(slides, images = {}, options = {}) {
  const problems = [];
  if (!Array.isArray(slides) || slides.length === 0) {
    return [{ level: "error", slide: 0, message: "deck.json boş olmayan slayd siyahısı olmalıdır." }];
  }
  const keys = new Set(Object.keys(images));
  const seenTitles = new Set();
  let prev = "";
  let run = 0;
  let quotes = 0;
  slides.forEach((slide, index) => {
    const n = index + 1;
    const err = (message) => problems.push({ level: "error", slide: n, message });
    const warn = (message) => problems.push({ level: "warn", slide: n, message });
    if (!slide || typeof slide !== "object") return err("slayd obyekt deyil");
    if (!TYPES.has(slide.type)) return err("naməlum düzülüş: " + slide.type);
    if (slide.type === prev && slide.type !== "focus") {
      run += 1;
      if (run > 2) err("eyni düzülüş ardıcıl üç dəfədən çoxdur");
    } else {
      prev = slide.type;
      run = 1;
    }
    if (slide.image && !keys.has(slide.image)) err("şəkil açarı images.json-da yoxdur: " + slide.image);
    if (slide.image && images[slide.image] && !images[slide.image].credit) err("şəklin müəllif sətri yoxdur: " + slide.image);
    if (slide.image && images[slide.image] && options.imgDir) {
      const file = imageFile(images[slide.image].file);
      if (!file) err("şəkil faylının adı qovluqdan kənara çıxır: " + slide.image);
      else if (!fs.existsSync(path.join(options.imgDir, file))) err("şəkil faylı yoxdur: " + slide.image);
    }
    if (slide.type !== "quote" && slide.type !== "thanks" && slide.type !== "refs" && typeof slide.title !== "string") {
      err("başlıq yoxdur");
    }
    if (typeof slide.title === "string" && /suallar/i.test(slide.title)) err("«Suallar» slaydı qoyulmur");
    if (typeof slide.title === "string" && chars(slide.title) > 55) warn("başlıq 55 simvoldan uzundur");
    if (typeof slide.title === "string" && slide.title.trim()) {
      const key = slide.title.trim().toLocaleLowerCase("az");
      if (seenTitles.has(key)) warn("eyni başlıq təkrarlanır");
      seenTitles.add(key);
    }
    if (!slide.notes && slide.type !== "title" && slide.type !== "section" && slide.type !== "thanks") {
      warn("natiq qeydi yoxdur");
    } else if (typeof slide.notes === "string" && slide.notes.trim()) {
      const count = sentences(slide.notes);
      if (count < 3 || count > 6) warn("natiq qeydi 3–6 cümlə olmalıdır");
    }
    if (!NO_LEAD.has(slide.type) && !slide.lead) warn("qısa nəzəri giriş yoxdur");
    if (typeof slide.lead === "string" && chars(slide.lead) > 190) warn("nəzəri giriş 190 simvoldan uzundur");
    const points = Array.isArray(slide.points) ? slide.points : [];
    for (const point of points) {
      if (chars(pointText(point)) > 110) warn("bənd 110 simvoldan uzundur");
    }
    if (slide.type === "agenda" && Array.isArray(slide.items)) {
      for (const item of slide.items) if (chars(item) > 40) warn("plan bəndi 40 simvoldan uzundur");
    }
    if (slide.type === "stats" && !slide.note) warn("rəqəmin mənbəsi yoxdur");
    if (slide.type === "quote") quotes += 1;
    if (slide.type === "refs" && !Array.isArray(slide.main) && !Array.isArray(slide.web)) {
      err("ədəbiyyat slaydında mənbə yoxdur");
    }
    if (slide.type === "refs" && Array.isArray(slide.web)) {
      for (const line of slide.web) {
        if (!/^[^—\n]+ — https:\/\/\S+$/.test(String(line || "").trim())) warn("veb mənbə «Ad — https://…» şəklində olmalıdır");
      }
    }
    checkShape(slide, warn, err);
  });
  if (slides[0]?.type !== "title") problems.push({ level: "error", slide: 1, message: "birinci slayd titul olmalıdır" });
  const last = slides[slides.length - 1];
  if (last?.type !== "thanks") problems.push({ level: "error", slide: slides.length, message: "son slayd təşəkkür olmalıdır" });
  if (quotes > 1) problems.push({ level: "error", slide: 0, message: "sitat slaydı bir dəfədən çoxdur" });
  slides.forEach((slide, index) => {
    if (index > 0 && slide && slide.type === "title") {
      problems.push({ level: "error", slide: index + 1, message: "titul yalnız birinci slayd ola bilər" });
    }
  });
  const refsAt = slides.findIndex((slide) => slide && slide.type === "refs");
  if (refsAt >= 0 && slides[refsAt + 1]?.type !== "thanks") {
    problems.push({ level: "warn", slide: refsAt + 1, message: "ədəbiyyat təşəkkürdən dərhal əvvəl durmalıdır" });
  }
  const sections = slides.filter((slide) => slide && slide.type === "section").length;
  if (slides.length >= 8 && (sections < 3 || sections > 5)) {
    problems.push({ level: "warn", slide: 0, message: "bölmə ayırıcısı 3–5 arası olmalıdır" });
  }
  if (slides.some((slide) => slide && (slide.type === "stack" || slide.type === "layer")) && (!options.layerNames || options.layerNames.length < 7)) {
    problems.push({ level: "warn", slide: 0, message: "OSI adları meta.layerNames içində 7 sətir olmalıdır" });
  }
  if (slides.length >= 8 && !slides.some((slide) => slide?.type === "refs")) {
    problems.push({ level: "warn", slide: slides.length, message: "ədəbiyyat slaydı yoxdur" });
  }
  const target = Number(options.minutes);
  if (target >= 1 && target <= 40) {
    const estimate = speakEstimate(slides);
    const gap = Math.abs(estimate.minutes - target);
    if (gap > Math.max(2, Math.round(target * 0.25))) {
      problems.push({ level: "warn", slide: 0, message: `çıxış təxmini ${estimate.minutes} dəq, brif ${target} dəq` });
    }
  }
  if (slides.length >= 8) {
    for (let start = 0; start + 4 <= slides.length; start += 4) {
      const window = slides.slice(start, start + 4);
      if (!window.some((slide) => slide && VISUAL.has(slide.type))) {
        problems.push({ level: "warn", slide: start + 1, message: "dörd slaydın heç biri vizual deyil" });
      }
    }
  }
  return problems;
}

function over(warn, label, value, max) {
  if (chars(value) > max) warn(`${label} ${max} simvoldan uzundur`);
}

function countBetween(warn, label, list, min, max) {
  const n = Array.isArray(list) ? list.length : 0;
  if (n < min || n > max) warn(`${label} ${min}–${max} arası olmalıdır`);
}

function missing(err, value, message) {
  if (value == null || (Array.isArray(value) && value.length === 0)) err(message);
}

function checkShape(slide, warn, err) {
  if (slide.type === "agenda") {
    missing(err, slide.items, "plan bəndləri yoxdur");
    countBetween(warn, "plan bəndi", slide.items, 6, 10);
  }
  if (slide.type === "bullets") {
    missing(err, slide.points, "məqam siyahısı yoxdur");
    countBetween(warn, "məqam", slide.points, 3, slide.image ? 5 : 6);
    over(warn, "vurğu", slide.note, 110);
    if (slide.image) for (const point of slide.points || []) over(warn, "şəkilli bənd", pointText(point), 90);
  }
  if (slide.type === "cards") {
    missing(err, slide.cards, "kart siyahısı yoxdur");
    countBetween(warn, "kart", slide.cards, 2, 6);
    for (const card of slide.cards || []) {
      over(warn, "kart başlığı", card.h, 24);
      over(warn, "kart mətni", card.t, (slide.cards || []).length === 6 ? 110 : 150);
    }
  }
  if (slide.type === "compare") {
    missing(err, slide.left && slide.left.points, "sol tərəf yoxdur");
    missing(err, slide.right && slide.right.points, "sağ tərəf yoxdur");
    countBetween(warn, "sol bənd", slide.left?.points, 3, 5);
    countBetween(warn, "sağ bənd", slide.right?.points, 3, 5);
  }
  if (slide.type === "table") {
    missing(err, slide.head, "cədvəl başlığı yoxdur");
    missing(err, slide.rows, "cədvəl sətirləri yoxdur");
    if ((slide.head || []).length > 4) warn("cədvəldə ən çox 4 sütun olur");
    if ((slide.rows || []).length > 7) warn("cədvəldə ən çox 7 sətir olur");
    for (const row of slide.rows || []) for (const cell of row) over(warn, "xana", cell, 70);
  }
  if (slide.type === "stats") {
    missing(err, slide.stats, "rəqəm siyahısı yoxdur");
    countBetween(warn, "rəqəm", slide.stats, 2, 4);
    for (const stat of slide.stats || []) {
      over(warn, "iri rəqəm", stat.v, 10);
      over(warn, "rəqəm izahı", stat.l, 90);
    }
  }
  if (slide.type === "steps") {
    missing(err, slide.steps, "addım siyahısı yoxdur");
    countBetween(warn, "addım", slide.steps, 3, 6);
    for (const step of slide.steps || []) {
      over(warn, "addım başlığı", step.h, 22);
      over(warn, "addım mətni", step.t, (slide.steps || []).length === 6 ? 80 : 120);
    }
  }
  if (slide.type === "define") {
    if (!Array.isArray(slide.terms) || slide.terms.length === 0) err("termin siyahısı yoxdur");
    countBetween(warn, "termin", slide.terms, 2, 6);
    for (const term of slide.terms || []) {
      over(warn, "termin", term.h, 28);
      over(warn, "izah", term.t, 180);
    }
  }
  if (slide.type === "image") {
    if (!slide.image) err("şəkil açarı yoxdur");
    countBetween(warn, "şəkil bəndi", slide.points, 2, 4);
    for (const point of slide.points || []) over(warn, "şəkil bəndi", pointText(point), 80);
    if (!slide.caption) warn("şəkil başlığı yoxdur");
  }
  if (slide.type === "formula") {
    missing(err, [].concat(slide.formula || []), "düstur yoxdur");
    countBetween(warn, "düstur bəndi", slide.points, 2, 5);
    if (/\\[a-zA-Z]|\$/.test([].concat(slide.formula || []).join(" "))) warn("düstur Unicode ilə yazılmalıdır, LaTeX yox");
  }
  if (slide.type === "matrix") {
    missing(err, slide.matrices, "matris yoxdur");
    if ((slide.matrices || []).length > 3) warn("matris ən çox 3 dənə olur");
    for (const matrix of slide.matrices || []) {
      if (!matrix.cols || !matrix.rows || !matrix.data) err("matrisin sətir, sütun və xanaları yoxdur");
      if ((matrix.cols || []).length > 4 || (matrix.rows || []).length > 4) warn("matris ən çox 4×4 olur");
      if (matrix.data && matrix.rows && matrix.data.length < matrix.rows.length) err("matris sətri çatmır");
    }
    over(warn, "hesablama", slide.caption, 160);
  }
  if (slide.type === "curve") {
    missing(err, slide.series, "əyri seriyası yoxdur");
    for (const series of slide.series || []) {
      missing(err, series.pts, "əyri nöqtələri yoxdur");
      for (const point of series.pts || []) if (point[1] < 0 || point[1] > 1) warn("əyri hündürlüyü 0 ilə 1 arasında olmalıdır");
    }
  }
  if (slide.type === "stack") {
    missing(err, slide.layers, "səviyyə siyahısı yoxdur");
    if (slide.layers && slide.layers.length !== 7) warn("OSI yığını 7 səviyyə olmalıdır");
    for (const layer of slide.layers || []) over(warn, "nümunə", layer.ex, 70);
  }
  if (slide.type === "layer") {
    missing(err, slide.points, "səviyyə məqamları yoxdur");
    if (!(slide.layer >= 1 && slide.layer <= 7)) warn("səviyyə nömrəsi 1–7 arası olmalıdır");
    countBetween(warn, "səviyyə məqamı", slide.points, 3, 5);
    if (Array.isArray(slide.chips)) countBetween(warn, "çip", slide.chips, 3, 7);
    for (const chip of slide.chips || []) over(warn, "çip", chip, 14);
  }
  if (slide.type === "triangle") {
    missing(err, slide.corners, "üçbucaq bucaqları yoxdur");
    if (slide.corners && slide.corners.length !== 3) warn("üçbucaqda 3 bucaq olmalıdır");
  }
  if (slide.type === "focus") {
    missing(err, slide.nodes, "dairə siyahısı yoxdur");
    countBetween(warn, "dairə", slide.nodes, 3, 4);
    for (const node of slide.nodes || []) {
      over(warn, "dairə adı", node.h, 14);
      over(warn, "dairə izahı", node.t, 150);
    }
    if ((slide.focus ?? -1) >= (slide.nodes || []).length) err("seçilən dairə siyahıda yoxdur");
  }
  if (slide.type === "theory") {
    missing(err, Array.isArray(slide.text) ? slide.text : slide.text ? [slide.text] : [], "nəzəri mətn yoxdur");
  }
  if (slide.type === "quote") {
    over(warn, "sitat", slide.text, 140);
    if (!slide.source) warn("sitatın mənbəsi yoxdur");
  }
  if (slide.type === "theory" && slide.text) {
    countBetween(warn, "abzas", Array.isArray(slide.text) ? slide.text : [slide.text], 2, 3);
    if (slide.box) {
      over(warn, "tərif başlığı", slide.box.h, 24);
      over(warn, "tərif", slide.box.t, 230);
    }
    for (const para of slide.text || []) over(warn, "abzas", para, 420);
  }
  if (slide.type === "refs" && (slide.web || []).length > 8) warn("veb mənbə 8-dən çoxdur");
}

function sentences(text) {
  return String(text || "")
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}

function words(text) {
  return (String(text || "").match(/[\p{L}\p{N}]+/gu) || []).length;
}

function speakEstimate(slides) {
  const list = Array.isArray(slides) ? slides : [];
  const noteWords = list.reduce((sum, slide) => sum + words(slide && slide.notes), 0);
  const fromNotes = noteWords > 0;
  const total = fromNotes
    ? noteWords
    : list.reduce((sum, slide) => sum + words([
      slide && slide.title, slide && slide.lead, slide && slide.subtitle, slide && slide.text,
    ].filter(Boolean).join(" ")), 0);
  return {
    words: total,
    minutes: total === 0 ? 0 : Math.max(1, Math.round(total / 130)),
    from: fromNotes ? "qeyd" : "slayd",
  };
}

module.exports = { validateDeck, speakEstimate, TYPES, VISUAL };
