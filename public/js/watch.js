// Vigia em segundo plano (modo economia): decide quando vale consultar o servidor fora da projeção.

import { api } from "./api.js";
import { refresh } from "./data.js";
import { updatePreview } from "./editor.js";
import { listenText, listening } from "./economy.js";
import { autoOpen, followScreen } from "./live.js";
import { catalog, editing, live, session, sync } from "./state.js";
import { $, controlAvailable } from "./util.js";
import { showHome } from "./views/index.js";
import { ministryView } from "./views/ministry.js";
import { projectorView } from "./views/projector.js";
import { soundView } from "./views/sound.js";

const WATCH_INTERVAL = 5000;
const FOLLOW_INTERVAL = 3000;
const MIN_REFRESH_GAP = 30_000;

const isShared = () => ["projector", "sound"].includes(session.me.role);

/** Botão "Atualizar" e volta para a aba: recarrega tudo e confere o que o som escolheu. */
export async function syncNow() {
  await refresh();
  if (!live.massId) {
    if (session.me.role === "projector") projectorView();
    else if (session.me.role === "sound") soundView();
  }
  await followScreen();
}

/** Redesenha a tela do perfil depois de o conteúdo mudar em outro aparelho. */
function showUpdates() {
  const { role } = session.me;
  if (role === "projector") return projectorView();
  if (editing.massId) { // não sobrescreve o que está sendo digitado: só atualiza a prévia
    if (!$("#preview-list")) return;
    if (catalog.masses.some(m => m.id === editing.massId)) return updatePreview();
    editing.massId = null;
    return showHome();
  }
  if (role === "sound") soundView();
  else if (role === "ministry") ministryView();
  // coordenação, admin e PASCOM não são redesenhadas, para não apagar formulários em preenchimento
}

/** A cada 5 s: abre a missa no projetor, atualiza prévias e libera o botão de controle. */
async function watch() {
  if (!session.me || !session.token) return;
  try {
    if (isShared()) {
      // entrou no horário de uma missa: atualiza uma vez e passa a acompanhar o som
      const now = listening();
      const entered = now && !sync.wasListening && !live.massId;
      sync.wasListening = now;
      if (entered) await syncNow();
      const status = $("#listen-status");
      if (status) {
        status.textContent = listenText();
        status.className = `pill ${now ? "green" : ""}`;
      }
    }

    // projetor e som recebem a revisão junto com a consulta da tela; os outros perfis checam a cada 30 s com a página à vista
    let latest = null;
    if (!live.massId) {
      if (isShared()) {
        latest = listening() ? sync.seenRev : null;
      } else if (!document.hidden && Date.now() - sync.lastRevCheck > MIN_REFRESH_GAP) {
        sync.lastRevCheck = Date.now();
        latest = (await api("/rev")).rev;
      }
    }
    if (latest !== null && latest !== catalog.rev) {
      await refresh();
      showUpdates();
    }

    const button = $("#open-control");
    if (button) {
      const mass = catalog.masses.find(m => m.id === editing.massId);
      button.disabled = !mass || !controlAvailable(mass);
    }
  } catch { /* sem conexão: tenta na próxima */ }
  await autoOpen(); // usa a lista já guardada, funciona também sem internet
}

export function startWatching() {
  setInterval(watch, WATCH_INTERVAL);
  // durante a apresentação, a consulta da tela vai junto com a dos slides
  setInterval(() => {
    if (!live.massId && listening()) followScreen();
  }, FOLLOW_INTERVAL);

  // voltou para esta página: atualiza (no máximo a cada 30 s)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !session.me || !session.token || live.massId || Date.now() - sync.lastSync < MIN_REFRESH_GAP) return;
    if (isShared()) {
      syncNow().catch(() => {});
    } else {
      sync.lastRevCheck = 0;
      watch();
    }
  });
}
