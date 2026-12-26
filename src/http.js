/** Erro com status HTTP e mensagem em português, mostrada ao usuário. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

/** Lê o corpo JSON; qualquer coisa que não seja um objeto vira `{}`. */
export async function readJson(req) {
  try {
    const data = await req.json();
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}
