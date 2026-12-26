import { catalog, editing } from "../state.js";
import { shell } from "../ui.js";
import { brDate, esc } from "../util.js";
import { ic } from "../icons.js";
import { afterNoticesRender, noticesPanel } from "./notices.js";

const ministryRow = ministry =>
  `<div class="item"><div class="item-main"><div class="item-title">${esc(ministry.name)}</div><div class="muted">Login: <b>${esc(ministry.login)}</b></div></div><div class="row"><button data-action="reset-pass" data-id="${ministry.id}">${ic("key")}Nova senha</button><button class="danger" data-action="delete-min" data-id="${ministry.id}">${ic("trash")}Excluir</button></div></div>`;

const massRow = mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)} — ${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "Sem ministério atribuído")}</div></div><div class="row"><button data-action="edit-missa" data-id="${mass.id}">${ic("edit")}Editar</button><button class="danger" data-action="delete-mass" data-id="${mass.id}">${ic("trash")}Excluir</button></div></div>`;

function massForm() {
  const editingNow = Boolean(editing.massFormId);
  const mass = catalog.masses.find(m => m.id === editing.massFormId) || { title: "", date: "", time: "", ministry_id: "" };
  const options = catalog.ministries.map(m => `<option value="${m.id}" ${m.id === mass.ministry_id ? "selected" : ""}>${esc(m.name)}</option>`).join("");
  return `<section class="card"><h2>${editingNow ? "Editar missa" : "Criar missa"}</h2><form id="mass-form" class="stack"><div class="field"><label>Identificação</label><input name="title" required value="${esc(mass.title)}" placeholder="Ex.: Missa do 3º Domingo"></div><div class="grid"><div class="field"><label>Data</label><input name="date" type="date" required value="${esc(mass.date)}"></div><div class="field"><label>Horário</label><input name="time" type="time" required value="${esc(mass.time)}"></div></div><div class="field"><label>Ministério responsável</label><select name="ministryId"><option value="">Sem atribuição</option>${options}</select></div><div class="row"><button class="primary">${editingNow ? "Salvar missa" : "Criar missa"}</button>${editingNow ? `<button type="button" data-action="cancel-missa">Cancelar</button>` : ""}</div><div class="muted">A missa é excluída sozinha 1 dia depois do horário.</div></form><div class="stack" style="margin-top:18px">${catalog.masses.map(massRow).join("") || `<div class="empty">Nenhuma missa cadastrada.</div>`}</div></section>`;
}

const ministriesCard = () =>
  `<section class="card"><h2>Cadastrar ministério</h2><form id="min-form" class="stack"><div class="field"><label>Nome do ministério</label><input name="name" required placeholder="Ex.: Ministério São José"></div><button class="primary">Cadastrar e gerar acesso</button></form><div class="stack" style="margin-top:18px">${catalog.ministries.map(ministryRow).join("") || `<div class="empty">Nenhum ministério cadastrado.</div>`}</div></section>`;

export function coordinationView() {
  shell("Coordenação", `<div class="page-head"><div><h1>Painel da coordenação</h1><div class="muted">Gerencie ministérios, celebrações e avisos.</div></div><span class="pill">Coordenação</span></div>
  <div class="grid">${ministriesCard()}${massForm()}</div>
  ${noticesPanel()}`);
  afterNoticesRender();
}
