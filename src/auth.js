import { HttpError } from "./http.js";
import { randomToken, sha256, verifyPassword } from "./security.js";

const SESSION_SECONDS = 14 * 24 * 60 * 60;

// Perfis com usuário fixo. A senha de cada um é um segredo do Cloudflare; o usuário pode ser trocado por variável.
const FIXED_ROLES = [
  { role: "admin", user: "admin", userVar: "ADMIN_USER", secretVar: "ADMIN_PASSWORD" },
  { role: "coord", user: "coordenador", userVar: "COORD_USER", secretVar: "COORD_PASSWORD" },
  { role: "projector", user: "projetor", userVar: "PROJECTOR_USER", secretVar: "PROJECTOR_PASSWORD" },
  { role: "sound", user: "som", userVar: "SOUND_USER", secretVar: "SOUND_PASSWORD" },
  { role: "pascom", user: "pascom", userVar: "PASCOM_USER", secretVar: "PASCOM_PASSWORD" }
];

/** Logins que um ministério não pode usar: os padrões e os que foram trocados por variável. */
export function reservedLogins(env) {
  const logins = FIXED_ROLES.flatMap(({ user, userVar }) => [user, env[userVar]]);
  return new Set(logins.filter(Boolean).map(login => String(login).toLowerCase()));
}

async function identify(store, env, name, password) {
  const passwordHash = await sha256(password);
  for (const { role, user, userVar, secretVar } of FIXED_ROLES) {
    const secret = env[secretVar];
    const expected = String(env[userVar] || user).toLowerCase();
    if (secret && name === expected && passwordHash === await sha256(secret)) return { role, ministryId: null };
  }
  const ministry = await store.get("ministries", { login: name }, "id,password_hash");
  if (ministry && await verifyPassword(password, ministry.password_hash)) return { role: "ministry", ministryId: ministry.id };
  return null;
}

/** Confere login e senha (com limite de tentativas) e abre uma sessão de 14 dias. */
export async function login({ req, env, store }, data) {
  const name = String(data.login || "").trim().toLowerCase().slice(0, 40);
  const password = String(data.password || "");
  const attemptKey = `${req.headers.get("cf-connecting-ip") || "local"}|${name}`;

  if (!await store.loginAttempt(attemptKey, `*|${name}`)) {
    throw new HttpError(429, "Muitas tentativas. Aguarde 15 minutos e tente de novo.");
  }
  const identity = await identify(store, env, name, password);
  if (!identity) throw new HttpError(401, "Login ou senha incorretos.");

  await store.remove("login_attempts", { key: attemptKey });
  const token = randomToken();
  await store.insert("sessions", {
    token_hash: await sha256(token),
    role: identity.role,
    ministry_id: identity.ministryId,
    expires_at: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  });
  return { token, user: identity };
}
