// Estrutura comum das telas: cabeçalho com a marca, rodapé com a assinatura e avisos rápidos.

import { session } from "./state.js";
import { $, esc } from "./util.js";

export const app = $("#app");
export const stage = $("#stage");
export const liveFrame = $("#live-frame");
export const hud = $("#hud");

let toastTimer;

export function toast(message) {
  let element = $(".toast");
  if (!element) {
    element = document.createElement("div");
    element.className = "toast";
    document.body.append(element);
  }
  element.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.remove(), 3000);
}

/** LetraDigital e a paróquia lado a lado (no projetor, só a LetraDigital). */
export function brand() {
  const letraDigital = `<span class="brand-ld"><img class="brand-mark" src="/img/ld-mark.svg" alt=""><span class="brand-name"><b>Letra</b><i>Digital</i></span></span>`;
  if (session.me?.role === "projector") return `<div class="brand">${letraDigital}</div>`;
  return `<div class="brand">${letraDigital}<span class="brand-sep"></span><img class="brand-paroquia" src="/img/paroquia-colorida.png" alt="Paróquia Nossa Senhora de Fátima"></div>`;
}

export const credit = () =>
  `<footer class="credit"><span>Desenvolvido por</span><img src="/img/igor-cabral.png" alt="Igor Cabral — design &amp; web"></footer>`;

/** A animação de entrada só toca quando a tela muda, nunca quando a mesma tela se atualiza. */
export function setView(name) {
  app.classList.toggle("entering", app.dataset.view !== name);
  app.dataset.view = name;
}

/** Tela padrão: cabeçalho, conteúdo, rodapé. */
export function shell(title, content, extra = "") {
  setView(title);
  app.innerHTML = `<header>${brand()}<div class="hdr-right"><span class="who hide-mobile">${esc(title)}</span><button data-action="logout">Sair</button></div></header><main class="page-in">${content}</main>${extra}${credit()}`;
}
