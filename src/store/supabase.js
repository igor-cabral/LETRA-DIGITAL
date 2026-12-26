// Acesso ao banco no Supabase (API REST). A chave secreta fica só no Cloudflare, nunca no navegador.
// Mesma interface de dev/sqlite-store.mjs, que é usada nos testes locais (contrato em src/store/index.js).
export function supabaseStore(env) {
  const base = String(env.SUPABASE_URL).replace(/\/+$/, "") + "/rest/v1/";
  const key = String(env.SUPABASE_SECRET_KEY).trim();
  const headers = {
    apikey: key, "content-type": "application/json", "user-agent": "letradigital-worker",
    // as chaves antigas (service_role, formato JWT) também precisam do Authorization
    ...(key.startsWith("eyJ") ? { authorization: `Bearer ${key}` } : {})
  };
  async function call(method, path, payload, prefer) {
    const r = await fetch(base + path, {
      method, headers: prefer ? { ...headers, prefer } : headers,
      body: payload === undefined ? undefined : JSON.stringify(payload)
    });
    const raw = await r.text();
    if (!r.ok) throw Object.assign(new Error(`Supabase ${r.status}: ${raw.slice(0, 300)}`), { status: r.status });
    return raw ? JSON.parse(raw) : null;
  }
  const query = (where = {}, extra = {}) => {
    const q = new URLSearchParams(extra);
    for (const [col, v] of Object.entries(where)) q.append(col, v === null ? "is.null" : `eq.${v}`);
    return q.toString();
  };
  const rpc = (name, args) => call("POST", `rpc/ld_${name}`, args);
  return {
    list: (table, { where, order, columns = "*" } = {}) =>
      call("GET", `ld_${table}?${query(where, { select: columns, ...(order ? { order: order.join(",") } : {}) })}`),
    async get(table, where, columns = "*") {
      return (await call("GET", `ld_${table}?${query(where, { select: columns, limit: "1" })}`))[0] || null;
    },
    insert: (table, row) => call("POST", `ld_${table}`, row, "return=minimal"),
    upsert: (table, row, onConflict) => call("POST", `ld_${table}?on_conflict=${onConflict}`, row, "resolution=merge-duplicates,return=minimal"),
    update: (table, where, patch) => call("PATCH", `ld_${table}?${query(where)}`, patch, "return=minimal"),
    remove: (table, where) => call("DELETE", `ld_${table}?${query(where)}`, undefined, "return=minimal"),
    // uma única ida ao banco para sessão, revisão, projetor e posição dos slides
    poll: (tokenHash, massId) => rpc("poll", { p_token: tokenHash, p_mass: massId }),
    touch: () => rpc("touch", {}),
    setScreen: massId => rpc("set_screen", { p_mass: massId }),
    cleanup: limit => rpc("cleanup", { p_limit: limit }),
    loginAttempt: (ipKey, loginKey) => rpc("login_attempt", { p_ip_key: ipKey, p_login_key: loginKey })
  };
}
