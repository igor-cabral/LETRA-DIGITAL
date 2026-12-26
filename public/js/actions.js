// Cliques: cada botão da interface tem um `data-action`, e aqui está o que cada um faz.

import { send } from "./api.js";
import { refresh } from "./data.js";
import { hasUnsaved, readEditorFields, saveNow, scheduleSave } from "./editor.js";
import {
  changeSlide, goHome, goTo, leaveControl, openControl, openOnProjector, publishScreen, setBlack
} from "./live.js";
import { signOut } from "./session.js";
import { catalog, editing, live, resetNoticeForm } from "./state.js";
import { toast } from "./ui.js";
import { $, $$, clone, controlAvailable, uid } from "./util.js";
import { coordinationView } from "./views/coordination.js";
import { ministryView } from "./views/ministry.js";
import { previewNotice } from "./views/notices.js";
import { soundView } from "./views/sound.js";
import { syncNow } from "./watch.js";

const scrollToForm = selector => $(selector).scrollIntoView({ block: "center" });

/** Recarrega do servidor e redesenha a tela da coordenação. */
async function reloadCoordination() {
  await refresh();
  coordinationView();
}

/** Recarrega do servidor e volta à tela inicial do perfil. */
async function reloadHome() {
  await refresh();
  goHome();
}

/** Cada ação recebe o botão clicado e o seu `data-id`. */
const ACTIONS = {
  logout: signOut,

  // coordenação: ministérios e missas
  "reset-pass": async (_button, id) => alert(`Nova senha: ${(await send("POST", `/ministries/${id}/reset`)).password}`),
  "delete-min": async (_button, id) => {
    if (!confirm("Excluir este ministério?")) return;
    await send("DELETE", `/ministries/${id}`);
    await reloadCoordination();
  },
  "edit-missa": (_button, id) => {
    editing.massFormId = id;
    coordinationView();
    scrollToForm("#mass-form");
  },
  "cancel-missa": () => {
    editing.massFormId = null;
    coordinationView();
  },
  "delete-mass": async (_button, id) => {
    if (!confirm("Excluir esta missa?")) return;
    await send("DELETE", `/masses/${id}`);
    if (id === editing.massFormId) editing.massFormId = null;
    await reloadCoordination();
  },

  // avisos
  "delete-notice": async (_button, id) => {
    if (!confirm("Excluir este aviso?")) return;
    await send("DELETE", `/notices/${id}`);
    if (id === editing.noticeId) resetNoticeForm();
    await reloadHome();
  },
  "notice-up": async (_button, id) => {
    await send("POST", `/notices/${id}/move`, { dir: -1 });
    await reloadHome();
  },
  "notice-down": async (_button, id) => {
    await send("POST", `/notices/${id}/move`, { dir: 1 });
    await reloadHome();
  },
  "edit-notice": (_button, id) => {
    const notice = catalog.notices.find(n => n.id === id);
    Object.assign(editing, { noticeId: id, noticeIcon: notice.icon, noticeColor: notice.color });
    goHome();
    scrollToForm("#notice-form");
  },
  "cancel-notice": () => {
    resetNoticeForm();
    goHome();
  },
  "notice-color": button => {
    editing.noticeColor = button.dataset.color;
    $$(".swatch").forEach(swatch => swatch.classList.toggle("on", swatch === button));
    previewNotice();
  },
  "notice-icon": button => {
    editing.noticeIcon = button.dataset.icon;
    $$(".icon-btn").forEach(item => item.classList.toggle("on", item === button));
    previewNotice();
  },

  // ministério: editor de letras
  "edit-mass": (_button, id) => {
    editing.massId = id;
    editing.sections = clone(catalog.masses.find(m => m.id === id).sections || []);
    ministryView();
  },
  back: async () => {
    await saveNow();
    editing.massId = null;
    ministryView();
  },
  "add-section": () => {
    readEditorFields();
    editing.sections.push({ id: uid(), name: "Nova parte", text: "" });
    ministryView();
    scheduleSave();
  },
  "remove-section": button => {
    readEditorFields();
    editing.sections.splice(Number(button.dataset.index), 1);
    ministryView();
    scheduleSave();
  },
  "move-up": button => moveSection(button, -1),
  "move-down": button => moveSection(button, 1),
  "save-sections": async () => {
    readEditorFields();
    await saveNow({ force: true });
    if (!hasUnsaved()) toast("Letras salvas.");
  },

  // controle e projeção
  "open-control": async (_button, id) => {
    if (!controlAvailable(catalog.masses.find(m => m.id === id))) return toast("O controle será liberado cinco minutos antes da missa.");
    await saveNow();
    await refresh();
    await openControl(id);
  },
  sync: async button => {
    button.disabled = true;
    try {
      await syncNow();
      toast("Atualizado.");
    } finally {
      button.disabled = false;
    }
  },
  project: (_button, id) => openOnProjector(id),
  "sound-open": async (_button, id) => {
    await publishScreen(id);
    await openControl(id);
  },
  "screen-off": async () => {
    await publishScreen(null);
    leaveControl();
    soundView();
  },
  "close-control": async () => {
    leaveControl();
    editing.massId = null;
    await reloadHome();
  },
  "control-prev": () => changeSlide(-1),
  "control-next": () => changeSlide(1),
  black: () => setBlack(!live.black),
  jump: button => goTo(Number(button.dataset.index))
};

function moveSection(button, step) {
  readEditorFields();
  const from = Number(button.dataset.index);
  const to = from + step;
  [editing.sections[from], editing.sections[to]] = [editing.sections[to], editing.sections[from]];
  ministryView();
  scheduleSave();
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  const name = button?.dataset.action;
  if (!Object.hasOwn(ACTIONS, name)) return;
  try {
    await ACTIONS[name](button, button.dataset.id);
  } catch (error) {
    toast(error.message);
  }
});
