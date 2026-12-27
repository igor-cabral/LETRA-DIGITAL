// Editor de letras do ministério: lê o que foi digitado, atualiza a prévia e salva sozinho.

import { send } from "./api.js";
import { makeDeck } from "./data.js";
import { slideBox, fitSlides } from "./slides/render.js";
import { catalog, editing } from "./state.js";
import { textHash } from "./shared/sections.js";
import { toast } from "./ui.js";
import { $, $$, clone, uid } from "./util.js";

const SAVE_DELAY = 600;

let saveTimer;
let saveQueue = Promise.resolve();
let unsaved = false;

export const hasUnsaved = () => unsaved;

/** Passa para `editing.sections` o que está nos campos da tela (nomes e letras). */
export function readEditorFields() {
  const cards = $$("#sections .section-editor");
  if (!cards.length) return;
  editing.sections = cards.map(card => {
    const old = editing.sections[Number(card.dataset.section)];
    const kind = card.querySelector('[data-field="kind"]')?.value;
    const section = {
      ...old, id: old?.id || uid(),
      name: card.querySelector('[data-field="name"]').value,
      text: card.querySelector('[data-field="text"]').value
    };
    if (kind === "fill") delete section.kind;
    else if (kind) section.kind = kind;
    return section;
  });
}

/** Passa para `editing.pages` o que está nos campos de slides (só a Admin tem esses campos). */
export function readPageFields() {
  const cards = $$("[data-page]");
  if (!cards.length) return;
  editing.pages = cards.map(card => {
    const old = editing.pages[Number(card.dataset.page)] || {};
    const format = { title: {}, body: {} };
    card.querySelectorAll("[data-pf]").forEach(input => {
      const [group, field] = input.dataset.pf.split(".");
      if (input.value === "" || (field === "color" && input.value === "#ffffff")) return;
      format[group][field] = field === "size" ? Number(input.value) : input.value;
    });
    for (const group of ["title", "body"]) if (!Object.keys(format[group]).length) delete format[group];
    const page = { speaker: old.speaker || "", lines: card.querySelector("[data-page-text]").value.split("\n").filter(line => line.trim()) };
    if (Object.keys(format).length) page.format = format;
    return page;
  });
}

export function updatePreview() {
  const mass = catalog.masses.find(m => m.id === editing.massId);
  const list = $("#preview-list");
  if (!mass || !list) return;
  const deck = makeDeck({ ...mass, sections: editing.sections });
  list.innerHTML = deck.map(slideBox).join("");
  $("#slide-count").textContent = `${deck.length} slides`;
  fitSlides(list);
}

export function scheduleSave() {
  unsaved = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, SAVE_DELAY);
  const status = $("#save-status");
  if (status) status.textContent = "Salvando...";
}

/** Salva já. Os envios saem em fila, para uma resposta lenta nunca sobrescrever uma letra mais nova. */
export function saveNow({ force = false } = {}) {
  clearTimeout(saveTimer);
  if (force) unsaved = true;
  if (!unsaved || !editing.massId) return saveQueue;
  unsaved = false;
  const massId = editing.massId;
  const sections = clone(editing.sections);
  saveQueue = saveQueue.then(async () => {
    try {
      await send("PUT", `/masses/${massId}/content`, { sections });
      const mass = catalog.masses.find(m => m.id === massId);
      if (mass) mass.sections = sections;
      const status = $("#save-status");
      if (status && !unsaved) status.textContent = "Salvo.";
    } catch (error) {
      unsaved = true;
      toast(`Não foi salvo: ${error.message}`);
    }
  });
  return saveQueue;
}

/** Aplica os slides montados à parte aberta: o texto da parte passa a ser exatamente o que está nos slides. */
export function applyPages() {
  readPageFields();
  const section = editing.sections.find(s => s.id === editing.slideSection);
  if (!section) return;
  const pages = editing.pages.filter(page => page.lines.length);
  section.text = pages.map(page => page.lines.join("\n")).join("\n\n");
  section.pages = pages;
  section.pagesHash = textHash(section.text);
  scheduleSave();
}
