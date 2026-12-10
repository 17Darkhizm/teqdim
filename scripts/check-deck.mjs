import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { validateDeck, speakEstimate } = require("../engine/validate.js");
const { imageFile, deckOutput, allowedLicense, wikimediaFile } = require("../engine/safe.js");
const { toDeck, writeDeck } = require("../engine/from-teqdim.js");

const { brand, ...themes } = require("../engine/themes.js");
assert.equal(typeof brand, "function");
assert.equal(Object.keys(themes).length, 65);
for (const name of ["cyber", "gold", "ember", "emerald", "paper"]) {
  assert.equal(themes[name].name, name);
  assert.equal(themes[name].family, name);
}
assert.equal(themes.access.name, "access");
assert.equal(themes.access.family, "cyber");
assert.equal(brand("#A4373A").name, "brand");
for (let index = 1; index <= 59; index += 1) {
  const id = "r" + String(index).padStart(2, "0");
  assert.equal(themes[id].name, id);
  assert.match(themes[id].bg("std"), /<svg/);
  assert.match(themes[id].bg("hero"), /<svg/);
  assert.match(themes[id].motif(), /<svg/);
  if (themes[id].family === "emerald") {
    assert.equal(themes[id].morph, true);
    assert.match(themes[id].orb(), /<svg/);
    assert.match(themes[id].fade(), /<svg/);
  }
}
const accents = new Set(Object.values(themes).map((theme) => theme.c.accent));
assert.equal(accents.size, 65);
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
for (let index = 1; index <= 59; index += 1) {
  const theme = themes["r" + String(index).padStart(2, "0")];
  assert.ok(contrast(theme.c.title, theme.c.bg) >= 4.5, theme.name);
  assert.ok(contrast(theme.c.ink, theme.c.accent) >= 4.5, theme.name);
}
assert.equal(themes.paper.morph, true);
assert.match(themes.paper.bg("std"), /<svg/);
assert.match(themes.paper.bg("hero"), /<svg/);

const sample = JSON.parse(readFileSync(new URL("../engine/sample/deck.json", import.meta.url), "utf8"));
const clean = validateDeck(sample, {});
assert.equal(clean.length, 0, "nümunə dəst xəta və xəbərdarlıqsız olmalıdır");

const broken = validateDeck([
  { type: "poster", title: "Yox" },
  { type: "bullets", points: ["Bir"] },
  { type: "image", title: "Şəkil", image: "yoxdur" },
  { type: "bullets", title: "Bir", points: ["A"] },
  { type: "bullets", title: "İki", points: ["B"] },
  { type: "bullets", title: "Üç", points: ["C"] },
], {});
const messages = broken.filter((item) => item.level === "error").map((item) => item.message).join("\n");
assert.match(messages, /naməlum düzülüş/);
assert.match(messages, /başlıq yoxdur/);
assert.match(messages, /şəkil açarı/);
assert.match(messages, /ardıcıl üç/);
assert.match(messages, /birinci slayd titul olmalıdır/);
assert.match(messages, /son slayd təşəkkür olmalıdır/);

const shaped = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "image", title: "Şəkil", image: "foto" },
  { type: "quote", text: "Bir" },
  { type: "quote", text: "İki" },
  { type: "thanks", title: "Suallar" },
], { foto: { file: "a.jpg" } });
const shapedText = shaped.filter((item) => item.level === "error").map((item) => item.message).join("\n");
assert.match(shapedText, /müəllif sətri yoxdur/);

const escaped = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "image", title: "Şəkil", image: "gizli", caption: "Kənar", points: ["Bir", "İki"] },
  { type: "thanks" },
], { gizli: { file: "../gizli.png", credit: "Nümunə" } }, { imgDir: fileURLToPath(new URL(".", import.meta.url)) });
assert.match(escaped.map((item) => item.message).join("\n"), /qovluqdan kənara çıxır/);
assert.equal(imageFile("sekil.png"), "sekil.png");
assert.equal(imageFile("../şəkil.png"), "");
assert.equal(deckOutput(fileURLToPath(new URL(".", import.meta.url)), "../çıxış.pptx"), "");
assert.match(deckOutput(fileURLToPath(new URL(".", import.meta.url)), "Dəst.pptx"), /Dəst\.pptx$/);
assert.equal(allowedLicense("CC BY-SA 4.0"), true);
assert.equal(allowedLicense("CC BY-NC 4.0"), false);
assert.equal(allowedLicense(""), false);
assert.equal(wikimediaFile("https://upload.wikimedia.org/wikipedia/commons/a.jpg"), true);
assert.equal(wikimediaFile("https://example.com/a.jpg"), false);
assert.match(shapedText, /Suallar/);
assert.match(shapedText, /sitat slaydı bir dəfədən çoxdur/);

const meta = JSON.parse(readFileSync(new URL("../engine/sample/meta.json", import.meta.url), "utf8"));
for (const key of ["theme", "title", "short", "subject", "teacher", "student", "out"]) {
  assert.equal(typeof meta[key], "string");
  assert.ok(meta[key].length > 0);
}
assert.equal(meta.student.includes("Nümunə"), true);

const emptyTerm = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "define", title: "Terminlər" },
  { type: "thanks" },
], {});
assert.match(emptyTerm.map((item) => item.message).join("\n"), /termin siyahısı yoxdur/);

const wideCard = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "cards", title: "Kartlar", cards: [{ h: "Bu başlıq qəsdən çox uzundur", t: "Qısa" }, { h: "İkinci", t: "Mətn" }] },
  { type: "thanks" },
], {});
assert.match(wideCard.map((item) => item.message).join("\n"), /kart başlığı 24 simvoldan uzundur/);

const spoken = speakEstimate([{ notes: Array.from({ length: 130 }, () => "söz").join(" ") }]);
assert.equal(spoken.words, 130);
assert.equal(spoken.minutes, 1);
assert.equal(spoken.from, "qeyd");
const timed = validateDeck([{ notes: Array.from({ length: 130 }, () => "söz").join(" ") }], {}, { minutes: 10 });
assert.match(timed.map((item) => item.message).join("\n"), /çıxış təxmini 1 dəq, brif 10 dəq/);
const fitted = validateDeck([{ notes: Array.from({ length: 130 }, () => "söz").join(" ") }], {}, { minutes: 1 });
assert.equal(fitted.some((item) => /çıxış təxmini/.test(item.message)), false);
const sources = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "refs", title: "Mənbə", web: ["Su — https://az.wikipedia.org/wiki/Su", "Açıq deyil"] },
  { type: "thanks" },
], {});
assert.match(sources.map((item) => item.message).join("\n"), /Ad — https/);
assert.equal(sources.filter((item) => /Ad — https/.test(item.message)).length, 1);

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const imported = toDeck({
  topic: "Nümunə mövzu",
  author: "Nümunə tələbə",
  subject: "Fənn",
  theme: "sage",
  slides: [
    { id: "1", title: "Nümunə mövzu", body: "Alt başlıq", layout: "cover" },
    { id: "2", title: "Məqamlar", body: "Bir\nİki\nÜç", layout: "bullets", notes: "Qeyd" },
    { id: "3", title: "Gizli", body: "Görünməsin", layout: "text", hidden: true },
    { id: "4", title: "Rəqəm", layout: "chart", chart: { type: "bar", name: "Nümunə", unit: "ədəd", points: [{ label: "A", value: "2" }, { label: "B", value: "3" }] } },
  ],
  brief: { teacher: "Nümunə müəllim" },
  references: [{ name: "Nümunə kitab" }],
});
assert.equal(imported.meta.theme, "paper");
assert.equal(imported.meta.teacher, "Nümunə müəllim");
assert.equal(imported.slides[0].type, "title");
assert.equal(imported.slides[1].type, "bullets");
assert.equal(imported.slides[1].points.length, 3);
assert.equal(imported.slides.some((slide) => slide.title === "Gizli"), false);
assert.equal(imported.slides.some((slide) => slide.type === "stats"), true);
assert.equal(imported.slides.some((slide) => slide.type === "refs" && slide.main[0] === "Nümunə kitab"), true);
assert.equal(imported.slides.at(-1).type, "thanks");
assert.match(imported.warnings.join("\n"), /Gizli slayd buraxıldı/);
assert.match(imported.warnings.join("\n"), /paper seçildi/);

const dir = fileURLToPath(new URL("../.checks/from-teqdim/", import.meta.url));
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
writeDeck({
  topic: "Şəkil nümunəsi",
  author: "Nümunə tələbə",
  subject: "Fənn",
  slides: [
    { title: "Üz", body: "", layout: "cover" },
    { title: "Şəkil", body: "Birinci sətir\nİkinci sətir", layout: "image", image: { data: png, width: 1, height: 1, alt: "Nöqtə", credit: "Nümunə" } },
  ],
}, dir);
const written = JSON.parse(readFileSync(fileURLToPath(new URL("../.checks/from-teqdim/deck.json", import.meta.url)), "utf8"));
const imageMeta = JSON.parse(readFileSync(fileURLToPath(new URL("../.checks/from-teqdim/img/images.json", import.meta.url)), "utf8"));
assert.equal(written.some((slide) => slide.type === "image" && slide.image === "s2"), true);
assert.equal(imageMeta.s2.credit, "Nümunə");

const hollow = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "bullets", title: "Boş" },
  { type: "formula", title: "Düstur", formula: "\\alpha" },
  { type: "thanks" },
], {});
const hollowText = hollow.map((item) => item.message).join("\n");
assert.match(hollowText, /məqam siyahısı yoxdur/);
assert.match(hollowText, /LaTeX yox/);

const cited = toDeck({
  topic: "Nümunə",
  author: "Nümunə tələbə",
  subject: "Fənn",
  theme: "paper",
  slides: [
    { title: "Üz", body: "", layout: "cover" },
    { title: "Yekun", body: "Qısa nəticə", layout: "text", citations: [{ name: "Nümunə kitab", page: 4 }] },
  ],
});
assert.equal(cited.slides.at(-1).type, "thanks");
assert.match(cited.slides.at(-1).notes, /İstinad: Nümunə kitab, s\. 4/);

const columns = toDeck({
  topic: "Nümunə",
  author: "Nümunə tələbə",
  subject: "Fənn",
  theme: "paper",
  slides: [
    { title: "Üz", body: "", layout: "cover" },
    { title: "İki tərəf", layout: "columns", body: "Sol mətn buradadır.\n\nSağ mətn buradadır." },
  ],
});
const side = columns.slides.find((slide) => slide.type === "compare");
assert.equal(side.left.points[0], "Sol mətn buradadır.");
assert.equal(side.right.points[0], "Sağ mətn buradadır.");

const shortNote = validateDeck([
  { type: "title", title: "Giriş" },
  { type: "bullets", title: "Mətn", points: ["Bir", "İki", "Üç"], lead: "Qısa giriş buradadır.", notes: "Tək cümlədir." },
  { type: "thanks" },
], {});
assert.match(shortNote.map((item) => item.message).join("\n"), /3–6 cümlə/);
assert.match(cited.slides.at(-1).sub, /Qısa nəticə/);

console.log("check-deck: nümunə dəst və sxem yoxlaması keçdi");
