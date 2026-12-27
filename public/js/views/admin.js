import { editing } from "../state.js";
import { shell } from "../ui.js";
import { celebrationsPanel } from "./coordination.js";
import { afterFormatRender, formatForm } from "./format.js";
import { afterNoticesRender, noticesPanel } from "./notices.js";
import { novenaTemplate, templateForm, templatesCard } from "./templates.js";

const TABS = [["celebracoes", "Celebrações"], ["avisos", "Avisos"], ["formatacao", "Formatação"], ["modelos", "Modelos"], ["novena", "Novena"]];

const formatCard = () =>
  `<section class="card"><h2>Formatação padrão das missas</h2><p class="muted">Vale para todas as celebrações, exceto as que tiverem formatação própria.</p>${formatForm({ id: "format-form", buttons: `<button class="primary">Salvar padrão</button><button type="button" data-action="format-reset">Restaurar o original</button>` })}</section>`;

function content() {
  switch (editing.adminTab) {
    case "avisos": return noticesPanel();
    case "formatacao": return formatCard();
    case "modelos": return templatesCard();
    case "novena":
      if (editing.template?.kind !== "novena") editing.template = novenaTemplate();
      return templateForm();
    default: return celebrationsPanel();
  }
}

export function adminView() {
  const tabs = TABS.map(([id, label]) => `<button class="${id === editing.adminTab ? "blue" : ""}" data-action="admin-tab" data-id="${id}">${label}</button>`).join("");
  shell("Admin", `<div class="page-head"><div><h1>Painel da administração</h1><div class="muted">Tudo da coordenação, avisos, formatação, modelos e Novena.</div></div><span class="pill">Admin</span></div><div class="row" style="margin-bottom:14px">${tabs}</div>${content()}`);
  if (editing.adminTab === "avisos") afterNoticesRender();
  if (editing.adminTab === "formatacao") afterFormatRender();
}
