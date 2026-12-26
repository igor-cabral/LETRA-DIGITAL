import { cleanSections, defaultSections, parseMass, parseSections } from "../domain/masses.js";
import { purgeExpired } from "../domain/schedule.js";
import { HttpError, json } from "../http.js";
import { ANY, route } from "../router.js";
import { uid } from "../security.js";
import { touching } from "./touching.js";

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
  return masses.map(({ sections_json, ...mass }) => ({
    ...mass,
    ministry_name: names.get(mass.ministry_id) || null,
    sections: parseSections(sections_json)
  }));
}

async function create({ store, env, body }) {
  const mass = parseMass(await body(), env);
  await assertMinistryExists(store, mass.ministry_id);
  const id = uid();
  await store.insert("masses", { id, ...mass, sections_json: JSON.stringify(defaultSections()) });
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

/** As letras podem ser editadas pela coordenação e pelo ministério responsável pela missa. */
async function saveContent({ store, user, params, body }) {
  const mass = await store.get("masses", { id: params.id }, "id,ministry_id");
  if (!mass) throw new HttpError(404, "Missa não encontrada.");
  const owns = user.role === "coord" || (user.role === "ministry" && user.ministry_id === mass.ministry_id);
  if (!owns) throw new HttpError(403, "Sem permissão.");

  const { sections } = await body();
  if (!Array.isArray(sections)) throw new HttpError(400, "Partes inválidas.");
  await store.update("masses", { id: mass.id }, { sections_json: JSON.stringify(cleanSections(sections)) });
  return { ok: true };
}

export const massRoutes = [
  route("GET", "/masses", ANY, list),
  route("POST", "/masses", ["coord"], touching(create)),
  route("PATCH", "/masses/:id", ["coord"], touching(update)),
  route("DELETE", "/masses/:id", ["coord"], touching(remove)),
  route("PUT", "/masses/:id/content", ANY, touching(saveContent))
];
