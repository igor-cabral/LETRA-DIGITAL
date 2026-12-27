// Formulário de formatação (padrão geral e de cada celebração) com prévia ao vivo.

import { DEFAULT_FORMAT, GROUPS, GROUP_NAMES, SIZE_RANGE, cleanFormat, resolveFormat, styleVars } from "../shared/format.js";
import { catalog } from "../state.js";
import { $ } from "../util.js";
import { fitSlides, slideBox } from "../slides/render.js";

const SAMPLES = {
  song: { type: "canto", title: "1 – Canto de Entrada", lines: [{ t: "Exemplo de letra de canto" }, { t: "em duas linhas" }] },
  prayer: { type: "novena", title: "Novena · Todos", lines: [{ t: "Todos: Ave Maria cheia de graça..." }] }
};

const checked = value => (value ? "checked" : "");

function groupFields(group, value, optional, on) {
  const [min, max] = SIZE_RANGE[group];
  const toggle = optional ? `<label class="row"><input type="checkbox" data-group-on="${group}" ${checked(on)}> <b>${GROUP_NAMES[group]}</b> (personalizar nesta celebração)</label>` : `<b>${GROUP_NAMES[group]}</b>`;
  const off = optional && !on ? "disabled" : "";
  return `<div class="stack" data-group="${group}">${toggle}<div class="row"><label>Tamanho <input type="number" data-f="size" min="${min}" max="${max}" value="${value.size}" ${off} style="width:84px"></label><label>Cor <input type="color" data-f="color" value="${value.color}" ${off}></label><label><input type="checkbox" data-f="bold" ${checked(value.bold)} ${off}> Negrito</label><label><input type="checkbox" data-f="italic" ${checked(value.italic)} ${off}> Itálico</label></div></div>`;
}

/** `override` é a formatação parcial da celebração; sem ele o formulário edita o padrão geral. */
export function formatForm({ id, override = null, buttons }) {
  const optional = override !== null;
  const base = catalog.config.format;
  const shown = optional ? resolveFormat(base, override) : base;
  return `<form id="${id}" class="stack" data-format-form data-optional="${optional}">${GROUPS.map(group => groupFields(group, shown[group], optional, Boolean(override?.[group]))).join("")}<div class="row" id="format-preview-row"><div style="width:260px" data-preview="song"></div><div style="width:260px" data-preview="prayer"></div></div><div class="row">${buttons}</div></form>`;
}

/** Lê o formulário. No modo opcional, só os grupos marcados entram. */
export function readFormatForm(form) {
  const optional = form.dataset.optional === "true";
  const out = {};
  for (const box of form.querySelectorAll("[data-group]")) {
    if (optional && !box.querySelector("[data-group-on]").checked) continue;
    const field = name => box.querySelector(`[data-f="${name}"]`);
    out[box.dataset.group] = { size: field("size").value, color: field("color").value, bold: field("bold").checked, italic: field("italic").checked };
  }
  return cleanFormat(out);
}

/** Redesenha as duas amostras com o que está no formulário. */
export function previewFormat(form) {
  const optional = form.dataset.optional === "true";
  const format = resolveFormat(optional ? catalog.config.format : DEFAULT_FORMAT, readFormatForm(form));
  for (const group of ["song", "prayer"]) {
    const style = styleVars(format.title, format[group], group);
    form.querySelector(`[data-preview="${group}"]`).innerHTML = slideBox({ ...SAMPLES[group], style });
  }
  fitSlides(form);
}

export function afterFormatRender() {
  const form = $("[data-format-form]");
  if (form) previewFormat(form);
}
