// Modelos de celebração e modelo da Novena (Admin).

import { KINDS, KIND_NAMES } from "../shared/sections.js";
import { NOVENA_ID } from "../shared/novena.js";
import { catalog, editing } from "../state.js";
import { $$, clone, esc, uid } from "../util.js";
import { ic } from "../icons.js";

export const blankTemplate = () => ({ id: null, kind: "celebration", name: "", sections: [{ id: uid(), name: "Entrada", kind: "fill", text: "" }] });

export function novenaTemplate() {
  const saved = catalog.templates.find(t => t.id === NOVENA_ID);
  return { id: NOVENA_ID, kind: "novena", name: "Novena", custom: Boolean(saved?.custom), sections: clone(saved?.sections || catalog.config.novena) };
}

function partEditor(section, index, last, isNovena) {
  const kinds = KINDS.map(kind => `<option value="${kind}" ${kind === (section.kind || "fill") ? "selected" : ""}>${KIND_NAMES[kind]}</option>`).join("");
  const kind = isNovena ? "" : `<select data-tf="kind" aria-label="Tipo da parte">${kinds}</select>`;
  return `<div class="section-editor tpl-part" data-part="${index}"><div class="section-top"><input data-tf="name" aria-label="Nome da parte" value="${esc(section.name)}">${kind}<button type="button" data-action="tpl-up" data-index="${index}" ${index === 0 ? "disabled" : ""}>${ic("up")}</button><button type="button" data-action="tpl-down" data-index="${index}" ${index === last ? "disabled" : ""}>${ic("down")}</button><button type="button" class="danger" data-action="tpl-remove" data-index="${index}">${ic("trash")}</button></div><textarea data-tf="text" placeholder="Texto fixo (orações e respostas). Deixe vazio nas partes que o ministério preenche.">${esc(section.text)}</textarea></div>`;
}

/** Formulário do modelo aberto em `editing.template`. */
export function templateForm() {
  const tpl = editing.template;
  const isNovena = tpl.kind === "novena";
  const last = tpl.sections.length - 1;
  const hint = isNovena ? "A Novena entra depois dos avisos e antes do canto final. Use “Dirigente:” e “Todos:” no começo dos parágrafos." : "Defina a ordem das partes e quais são preenchidas pelo ministério.";
  return `<section class="card"><h2>${isNovena ? "Modelo da Novena" : tpl.id ? "Editar modelo" : "Novo modelo de celebração"}</h2><form id="template-form" class="stack">${isNovena ? "" : `<div class="field"><label>Nome do modelo</label><input name="name" data-tf="tname" required maxlength="80" value="${esc(tpl.name)}" placeholder="Ex.: Celebração da Palavra"></div>`}<div class="muted">${hint}</div><div>${tpl.sections.map((s, i) => partEditor(s, i, last, isNovena)).join("")}</div><div class="row"><button type="button" data-action="tpl-add">${ic("plus")}Adicionar parte</button><button class="primary">Salvar modelo</button>${isNovena ? (tpl.custom ? `<button type="button" data-action="tpl-reset-novena">Voltar ao texto padrão</button>` : "") : `<button type="button" data-action="tpl-cancel">Cancelar</button>`}</div></form></section>`;
}

export function readTemplateFields() {
  const form = document.querySelector("#template-form");
  if (!form || !editing.template) return;
  const name = form.querySelector('[data-tf="tname"]');
  if (name) editing.template.name = name.value;
  editing.template.sections = $$(".tpl-part").map(card => {
    const old = editing.template.sections[Number(card.dataset.part)];
    const kind = card.querySelector('[data-tf="kind"]');
    return { ...old, name: card.querySelector('[data-tf="name"]').value, text: card.querySelector('[data-tf="text"]').value, ...(kind ? { kind: kind.value } : {}) };
  });
}

export const templatesCard = () => {
  const rows = catalog.templates.filter(t => t.kind === "celebration").map(t =>
    `<div class="item"><div class="item-main"><div class="item-title">${esc(t.name)}</div><div class="muted">${t.sections.length} partes</div></div><div class="row"><button data-action="tpl-edit" data-id="${t.id}">${ic("edit")}Editar</button><button class="danger" data-action="tpl-delete" data-id="${t.id}">${ic("trash")}Excluir</button></div></div>`).join("");
  const list = `<section class="card"><div class="row" style="justify-content:space-between"><h2>Modelos de celebração</h2><button class="primary" data-action="tpl-new">${ic("plus")}Novo modelo</button></div><div class="stack">${rows || `<div class="empty">Nenhum modelo criado. Sem modelo, a celebração usa as partes da missa.</div>`}</div></section>`;
  return editing.template?.kind === "celebration" ? templateForm() : list;
};
