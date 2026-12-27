import { CAN } from "../../public/js/shared/roles.js";
import { inControlWindow } from "../../public/js/shared/rules.js";
import { massStart } from "../domain/schedule.js";
import { HttpError } from "../http.js";
import { ANY, route } from "../router.js";

// Quem opera a projeção a qualquer momento. O ministério só pode controlar a própria missa, na janela de horário.
const OPERATORS = CAN.operate;
const MAX_SLIDE_INDEX = 5000;

const screenOf = state => ({ massId: state.screen?.massId || null, seq: Number(state.screen?.seq || 0) });

/** Qual missa o projetor deve exibir. */
async function setScreen({ store, body }) {
  const { massId } = await body();
  const id = massId ? String(massId) : null;
  if (id && !await store.get("masses", { id }, "id")) throw new HttpError(404, "Missa não encontrada.");
  return store.setScreen(id);
}

function getLive({ state }) {
  if (!state.mass) throw new HttpError(404, "Missa não encontrada.");
  const live = state.live || { current_index: 0, black: 0, updated_at: null };
  return { ...live, rev: Number(state.rev), screen: screenOf(state) };
}

async function putLive({ store, env, user, state, body }) {
  const mass = state.mass;
  if (!mass) throw new HttpError(404, "Missa não encontrada.");
  if (user.role === "ministry") {
    if (user.ministry_id !== mass.ministry_id) throw new HttpError(403, "Sem permissão para controlar esta missa.");
    if (!inControlWindow(massStart(mass, env))) {
      throw new HttpError(403, "O controle será liberado cinco minutos antes do horário da missa.");
    }
  }
  const { currentIndex, black } = await body();
  await store.upsert("live_states", {
    mass_id: mass.id,
    current_index: Math.max(0, Math.min(MAX_SLIDE_INDEX, Math.trunc(Number(currentIndex)) || 0)),
    black: black ? 1 : 0,
    updated_at: new Date().toISOString()
  }, "mass_id");
  return { ok: true };
}

// O parâmetro se chama `massId` nestas rotas: é ele que faz a consulta de sessão já trazer a posição dos slides.
export const liveRoutes = [
  route("GET", "/rev", ANY, ({ state }) => ({ rev: Number(state.rev) })),
  route("GET", "/screen", ANY, ({ state }) => ({ ...screenOf(state), rev: Number(state.rev) })),
  route("PUT", "/screen", OPERATORS, setScreen),
  route("GET", "/live/:massId", ANY, getLive),
  route("PUT", "/live/:massId", [...OPERATORS, "ministry"], putLive)
];
