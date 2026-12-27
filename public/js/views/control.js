// Controle da celebração (celular do ministério e tela do som).

import { fitSlides, slideBox } from "../slides/render.js";
import { live, session } from "../state.js";
import { app, brand, credit, setView } from "../ui.js";
import { esc } from "../util.js";
import { ic } from "../icons.js";

/** Partes da missa, cada uma com o índice do primeiro slide. */
function parts() {
  const list = [];
  live.deck.forEach((slide, index) => {
    if (slide.label && list[list.length - 1]?.label !== slide.label) list.push({ label: slide.label, index });
  });
  return list;
}

const sideSlide = (label, slide) =>
  `<div><small>${label}${slide?.type === "branco" ? " (slide vazio)" : ""}</small>${slide ? slideBox(slide) : `<div class="sbox"></div>`}</div>`;

function projectorBar() {
  const onProjector = live.screenMass === live.massId;
  return `<div class="row" style="justify-content:space-between;margin:8px 0"><span class="pill ${onProjector ? "green" : "orange"}">${onProjector ? "No projetor" : "Fora do projetor"}</span>${onProjector ? `<button data-action="screen-off">Encerrar projeção</button>` : `<button data-action="sound-open" data-id="${live.massId}">Mostrar no projetor</button>`}</div>`;
}

export function renderControl() {
  setView("controle");
  const sound = session.me.role === "sound";
  const list = parts();
  const at = list.filter(part => part.index <= live.index).length - 1;
  const previous = list[live.index > list[at]?.index ? at : at - 1];
  const next = list[at + 1];
  const slide = live.deck[live.index];

  app.innerHTML = `<header>${brand()}<button data-action="close-control">${ic("back")}Voltar</button></header><main class="control-wrap page-in"><div class="control-panel"><div class="row" style="justify-content:space-between"><b>Controle da celebração</b><span class="pill ${live.online ? "green" : "orange"}">${live.online ? "Conectado" : "Sem conexão"}</span></div>
  <div class="control-now"><small>SLIDE ATUAL ${live.index + 1} / ${live.deck.length}${slide?.label ? ` • ${esc(slide.label.toUpperCase())}` : ""}${live.black ? " • TELA ESCURECIDA" : ""}</small>${slideBox(live.black ? { type: "descanso" } : slide)}</div>
  ${sound ? projectorBar() : ""}
  ${sound ? `<div class="row" style="margin:8px 0"><button data-action="edit-live">${ic("edit")}Editar letras</button></div>` : ""}
  <div class="control-sides">${sideSlide("ANTERIOR", live.deck[live.index - 1])}${sideSlide("PRÓXIMO", live.deck[live.index + 1])}</div>
  <div class="control-actions"><button data-action="control-prev">${ic("back")}Anterior</button><button class="blue" data-action="control-next">Próximo${ic("next")}</button><button data-action="jump" data-index="${previous ? previous.index : 0}">${ic("prev2")}Parte anterior</button><button data-action="jump" data-index="${next ? next.index : live.deck.length - 1}">Próxima parte${ic("next2")}</button><button class="wide" data-action="black">${live.black ? `${ic("sun")}Restaurar tela` : `${ic("moon")}Escurecer tela (mostra a logo)`}</button></div>
  <div class="control-box"><small>IR DIRETO PARA</small><div class="row" style="margin-top:8px">${list.map((part, n) => `<button class="${n === at ? "blue" : ""}" data-action="jump" data-index="${part.index}">${esc(part.label)}</button>`).join("")}</div></div>
  ${sound ? `<div class="control-box"><small>TODOS OS SLIDES</small><div class="all-slides">${live.deck.map((s, i) => `<button class="${i === live.index ? "on" : ""}" data-action="jump" data-index="${i}" aria-label="Slide ${i + 1}">${slideBox(s)}</button>`).join("")}</div></div>` : ""}
  </div><p class="muted" style="text-align:center;margin-top:12px">O passador USB e o celular compartilham a mesma posição dos slides.</p></main>${credit()}`;
  fitSlides(app);
}
