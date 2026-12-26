// O servidor só conhece esta interface. Há duas implementações, intercambiáveis:
//   store/supabase.js     produção (Supabase, via API REST)
//   dev/sqlite-store.mjs  testes e uso local (SQLite do Node)
//
//   list(table, { where, order, columns })  -> linhas
//   get(table, where, columns)               -> linha ou null
//   insert(table, row) · upsert(table, row, onConflict) · update(table, where, patch) · remove(table, where)
//   poll(tokenHash, massId)   -> { user, rev, screen, mass, live }  (sessão, revisão e projetor numa ida só)
//   touch()                   -> avisa os aparelhos de que algo mudou (sobe a revisão)
//   setScreen(massId)         -> { massId, seq }
//   cleanup(limitISO)         -> apaga missas vencidas e sessões expiradas
//   loginAttempt(ipKey, loginKey) -> false quando passou do limite de tentativas

import { supabaseStore } from "./supabase.js";

/** Devolve o banco configurado, ou null quando ainda faltam as variáveis do Supabase. */
export function openStore(env) {
  if (env.STORE) return env.STORE; // testes e dev/server.mjs injetam o SQLite
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  return supabaseStore(env);
}
