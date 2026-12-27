// Formulários, digitação e envio de imagem para os avisos.

import { send } from "./api.js";
import { refresh } from "./data.js";
import { readEditorFields, scheduleSave, updatePreview } from "./editor.js";
import { goHome } from "./live.js";
import { signIn } from "./session.js";
import { editing, resetNoticeForm } from "./state.js";
import { toast } from "./ui.js";
import { $, $$ } from "./util.js";
import { showHome } from "./views/index.js";
import { previewFormat, readFormatForm } from "./views/format.js";
import { previewNotice } from "./views/notices.js";
import { novenaTemplate, readTemplateFields } from "./views/templates.js";

const MAX_UPLOADED_ICON_SIDE = 400;

const SUBMIT = {
  "login-form": data => signIn(data),

  "min-form": async data => {
    const ministry = await send("POST", "/ministries", data);
    await refresh();
    showHome();
    alert(`Acesso criado!\nLogin: ${ministry.login}\nSenha: ${ministry.password}\nAnote e entregue ao ministério.`);
  },

  "mass-form": async data => {
    const id = editing.massFormId;
    await (id ? send("PATCH", `/masses/${id}`, data) : send("POST", "/masses", data));
    editing.massFormId = null;
    await refresh();
    showHome();
    toast(id ? "Missa atualizada." : "Celebração cadastrada.");
  },

  "template-form": async () => {
    readTemplateFields();
    const { id, kind, name, sections } = editing.template;
    const body = { name: kind === "novena" ? "Novena" : name, sections };
    await (id ? send("PUT", `/templates/${id}`, body) : send("POST", "/templates", body));
    editing.template = null;
    await refresh();
    if (kind === "novena") editing.template = novenaTemplate();
    showHome();
    toast("Modelo salvo.");
  },

  "format-form": async (_data, form) => {
    await send("PUT", "/config/format", readFormatForm(form));
    await refresh();
    showHome();
    toast("Padrão salvo.");
  },

  "mass-format-form": async (_data, form) => {
    await send("PUT", `/masses/${editing.massId}/format`, { format: readFormatForm(form) });
    readEditorFields();
    await saveNow();
    await refresh();
    showHome();
    toast("Formatação da celebração salva.");
  },

  "notice-form": async data => {
    const id = editing.noticeId;
    const notice = { ...data, color: editing.noticeColor, icon: editing.noticeIcon };
    await (id ? send("PUT", `/notices/${id}`, notice) : send("POST", "/notices", notice));
    resetNoticeForm();
    await refresh();
    goHome();
    toast(id ? "Aviso atualizado." : "Aviso adicionado.");
  }
};

document.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.target;
  if (!Object.hasOwn(SUBMIT, form.id)) return;
  try {
    await SUBMIT[form.id](Object.fromEntries(new FormData(form)), form);
  } catch (error) {
    if (form.id === "login-form") $("#login-error").textContent = error.message;
    else toast(error.message);
  }
});

document.addEventListener("input", event => {
  if (event.target.closest("#sections")) {
    readEditorFields();
    updatePreview();
    scheduleSave();
  }
  if (event.target.closest("#template-form")) readTemplateFields();
  const formatForm = event.target.closest("[data-format-form]");
  if (formatForm) previewFormat(formatForm);
  if (event.target.closest("#notice-form") && event.target.type !== "file") previewNotice();
});

/** Ícone próprio de um aviso: reduz a imagem e guarda como PNG dentro do próprio aviso. */
document.addEventListener("change", async event => {
  if (event.target.closest("#sections") && event.target.dataset.field === "kind") {
    readEditorFields();
    updatePreview();
    scheduleSave();
  }
  if (event.target.closest("#template-form")) readTemplateFields();
  const formatForm = event.target.closest("[data-format-form]");
  if (formatForm && event.target.dataset.groupOn) {
    event.target.closest("[data-group]").querySelectorAll("[data-f]").forEach(input => { input.disabled = !event.target.checked; });
    previewFormat(formatForm);
  }
  const file = event.target.id === "icon-file" && event.target.files[0];
  if (!file) return;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, MAX_UPLOADED_ICON_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    editing.noticeIcon = canvas.toDataURL("image/png");
    $$(".icon-btn").forEach(button => button.classList.remove("on"));
    previewNotice();
  } catch {
    toast("Não foi possível ler a imagem.");
  }
});
