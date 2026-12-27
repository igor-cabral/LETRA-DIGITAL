import { can } from "../shared/roles.js";
import { catalog, editing, session } from "../state.js";
import { shell } from "../ui.js";
import { brDate, esc } from "../util.js";
import { ic } from "../icons.js";

const ministryRow = ministry =>
  `<div class="item"><div class="item-main"><div class="item-title">${esc(ministry.name)}</div><div class="muted">Login: <b>${esc(ministry.login)}</b></div></div><div class="row"><button data-action="reset-pass" data-id="${ministry.id}">${ic("key")}Nova senha</button><button class="danger" data-action="delete-min" data-id="${ministry.id}">${ic("trash")}Excluir</button></div></div>`;

const hasNovena = mass => (mass.sections || []).some(section => section.source === "novena");

const massRow = mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)} — ${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "Sem ministério atribuído")}</div></div><div class="row"><button data-action="edit-mass" data-id="${mass.id}">${ic("edit")}Letras e partes</button>${can(session.me.role, "addNovena") ? `<button data-action="add-novena" data-id="${mass.id}" ${hasNovena(mass) ? "disabled" : ""}>Adicionar Novena - Missas Quarta-feira</button>` : ""}<button data-action="edit-missa" data-id="${mass.id}">${ic("edit")}Dados</button><button class="danger" data-action="delete-mass" data-id="${mass.id}">${ic("trash")}Excluir</button></div></div>`;

function massForm() {
  const editingNow = Boolean(editing.massFormId);
  const mass = catalog.masses.find(m => m.id === editing.massFormId) || { title: "", date: "", time: "", ministry_id: "" };
  const options = catalog.ministries.map(m => `<option value="${m.id}" ${m.id === mass.ministry_id ? "selected" : ""}>${esc(m.name)}</option>`).join("");
  const templates = catalog.templates.filter(template => template.kind === "celebration");
  const templateField = editingNow || !templates.length ? "" :
    `<div class="field"><label>Modelo da celebração</label><select name="templateId"><option value="">Missa (partes padrão)</option>${templates.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div>`;
  return `<section class="card"><h2>${editingNow ? "Editar missa" : "Criar celebração"}</h2><form id="mass-form" class="stack"><div class="field"><label>Identificação</label><input name="title" required value="${esc(mass.title)}" placeholder="Ex.: Missa do 3º Domingo"></div><div class="grid"><div class="field"><label>Data</label><input name="date" type="date" required value="${esc(mass.date)}"></div><div class="field"><label>Horário</label><input name="time" type="time" required value="${esc(mass.time)}"></div></div>${templateField}<div class="field"><label>Ministério responsável</label><select name="ministryId"><option value="">Sem atribuição</option>${options}</select></div><div class="row"><button class="primary">${editingNow ? "Salvar missa" : "Criar celebração"}</button>${editingNow ? `<button type="button" data-action="cancel-missa">Cancelar</button>` : ""}</div><div class="muted">A celebração é excluída sozinha 1 dia depois do horário.</div></form><div class="stack" style="margin-top:18px">${catalog.masses.map(massRow).join("") || `<div class="empty">Nenhuma celebração cadastrada.</div>`}</div></section>`;
}

const ministriesCard = () =>
  `<section class="card"><h2>Cadastrar ministério</h2><form id="min-form" class="stack"><div class="field"><label>Nome do ministério</label><input name="name" required placeholder="Ex.: Ministério São José"></div><button class="primary">Cadastrar e gerar acesso</button></form><div class="stack" style="margin-top:18px">${catalog.ministries.map(ministryRow).join("") || `<div class="empty">Nenhum ministério cadastrado.</div>`}</div></section>`;

/** Ministérios e celebrações: usado pela Coordenação e pela aba "Celebrações" da Admin. */
export const celebrationsPanel = () => `<div class="grid">${ministriesCard()}${massForm()}</div>`;

export function coordinationView() {
  shell("Coordenação", `<div class="page-head"><div><h1>Painel da coordenação</h1><div class="muted">Gerencie ministérios e celebrações.</div></div><span class="pill">Coordenação</span></div>${celebrationsPanel()}`);
}
