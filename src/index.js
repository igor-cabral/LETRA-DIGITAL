import { supabaseStore } from "./store-supabase.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const text = (s, status = 200) => new Response(s, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
const uid = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// o limite de tentativas protege as senhas; poucas iterações cabem no tempo de CPU do plano gratuito
const ITERATIONS = 25000;
async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16)), iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return `${iterations}:${b64(salt)}:${b64(bits)}`;
}
async function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length < 2) return false;
  if (parts.length === 2) parts.unshift("100000"); // senhas criadas nas versões anteriores
  const [iterations, salt, expected] = parts;
  const actual = await hashPassword(password, unb64(salt), Number(iterations));
  return actual.split(":")[2] === expected;
}
const newPin = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(token));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function body(req) {
  try { return await req.json(); } catch { return {}; }
}
function need(user, roles) { return !!user && roles.includes(user.role); }
// o Worker roda em UTC: o horário da missa precisa do fuso da paróquia
function dateTime(m, env) { return new Date(`${m.date}T${m.time}:00${env.TZ_OFFSET || "-03:00"}`); }
function canControlNow(m, env) {
  const start = dateTime(m, env).getTime();
  const now = Date.now();
  return now >= start - 5 * 60 * 1000 && now <= start + 5 * 60 * 60 * 1000;
}
const NOTICE_COLORS = ["#60CAF3","#F2AA84","#E59EDD","#A6CAEC","#E0B34A","#B4E5A2","#D86DCB","#FFFF00","#4E95D9"];
function noticeData(d) {
  const icon = String(d.icon || "alerta");
  return {
    title: String(d.title || "").trim().slice(0, 30),
    subtitle: String(d.subtitle || "").trim().slice(0, 45),
    body: String(d.body || "").trim().slice(0, 600),
    color: NOTICE_COLORS.includes(d.color) ? d.color : NOTICE_COLORS[0],
    icon: /^[a-z]{1,20}$/.test(icon) || (/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(icon) && icon.length < 700000) ? icon : "alerta"
  };
}
const listNotices = store => store.list("notices", { where: { active: 1 }, order: ["position", "created_at"] });
const DAY = 24 * 60 * 60 * 1000;
// missas saem sozinhas 1 dia depois do horário de início
async function cleanup(env, store) {
  const [, sign, h, m] = (env.TZ_OFFSET || "-03:00").match(/([+-])(\d\d):(\d\d)/);
  const offset = (sign === "-" ? -1 : 1) * (Number(h) * 60 + Number(m)) * 60000;
  await store.cleanup(new Date(Date.now() - DAY + offset).toISOString().slice(0, 16));
}
function massError(d, env) {
  if (!String(d.title || "").trim() || !/^\d{4}-\d\d-\d\d$/.test(d.date) || !/^\d\d:\d\d$/.test(d.time)) return "Preencha nome, data e horário.";
  if (dateTime(d, env).getTime() <= Date.now() - DAY) return "Essa data já passou há mais de um dia.";
  return null;
}
function getStore(env) {
  if (env.STORE) return env.STORE; // testes no computador
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  return supabaseStore(env);
}
// diz o que falta configurar, sem revelar segredos
async function health(store) {
  if (!store) return json({ ok: false, app: "LetraDigital", problema: "Falta a variável SUPABASE_URL ou o segredo SUPABASE_SECRET_KEY no Cloudflare." }, 503);
  try { await store.poll("", null); }
  catch (e) {
    const problema = [401, 403].includes(e.status) ? "O Supabase recusou a chave ou a permissão: confira o SUPABASE_SECRET_KEY e rode supabase/schema.sql."
      : e.status === 404 ? "Banco sem as tabelas: rode supabase/schema.sql no SQL Editor." : "Não foi possível falar com o Supabase.";
    return json({ ok: false, app: "LetraDigital", problema }, 503);
  }
  return json({ ok: true, app: "LetraDigital" });
}
async function login(req, env, store) {
  const data = await body(req);
  const name = String(data.login || "").trim().toLowerCase().slice(0, 40);
  const password = String(data.password || "");
  const ipKey = `${req.headers.get("cf-connecting-ip") || "local"}|${name}`;
  if (!await store.loginAttempt(ipKey, `*|${name}`)) return json({ error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." }, 429);

  let role = null, ministryId = null;
  const fixed = [
    ["coord", env.COORD_USER || "coordenador", env.COORD_PASSWORD],
    ["projector", env.PROJECTOR_USER || "projetor", env.PROJECTOR_PASSWORD],
    ["sound", env.SOUND_USER || "som", env.SOUND_PASSWORD],
    ["pascom", env.PASCOM_USER || "pascom", env.PASCOM_PASSWORD]
  ];
  for (const [r, user, secret] of fixed) {
    if (secret && name === String(user).toLowerCase() && await tokenHash(password) === await tokenHash(secret)) { role = r; break; }
  }
  if (!role) {
    const ministry = await store.get("ministries", { login: name }, "id,password_hash");
    if (ministry && await verifyPassword(password, ministry.password_hash)) { role = "ministry"; ministryId = ministry.id; }
  }
  if (!role) return json({ error: "Login ou senha incorretos." }, 401);

  await store.remove("login_attempts", { key: ipKey });
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, "");
  const expires = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14;
  await store.insert("sessions", { token_hash: await tokenHash(token), role, ministry_id: ministryId, expires_at: expires });
  return json({ token, user: { role, ministryId } });
}
async function handleApi(req, env) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, "") || "/";
  const method = req.method;
  const store = getStore(env);

  if (path === "/health" && method === "GET") return health(store);
  if (!store) return json({ error: "Servidor ainda sem banco configurado." }, 503);
  if (path === "/login" && method === "POST") return login(req, env, store);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const hash = token ? await tokenHash(token) : "";
  if (path === "/logout" && method === "POST") {
    if (token) await store.remove("sessions", { token_hash: hash });
    return json({ ok: true });
  }
  const liveMatch = path.match(/^\/live\/([^/]+)$/);
  const state = token ? await store.poll(hash, liveMatch ? liveMatch[1] : null) : null;
  const user = state?.user;
  if (!user) return json({ error: "Sessão expirada. Entre novamente." }, 401);
  const screen = () => ({ massId: state.screen?.massId || null, seq: Number(state.screen?.seq || 0) });

  if (path === "/me" && method === "GET") return json({ role: user.role, ministryId: user.ministry_id });

  // qual missa o projetor deve exibir
  if (path === "/screen" && method === "GET") return json({ ...screen(), rev: Number(state.rev) });
  if (path === "/screen" && method === "PUT") {
    if (!need(user, ["projector", "sound", "coord"])) return json({ error: "Sem permissão." }, 403);
    const d = await body(req);
    const massId = d.massId ? String(d.massId) : null;
    if (massId && !await store.get("masses", { id: massId }, "id")) return json({ error: "Missa não encontrada." }, 404);
    return json(await store.setScreen(massId));
  }

  if (path === "/rev" && method === "GET") return json({ rev: Number(state.rev) });

  if (liveMatch && method === "GET") {
    if (!state.mass) return json({ error: "Missa não encontrada." }, 404);
    return json({ ...(state.live || { current_index: 0, black: 0, updated_at: null }), rev: Number(state.rev), screen: screen() });
  }
  if (liveMatch && method === "PUT") {
    const m = state.mass;
    if (!m) return json({ error: "Missa não encontrada." }, 404);
    const allowed = user.role === "projector" || user.role === "sound" || user.role === "coord" ||
      (user.role === "ministry" && user.ministry_id === m.ministry_id);
    if (!allowed) return json({ error: "Sem permissão para controlar esta missa." }, 403);
    if (user.role === "ministry" && !canControlNow(m, env)) return json({ error: "O controle será liberado cinco minutos antes do horário da missa." }, 403);
    const d = await body(req);
    const index = Math.max(0, Math.min(5000, Math.trunc(Number(d.currentIndex)) || 0));
    await store.upsert("live_states", { mass_id: m.id, current_index: index, black: d.black ? 1 : 0, updated_at: new Date().toISOString() }, "mass_id");
    return json({ ok: true });
  }

  if (path === "/ministries" && method === "GET") {
    if (!need(user, ["coord", "pascom"])) return json({ error: "Sem permissão." }, 403);
    return json(await store.list("ministries", { columns: "id,name,login,created_at", order: ["name"] }));
  }
  if (path === "/ministries" && method === "POST") {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    const d = await body(req);
    const name = String(d.name || "").trim().slice(0, 80);
    if (!name) return json({ error: "Informe o nome do ministério." }, 400);
    const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\b(ministerio|de|da|do|musica)\b/g, "").replace(/[^a-z0-9]/g, "").slice(0, 12) || "ministerio";
    const taken = new Set(["coordenador", "pascom", "projetor", "som",
      ...[env.COORD_USER, env.PASCOM_USER, env.PROJECTOR_USER, env.SOUND_USER].filter(Boolean).map(x => String(x).toLowerCase()),
      ...(await store.list("ministries", { columns: "login" })).map(m => m.login)]);
    let loginName = base, n = 2;
    while (taken.has(loginName)) loginName = `${base}${n++}`;
    const password = newPin(), id = uid();
    await store.insert("ministries", { id, name, login: loginName, password_hash: await hashPassword(password) });
    return json({ id, name, login: loginName, password }, 201);
  }
  const minMatch = path.match(/^\/ministries\/([^/]+)(?:\/(reset))?$/);
  if (minMatch && method === "POST" && minMatch[2] === "reset") {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    const password = newPin();
    await store.update("ministries", { id: minMatch[1] }, { password_hash: await hashPassword(password) });
    await store.remove("sessions", { ministry_id: minMatch[1] }); // quem usava a senha antiga sai
    return json({ password });
  }
  if (minMatch && method === "DELETE" && !minMatch[2]) {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    await store.remove("sessions", { ministry_id: minMatch[1] });
    await store.remove("ministries", { id: minMatch[1] });
    await store.touch();
    return json({ ok: true });
  }

  if (path === "/masses" && method === "GET") {
    await cleanup(env, store);
    const [rows, names] = await Promise.all([
      store.list("masses", { where: user.role === "ministry" ? { ministry_id: user.ministry_id } : {}, order: ["date", "time"] }),
      store.list("ministries", { columns: "id,name" })
    ]);
    const nameOf = new Map(names.map(x => [x.id, x.name]));
    return json(rows.map(m => ({ ...m, ministry_name: nameOf.get(m.ministry_id) || null, sections: safeJSON(m.sections_json, []) })));
  }
  const massFields = d => ({ title: String(d.title).trim().slice(0, 120), date: d.date, time: d.time, ministry_id: d.ministryId || null });
  if (path === "/masses" && method === "POST") {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    const d = await body(req);
    const invalid = massError(d, env);
    if (invalid) return json({ error: invalid }, 400);
    const id = uid();
    await store.insert("masses", { id, ...massFields(d), sections_json: JSON.stringify(defaultSections()) });
    await store.touch();
    return json({ id }, 201);
  }
  const massMatch = path.match(/^\/masses\/([^/]+)$/);
  if (massMatch && method === "PATCH") {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    const d = await body(req);
    const invalid = massError(d, env);
    if (invalid) return json({ error: invalid }, 400);
    await store.update("masses", { id: massMatch[1] }, massFields(d));
    await store.touch();
    return json({ ok: true });
  }
  if (massMatch && method === "DELETE") {
    if (!need(user, ["coord"])) return json({ error: "Sem permissão." }, 403);
    await store.remove("masses", { id: massMatch[1] });
    await store.touch();
    return json({ ok: true });
  }
  const contentMatch = path.match(/^\/masses\/([^/]+)\/content$/);
  if (contentMatch && method === "PUT") {
    const m = await store.get("masses", { id: contentMatch[1] }, "id,ministry_id");
    if (!m) return json({ error: "Missa não encontrada." }, 404);
    if (!(user.role === "coord" || (user.role === "ministry" && user.ministry_id === m.ministry_id))) return json({ error: "Sem permissão." }, 403);
    const d = await body(req);
    if (!Array.isArray(d.sections)) return json({ error: "Partes inválidas." }, 400);
    const sections = d.sections.slice(0, 40).map(s => ({
      id: String(s.id || uid()), name: String(s.name || "Nova parte").slice(0, 60),
      text: String(s.text || "").slice(0, 50000)
    }));
    await store.update("masses", { id: m.id }, { sections_json: JSON.stringify(sections) });
    await store.touch();
    return json({ ok: true });
  }

  if (path === "/notices" && method === "GET") return json(await listNotices(store));
  const noticeMatch = path.match(/^\/notices(?:\/([^/]+?)(\/move)?)?$/);
  if (noticeMatch && method !== "GET") {
    if (!need(user, ["coord", "pascom"])) return json({ error: "Sem permissão." }, 403);
    const [, id, move] = noticeMatch;
    if (method === "POST" && !id) {
      const n = noticeData(await body(req)), newId = uid();
      if (!n.subtitle || !n.body) return json({ error: "Informe subtítulo e texto do aviso." }, 400);
      const position = Math.max(0, ...(await store.list("notices", { columns: "position" })).map(x => x.position)) + 1;
      await store.insert("notices", { id: newId, ...n, position });
      await store.touch();
      return json({ id: newId }, 201);
    }
    if (method === "PUT" && id && !move) {
      const n = noticeData(await body(req));
      if (!n.subtitle || !n.body) return json({ error: "Informe subtítulo e texto do aviso." }, 400);
      await store.update("notices", { id }, n);
      await store.touch();
      return json({ ok: true });
    }
    if (method === "POST" && move) {
      const d = await body(req), list = await listNotices(store);
      const i = list.findIndex(x => x.id === id), j = i + (Number(d.dir) < 0 ? -1 : 1);
      if (i >= 0 && list[j]) {
        [list[i], list[j]] = [list[j], list[i]];
        for (let k = 0; k < list.length; k++) await store.update("notices", { id: list[k].id }, { position: k + 1 });
        await store.touch();
      }
      return json({ ok: true });
    }
    if (method === "DELETE" && id && !move) {
      await store.remove("notices", { id });
      await store.touch();
      return json({ ok: true });
    }
  }

  return json({ error: "Rota não encontrada." }, 404);
}

function safeJSON(s, fallback) { try { return JSON.parse(s); } catch { return fallback; } }
function defaultSections() {
  return [
    ["Entrada",""],["Ato Penitencial",""],["Glória",""],["Salmo",""],["Aclamação",""],
    ["Ofertório",""],["Santo",""],["Cordeiro",""],["Comunhão",""],["Pós-Comunhão",""],["Canto Final",""]
  ].map(([name,text]) => ({ id: uid(), name, text }));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await handleApi(req, env); }
    catch (e) {
      console.error(e.message);
      return json({ error: "Erro interno no servidor." }, 500);
    }
  },
  // de hora em hora: apaga o que venceu (e mantém o projeto do Supabase em uso)
  async scheduled(event, env) {
    const store = getStore(env);
    if (store) await cleanup(env, store);
  }
};
