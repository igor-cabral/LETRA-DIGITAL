import { can } from "../shared/roles.js";
import { catalog, live, session } from "../state.js";
import { brDate, esc } from "../util.js";
import { ic } from "../icons.js";

const hasNovena = mass => (mass.sections || []).some(section => section.source === "novena");

/** Botões extras do som: editar as letras da celebração em exibição e adicionar a Novena. */
const soundExtras = mass => [
  mass.id === live.screenMass ? `<button data-action="edit-mass" data-id="${mass.id}">${ic("edit")}Editar letras</button>` : "",
  can(session.me.role, "addNovena") ? `<button data-action="add-novena" data-id="${mass.id}" ${hasNovena(mass) ? "disabled" : ""}>Adicionar Novena - Missas Quarta-feira</button>` : ""
].join("");

/** Lista de missas com um botão de ação em cada uma (usada pelo projetor e pelo som). */
export const massList = (action, label, extras = false) => catalog.masses.map(mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)}${mass.id === live.screenMass ? ` <span class="pill green">No projetor</span>` : ""}</div><div>${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "Sem ministério")}</div></div><div class="row">${extras ? soundExtras(mass) : ""}<button class="primary" data-action="${action}" data-id="${mass.id}">${ic("play")}${label}</button></div></div>`
).join("") || `<div class="empty">Nenhuma missa cadastrada.</div>`;
