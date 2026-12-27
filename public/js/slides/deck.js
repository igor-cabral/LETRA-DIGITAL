// Monta a lista de slides de uma celebração: capa, aviso de imagem, partes, avisos, novena e canto final.

import { DEFAULT_FORMAT, cleanPageFormat, resolveFormat, styleVars } from "../shared/format.js";
import { defaultNovena } from "../shared/novena.js";
import { kindOf, textHash } from "../shared/sections.js";
import { chunk, lyricPages, wrap } from "./text.js";

const SHOW_IMAGE_NOTICE = true; // slide sobre registro de imagens, logo após a capa
const WEDNESDAY = 3;

const PRAYER_FONT = '54px "LD Inter"';
const PRAYER_WIDTH = 1140;
const PRAYER_LINES_PER_SLIDE = 6;

const NOTICE_FONT = '52px "LD Carlito"';
const NOTICE_WIDTH = 830;

/** Oração em páginas: frases inteiras por slide, indicando quem fala ("Dirigente:" / "Todos:"). */
function prayerPages(text, firstSpeaker = "") {
  const pages = [];
  let speaker = firstSpeaker;
  const add = lines => pages.push({ speaker, lines });

  for (const paragraph of String(text || "").replace(/\r/g, "").split("\n").filter(line => line.trim())) {
    const who = paragraph.match(/^(Dirigente|Todos):/);
    if (who) speaker = who[1];
    else if (/^Oração/.test(paragraph)) speaker = "";

    let current = "";
    for (const sentence of paragraph.match(/[^.!?]+[.!?]*\s*/g) || []) {
      if (current && wrap(current + sentence, PRAYER_FONT, PRAYER_WIDTH).length > PRAYER_LINES_PER_SLIDE) {
        add(wrap(current, PRAYER_FONT, PRAYER_WIDTH));
        current = sentence;
      } else {
        current += sentence;
      }
    }
    chunk(wrap(current, PRAYER_FONT, PRAYER_WIDTH), PRAYER_LINES_PER_SLIDE).forEach(add);
  }
  return pages;
}

/**
 * Slides de uma parte. Se a Admin montou os slides à mão e o texto não mudou depois, vale o que ela montou;
 * senão a divisão é automática. `manual` diz qual dos dois casos é.
 */
export function sectionPages(section) {
  const kind = kindOf(section);
  if (section.pages?.length && section.pagesHash === textHash(section.text)) {
    const pages = section.pages
      .map(page => ({ speaker: page.speaker || "", lines: page.lines.filter(line => line.trim()).map(t => ({ t })), format: cleanPageFormat(page.format) }))
      .filter(page => page.lines.length);
    return { manual: true, pages };
  }
  const pages = kind === "fill"
    ? lyricPages(section.text).map(lines => ({ speaker: "", lines }))
    : prayerPages(section.text, kind === "response" ? "Todos" : "");
  return { manual: false, pages };
}

/** Um aviso vira 1 slide; se o texto for muito longo, é dividido em mais. */
export function noticeSlides(notice) {
  const lines = String(notice.body || "").replace(/\r/g, "").split("\n")
    .flatMap(line => (line.trim() ? wrap(line, NOTICE_FONT, NOTICE_WIDTH).map(x => x.t) : [""]));
  const pages = lines.length > 9 ? chunk(lines, 7).map(page => page.join(" ")) : [String(notice.body || "")];
  return pages.map(body => ({
    type: "aviso", label: "Avisos", kicker: notice.title, title: notice.subtitle, body, color: notice.color, icon: notice.icon
  }));
}

/**
 * Cada slide tem uma `key` estável (id da parte + página), que permite manter o mesmo slide na tela
 * quando o conteúdo é atualizado no meio da missa.
 * `config` traz a formatação padrão e a Novena (veja GET /config); sem ela valem os padrões originais.
 */
export function buildDeck(mass, notices, config = {}) {
  const deck = [];
  const sections = mass.sections || [];
  const format = resolveFormat(config.format || DEFAULT_FORMAT, mass.format);
  const add = (slide, key) => deck.push({ ...slide, key });
  const blank = key => {
    if (deck.length && deck[deck.length - 1].type !== "branco") add({ type: "branco", label: "" }, key);
  };

  /** Slides de uma parte de canto, oração ou resposta, já com a formatação resolvida. */
  const addSection = (section, number) => {
    const kind = kindOf(section);
    const group = kind === "fill" ? "song" : "prayer";
    const { pages } = sectionPages(section);
    pages.forEach((page, n) => {
      const title = kind === "fill"
        ? `${number} – ${/^entrada$/i.test(section.name.trim()) ? "Canto de Entrada" : section.name}`
        : page.speaker ? `${section.name} · ${page.speaker}` : section.heading || section.name;
      const style = styleVars({ ...format.title, ...page.format?.title }, { ...format[group], ...page.format?.body }, group);
      add({
        type: kind === "fill" ? "canto" : "novena", label: section.name, title, speaker: page.speaker, lines: page.lines,
        ...(style ? { style } : {})
      }, `${section.id}-${n}`);
    });
    if (pages.length) blank(`b-${section.id}`);
  };

  add({ type: "capa", label: "Abertura" }, "capa");
  if (SHOW_IMAGE_NOTICE) {
    add({ type: "imagem", label: "Aviso de imagem" }, "imagem");
    blank("b-imagem");
  }

  // Avisos e orações marcadas para depois deles (a Novena, às quartas): sempre antes do canto final.
  const afterNotices = sections.filter(section => section.placement === "after-notices");
  const hasNovena = sections.some(section => section.source === "novena");
  let extrasAdded = false;
  const addExtras = () => {
    if (extrasAdded) return;
    extrasAdded = true;
    if (notices.length) {
      add({ type: "capa", label: "Avisos" }, "avisos");
      notices.forEach(notice => noticeSlides(notice).forEach((slide, page) => add(slide, `aviso-${notice.id}-${page}`)));
      blank("b-avisos");
    }
    afterNotices.forEach(section => addSection(section));
    if (!hasNovena && new Date(`${mass.date}T12:00:00`).getDay() === WEDNESDAY) {
      (config.novena || defaultNovena()).forEach(section => addSection(section));
    }
  };

  let number = 0;
  sections.forEach(section => {
    if (section.placement === "after-notices") return;
    number += 1;
    if (/canto final/i.test(section.name)) addExtras();
    addSection(section, number);
  });
  addExtras();
  blank("fim");
  return deck;
}
