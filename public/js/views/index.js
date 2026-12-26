import { session } from "../state.js";
import { coordinationView } from "./coordination.js";
import { ministryView } from "./ministry.js";
import { projectorView } from "./projector.js";
import { soundView } from "./sound.js";

// A PASCOM usa o mesmo painel da coordenação (as ações que ela não pode fazer são recusadas pelo servidor).
const HOME = {
  coord: coordinationView,
  pascom: coordinationView,
  ministry: ministryView,
  sound: soundView,
  projector: projectorView
};

/** Mostra a tela inicial do perfil logado. */
export const showHome = () => HOME[session.me.role]();
