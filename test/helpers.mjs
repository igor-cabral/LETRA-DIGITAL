// Ambiente de teste: o Worker de verdade, com SQLite em memória e sem rede.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { sqliteStore } from "../dev/sqlite-store.mjs";

const schema = readFileSync(new URL("../dev/schema.sql", import.meta.url), "utf8");

const PASSWORDS = { coordenador: "coord1234", pascom: "pascom1234", projetor: "projetor1234", som: "som1234", admin: "admin1234" };

export function createApp(extraEnv = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  const env = {
    COORD_PASSWORD: PASSWORDS.coordenador, PASCOM_PASSWORD: PASSWORDS.pascom,
    PROJECTOR_PASSWORD: PASSWORDS.projetor, SOUND_PASSWORD: PASSWORDS.som, ADMIN_PASSWORD: PASSWORDS.admin,
    STORE: sqliteStore(db), ASSETS: { fetch: () => new Response("asset") },
    ...extraEnv
  };

  /** Chama a API como o navegador chamaria: `call("GET", "/masses", { token })`. */
  async function call(method, path, { token, body, headers } = {}) {
    const response = await worker.fetch(new Request(`http://test.local/api${path}`, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    }), env, {});
    return { status: response.status, data: await response.json().catch(() => null) };
  }

  async function login(user, password = PASSWORDS[user]) {
    const { data } = await call("POST", "/login", { body: { login: user, password } });
    return data?.token;
  }

  return { call, login, db, env };
}

const pad = n => String(n).padStart(2, "0");

/** Data e hora (fuso -03:00) a `minutes` minutos daqui, no formato que a API espera. */
export function inMinutes(minutes) {
  const d = new Date(Date.now() - 3 * 3_600_000 + minutes * 60_000);
  return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
}
