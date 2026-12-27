// Cliques: cada botão da interface tem um `data-action`, e aqui está o que cada um faz.

import { send } from "./api.js";
import { refresh } from "./data.js";
import { applyPages, hasUnsaved, readEditorFields, readPageFields, saveNow, scheduleSave } from "./editor.js";
import {
  changeSlide, goHome, goTo, leaveControl, openControl, openOnProjector, publishScreen, setBlack
} from "./live.js";
import { signOut } from "./session.js";
import { isLocked } from "./shared/sections.js";
import { catalog, editing, live, resetNoticeForm, session } from "./state.js";
import { toast } from "./ui.js";
import { $, $$, clone, controlAvailable, uid } from "./util.js";
import { showHome } from "./views/index.js";
import { pagesFromSection } from "./views/editor.js";
import { previewNotice } from "./views/notices.js";
import { blankTemplate, novenaTemplate, readTemplateFields } from "./views/templates.js";
import { soundView } from "./views/sound.js";
import { syncNow } from "./watch.js";

const scrollToForm = selector => $(selector).scrollIntoView({ block: "center" });

/** Recarrega do servidor e redesenha a tela inicial (coordenação ou admin). */
async function reloadCoordination() {
  await refresh();
  showHome();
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
    showHome();
    scrollToForm("#mass-form");
  },
  "cancel-missa": () => {
    editing.massFormId = null;
    showHome();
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

  // editor de letras (ministério, som, coordenação e admin)
  "edit-mass": (_button, id) => {
    editing.massId = id;
    editing.slideSection = null;
    editing.sections = clone(catalog.masses.find(m => m.id === id).sections || []);
    showHome();
  },
  back: async () => {
    await saveNow();
    editing.massId = null;
    editing.slideSection = null;
    await reloadHome();
  },
  "add-section": () => {
    readEditorFields();
    editing.sections.push({ id: uid(), name: "Nova parte", text: "" });
    showHome();
    scheduleSave();
  },
  "remove-section": button => {
    readEditorFields();
    const [removed] = editing.sections.splice(Number(button.dataset.index), 1);
    if (removed?.id === editing.slideSection) editing.slideSection = null;
    showHome();
    scheduleSave();
  },
  "move-up": button => moveSection(button, -1),
  "move-down": button => moveSection(button, 1),
  "save-sections": async () => {
    readEditorFields();
    await saveNow({ force: true });
    if (!hasUnsaved()) toast("Letras salvas.");
  },
  "add-novena": async (_button, id) => {
    const open = editing.massId === id;
    if (open) { readEditorFields(); await saveNow(); }
    await send("POST", `/masses/${id}/novena`);
    await refresh();
    if (open) editing.sections = clone(catalog.masses.find(m => m.id === id).sections);
    showHome();
    toast("Novena adicionada.");
  },
  "edit-live": async () => {
    const id = live.massId;
    leaveControl();
    editing.massId = id;
    editing.sections = clone(catalog.masses.find(m => m.id === id).sections || []);
    showHome();
  },

  // admin: montagem de slides e formatação
  "slides-open": button => {
    readEditorFields();
    const section = editing.sections[Number(button.dataset.index)];
    editing.slideSection = section.id;
    editing.pages = pagesFromSection(section);
    showHome();
  },
  "pages-close": () => { editing.slideSection = null; showHome(); },
  "pages-apply": () => { applyPages(); showHome(); toast("Slides aplicados."); },
  "pages-auto": () => {
    readEditorFields();
    const section = editing.sections.find(s => s.id === editing.slideSection);
    delete section.pages;
    delete section.pagesHash;
    editing.slideSection = null;
    scheduleSave();
    showHome();
  },
  "page-up": button => movePage(button, -1),
  "page-down": button => movePage(button, 1),
  "page-delete": button => editPages(() => editing.pages.splice(Number(button.dataset.index), 1)),
  "page-merge": button => editPages(() => {
    const at = Number(button.dataset.index);
    editing.pages.splice(at, 2, { ...editing.pages[at], lines: [...editing.pages[at].lines, ...editing.pages[at + 1].lines] });
  }),
  "page-split": button => editPages(() => {
    const at = Number(button.dataset.index);
    const area = document.querySelectorAll("[data-page-text]")[at];
    const line = area.value.slice(0, area.selectionStart).split("\n").length - 1;
    const page = editing.pages[at];
    const cut = Math.min(Math.max(line, 1), page.lines.length - 1);
    if (page.lines.length > 1) editing.pages.splice(at, 1, { ...page, lines: page.lines.slice(0, cut) }, { speaker: page.speaker, lines: page.lines.slice(cut) });
  }),
  "mass-format-reset": async () => {
    await send("PUT", `/masses/${editing.massId}/format`, { format: {} });
    await reloadEditor();
  },
  "format-reset": async () => {
    await send("PUT", "/config/format", {});
    await refresh();
    showHome();
    toast("Padrão original restaurado.");
  },
  "admin-tab": (_button, id) => {
    editing.adminTab = id;
    editing.template = id === "novena" ? novenaTemplate() : null;
    showHome();
  },

  // admin: modelos de celebração e Novena
  "tpl-new": () => { editing.template = blankTemplate(); showHome(); },
  "tpl-edit": (_button, id) => {
    const template = catalog.templates.find(t => t.id === id);
    editing.template = { id, kind: "celebration", name: template.name, sections: clone(template.sections) };
    showHome();
  },
  "tpl-cancel": () => { editing.template = null; showHome(); },
  "tpl-delete": async (_button, id) => {
    if (!confirm("Excluir este modelo? As celebrações já criadas não mudam.")) return;
    await send("DELETE", `/templates/${id}`);
    await reloadCoordination();
  },
  "tpl-add": () => { readTemplateFields(); editing.template.sections.push({ id: uid(), name: "Nova parte", kind: "fill", text: "" }); showHome(); },
  "tpl-remove": button => { readTemplateFields(); editing.template.sections.splice(Number(button.dataset.index), 1); showHome(); },
  "tpl-up": button => moveTemplatePart(button, -1),
  "tpl-down": button => moveTemplatePart(button, 1),
  "tpl-reset-novena": async () => {
    if (!confirm("Voltar ao texto padrão da Novena?")) return;
    await send("DELETE", "/templates/novena");
    await refresh();
    editing.template = novenaTemplate();
    showHome();
  },

  // controle e projeção
  "open-control": async (_button, id) => {
    if (session.me.role === "ministry" && !controlAvailable(catalog.masses.find(m => m.id === id))) return toast("O controle será liberado cinco minutos antes da missa.");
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

/** Ministério e som só trocam de lugar as partes livres: as fixas ficam onde estão. */
function moveSection(button, step) {
  readEditorFields();
  const from = Number(button.dataset.index);
  let to = from + step;
  if (["ministry", "sound"].includes(session.me.role)) {
    while (editing.sections[to] && isLocked(editing.sections[to])) to += step;
  }
  if (!editing.sections[to]) return;
  [editing.sections[from], editing.sections[to]] = [editing.sections[to], editing.sections[from]];
  showHome();
  scheduleSave();
}

function editPages(change) {
  readPageFields();
  change();
  showHome();
}

function movePage(button, step) {
  editPages(() => {
    const from = Number(button.dataset.index);
    [editing.pages[from], editing.pages[from + step]] = [editing.pages[from + step], editing.pages[from]];
  });
}

function moveTemplatePart(button, step) {
  readTemplateFields();
  const from = Number(button.dataset.index);
  const list = editing.template.sections;
  [list[from], list[from + step]] = [list[from + step], list[from]];
  showHome();
}

/** Recarrega e volta ao editor da celebração aberta, mantendo as partes ainda não salvas. */
async function reloadEditor() {
  readEditorFields();
  await saveNow();
  await refresh();
  showHome();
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
