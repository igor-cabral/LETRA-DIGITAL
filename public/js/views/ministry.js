import { catalog } from "../state.js";
import { shell } from "../ui.js";
import { brDate, esc } from "../util.js";
import { ic } from "../icons.js";

const massRow = mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)}</div><div>${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "")}</div></div><button class="primary" data-action="edit-mass" data-id="${mass.id}">${ic("edit")}Editar slides</button></div>`;

export function ministryView() {
  shell("Ministério", `<div class="page-head"><div><h1>Minhas missas</h1><div class="muted">Celebrações atribuídas ao seu ministério.</div></div><span class="pill">Ministério</span></div>${catalog.masses.map(massRow).join("") || `<div class="empty">Nenhuma missa atribuída ainda.</div>`}`);
}
