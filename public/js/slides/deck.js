// Monta a lista de slides de uma missa: capa, aviso de imagem, partes, avisos, novena (quartas) e canto final.

import { NOVENA } from "./content.js";
import { chunk, lyricPages, wrap } from "./text.js";

const SHOW_IMAGE_NOTICE = true; // slide sobre registro de imagens, logo após a capa
const WEDNESDAY = 3;

const NOVENA_FONT = '54px "LD Inter"';
const NOVENA_WIDTH = 1140;
const NOVENA_LINES_PER_SLIDE = 6;

const NOTICE_FONT = '52px "LD Carlito"';
const NOTICE_WIDTH = 830;

/** Novena em slides: frases inteiras por slide, indicando quem fala. */
function novenaSlides() {
  const slides = [];
  let speaker = "";
  const add = lines => slides.push({ type: "novena", label: "Novena", speaker, lines });

  for (const paragraph of NOVENA.split("\n").filter(line => line.trim()).slice(1)) { // a 1ª linha é o título
    const who = paragraph.match(/^(Dirigente|Todos):/);
    if (who) speaker = who[1];
    else if (/^Oração/.test(paragraph)) speaker = "";

    let current = "";
    for (const sentence of paragraph.match(/[^.!?]+[.!?]*\s*/g) || []) {
      if (current && wrap(current + sentence, NOVENA_FONT, NOVENA_WIDTH).length > NOVENA_LINES_PER_SLIDE) {
        add(wrap(current, NOVENA_FONT, NOVENA_WIDTH));
        current = sentence;
      } else {
        current += sentence;
      }
    }
    chunk(wrap(current, NOVENA_FONT, NOVENA_WIDTH), NOVENA_LINES_PER_SLIDE).forEach(add);
  }
  return slides;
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
 */
export function buildDeck(mass, notices) {
  const deck = [];
  const add = (slide, key) => deck.push({ ...slide, key });
  const blank = key => {
    if (deck.length && deck[deck.length - 1].type !== "branco") add({ type: "branco", label: "" }, key);
  };

  add({ type: "capa", label: "Abertura" }, "capa");
  if (SHOW_IMAGE_NOTICE) {
    add({ type: "imagem", label: "Aviso de imagem" }, "imagem");
    blank("b-imagem");
  }

  // Avisos e, às quartas, a novena: sempre antes do canto final.
  let extrasAdded = false;
  const addExtras = () => {
    if (extrasAdded) return;
    extrasAdded = true;
    if (notices.length) {
      add({ type: "capa", label: "Avisos" }, "avisos");
      notices.forEach(notice => noticeSlides(notice).forEach((slide, page) => add(slide, `aviso-${notice.id}-${page}`)));
      blank("b-avisos");
    }
    if (new Date(`${mass.date}T12:00:00`).getDay() === WEDNESDAY) {
      novenaSlides().forEach((slide, page) => add(slide, `novena-${page}`));
      blank("b-novena");
    }
  };

  (mass.sections || []).forEach((section, index) => {
    if (/canto final/i.test(section.name)) addExtras();
    const pages = lyricPages(section.text);
    const title = `${index + 1} – ${/^entrada$/i.test(section.name.trim()) ? "Canto de Entrada" : section.name}`;
    pages.forEach((lines, page) => add({ type: "canto", label: section.name, title, lines }, `${section.id}-${page}`));
    if (pages.length) blank(`b-${section.id}`);
  });
  addExtras();
  blank("fim");
  return deck;
}
