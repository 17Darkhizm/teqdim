const fs = require("fs");
const path = require("path");
const themes = require("./themes");
const { validateDeck } = require("./validate");

const THEMES = new Set(Object.keys(themes));

function columnHalves(body) {
  const blocks = String(body || "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (blocks.length > 1) {
    const mid = Math.ceil(blocks.length / 2);
    return [blocks.slice(0, mid).join("\n"), blocks.slice(mid).join("\n")];
  }
  const words = String(body || "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function linesOf(text) {
  return String(text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

function filled(value, fallback) {
  const text = String(value || "").trim();
  return text || fallback;
}

function safeName(name) {
  const cleaned = String(name || "teqdim").replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").trim().slice(0, 80);
  return cleaned || "teqdim";
}

function notesOf(slide, extra) {
  return [slide.notes, extra].map((item) => String(item || "").trim()).filter(Boolean).join("\n\n");
}

function citeNote(slide) {
  const line = (slide.citations || [])
    .map((cite) => [cite && cite.name, cite && cite.page ? `s. ${cite.page}` : ""].filter(Boolean).join(", "))
    .filter(Boolean)
    .join("; ");
  return line ? `İstinad: ${line}` : "";
}

function textSlide(slide) {
  const points = linesOf(slide.body);
  const base = { title: slide.title || "Başlıq", notes: slide.notes || "" };
  if (points.length >= 2) return { ...base, type: "bullets", points };
  if (String(slide.body || "").trim().length > 80) return { ...base, type: "theory", text: [String(slide.body).trim()] };
  return { ...base, type: "bullets", points: points.length ? points : [slide.title || "Mətn"] };
}

function convertSlide(slide, project, index, images, imgDir, warnings) {
  const layout = slide.layout || "text";
  if (layout === "cover") {
    const body = String(slide.body || "").trim();
    const extra = [
      project.brief && project.brief.institution && `Müəssisə: ${project.brief.institution}`,
      project.brief && project.brief.group && `Qrup: ${project.brief.group}`,
      project.brief && project.brief.goal && `Məqsəd: ${project.brief.goal}`,
      body.length > 120 ? body : "",
    ].filter(Boolean).join("\n");
    return {
      type: "title",
      title: slide.title || project.topic || "Başlıq",
      subtitle: body.length > 0 && body.length <= 120 ? body : "",
      notes: notesOf(slide, extra),
    };
  }
  if (layout === "columns") {
    const halves = columnHalves(slide.body);
    if (halves) {
      return {
        type: "compare",
        title: slide.title || "İki sütun",
        left: { h: "Sol", points: linesOf(halves[0]) },
        right: { h: "Sağ", points: linesOf(halves[1]) },
        notes: slide.notes || "",
      };
    }
  }
  if (layout === "comparison" && slide.comparison) {
    return {
      type: "compare",
      title: slide.title || "Müqayisə",
      left: { h: slide.comparison.leftTitle || "Sol", points: linesOf(slide.comparison.left) },
      right: { h: slide.comparison.rightTitle || "Sağ", points: linesOf(slide.comparison.right) },
      notes: slide.notes || "",
    };
  }
  if (layout === "timeline" && slide.timeline) {
    return {
      type: "steps",
      title: slide.title || "Mərhələlər",
      steps: (slide.timeline.steps || []).map((step) => ({ h: step.title || step.label || "Addım", t: step.body || step.label || "" })),
      notes: slide.notes || "",
    };
  }
  if (layout === "table" && slide.table) {
    return { type: "table", title: slide.title || "Cədvəl", head: slide.table.columns || [], rows: slide.table.rows || [], notes: slide.notes || "" };
  }
  if (layout === "chart" && slide.chart) {
    const points = slide.chart.points || [];
    const note = [slide.chart.name, slide.chart.unit].filter(Boolean).join(", ");
    if (points.length >= 2 && points.length <= 4) {
      return {
        type: "stats",
        title: slide.title || slide.chart.name || "Rəqəmlər",
        stats: points.map((point) => ({ v: String(point.value ?? ""), l: String(point.label ?? "") })),
        note, notes: slide.notes || "",
      };
    }
    return {
      type: "table",
      title: slide.title || "Rəqəmlər",
      head: ["Ad", "Göstərici"],
      rows: points.map((point) => [String(point.label ?? ""), String(point.value ?? "")]),
      note, notes: slide.notes || "",
    };
  }
  if (layout === "image" && slide.image && slide.image.data && !imgDir) {
    warnings.push(`Şəkil yazılmadı, qovluq verilməyib: ${slide.title || index + 1}`);
  }
  if (layout === "image" && slide.image && slide.image.data && imgDir) {
    const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(slide.image.data);
    const points = linesOf(slide.body);
    if (match && points.length >= 2) {
      const ext = match[1].toLowerCase() === "png" ? "png" : "jpg";
      const key = "s" + (index + 1);
      fs.mkdirSync(imgDir, { recursive: true });
      fs.writeFileSync(path.join(imgDir, `${key}.${ext}`), Buffer.from(match[2], "base64"));
      images[key] = { file: `${key}.${ext}`, credit: slide.image.credit || "Mənbə qeyd olunmayıb", desc: slide.image.alt || slide.title };
      return { type: "image", title: slide.title || "Şəkil", image: key, caption: slide.image.alt || slide.title, points, notes: slide.notes || "" };
    }
    warnings.push(`Şəkil slaydı mətn slaydı oldu: ${slide.title || index + 1}`);
  }
  return textSlide(slide);
}

function toDeck(project, options = {}) {
  if (!project || !Array.isArray(project.slides)) throw new Error("Fayl Təqdim ehtiyat nüsxəsi deyil.");
  const warnings = [];
  const visible = project.slides.filter((slide) => {
    if (!slide || !slide.hidden) return true;
    warnings.push(`Gizli slayd buraxıldı: ${slide.title || "adsız"}`);
    return false;
  });
  if (!visible.length) throw new Error("Görünən slayd yoxdur.");
  const images = {};
  const slides = visible.map((slide, index) => {
    const deckSlide = convertSlide(slide, project, index, images, options.imgDir, warnings);
    const cite = citeNote(slide);
    if (!cite) return deckSlide;
    return { ...deckSlide, notes: [deckSlide.notes, cite].filter(Boolean).join("\n") };
  });
  if (slides[0].type !== "title") slides.unshift({ type: "title", title: filled(project.topic, slides[0].title), subtitle: "" });
  const names = (project.references || []).map((item) => item && item.name).filter(Boolean);
  let ending = null;
  const tail = slides[slides.length - 1];
  if (tail && tail.type !== "title" && /yekun|təşəkkür/i.test(tail.title || "")) {
    ending = slides.pop();
  }
  if (names.length) slides.push({ type: "refs", title: "İstifadə olunmuş ədəbiyyat", main: names });
  if (ending) {
    const body = [].concat(ending.points || ending.text || []).filter(Boolean).join("\n");
    slides.push({
      type: "thanks",
      title: ending.title,
      sub: body.length > 0 && body.length <= 80 ? body : "",
      notes: [ending.notes, body.length > 80 ? body : ""].filter(Boolean).join("\n"),
    });
  }
  if (slides[slides.length - 1].type !== "thanks") {
    slides.push({ type: "thanks", title: "Diqqətinizə görə təşəkkür edirəm!" });
  }
  const requested = options.theme || project.theme;
  const theme = THEMES.has(requested) ? requested : "paper";
  if (requested && requested !== theme) warnings.push(`«${requested}» dəst teması deyil. paper seçildi.`);
  const meta = {
    theme,
    title: filled(project.topic, "Başlıq"),
    short: filled(project.topic, "Başlıq").slice(0, 42),
    subject: filled(project.subject, "Qeyd olunmayıb"),
    teacher: filled(project.brief && project.brief.teacher, "Qeyd olunmayıb"),
    student: filled(project.author, "Qeyd olunmayıb"),
    out: `${safeName(project.topic)}.pptx`,
    hideStudent: false,
  };
  return { meta, slides, images, warnings, problems: validateDeck(slides, images, { imgDir: options.imgDir }) };
}

function writeDeck(project, dir, options = {}) {
  const imgDir = path.join(dir, "img");
  const deck = toDeck(project, { ...options, imgDir });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "deck.json"), JSON.stringify(deck.slides, null, 2));
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(deck.meta, null, 2));
  if (Object.keys(deck.images).length) fs.writeFileSync(path.join(imgDir, "images.json"), JSON.stringify(deck.images, null, 2));
  return deck;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const themeArg = args.find((arg) => arg.startsWith("--theme="));
  const files = args.filter((arg) => !arg.startsWith("--"));
  const [file, dir] = files;
  if (!file || !dir) {
    console.error("İstifadə: node engine/from-teqdim.js <fayl.teqdim.json> <qovluq> [--theme=paper]");
    process.exit(1);
  }
  const project = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
  const deck = writeDeck(project, path.resolve(dir), { theme: themeArg && themeArg.slice("--theme=".length) });
  for (const warning of deck.warnings) console.log("XƏBƏRDARLIQ " + warning);
  for (const problem of deck.problems) console.log(`${problem.level === "error" ? "XƏTA" : "XƏBƏRDARLIQ"} slayd ${problem.slide}: ${problem.message}`);
  console.log(`${deck.slides.length} slayd yazıldı: ${path.resolve(dir)}`);
  console.log("PowerPoint: npm run deck -- " + dir);
}

module.exports = { toDeck, writeDeck };
