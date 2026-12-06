import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { validateInput } from "../server/schema.mjs";

// Stage 16 checks run in Node. They do not open a browser or call DeepSeek.
const root = fileURLToPath(new URL("../", import.meta.url));
const out = path.join(root, ".checks", "refine");
await fs.mkdir(out, { recursive: true });
for (const name of ["model.ts", "storage.ts", "backup.ts", "refine.ts", "authoring.ts", "deckImport.ts"]) {
  let code = ts.transpileModule(
    await fs.readFile(path.join(root, "src", name), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    },
  ).outputText;
  code = code.replace(
    /(from\s+|import\()(['"])(\.\/[^'"]+)\2/g,
    (_, prefix, quote, specifier) => `${prefix}${quote}${specifier}.mjs${quote}`,
  );
  await fs.writeFile(path.join(out, name.replace(/\.ts$/, ".mjs")), code);
}
const load = (name) => import(pathToFileURL(path.join(out, name)).href);
const model = await load("model.mjs");
const backup = await load("backup.mjs");
const refine = await load("refine.mjs");
const authoring = await load("authoring.mjs");
const deckImport = await load("deckImport.mjs");
const storage = await load("storage.mjs");

const material =
  "Birinci abzas öz materialındır və fakt uydurmur.\n\nİkinci abzas da yalnız istifadəçinin mətnidir.";
const defense = {
  ...model.defaultBrief,
  purpose: "defense",
  audience: "teacher",
  institution: "Sınaq Universiteti",
  teacher: "Sınaq müəllimi",
};
assert.equal(model.isAcademicBrief(defense), true);
assert.equal(model.createManualDeck("Seminar mövzusu").length, 2);
const defenseDeck = model.createManualDeck("Müdafiə", defense);
assert.ok(defenseDeck.some((slide) => slide.title === "Müdafiə sualları"));
assert.ok(defenseDeck.at(-1).body.includes("Müdafiənin əsas nəticəsini"));
assert.equal(
  authoring.filterSlides(
    [{ id: "s", title: "BÜTÜN HƏRFLƏR BÖYÜK", body: "Qısa mətn." }],
    "",
    "all",
    true,
  ).length,
  1,
);
const deck = model.createSlides("Müdafiə", material, 4, [], defense);
assert.ok(deck.at(-1).body.includes("Müdafiənin əsas nəticəsini"));
assert.equal(
  validateInput({
    topic: "Müdafiə",
    material,
    count: 4,
    consent: true,
    brief: defense,
    references: [],
  }).brief.purpose,
  "defense",
);
assert.equal(validateInput({
  topic: "Müdafiə",
  material,
  count: 4,
  consent: true,
  brief: defense,
  references: [],
}).brief.institution, undefined);

const template = refine.templateProject({
  topic: "Şablon mövzusu",
  subject: "",
  author: "",
  brief: defense,
  theme: "sage",
});
assert.equal(template.institution, undefined);
assert.ok(template.slides.some((slide) => slide.title === "Müdafiə sualları"));
assert.equal(template.slides.some((slide) => /universitet|2019|%/.test(slide.body)), false);
const restored = backup.decodeBackup(backup.encodeBackup(template));
assert.equal(restored.brief.purpose, "defense");
assert.equal(restored.slides.length, template.slides.length);

const ref = {
  id: "r1",
  name: "Mənbə.pdf",
  pageCount: 1,
  pages: [{ number: 1, text: "Laboratoriyada ölçülən pay 18 faiz idi." }],
};
const cited = {
  id: "a",
  title: "Sitat",
  body: "Müəllif yazır: «Laboratoriyada ölçülən pay 18 faiz idi.»",
  citations: [{ sourceId: "r1", name: "Mənbə.pdf", page: 1 }],
};
const missing = {
  id: "b",
  title: "Sitat",
  body: "Müəllif yazır: «Bu cümlə materialda yoxdur, ona görə yoxlanmalıdır.»",
  citations: [{ sourceId: "r1", name: "Mənbə.pdf", page: 1 }],
};
const loose = {
  id: "c",
  title: "2019-cu il",
  body: "Pay 18% olub və «ayrıca sitat mətni burada dayanır».",
};
assert.equal(refine.readinessIssues([cited], [ref]).length, 0);
assert.ok(
  refine.readinessIssues([missing], [ref]).some((issue) => issue.message.includes("tapılmır")),
);
const looseIssues = refine.readinessIssues([loose], [ref]);
assert.ok(looseIssues.some((issue) => issue.message.includes("sitat")));
assert.ok(looseIssues.some((issue) => issue.message.includes("faiz və ya il")));
assert.equal(
  refine.readinessIssues([{ ...loose, layout: "cover", title: "Üz qabığı", body: "2019" }], [ref]).length,
  0,
);

const repeated = [
  { id: "1", title: "Eyni başlıq", body: "Qısa." },
  { id: "2", title: "Eyni başlıq", body: "Bu mətn qəsdən uzundur ki, təkrar yoxlaması onu görsün və xəbər versin." },
  { id: "3", title: "Başqa", body: "Bu mətn qəsdən uzundur ki, təkrar yoxlaması onu görsün və xəbər versin." },
  { id: "4", title: "BÜTÜN HƏRFLƏR BÖYÜK", body: "Son fikir bitir." },
];
const ready = refine.readinessIssues(repeated, [], { ...model.defaultBrief, purpose: "seminar" });
assert.ok(ready.some((issue) => issue.slideId === "2" && issue.message.includes("başlıq")));
assert.ok(ready.some((issue) => issue.slideId === "3" && issue.message.includes("mətn")));
assert.ok(ready.some((issue) => issue.slideId === "4" && issue.message.includes("böyük")));
assert.ok(ready.some((issue) => issue.message.includes("bağlanmır")));
assert.ok(ready.some((issue) => issue.message.includes("müzakirə sualı")));
assert.equal(refine.questionCount([{ id: "q", title: "Sual", body: "Nə üçün? Necə?" }]), 2);

const course = refine.readinessIssues(
  [{ id: "cover", layout: "cover", title: "İş", body: "Giriş" }],
  [],
  { ...model.defaultBrief, purpose: "coursework" },
);
assert.ok(course.some((issue) => issue.message.includes("müəssisə və müəllim")));

assert.equal(refine.tidyField("  sətir   arası  \n\n\nson  "), "sətir arası\n\nson");
assert.equal(refine.notesStarter({ id: "n", title: "Mövzu", body: "", notes: "var" }), null);
assert.match(refine.notesStarter({ id: "n", title: "Mövzu", body: "", layout: "cover" }), /Mövzu/);
assert.equal(
  refine.remainingSeconds(
    [
      { id: "1", title: "A", body: "bir iki üç" },
      { id: "2", title: "B", body: "dörd", hidden: true },
    ],
    0,
  ) > 0,
  true,
);
assert.deepEqual(
  refine.homeThemes([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }], "e").map((item) => item.id),
  ["a", "b", "c", "d", "e"],
);
assert.equal(refine.aiPlace("teqdim.pages.dev"), "public");
assert.equal(refine.aiPlace("abc.teqdim.pages.dev"), "public");
assert.equal(refine.aiPlace("teqdim.test"), "local");
assert.equal(refine.aiPlace("127.0.0.1"), "local");
assert.equal(refine.draftWriterConflict(null, "tab"), false);
assert.equal(refine.draftWriterConflict('{"writer":"other"}', "tab"), true);
assert.equal(refine.draftWriterConflict('{"writer":"tab"}', "tab"), false);
assert.equal(refine.draftWriterConflict("{}", "tab"), false);

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
};
refine.rememberTheme("noir");
assert.equal(refine.readLastTheme(), "noir");
refine.rememberTheme("yox");
assert.equal(refine.readLastTheme(), null);

const opened = deckImport.projectFromFile(JSON.stringify([
  { type: "title", title: "Dəst mövzusu", subtitle: "Alt başlıq" },
  { type: "compare", title: "Yan-yana", left: { h: "Sol", points: ["Bir"] }, right: { h: "Sağ", points: ["İki"] } },
  { type: "image", title: "Şəkil", image: "agac", caption: "Ağac", points: ["Gövdə", "Yarpaq"] },
]));
assert.equal(opened.source, "deck");
assert.equal(storage.isProject(opened.project), true);
assert.equal(opened.project.topic, "Dəst mövzusu");
assert.equal(opened.project.slides[0].layout, "cover");
assert.equal(opened.project.slides[0].body, "Alt başlıq");
assert.equal(opened.project.slides[1].layout, "comparison");
assert.equal(opened.project.slides[1].comparison.left, "Bir");
assert.equal(opened.project.slides[1].comparison.right, "İki");
assert.match(opened.project.slides[2].body, /Şəkil açarı: agac/);
const bundled = deckImport.projectFromFile(JSON.stringify({
  meta: { theme: "paper", title: "Kağız dəst", student: "Nümunə tələbə", subject: "Fənn", teacher: "Nümunə müəllim" },
  slides: [{ type: "title", title: "Kağız dəst" }, { type: "thanks", title: "Son" }],
}));
assert.equal(bundled.project.theme, "sage");
assert.equal(bundled.project.author, "Nümunə tələbə");
assert.equal(bundled.project.brief.teacher, "Nümunə müəllim");
assert.equal(backup.decodeBackup(backup.encodeBackup(bundled.project)).topic, "Kağız dəst");

console.log("Keçdi: buraxılış işi, şablon, sitat və rəqəm yoxlaması, çıxış qeydləri, vərəq münaqişəsi, canlı AI ünvanı, deck.json açılışı.");
