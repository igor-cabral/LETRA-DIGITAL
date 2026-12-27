import { NOVENA_ID, parseTemplate, presentTemplate, readFormat, readNovena, saveFormat } from "../domain/templates.js";
import { HttpError, json } from "../http.js";
import { ANY, route } from "../router.js";
import { uid } from "../security.js";
import { touching } from "./touching.js";

const ADMIN = ["admin"];
const MANAGERS = ["admin", "coord"];

/** Tudo o que os slides precisam além da missa: formatação padrão e Novena. Todos os perfis leem. */
async function config({ store }) {
  const [format, novena] = await Promise.all([readFormat(store), readNovena(store)]);
  return { format, novena };
}

async function putFormat({ store, body }) {
  await saveFormat(store, await body());
  return { format: await readFormat(store) };
}

/** A coordenação só precisa dos modelos de celebração (para criar missas); a Admin vê também a Novena. */
async function list({ store, user }) {
  const rows = await store.list("templates", { order: ["name"] });
  const novena = await readNovena(store);
  const all = rows.filter(row => row.id !== NOVENA_ID).map(presentTemplate);
  if (user.role !== "admin") return all.filter(template => template.kind === "celebration");
  const saved = rows.find(row => row.id === NOVENA_ID);
  return [...all, { id: NOVENA_ID, name: "Novena", kind: "novena", sections: novena, custom: Boolean(saved) }];
}

async function create({ store, body }) {
  const id = uid();
  await store.insert("templates", { id, ...parseTemplate(await body(), "celebration") });
  return json({ id }, 201);
}

async function update({ store, params, body }) {
  const kind = params.id === NOVENA_ID ? "novena" : "celebration";
  const data = parseTemplate(await body(), kind);
  if (kind === "novena") await store.upsert("templates", { id: NOVENA_ID, ...data }, "id");
  else if (await store.get("templates", { id: params.id }, "id")) await store.update("templates", { id: params.id }, data);
  else throw new HttpError(404, "Modelo não encontrado.");
  return { ok: true };
}

/** Excluir a Novena volta ao texto padrão da paróquia. */
async function remove({ store, params }) {
  await store.remove("templates", { id: params.id });
  return { ok: true };
}

export const configRoutes = [
  route("GET", "/config", ANY, config),
  route("PUT", "/config/format", ADMIN, touching(putFormat)),
  route("GET", "/templates", MANAGERS, list),
  route("POST", "/templates", ADMIN, touching(create)),
  route("PUT", "/templates/:id", ADMIN, touching(update)),
  route("DELETE", "/templates/:id", ADMIN, touching(remove))
];

