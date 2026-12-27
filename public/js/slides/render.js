// Desenho dos slides (1280×720, como no "Padrão Geral NSF - 2026") e ajuste ao tamanho da tela.

import { NOTICE_COLORS } from "../shared/rules.js";
import { esc } from "../util.js";
import { AVISO_ICONES, AVISO_IMAGEM } from "./content.js";

const LOGO = "/img/logo-branca.png";
const SLIDE_WIDTH = 1280;

const speakerLabel = line => esc(line.t).replace(/^(Dirigente:|Todos:)/, "<b>$1</b>");
const textLines = lines => lines.map(line => `<div>${speakerLabel(line)}</div>`).join("");

function noticeBody(slide) {
  const color = NOTICE_COLORS.includes(slide.color) ? slide.color : NOTICE_COLORS[4];
  const icon = String(slide.icon || "").startsWith("data:image/")
    ? slide.icon
    : `/img/icons/${AVISO_ICONES[slide.icon] ? slide.icon : "alerta"}.png`;
  return `<div class="a-circulo" style="background:${color}"></div><img class="a-icone" src="${esc(icon)}" alt="">
      <div class="a-coluna">${slide.kicker ? `<div class="a-chamada" style="color:${color}">${esc(slide.kicker)}</div>` : ""}${slide.title ? `<div class="a-titulo">${esc(slide.title)}</div>` : ""}<div class="a-texto">${esc(slide.body)}</div></div>`;
}

const BODIES = {
  capa: () => `<img class="s-capa" src="${LOGO}" alt="Paróquia Nossa Senhora de Fátima">`,
  canto: s => `<div class="t-titulo">${esc(s.title)}</div><div class="t-regua"></div><div class="t-letra">${textLines(s.lines)}</div>`,
  novena: s => `<div class="t-titulo">${esc(s.title)}</div><div class="t-regua"></div><div class="t-novena">${textLines(s.lines)}</div>`,
  imagem: () => `<div class="i-titulo">AVISO</div><div class="i-moldura"></div><div class="i-texto">${AVISO_IMAGEM}</div>`,
  aviso: noticeBody
};

/** HTML de um slide. `descanso` é a tela escurecida (só a logo); `branco` é o slide vazio. */
export function slideHTML(slide) {
  if (!slide) return "";
  if (slide.type === "descanso") {
    return `<div class="slide tipo-descanso"><img class="s-capa" src="${LOGO}" alt="Paróquia Nossa Senhora de Fátima"></div>`;
  }
  const body = BODIES[slide.type]?.(slide) ?? "";
  const style = slide.style ? ` style="${esc(slide.style)}"` : "";
  return `<div class="slide tipo-${slide.type}"${style}><img class="s-pascom" src="/img/pascom.png" alt="PASCOM"><img class="s-canto" src="${LOGO}" alt="">${body}</div>`;
}

export const slideBox = slide => `<div class="sbox">${slideHTML(slide)}</div>`;

// ── ajuste de tamanho ─────────────────────────────────────────────────────────

const NOTICE_COLUMN_MAX_HEIGHT = 500;
const MIN_NOTICE_SCALE = 0.45;
const MIN_FONT_SIZE = 24;

// [seletor, largura máxima, altura máxima (opcional)]
const TEXT_BOXES = [[".t-titulo", 1200], [".t-letra", 1149, 440], [".t-novena", 1149, 440], [".i-texto", 1128, 560]];

const childrenHeight = element =>
  [...element.children].reduce((sum, child) => sum + child.offsetHeight + parseFloat(getComputedStyle(child).marginBottom), 0);

function shrinkNotice(slide) {
  const column = slide.querySelector(".a-coluna");
  if (!column) return;
  let scale = 1;
  column.style.setProperty("--k", scale);
  while (scale > MIN_NOTICE_SCALE && [...column.children].reduce((sum, child) => sum + child.offsetHeight, 0) > NOTICE_COLUMN_MAX_HEIGHT) {
    scale -= 0.05;
    column.style.setProperty("--k", scale);
  }
}

function shrinkText(slide, [selector, maxWidth, maxHeight]) {
  const element = slide.querySelector(selector);
  if (!element) return;
  let size = parseFloat(getComputedStyle(element).fontSize);
  const overflows = maxHeight
    ? () => childrenHeight(element) > maxHeight || [...element.querySelectorAll("div,p")].some(line => line.scrollWidth > maxWidth + 1)
    : () => element.scrollWidth > maxWidth;
  while (size > MIN_FONT_SIZE && overflows()) {
    size -= 2;
    element.style.fontSize = `${size}px`;
  }
}

/** Escala cada slide para o espaço disponível e encolhe os textos que não couberem. */
export function fitSlides(root = document) {
  root.querySelectorAll(".sbox>.slide").forEach(slide => {
    slide.style.transform = `scale(${slide.parentElement.clientWidth / SLIDE_WIDTH})`;
    shrinkNotice(slide);
    TEXT_BOXES.forEach(box => shrinkText(slide, box));
  });
}
