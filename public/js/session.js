// Entrar, sair e abrir o aplicativo (com a cópia guardada quando não há internet).

import { api, send } from "./api.js";
import { readOffline, refresh } from "./data.js";
import { saveNow } from "./editor.js";
import { autoOpen, followScreen, goHome, startPresentation, stopPresentation } from "./live.js";
import { fontsReady } from "./slides/fonts.js";
import { OFFLINE_KEY, TOKEN_KEY, catalog, editing, live, resetNoticeForm, session } from "./state.js";
import { loginView, waitingView } from "./views/login.js";
import { projectorView } from "./views/projector.js";

const RETRY_DELAY = 4000;

function clearSession() {
  Object.assign(session, { token: "", me: null });
  Object.assign(live, { screenSeq: null, screenMass: null });
  live.autoOpened.clear();
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(OFFLINE_KEY);
}

/** Sem internet: o projetor abre com a cópia guardada e, se estava projetando, volta ao mesmo slide. */
async function openFromOfflineCopy(copy) {
  session.me = copy.me;
  Object.assign(catalog, { masses: copy.masses, notices: copy.notices, rev: copy.rev, ...(copy.config ? { config: copy.config } : {}) });
  live.online = false;
  await fontsReady;
  projectorView();
  if (copy.spot) {
    live.autoOpened.add(copy.spot.massId);
    await startPresentation(copy.spot.massId, true);
  }
}

export async function loadApp() {
  if (!session.token) return loginView();
  try {
    session.me = await api("/me");
    await refresh();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      return loginView();
    }
    const copy = readOffline();
    if (copy) return openFromOfflineCopy(copy);
    waitingView(); // sem conexão e sem cópia: mantém o login e tenta de novo
    return void setTimeout(loadApp, RETRY_DELAY);
  }
  goHome();
  if (session.me.role === "projector") {
    await followScreen();
    await autoOpen();
  }
}

export async function signIn(credentials) {
  const { token } = await send("POST", "/login", credentials);
  session.token = token;
  localStorage.setItem(TOKEN_KEY, token);
  await loadApp();
}

export async function signOut() {
  await saveNow();
  await send("POST", "/logout").catch(() => {});
  stopPresentation();
  clearSession();
  editing.massId = null;
  editing.massFormId = null;
  resetNoticeForm();
  loginView();
}
