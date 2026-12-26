// Cadastro de avisos (usado pela coordenação e pela PASCOM), com a prévia do slide ao lado.

import { NOTICE_COLORS } from "../shared/rules.js";
import { AVISO_ICONES } from "../slides/content.js";
import { noticeSlides } from "../slides/deck.js";
import { fitSlides, slideBox } from "../slides/render.js";
import { catalog, editing } from "../state.js";
import { $, esc } from "../util.js";
import { ic } from "../icons.js";

const swatches = () => NOTICE_COLORS.map(color =>
  `<button type="button" class="swatch ${color === editing.noticeColor ? "on" : ""}" style="background:${color}" data-action="notice-color" data-color="${color}" aria-label="Cor ${color}"></button>`).join("");

const iconButtons = () => Object.entries(AVISO_ICONES).map(([name, label]) =>
  `<button type="button" class="icon-btn ${name === editing.noticeIcon ? "on" : ""}" data-action="notice-icon" data-icon="${name}" title="${label}"><img src="/img/icons/${name}.png" alt="${label}"></button>`).join("");

function noticeRow(notice, index, all) {
  return `<div class="item"><div class="thumb">${slideBox(noticeSlides(notice)[0])}</div><div class="item-main grow"><b>${esc(notice.subtitle || notice.title)}</b><div class="muted">${esc(notice.title)}</div></div><div class="row">
    <button data-action="notice-up" data-id="${notice.id}" ${index ? "" : "disabled"} title="Mostrar antes">${ic("up")}</button><button data-action="notice-down" data-id="${notice.id}" ${index < all.length - 1 ? "" : "disabled"} title="Mostrar depois">${ic("down")}</button>
    <button data-action="edit-notice" data-id="${notice.id}">${ic("edit")}Editar</button><button class="danger" data-action="delete-notice" data-id="${notice.id}">${ic("trash")}Excluir</button></div></div>`;
}

export function noticesPanel() {
  const editingNow = Boolean(editing.noticeId);
  const notice = catalog.notices.find(n => n.id === editing.noticeId) || { title: "", subtitle: "", body: "" };
  const rows = catalog.notices.map(noticeRow).join("") || `<div class="muted">Nenhum aviso cadastrado.</div>`;
  return `<section class="card"><h2>${editingNow ? "Editar aviso" : "Avisos da comunidade"}</h2><div class="editor-layout">
  <form id="notice-form" class="stack">
    <div class="field"><label>Título (linha colorida)</label><input name="title" maxlength="30" value="${esc(notice.title)}" placeholder="Ex.: DIA 14 · SEGUNDA"></div>
    <div class="field"><label>Subtítulo (em branco)</label><input name="subtitle" maxlength="45" required value="${esc(notice.subtitle)}" placeholder="Ex.: Novena de Natal"></div>
    <div class="field"><label>Texto</label><textarea name="body" maxlength="600" required placeholder="Informações do aviso...">${esc(notice.body)}</textarea></div>
    <div class="field"><label>Cor</label><div class="row">${swatches()}</div></div>
    <div class="field"><label>Ícone</label><div class="row">${iconButtons()}</div>
      <label class="muted">Ou envie outra imagem (PNG com fundo transparente): <input type="file" id="icon-file" accept="image/*"></label></div>
    <div class="row"><button class="primary">${editingNow ? "Salvar aviso" : "Adicionar aviso"}</button>${editingNow ? `<button type="button" data-action="cancel-notice">Cancelar</button>` : ""}</div>
  </form>
  <aside><b>Prévia do slide</b><div id="notice-preview" style="margin-top:8px"></div></aside></div>
  <div class="stack" style="margin-top:16px">${rows}</div></section>`;
}

export function previewNotice() {
  const form = $("#notice-form");
  const preview = $("#notice-preview");
  if (!form || !preview) return;
  const { title, subtitle, body } = form.elements;
  preview.innerHTML = slideBox(noticeSlides({
    title: title.value, subtitle: subtitle.value, body: body.value, color: editing.noticeColor, icon: editing.noticeIcon
  })[0]);
  fitSlides(preview);
}

export function afterNoticesRender() {
  fitSlides();
  previewNotice();
}
