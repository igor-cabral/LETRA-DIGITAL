import { cleanFormat } from "../../public/js/shared/format.js";
import { CAN } from "../../public/js/shared/roles.js";
import { cleanSections, defaultSections, mergeSections, parseMass, parseSections, sectionsFromTemplate } from "../domain/masses.js";
import { purgeExpired } from "../domain/schedule.js";
import { readNovena } from "../domain/templates.js";
import { HttpError, json } from "../http.js";
import { ANY, route } from "../router.js";
import { uid } from "../security.js";
import { touching } from "./touching.js";

const parseJson = (text, fallback) => {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
};

async function assertMinistryExists(store, ministryId) {
  if (ministryId && !await store.get("ministries", { id: ministryId }, "id")) {
    throw new HttpError(400, "Ministério não encontrado.");
  }
}

async function list({ store, env, user }) {
  await purgeExpired(store, env); // missas vencidas somem sozinhas, mesmo sem o agendamento horário
  const where = user.role === "ministry" ? { ministry_id: user.ministry_id } : {};
  const [masses, ministries] = await Promise.all([
    store.list("masses", { where, order: ["date", "time"] }),
    store.list("ministries", { columns: "id,name" })
  ]);
  const names = new Map(ministries.map(ministry => [ministry.id, ministry.name]));
  return masses.map(({ sections_json, format_json, ...mass }) => ({
    ...mass,
    ministry_name: names.get(mass.ministry_id) || null,
    sections: parseSections(sections_json),
    format: parseJson(format_json, {})
  }));
}

/** Estrutura inicial: a do modelo escolhido ou as partes padrão da missa. */
async function startingSections(store, templateId) {
  if (!templateId) return defaultSections();
  const template = await store.get("templates", { id: templateId }, "kind,sections_json");
  if (!template || template.kind !== "celebration") throw new HttpError(400, "Modelo não encontrado.");
  return sectionsFromTemplate(parseSections(template.sections_json));
}

async function create({ store, env, body }) {
  const data = await body();
  const mass = parseMass(data, env);
  await assertMinistryExists(store, mass.ministry_id);
  const templateId = data.templateId ? String(data.templateId) : null;
  const sections = await startingSections(store, templateId);
  const id = uid();
  await store.insert("masses", { id, ...mass, template_id: templateId, sections_json: JSON.stringify(sections) });
  return json({ id }, 201);
}

async function update({ store, env, params, body }) {
  const mass = parseMass(await body(), env);
  if (!await store.get("masses", { id: params.id }, "id")) throw new HttpError(404, "Missa não encontrada.");
  await assertMinistryExists(store, mass.ministry_id);
  await store.update("masses", { id: params.id }, mass);
  return { ok: true };
}

async function remove({ store, params }) {
  await store.remove("masses", { id: params.id });
  return { ok: true };
}

/**
 * Letras e partes. Admin e coordenação em qualquer celebração; o ministério na sua; o som na que está no projetor.
 * O que cada perfil pode mudar dentro das partes é decidido em mergeSections.
 */
async function saveContent({ store, user, state, params, body }) {
  const mass = await store.get("masses", { id: params.id }, "id,ministry_id,sections_json");
  if (!mass) throw new HttpError(404, "Missa não encontrada.");
  const allowed = CAN.editAnyContent.includes(user.role)
    || (user.role === "ministry" && user.ministry_id === mass.ministry_id)
    || (user.role === "sound" && state.screen?.massId === mass.id);
  if (!allowed) throw new HttpError(403, "Sem permissão.");

  const { sections } = await body();
  if (!Array.isArray(sections)) throw new HttpError(400, "Partes inválidas.");
  const merged = mergeSections(user.role, parseSections(mass.sections_json), sections);
  await store.update("masses", { id: mass.id }, { sections_json: JSON.stringify(merged) });
  return { ok: true, sections: merged };
}

/** Formatação própria da celebração (só os campos que a Admin mudou); o padrão geral não é alterado. */
async function saveFormat({ store, params, body }) {
  if (!await store.get("masses", { id: params.id }, "id")) throw new HttpError(404, "Missa não encontrada.");
  const format = cleanFormat((await body()).format);
  await store.update("masses", { id: params.id }, { format_json: JSON.stringify(format) });
  return { ok: true, format };
}

/** "Adicionar Novena - Missas Quarta-feira": entra em qualquer celebração, sem mexer no que já existe. */
async function addNovena({ store, params }) {
  const mass = await store.get("masses", { id: params.id }, "id,sections_json");
  if (!mass) throw new HttpError(404, "Missa não encontrada.");
  const sections = parseSections(mass.sections_json);
  if (sections.some(section => section.source === "novena")) throw new HttpError(409, "A Novena já está nesta celebração.");

  const novena = cleanSections(await readNovena(store)).map(section => ({ ...section, id: uid() }));
  const at = sections.findIndex(section => /canto final/i.test(section.name));
  sections.splice(at < 0 ? sections.length : at, 0, ...novena);
  await store.update("masses", { id: mass.id }, { sections_json: JSON.stringify(sections) });
  return { ok: true };
}

export const massRoutes = [
  route("GET", "/masses", ANY, list),
  route("POST", "/masses", CAN.manageMasses, touching(create)),
  route("PATCH", "/masses/:id", CAN.manageMasses, touching(update)),
  route("DELETE", "/masses/:id", CAN.manageMasses, touching(remove)),
  route("PUT", "/masses/:id/content", ANY, touching(saveContent)),
  route("PUT", "/masses/:id/format", CAN.editSlides, touching(saveFormat)),
  route("POST", "/masses/:id/novena", CAN.addNovena, touching(addNovena))
];
