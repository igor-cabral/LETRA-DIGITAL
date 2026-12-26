import { catalog, live } from "../state.js";
import { brDate, esc } from "../util.js";
import { ic } from "../icons.js";

/** Lista de missas com um botão de ação em cada uma (usada pelo projetor e pelo som). */
export const massList = (action, label) => catalog.masses.map(mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)}${mass.id === live.screenMass ? ` <span class="pill green">No projetor</span>` : ""}</div><div>${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "Sem ministério")}</div></div><button class="primary" data-action="${action}" data-id="${mass.id}">${ic("play")}${label}</button></div>`
).join("") || `<div class="empty">Nenhuma missa cadastrada.</div>`;
