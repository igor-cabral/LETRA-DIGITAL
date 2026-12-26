import { updatePreview } from "../editor.js";
import { catalog, editing } from "../state.js";
import { shell } from "../ui.js";
import { brDate, controlAvailable, esc } from "../util.js";
import { ic } from "../icons.js";

function sectionEditor(section, index) {
  const last = editing.sections.length - 1;
  return `<div class="section-editor" data-section="${index}"><div class="section-top"><input aria-label="Nome da parte" data-field="name" value="${esc(section.name)}"><button title="Mover para cima" data-action="move-up" data-index="${index}" ${index === 0 ? "disabled" : ""}>${ic("up")}</button><button title="Mover para baixo" data-action="move-down" data-index="${index}" ${index === last ? "disabled" : ""}>${ic("down")}</button><button class="danger" title="Remover parte" data-action="remove-section" data-index="${index}">${ic("trash")}</button></div><textarea data-field="text" placeholder="Cole aqui a letra. Uma linha em branco inicia um novo bloco de texto.">${esc(section.text)}</textarea></div>`;
}

function massEditor(mass) {
  const canControl = controlAvailable(mass);
  shell("Editor", `<div class="page-head"><div><button data-action="back">${ic("back")}Minhas missas</button><h1 style="margin-top:12px">${esc(mass.title)}</h1><div class="muted">${brDate(mass.date)} • ${esc(mass.time)}</div></div><button class="blue" data-action="open-control" data-id="${mass.id}" id="open-control" ${canControl ? "" : "disabled"}>${ic("play")}Abrir controle da missa</button></div>
    ${canControl ? "" : `<div class="card"><span class="pill orange">Controle ainda indisponível</span><p class="muted">O controle será liberado cinco minutos antes do horário programado.</p></div>`}
    <div class="editor-layout"><section><div class="row" style="justify-content:space-between;margin-bottom:12px"><div><b>Partes da celebração</b><div class="muted">Adicione, remova e reorganize livremente.</div></div><button data-action="add-section">${ic("plus")}Adicionar parte</button></div><div id="sections">${editing.sections.map(sectionEditor).join("")}</div><button class="primary" data-action="save-sections">Salvar agora</button> <span class="muted" id="save-status">As alterações são salvas automaticamente.</span></section><aside><div class="page-head"><b>Prévia da apresentação</b><span class="pill" id="slide-count"></span></div><div class="preview-list" id="preview-list"></div></aside></div>`);
  updatePreview();
}

const massRow = mass =>
  `<div class="item"><div class="item-main"><div class="item-title">${brDate(mass.date)} • ${esc(mass.time)}</div><div>${esc(mass.title)}</div><div class="muted">${esc(mass.ministry_name || "")}</div></div><button class="primary" data-action="edit-mass" data-id="${mass.id}">${ic("edit")}Editar slides</button></div>`;

export function ministryView() {
  if (editing.massId) {
    const mass = catalog.masses.find(m => m.id === editing.massId);
    if (mass) return massEditor(mass);
    editing.massId = null; // a missa foi excluída enquanto o editor estava aberto
  }
  shell("Ministério", `<div class="page-head"><div><h1>Minhas missas</h1><div class="muted">Celebrações atribuídas ao seu ministério.</div></div><span class="pill">Ministério</span></div>${catalog.masses.map(massRow).join("") || `<div class="empty">Nenhuma missa atribuída ainda.</div>`}`);
}
