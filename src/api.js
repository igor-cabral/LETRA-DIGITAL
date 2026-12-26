import { HttpError, json, readJson } from "./http.js";
import { ANY, PUBLIC, findRoute } from "./router.js";
import { routes } from "./routes/index.js";
import { sha256 } from "./security.js";
import { openStore } from "./store/index.js";

function requireStore(env) {
  const store = openStore(env);
  if (!store) throw new HttpError(503, "Servidor ainda sem banco configurado.");
  return store;
}

/**
 * Tudo o que um handler recebe:
 *   req, env, params, token, body()
 *   store            o banco (só é aberto se o handler usar)
 *   user, state      preenchidos para rotas com login: perfil e o retrato do banco (revisão, projetor, missa)
 */
function createContext(req, env, params) {
  let store;
  return {
    req, env, params,
    token: (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""),
    body: () => readJson(req),
    get store() {
      return store ??= requireStore(env);
    }
  };
}

/** Uma única consulta traz sessão, revisão, projetor e (nas rotas /live) a missa e a posição dos slides. */
async function authorize(ctx, access) {
  if (access === PUBLIC) return;
  const { store } = ctx; // sem banco configurado, o aviso útil é o 503, não um "sessão expirada"
  const state = ctx.token ? await store.poll(await sha256(ctx.token), ctx.params.massId ?? null) : null;
  if (!state?.user) throw new HttpError(401, "Sessão expirada. Entre novamente.");
  if (access !== ANY && !access.includes(state.user.role)) throw new HttpError(403, "Sem permissão.");
  ctx.state = state;
  ctx.user = state.user;
}

export async function handleApi(req, env) {
  try {
    const path = new URL(req.url).pathname.replace(/^\/api/, "") || "/";
    const found = findRoute(routes, req.method, path);
    if (!found) throw new HttpError(404, "Rota não encontrada.");

    const ctx = createContext(req, env, found.params);
    await authorize(ctx, found.route.access);
    const result = await found.route.handler(ctx);
    return result instanceof Response ? result : json(result);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error(error.message);
    return json({ error: "Erro interno no servidor." }, 500);
  }
}
