// Apresentação ao vivo: o projetor desenha os slides em tela cheia; o celular do ministério e a tela do som
// controlam. Todos consultam o servidor 1 vez por segundo e compartilham a mesma posição.

import { api, send } from "./api.js";
import { makeDeck, readOffline, refresh, saveOffline } from "./data.js";
import { fontsReady } from "./slides/fonts.js";
import { fitSlides, slideHTML } from "./slides/render.js";
import { catalog, editing, live, session, sync } from "./state.js";
import { hud, liveFrame, stage, toast } from "./ui.js";
import { $, clamp, controlAvailable, massStart } from "./util.js";
import { renderControl } from "./views/control.js";
import { showHome } from "./views/index.js";
import { projectorView } from "./views/projector.js";
import { soundView } from "./views/sound.js";

const POLL_INTERVAL = 1000;
const IDLE_AFTER = 30 * 60 * 1000;  // parado há tanto tempo, consulta menos
const IDLE_INTERVAL = 5000;
const SHARED_ROLES = ["projector", "sound"];

// ── desenho ───────────────────────────────────────────────────────────────────

function drawStage() {
  if (!live.deck.length) return;
  live.index = clamp(live.index, 0, live.deck.length - 1);
  liveFrame.innerHTML = slideHTML(live.black ? { type: "descanso" } : live.deck[live.index]);
  hud.textContent = `${live.index + 1} / ${live.deck.length}`;
  fitSlides(stage);
}

/** Redesenha o que está na tela: a projeção, ou o painel de controle. */
function redraw() {
  if (!stage.classList.contains("hidden")) drawStage();
  else if ($(".control-wrap")) renderControl();
}

/** Tela inicial do perfil. O som, ao voltar, também confere o que está no projetor. */
export function goHome() {
  showHome();
  if (session.me.role === "sound") followScreen();
}

// ── posição dos slides ────────────────────────────────────────────────────────

/** Envia a posição atual. Os envios saem em fila, para a internet não entregar um slide antigo depois do novo. */
function sendLive() {
  live.sendSeq++;
  live.sending++;
  live.lastChange = Date.now();
  saveOffline();
  const massId = live.massId;
  const position = { currentIndex: live.index, black: live.black };
  live.sendQueue = live.sendQueue.then(async () => {
    try {
      await send("PUT", `/live/${massId}`, position);
      live.pendingSpot = false;
    } catch (error) {
      if (live.projector && error.offline) live.pendingSpot = true; // segue sozinho e envia a posição depois
      else if (!live.projector) toast(error.message);
    } finally {
      live.sending--;
      saveOffline();
    }
  });
  return live.sendQueue;
}

export async function goTo(index, { clearBlack = true } = {}) {
  live.index = index;
  if (clearBlack) live.black = false;
  redraw();
  await sendLive();
}

export const changeSlide = async delta => {
  if (live.massId) await goTo(clamp(live.index + delta, 0, live.deck.length - 1));
};

export async function setBlack(value) {
  live.black = value;
  redraw();
  await sendLive();
}

// ── acompanhar o servidor ─────────────────────────────────────────────────────

/** O conteúdo mudou: recarrega e mantém na tela o mesmo slide. */
async function reloadContent() {
  await refresh();
  const mass = catalog.masses.find(m => m.id === live.massId);
  if (!mass) return false;
  const seen = live.deck.slice(0, live.index + 1).map(slide => slide.key).reverse();
  live.deck = makeDeck(mass);
  const key = seen.find(k => live.deck.some(slide => slide.key === k));
  live.index = Math.max(0, live.deck.findIndex(slide => slide.key === key));
  return true;
}

async function pollLive() {
  if (!live.massId || live.polling) return;
  // economiza o limite gratuito: celular com a tela apagada não consulta; parado há 30 min, consulta a cada 5 s
  if (!live.projector && document.hidden) return;
  const now = Date.now();
  if (now - live.lastChange > IDLE_AFTER && now - live.lastPoll < IDLE_INTERVAL) return;

  live.lastPoll = now;
  live.polling = true;
  const seq = live.sendSeq;
  const busy = live.sending;
  const wasOnline = live.online;
  try {
    const state = await api(`/live/${live.massId}`);
    live.online = true;
    if (!live.massId) return;

    if (SHARED_ROLES.includes(session.me.role) && (live.pendingScreen || live.screenSeq === null || state.screen.seq > live.screenSeq)) {
      const before = live.massId;
      await followScreen(state.screen);
      if (live.massId !== before) return;
    }
    if (live.projector && live.pendingSpot) { // o que foi feito sem internet prevalece
      await sendLive();
      return;
    }
    if (state.rev !== catalog.rev) {
      live.lastChange = now;
      if (await reloadContent()) {
        redraw();
        if (live.projector) await sendLive(); // só o projetor grava a nova posição
      } else {
        leaveMass();
      }
    } else if (seq === live.sendSeq && !live.sending && !busy && (Number(state.current_index) !== live.index || !!state.black !== live.black)) {
      live.lastChange = now;
      live.index = Number(state.current_index) || 0;
      live.black = !!state.black;
      redraw();
      saveOffline();
    } else if (!wasOnline) {
      redraw();
    }
  } catch (error) {
    if (error.status === 404) {
      leaveMass();
    } else { // mantém os slides carregados
      live.online = false;
      if (wasOnline && $(".control-wrap")) renderControl();
    }
  } finally {
    live.polling = false;
  }
}

function startPolling() {
  clearInterval(live.pollTimer);
  live.lastChange = Date.now();
  live.lastPoll = 0;
  live.pollTimer = setInterval(pollLive, POLL_INTERVAL);
}

// ── projetor ──────────────────────────────────────────────────────────────────

export async function startPresentation(massId, projector = false) {
  await fontsReady;
  const mass = catalog.masses.find(m => m.id === massId);
  if (!mass) return;
  const saved = readOffline()?.spot;
  Object.assign(live, { massId, deck: makeDeck(mass), index: 0, black: false, projector, pendingSpot: false });
  if (saved?.massId === massId) Object.assign(live, { index: saved.index, black: saved.black, pendingSpot: saved.pending });

  stage.classList.remove("hidden");
  drawStage();
  if (!live.pendingSpot) {
    try {
      const state = await api(`/live/${massId}`);
      live.index = Number(state.current_index) || 0;
      live.black = !!state.black;
      drawStage();
    } catch { /* sem conexão: segue na posição guardada */ }
  }
  saveOffline();
  startPolling();
  if (projector) document.documentElement.requestFullscreen?.().catch(() => {});
}

export function stopPresentation() {
  clearInterval(live.pollTimer);
  stage.classList.add("hidden");
  Object.assign(live, { massId: null, deck: [], pendingSpot: false });
  saveOffline();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

/** A missa em exibição foi excluída. */
function leaveMass() {
  if (live.projector) {
    stopPresentation();
    projectorView();
  } else {
    leaveControl();
    editing.massId = null;
    goHome();
    toast("Essa missa não existe mais.");
  }
}

/** 5 minutos antes, o projetor abre a missa sozinho (uma única vez por missa). */
export async function autoOpen() {
  if (session.me?.role !== "projector") return;
  const due = catalog.masses.filter(controlAvailable).sort((a, b) => massStart(b) - massStart(a))[0];
  if (!due || live.autoOpened.has(due.id)) return;
  live.autoOpened.add(due.id);
  if (live.massId !== due.id) await openOnProjector(due.id);
}

// ── qual missa o projetor exibe ───────────────────────────────────────────────

export async function publishScreen(massId) {
  live.screenMass = massId;
  try {
    live.screenSeq = (await send("PUT", "/screen", { massId })).seq;
    live.pendingScreen = false;
  } catch (error) {
    if (error.offline && session.me?.role === "projector") live.pendingScreen = true;
    else toast(error.message);
  }
}

export async function openOnProjector(massId) {
  await startPresentation(massId, true);
  await publishScreen(massId);
}

/** O projetor obedece a escolha do som; o som acompanha o que está no projetor. */
export async function followScreen(screenState) {
  if (live.screenBusy || !SHARED_ROLES.includes(session.me?.role)) return;
  live.screenBusy = true;
  try {
    if (live.pendingScreen) {
      await publishScreen(live.screenMass);
      return;
    }
    const screen = screenState || await api("/screen");
    if (screen.rev !== undefined) sync.seenRev = screen.rev;
    if (live.screenSeq !== null && screen.seq <= live.screenSeq) return; // resposta antiga não desfaz a escolha mais nova
    live.screenSeq = screen.seq;
    live.screenMass = screen.massId;
    if (screen.massId && !catalog.masses.some(m => m.id === screen.massId)) await refresh();

    if (session.me.role === "projector") {
      if (!screen.massId) {
        if (live.massId) {
          stopPresentation();
          projectorView();
        }
      } else if (screen.massId !== live.massId) {
        await startPresentation(screen.massId, true);
      }
    } else if ($(".control-wrap")) {
      if (screen.massId && screen.massId !== live.massId) await openControl(screen.massId);
      else renderControl();
    } else {
      soundView();
    }
  } catch { /* sem conexão: tenta de novo */ } finally {
    live.screenBusy = false;
  }
}

// ── controle (celular e som) ──────────────────────────────────────────────────

export async function openControl(massId) {
  await fontsReady;
  const mass = catalog.masses.find(m => m.id === massId);
  if (!mass) return;
  Object.assign(live, { massId, deck: makeDeck(mass), index: 0, black: false, projector: false });
  renderControl();
  try {
    const state = await api(`/live/${massId}`);
    live.index = Number(state.current_index) || 0;
    live.black = !!state.black;
    renderControl();
  } catch { /* o primeiro desenho já está na tela */ }
  startPolling();
}

export function leaveControl() {
  clearInterval(live.pollTimer);
  live.massId = null;
}
