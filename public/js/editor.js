// Editor de letras do ministério: lê o que foi digitado, atualiza a prévia e salva sozinho.

import { send } from "./api.js";
import { makeDeck } from "./data.js";
import { slideBox, fitSlides } from "./slides/render.js";
import { catalog, editing } from "./state.js";
import { toast } from "./ui.js";
import { $, $$, clone, uid } from "./util.js";

const SAVE_DELAY = 600;

let saveTimer;
let saveQueue = Promise.resolve();
let unsaved = false;

export const hasUnsaved = () => unsaved;

/** Passa para `editing.sections` o que está nos campos da tela (nomes e letras). */
export function readEditorFields() {
  const cards = $$(".section-editor");
  if (!cards.length) return;
  editing.sections = cards.map(card => ({
    id: editing.sections[Number(card.dataset.section)]?.id || uid(),
    name: card.querySelector('[data-field="name"]').value,
    text: card.querySelector('[data-field="text"]').value
  }));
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
