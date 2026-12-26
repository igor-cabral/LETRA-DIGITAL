// Carrega os dados do servidor e guarda a cópia do projetor para funcionar sem internet.

import { api } from "./api.js";
import { buildDeck } from "./slides/deck.js";
import { fontsReady } from "./slides/fonts.js";
import { OFFLINE_KEY, catalog, live, session, sync } from "./state.js";
import { toast } from "./ui.js";

export const makeDeck = mass => buildDeck(mass, catalog.notices);

/** Recarrega missas, avisos (e ministérios, para quem gerencia) a partir do servidor. */
export async function refresh() {
  sync.lastSync = Date.now();
  await fontsReady;
  const rev = (await api("/rev")).rev;
  const [masses, notices] = await Promise.all([api("/masses"), api("/notices")]);
  Object.assign(catalog, { rev, masses, notices }); // só troca tudo junto, nunca pela metade
  if (["coord", "pascom"].includes(session.me.role)) catalog.ministries = await api("/ministries");
  saveOffline();
}

/** Cópia no navegador do projetor, incluindo em que slide ele está, para continuar sem internet. */
export function saveOffline() {
  if (session.me?.role !== "projector") return;
  const spot = live.massId ? { massId: live.massId, index: live.index, black: live.black, pending: live.pendingSpot } : null;
  try {
    localStorage.setItem(OFFLINE_KEY, JSON.stringify({ me: session.me, masses: catalog.masses, notices: catalog.notices, rev: catalog.rev, spot }));
  } catch {
    toast("Sem espaço para guardar os slides neste navegador.");
  }
}

export function readOffline() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_KEY));
  } catch {
    return null;
  }
}
