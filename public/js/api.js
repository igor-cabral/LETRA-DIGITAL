import { session } from "./state.js";

// A projeção consulta toda hora: falha rápido para não acumular pedidos pendurados.
const FAST_PATHS = /^\/(live|screen)/;
const FAST_TIMEOUT = 4000;
const NORMAL_TIMEOUT = 12000;

/**
 * Chama a API. Em caso de erro lança Error com `message` pronta para o usuário e:
 *   status   código HTTP (quando o servidor respondeu)
 *   offline  true se não houve resposta ou o servidor falhou (a tela pode continuar com a cópia local)
 */
export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      signal: AbortSignal.timeout(FAST_PATHS.test(path) ? FAST_TIMEOUT : NORMAL_TIMEOUT),
      headers: {
        "content-type": "application/json",
        ...(session.token ? { authorization: `Bearer ${session.token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw Object.assign(new Error("Sem conexão."), { offline: true });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || "Não foi possível concluir."), {
      status: response.status,
      offline: response.status >= 500
    });
  }
  return data;
}

/** `send("PUT", "/screen", { massId })` */
export const send = (method, path, body) =>
  api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
