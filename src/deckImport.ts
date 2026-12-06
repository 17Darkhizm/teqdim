import { decodeBackup } from "./backup";
import {
  defaultBrief,
  Project,
  Slide,
  Theme,
  uid,
} from "./model";

const DECK_TYPES = new Set([
  "title", "agenda", "section", "bullets", "cards", "compare", "table", "stats",
  "steps", "image", "formula", "matrix", "curve", "stack", "layer", "triangle",
  "quote", "refs", "thanks", "focus", "theory", "define",
]);

const EDITOR_THEME: Record<string, Theme> = {
  paper: "sage",
  gold: "sunset",
  cyber: "blueprint",
  ember: "sunset",
  emerald: "noir",
};

type DeckSlide = Record<string, unknown>;

export function isDeckDocument(value: unknown): value is DeckSlide[] {
  return Array.isArray(value)
    && value.length > 0
    && value.every((slide) => {
      if (!slide || typeof slide !== "object") return false;
      const type = (slide as DeckSlide).type;
      return typeof type === "string" && DECK_TYPES.has(type);
    });
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function pointLine(point: unknown): string {
  if (typeof point === "string") return point.trim();
  if (point && typeof point === "object") {
    const row = point as { h?: unknown; t?: unknown; v?: unknown; l?: unknown };
    const head = textOf(row.h ?? row.v);
    const body = textOf(row.t ?? row.l);
    return [head, body].filter(Boolean).join(": ");
  }
  return "";
}

function lines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(pointLine).filter(Boolean);
}

function joinBlocks(parts: string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join("\n\n");
}

function titleOf(slide: DeckSlide): string {
  return textOf(slide.title) || textOf(slide.text) || "Başlıq";
}

function notesOf(slide: DeckSlide): string {
  const notes = textOf(slide.notes);
  const source = textOf(slide.source);
  return [notes, source ? `Mənbə: ${source}` : ""].filter(Boolean).join("\n");
}

function withLead(body: string, slide: DeckSlide): string {
  const lead = textOf(slide.lead);
  if (!lead) return body;
  return joinBlocks([lead, body]);
}

function slideBase(slide: DeckSlide, body: string, layout: Slide["layout"]): Slide {
  return {
    id: uid(),
    title: titleOf(slide),
    body,
    notes: notesOf(slide),
    layout,
  };
}

function fits(value: string, max: number): boolean {
  return value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}

function comparisonSlide(slide: DeckSlide): Slide {
  const left = slide.left as { h?: unknown; points?: unknown } | undefined;
  const right = slide.right as { h?: unknown; points?: unknown } | undefined;
  const leftTitle = textOf(left?.h) || "Sol";
  const rightTitle = textOf(right?.h) || "Sağ";
  const leftBody = lines(left?.points).join("\n");
  const rightBody = lines(right?.points).join("\n");
  if (
    fits(leftTitle, 60) && fits(rightTitle, 60)
    && fits(leftBody, 220) && fits(rightBody, 220)
    && leftBody && rightBody
  ) {
    return {
      ...slideBase(slide, "", "comparison"),
      comparison: { leftTitle, rightTitle, left: leftBody, right: rightBody },
    };
  }
  return slideBase(slide, withLead(joinBlocks([leftBody, rightBody]), slide), "columns");
}

function stepsSlide(slide: DeckSlide): Slide {
  const steps = Array.isArray(slide.steps) ? slide.steps : [];
  const timeline = steps.map((step, index) => {
    const row = step as { h?: unknown; t?: unknown };
    return { label: String(index + 1), title: textOf(row.h), body: textOf(row.t) };
  });
  const ok = timeline.length >= 2 && timeline.length <= 5 && timeline.every((step) =>
    fits(step.label, 30) && fits(step.title, 60) && fits(step.body, 120));
  if (ok) return { ...slideBase(slide, "", "timeline"), timeline: { steps: timeline } };
  return slideBase(slide, withLead(lines(slide.steps).join("\n\n"), slide), "bullets");
}

function tableSlide(slide: DeckSlide): Slide {
  const columns = Array.isArray(slide.head) ? slide.head.map(textOf) : [];
  const rows = Array.isArray(slide.rows)
    ? slide.rows.map((row) => Array.isArray(row) ? row.map(textOf) : [textOf(row)])
    : [];
  const shaped = columns.length >= 2 && columns.length <= 5
    && rows.length >= 1 && rows.length <= 8
    && columns.every((cell) => fits(cell, 80))
    && rows.every((row) => row.length === columns.length && row.every((cell) => fits(cell, 80)));
  if (shaped) return { ...slideBase(slide, "", "table"), table: { columns, rows } };
  const body = [columns.join(" | "), ...rows.map((row) => row.join(" | "))].filter(Boolean).join("\n");
  return slideBase(slide, withLead(body, slide), "text");
}

function statsSlide(slide: DeckSlide): Slide {
  const stats = Array.isArray(slide.stats) ? slide.stats : [];
  const points = stats.map((item) => {
    const row = item as { v?: unknown; l?: unknown };
    return { label: textOf(row.l), value: textOf(row.v) };
  });
  const numeric = points.length >= 2 && points.length <= 8 && points.every((point) =>
    fits(point.label, 40) && fits(point.value, 32)
    && /^[+-]?(?:\d+(?:[.,]\d{0,6})?|[.,]\d{1,6})$/.test(point.value));
  if (numeric) {
    return {
      ...slideBase(slide, "", "chart"),
      chart: { type: "bar", name: textOf(slide.note).slice(0, 80), unit: "", points },
    };
  }
  return slideBase(slide, withLead(points.map((point) => `${point.label}: ${point.value}`.trim()).join("\n"), slide), "bullets");
}

function convertSlide(slide: DeckSlide): Slide {
  const points = lines(slide.points);
  const body = withLead(points.join("\n\n"), slide);
  switch (slide.type) {
    case "title":
      return slideBase(slide, textOf(slide.subtitle), "cover");
    case "thanks":
      return slideBase(slide, textOf(slide.sub), "text");
    case "quote":
      return slideBase(slide, textOf(slide.text), "statement");
    case "compare":
      return comparisonSlide(slide);
    case "steps":
      return stepsSlide(slide);
    case "table":
      return tableSlide(slide);
    case "stats":
      return statsSlide(slide);
    case "agenda":
      return slideBase(slide, withLead(lines(slide.items).join("\n\n"), slide), "bullets");
    case "bullets":
    case "cards":
    case "define":
      return slideBase(slide, withLead(joinBlocks([lines(slide.points).join("\n\n"), lines(slide.cards).join("\n\n"), lines(slide.terms).join("\n\n")]), slide), "bullets");
    case "theory":
      return slideBase(slide, withLead(joinBlocks([].concat(slide.text as never).map(textOf)), slide), "text");
    case "refs":
      return slideBase(slide, joinBlocks([lines(slide.main).join("\n"), lines(slide.web).join("\n")]), "text");
    case "image":
      return slideBase(slide, withLead(joinBlocks([
        textOf(slide.caption),
        points.join("\n\n"),
        textOf(slide.image) ? `Şəkil açarı: ${textOf(slide.image)}. Fayl deck.json içində yoxdur.` : "",
      ]), slide), "text");
    case "formula":
      return slideBase(slide, withLead(joinBlocks([[].concat(slide.formula as never).map(textOf).join("\n"), points.join("\n")]), slide), "text");
    default:
      return slideBase(slide, body || JSON.stringify(slide.nodes || slide.layers || slide.corners || slide.series || slide.matrices || ""), "text");
  }
}

export function projectFromFile(text: string): { project: Project; source: "deck" | "backup" } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("Fayl etibarlı JSON deyil. Ehtiyat nüsxəni və ya deck.json faylını seç.");
  }
  if (isDeckDocument(value)) return { project: deckToProject(value), source: "deck" };
  if (value && typeof value === "object" && isDeckDocument((value as { slides?: unknown }).slides)) {
    const bundle = value as { slides: DeckSlide[]; meta?: Record<string, unknown> };
    return { project: deckToProject(bundle.slides, bundle.meta), source: "deck" };
  }
  return { project: decodeBackup(text), source: "backup" };
}

export function deckToProject(slides: DeckSlide[], meta?: Record<string, unknown>): Project {
  if (!isDeckDocument(slides)) throw new Error("Bu fayl deck.json dəsti deyil.");
  if (slides.length > 80) throw new Error("Redaktor ən çox 80 slayd açır.");
  const themeName = typeof meta?.theme === "string" ? meta.theme : "";
  return {
    id: uid(),
    topic: textOf(meta?.title) || titleOf(slides[0]) || "Dəst",
    author: textOf(meta?.student),
    subject: textOf(meta?.subject),
    theme: EDITOR_THEME[themeName] || "sage",
    updatedAt: new Date().toISOString(),
    material: "",
    slides: slides.map(convertSlide),
    brief: {
      ...defaultBrief,
      teacher: textOf(meta?.teacher),
    },
  };
}
