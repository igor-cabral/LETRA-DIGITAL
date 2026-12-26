import { login } from "../auth.js";
import { json } from "../http.js";
import { openStore } from "../store/index.js";
import { ANY, PUBLIC, route } from "../router.js";
import { sha256 } from "../security.js";

const unhealthy = problema => json({ ok: false, app: "LetraDigital", problema }, 503);

function diagnose(error) {
  if ([401, 403].includes(error.status)) return "O Supabase recusou a chave ou a permissão: confira o SUPABASE_SECRET_KEY e rode supabase/schema.sql.";
  if (error.status === 404) return "Banco sem as tabelas: rode supabase/schema.sql no SQL Editor.";
  return "Não foi possível falar com o Supabase.";
}

/** Diz o que falta configurar, sem revelar segredos. */
async function health({ env }) {
  const store = openStore(env);
  if (!store) return unhealthy("Falta a variável SUPABASE_URL ou o segredo SUPABASE_SECRET_KEY no Cloudflare.");
  try {
    await store.poll("", null);
  } catch (error) {
    return unhealthy(diagnose(error));
  }
  return { ok: true, app: "LetraDigital" };
}

async function logout({ token, store }) {
  if (token) await store.remove("sessions", { token_hash: await sha256(token) });
  return { ok: true };
}

export const sessionRoutes = [
  route("GET", "/health", PUBLIC, health),
  route("POST", "/login", PUBLIC, async ctx => login(ctx, await ctx.body())),
  route("POST", "/logout", PUBLIC, logout),
  route("GET", "/me", ANY, ({ user }) => ({ role: user.role, ministryId: user.ministry_id }))
];
