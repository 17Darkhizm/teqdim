const fs = require("fs");
const path = require("path");
const { Deck } = require("./engine");
const themes = require("./themes");
const { validateDeck, speakEstimate } = require("./validate");
const { deckOutput } = require("./safe");

const REQUIRED = ["theme", "title", "short", "subject", "teacher", "student", "out"];
const strict = process.argv.includes("--strict");
const themeNames = Object.keys(themes).filter((name) => typeof themes[name] === "object" && themes[name].name === name);

function lightColor(hex) {
  const channel = (start) => {
    const value = parseInt(String(hex).slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4) > 0.6;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const dirArg = process.argv.slice(2).find((arg) => !arg.startsWith("--")) || "";
const dir = path.resolve(dirArg);
if (!fs.existsSync(path.join(dir, "deck.json"))) {
  fail("İstifadə: node engine/make.js <qovluq>\nQovluqda deck.json və meta.json olmalıdır.");
}
const slides = JSON.parse(fs.readFileSync(path.join(dir, "deck.json"), "utf8"));
const metaPath = path.join(dir, "meta.json");
if (!fs.existsSync(metaPath)) fail("meta.json yoxdur. theme, title, short, subject, teacher, student və out lazımdır.");
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
for (const key of REQUIRED) if (!meta[key]) fail("meta.json-da boşdur: " + key);
// meta.brandColor ("#A4373A" kimi) verilibsə: həmin rəng və onun tonları ilə tema qurulur
const themeObj = meta.brandColor ? themes.brand(meta.brandColor, meta.theme) : themes[meta.theme];
if (meta.brandColor && !themeObj) fail("brandColor #RRGGBB şəklində olmalıdır.");
if (!themeObj) fail("Naməlum tema. Seçim: " + themeNames.join(", ") + ". Və ya meta.brandColor yaz.");

const imgDir = path.join(dir, "img");
const imagesPath = path.join(imgDir, "images.json");
const images = fs.existsSync(imagesPath) ? JSON.parse(fs.readFileSync(imagesPath, "utf8")) : {};
const problems = validateDeck(slides, images, { imgDir, layerNames: meta.layerNames, minutes: meta.minutes });
for (const problem of problems) {
  console.log(`${problem.level === "error" ? "XƏTA" : "XƏBƏRDARLIQ"} slayd ${problem.slide}: ${problem.message}`);
}
const errors = problems.filter((problem) => problem.level === "error").length;
const warnings = problems.length - errors;
if (errors || (strict && warnings)) process.exit(1);
slides.forEach((slide, index) => {
  const title = slide.title || slide.text || slide.sub || "";
  console.log(`${String(index + 1).padStart(2, "0")}  ${slide.type.padEnd(8)} ${title}`);
});
const chosen = themeObj;
const tone = lightColor(chosen.c.bg) ? "açıq fon" : "tünd fon";
console.log(`Rəng: ${meta.theme}, ailə ${chosen.family || chosen.name}, ${tone}`);
const time = speakEstimate(slides);
if (time.minutes) {
  const source = time.from === "qeyd" ? "natiq qeydləri" : "slayd mətni";
  console.log(`Çıxış təxmini: ${time.minutes} dəq (${time.words} söz, ${source}, dəqiqədə 130 söz)`);
}

async function writeDeck(out) {
  const deck = new Deck(themeObj, { ...meta, images }, imgDir);
  await deck.init();
  return deck.build(slides, out);
}

(async () => {
  const target = deckOutput(dir, meta.out);
  if (!target) fail("out yalnız bu qovluqdakı .pptx faylının adı ola bilər.");
  let out = target;
  let count;
  try {
    count = await writeDeck(out);
  } catch (error) {
    if (error && error.code === "EBUSY") {
      out = out.replace(/\.pptx$/i, " — nüsxə.pptx");
      count = await writeDeck(out);
    } else throw error;
  }
  console.log(`${count} slayd, ${warnings} xəbərdarlıq, tema ${meta.theme}: ${out}`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
