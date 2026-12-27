import { reservedLogins } from "../auth.js";
import { makeLogin, parseMinistryName } from "../domain/ministries.js";
import { HttpError, json } from "../http.js";
import { CAN } from "../../public/js/shared/roles.js";
import { route } from "../router.js";
import { hashPassword, newPin, uid } from "../security.js";
import { touching } from "./touching.js";

const MANAGERS = CAN.manageMinistries;

const list = ({ store }) => store.list("ministries", { columns: "id,name,login,created_at", order: ["name"] });

async function create({ store, env, body }) {
  const name = parseMinistryName(await body());
  const taken = reservedLogins(env);
  for (const { login } of await store.list("ministries", { columns: "login" })) taken.add(login);

  const ministry = { id: uid(), name, login: makeLogin(name, taken) };
  const password = newPin();
  await store.insert("ministries", { ...ministry, password_hash: await hashPassword(password) });
  return json({ ...ministry, password }, 201);
}

async function resetPassword({ store, params }) {
  if (!await store.get("ministries", { id: params.id }, "id")) throw new HttpError(404, "Ministério não encontrado.");
  const password = newPin();
  await store.update("ministries", { id: params.id }, { password_hash: await hashPassword(password) });
  await store.remove("sessions", { ministry_id: params.id }); // quem usava a senha antiga sai
  return { password };
}

async function remove({ store, params }) {
  await store.remove("sessions", { ministry_id: params.id });
  await store.remove("ministries", { id: params.id });
  return { ok: true };
}

export const ministryRoutes = [
  route("GET", "/ministries", MANAGERS, list),
  route("POST", "/ministries", MANAGERS, create),
  route("POST", "/ministries/:id/reset", MANAGERS, resetPassword),
  route("DELETE", "/ministries/:id", MANAGERS, touching(remove))
];
