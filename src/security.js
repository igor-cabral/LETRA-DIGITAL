// Senhas, tokens e identificadores. Só usa a Web Crypto, que existe no Worker e no Node.

const encoder = new TextEncoder();
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// O limite de tentativas protege as senhas; poucas iterações cabem no tempo de CPU do plano gratuito.
const ITERATIONS = 25_000;
const LEGACY_ITERATIONS = 100_000; // hashes antigos, guardados como "sal:hash"

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return toBase64(bits);
}

/** Formato guardado: `iterações:sal:hash`. */
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${ITERATIONS}:${toBase64(salt)}:${await derive(password, salt, ITERATIONS)}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length < 2 || parts.length > 3) return false;
  const [iterations, salt, expected] = parts.length === 2 ? [LEGACY_ITERATIONS, ...parts] : parts;
  try {
    return await derive(password, fromBase64(salt), Number(iterations)) === expected;
  } catch {
    return false; // hash guardado com formato inválido
  }
}

export async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export const uid = () => crypto.randomUUID();

/** Token de sessão: 256 bits aleatórios, só letras e números. */
export const randomToken = () => toBase64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, "");

/** Senha numérica de 6 dígitos para os ministérios. */
export const newPin = () => String(100_000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900_000);
