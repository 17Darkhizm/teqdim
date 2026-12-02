import {
  AcademicBrief,
  createManualDeck,
  Project,
  QualityIssue,
  Reference,
  shownSlides,
  Slide,
  Theme,
  themes,
  uid,
  visibleSlideText,
  wordCount,
} from "./model";

export const LAST_THEME_KEY = "teqdim.last-theme";
export const TAB_ID_KEY = "teqdim.tab.v1";
export const PUBLIC_AI_MESSAGE =
  "Canlı saytda süni intellekt işləmir. Plan bu brauzerdə, sənin materialından hazırlanır. DeepSeek yalnız öz kompüterində açdığın Təqdimdə, server və açarla işləyir.";

const SOURCE_TITLE = /^istifadə olunan materiallar/i;
const CLOSING = /yekun|nəticə|netice|müzakirə|muzakire|təşəkkür|tesekkur|sual/i;
const QUOTE = /«([^»]{8,200})»|“([^”]{8,200})”|"([^"\n]{8,200})"/g;
const PERCENT_OR_YEAR = /(?<!\d)\d{1,3}(?:[.,]\d+)?\s*%|\b(?:19|20)\d{2}\b/;

export function pageHost() {
  const host =
    globalThis.window?.location?.hostname ||
    globalThis.location?.hostname ||
    "127.0.0.1";
  return host;
}

export function aiPlace(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host === "teqdim.pages.dev" || host.endsWith(".pages.dev")
    ? ("public" as const)
    : ("local" as const);
}

export function thisTabId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return "local";
  }
}

/** Another browser tab wrote the draft. Missing writer means an older draft, not a conflict. */
export function draftWriterConflict(raw: string | null, tabId: string) {
  if (!raw) return false;
  try {
    const data = JSON.parse(raw) as { writer?: unknown };
    return typeof data.writer === "string" && data.writer !== tabId;
  } catch {
    return false;
  }
}

export function readLastTheme(): Theme | null {
  try {
    const id = localStorage.getItem(LAST_THEME_KEY);
    return themes.some((theme) => theme.id === id) ? (id as Theme) : null;
  } catch {
    return null;
  }
}

export function rememberTheme(theme: Theme) {
  try {
    localStorage.setItem(LAST_THEME_KEY, theme);
  } catch {
    /* The choice still applies in this session. */
  }
}

export function homeThemes<T extends { id: string }>(
  list: T[],
  selected: string,
  limit = 4,
) {
  const picked = list.slice(0, limit);
  if (!picked.some((theme) => theme.id === selected)) {
    const extra = list.find((theme) => theme.id === selected);
    if (extra) picked.push(extra);
  }
  return picked;
}

export function tidyField(text: string) {
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[^\S\n]{2,}/g, " ")
    .trim();
}

export function notesStarter(slide: Slide) {
  if (slide.notes?.trim()) return null;
  const title = slide.title.trim() || "bu slayd";
  if (slide.layout === "cover")
    return `Salam. Bu gün «${title}» haqqında danışacağam.`;
  if (slide.layout === "statement")
    return "Bu fikri bir cümlə ilə de, sonra qısa sus.";
  return `«${title}» slaydında bir nümunə və bir nəticə de.`;
}

export function remainingSeconds(slides: Slide[], fromIndex: number) {
  const words = shownSlides(slides)
    .filter((item) => item.index >= fromIndex)
    .reduce((sum, item) => sum + wordCount(visibleSlideText(item.slide)), 0);
  return Math.ceil((words * 60) / 110);
}

export function questionCount(slides: Slide[]) {
  return talkSlides(slides).reduce(
    (sum, item) => sum + (visibleSlideText(item.slide).match(/\?/g)?.length || 0),
    0,
  );
}

function talkSlides(slides: Slide[]) {
  return shownSlides(slides).filter((item) => !SOURCE_TITLE.test(item.slide.title));
}

function norm(text: string) {
  return text.toLocaleLowerCase("az").replace(/\s+/g, " ").trim();
}

function quotes(text: string) {
  return [...text.matchAll(QUOTE)]
    .map((match) => (match[1] || match[2] || match[3] || "").trim())
    .filter((quote) => quote.length >= 8);
}

function shouted(title: string) {
  const letters = title.match(/\p{L}/gu) || [];
  return (
    letters.length >= 8 &&
    letters.every(
      (letter) =>
        letter === letter.toLocaleUpperCase("az") &&
        letter !== letter.toLocaleLowerCase("az"),
    )
  );
}

export function readinessIssues(
  slides: Slide[],
  references?: Reference[],
  brief?: AcademicBrief,
): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const add = (index: number, slideId: string, message: string) =>
    issues.push({ slideId, index, kind: "readiness", message });
  const talk = talkSlides(slides);
  talk.forEach((item, position) => {
    const { slide, index } = item;
    const previous = talk[position - 1]?.slide;
    if (
      previous &&
      norm(slide.title).length >= 2 &&
      norm(slide.title) === norm(previous.title)
    )
      add(index, slide.id, "Bu başlıq əvvəlki görünən slaydın başlığı ilə eynidir.");
    if (
      previous &&
      norm(slide.body).length >= 40 &&
      norm(slide.body) === norm(previous.body)
    )
      add(index, slide.id, "Bu mətn əvvəlki görünən slaydın mətni ilə eynidir.");
    if (shouted(slide.title))
      add(index, slide.id, "Başlıq bütün hərflərlə böyük yazılıb. Adi cümlə kimi yaz.");
    if (slide.layout === "cover") return;
    const cited = slide.citations || [];
    const found = quotes(slide.body);
    if (found.length && references?.length) {
      if (!cited.length)
        add(index, slide.id, "Mətndə sitat var, slayda mənbə bağlanmayıb.");
      else {
        const source = norm(
          cited
            .flatMap((citation) => {
              const ref = references.find(
                (item) =>
                  item.id === citation.sourceId && item.name === citation.name,
              );
              return (
                ref?.pages
                  .filter((page) => page.number === citation.page)
                  .map((page) => page.text) || []
              );
            })
            .join(" "),
        );
        if (found.some((quote) => !source.includes(norm(quote))))
          add(index, slide.id, "Sitat bağladığın materialın mətnində tapılmır.");
      }
    }
    if (
      references?.length &&
      !cited.length &&
      PERCENT_OR_YEAR.test(`${slide.title}\n${slide.body}`)
    )
      add(index, slide.id, "Slaydda faiz və ya il var, mənbə bağlanmayıb.");
  });
  const ending = talk.at(-1);
  if (
    ending &&
    talk.length >= 4 &&
    !CLOSING.test(`${ending.slide.title}\n${ending.slide.body}`)
  )
    add(
      ending.index,
      ending.slide.id,
      "Son slayd yekun, müzakirə və ya təşəkkür kimi bağlanmır.",
    );
  if (
    brief?.purpose === "seminar" &&
    talk.length >= 4 &&
    questionCount(slides) === 0 &&
    ending
  )
    add(
      ending.index,
      ending.slide.id,
      "Seminarda müzakirə sualı görünmür. Ən azı bir sual yaz.",
    );
  if (
    (brief?.purpose === "defense" || brief?.purpose === "coursework") &&
    slides[0]
  ) {
    const missing = [
      brief.institution.trim() ? "" : "müəssisə",
      brief.teacher.trim() ? "" : "müəllim",
    ].filter(Boolean);
    if (missing.length)
      add(
        0,
        slides[0].id,
        `Bu növ üçün ${missing.join(" və ")} sahəsi boşdur. Birinci addımda doldur; üz qabığında görünür.`,
      );
  }
  return issues;
}

/** An empty skeleton. It does not invent facts, names, or sources. */
export function templateProject(input: {
  topic: string;
  subject: string;
  author: string;
  brief: AcademicBrief;
  theme: Theme;
}): Project {
  const topic = input.topic.trim();
  if (!topic) throw new Error("Əvvəlcə təqdimatın mövzusunu yaz.");
  return {
    id: uid(),
    topic,
    subject: input.subject,
    author: input.author,
    theme: input.theme,
    design: undefined,
    slides: createManualDeck(topic, input.brief),
    references: [],
    material: "",
    updatedAt: new Date().toISOString(),
    brief: input.brief,
  };
}
