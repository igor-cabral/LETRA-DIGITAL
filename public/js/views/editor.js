// Editor de partes e letras de uma celebração (Ministério, Som, Coordenação e Admin) com prévia ao vivo.
// A Admin também vê: tipo de cada parte, montagem de slides e formatação própria da celebração.

import { updatePreview } from "../editor.js";
import { can } from "../shared/roles.js";
import { KINDS, KIND_NAMES, isLocked, textHash } from "../shared/sections.js";
import { sectionPages } from "../slides/deck.js";
import { catalog, editing, session } from "../state.js";
import { shell } from "../ui.js";
import { brDate, controlAvailable, esc } from "../util.js";
import { ic } from "../icons.js";
import { afterFormatRender, formatForm } from "./format.js";

const restricted = () => ["ministry", "sound"].includes(session.me.role);
const isAdmin = () => session.me.role === "admin";

function sectionEditor(section, index) {
  const last = editing.sections.length - 1;
  const locked = restricted() && isLocked(section);
  const lock = locked ? "readonly" : "";
  const kind = isAdmin()
    ? `<select data-field="kind" aria-label="Tipo da parte">${KINDS.map(k => `<option value="${k}" ${k === (section.kind || "fill") ? "selected" : ""}>${KIND_NAMES[k]}</option>`).join("")}</select>`
    : section.kind && section.kind !== "fill" ? `<span class="pill">${KIND_NAMES[section.kind]}</span>` : "";
  const controls = locked ? `<span class="pill orange">Parte fixa</span>`
    : `<button title="Mover para cima" data-action="move-up" data-index="${index}" ${index === 0 ? "disabled" : ""}>${ic("up")}</button><button title="Mover para baixo" data-action="move-down" data-index="${index}" ${index === last ? "disabled" : ""}>${ic("down")}</button>${isAdmin() ? `<button title="Montar slides" data-action="slides-open" data-index="${index}">Slides</button>` : ""}<button class="danger" title="Remover parte" data-action="remove-section" data-index="${index}">${ic("trash")}</button>`;
  return `<div class="section-editor" data-section="${index}"><div class="section-top"><input aria-label="Nome da parte" data-field="name" value="${esc(section.name)}" ${lock}>${kind}${controls}</div><textarea data-field="text" ${lock} placeholder="Cole aqui a letra. Uma linha em branco inicia um novo bloco de texto.">${esc(section.text)}</textarea></div>`;
}

// ── montagem de slides (Admin) ────────────────────────────────────────────────

function pageEditor(page, index, total) {
  const f = page.format || {};
  const title = f.title || {};
  const body = f.body || {};
  return `<div class="section-editor" data-page="${index}"><div class="section-top"><b>Slide ${index + 1}</b><button data-action="page-up" data-index="${index}" ${index === 0 ? "disabled" : ""}>${ic("up")}</button><button data-action="page-down" data-index="${index}" ${index === total - 1 ? "disabled" : ""}>${ic("down")}</button><button data-action="page-split" data-index="${index}">Dividir na linha do cursor</button><button data-action="page-merge" data-index="${index}" ${index === total - 1 ? "disabled" : ""}>Juntar com o próximo</button><button class="danger" data-action="page-delete" data-index="${index}">${ic("trash")}</button></div><textarea data-page-text rows="4">${esc(page.lines.join("\n"))}</textarea><div class="row muted" style="margin-top:8px">Só este slide: <label>título <input type="number" data-pf="title.size" min="24" max="90" value="${title.size ?? ""}" placeholder="auto" style="width:72px"></label><label>texto <input type="number" data-pf="body.size" min="24" max="120" value="${body.size ?? ""}" placeholder="auto" style="width:72px"></label><label>cor do texto <input type="color" data-pf="body.color" value="${body.color || "#ffffff"}"></label></div></div>`;
}

function slideEditor() {
  const section = editing.sections.find(s => s.id === editing.slideSection);
  if (!section) return "";
  const stale = section.pages?.length && section.pagesHash !== textHash(section.text);
  return `<div class="card"><h3>Slides de “${esc(section.name)}”</h3>${stale ? `<div class="pill orange">O texto mudou depois da montagem: os slides voltaram ao automático.</div>` : ""}<div class="muted">Cada caixa é um slide. Dividir e juntar reorganizam as linhas; as alterações só valem nesta celebração.</div><div id="pages">${editing.pages.map((p, i) => pageEditor(p, i, editing.pages.length)).join("")}</div><div class="row"><button class="primary" data-action="pages-apply">Aplicar slides</button><button data-action="pages-auto">Voltar ao automático</button><button data-action="pages-close">Fechar</button></div></div>`;
}

/** Abre a montagem de slides de uma parte, partindo do que está na tela hoje. */
export function pagesFromSection(section) {
  return sectionPages(section).pages.map(page => ({
    speaker: page.speaker, lines: page.lines.map(line => line.t), ...(page.format && Object.keys(page.format).length ? { format: page.format } : {})
  }));
}

// ── tela ──────────────────────────────────────────────────────────────────────

function massFormatCard(mass) {
  return `<section class="card"><h3>Formatação desta celebração</h3><div class="muted">Não altera o padrão geral.</div>${formatForm({ id: "mass-format-form", override: mass.format || {}, buttons: `<button class="primary">Salvar formatação</button><button type="button" data-action="mass-format-reset">Usar o padrão geral</button>` })}</section>`;
}

export function editorView() {
  const mass = catalog.masses.find(m => m.id === editing.massId);
  const { role } = session.me;
  const canControl = role === "ministry" ? controlAvailable(mass) : true;
  const novena = can(role, "addNovena")
    ? `<button data-action="add-novena" data-id="${mass.id}" ${editing.sections.some(s => s.source === "novena") ? "disabled" : ""}>Adicionar Novena - Missas Quarta-feira</button>` : "";
  shell("Editor", `<div class="page-head"><div><button data-action="back">${ic("back")}Voltar</button><h1 style="margin-top:12px">${esc(mass.title)}</h1><div class="muted">${brDate(mass.date)} • ${esc(mass.time)}</div></div><div class="row">${novena}<button class="blue" data-action="open-control" data-id="${mass.id}" id="open-control" ${canControl ? "" : "disabled"}>${ic("play")}Abrir controle da missa</button></div></div>
    ${canControl ? "" : `<div class="card"><span class="pill orange">Controle ainda indisponível</span><p class="muted">O controle será liberado cinco minutos antes do horário programado.</p></div>`}
    <div class="editor-layout"><section><div class="row" style="justify-content:space-between;margin-bottom:12px"><div><b>Partes da celebração</b><div class="muted">${restricted() ? "As partes fixas não podem ser alteradas." : "Adicione, remova e reorganize livremente."}</div></div><button data-action="add-section">${ic("plus")}Adicionar parte</button></div><div id="sections">${editing.sections.map(sectionEditor).join("")}</div><button class="primary" data-action="save-sections">Salvar agora</button> <span class="muted" id="save-status">As alterações são salvas automaticamente.</span>${isAdmin() ? `<div style="margin-top:16px">${slideEditor()}${massFormatCard(mass)}</div>` : ""}</section><aside><div class="page-head"><b>Prévia da apresentação</b><span class="pill" id="slide-count"></span></div><div class="preview-list" id="preview-list"></div></aside></div>`);
  if (isAdmin()) afterFormatRender();
  updatePreview();
}
