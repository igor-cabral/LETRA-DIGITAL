import { editing, catalog, session } from "../state.js";
import { adminView } from "./admin.js";
import { coordinationView } from "./coordination.js";
import { editorView } from "./editor.js";
import { ministryView } from "./ministry.js";
import { pascomView } from "./pascom.js";
import { projectorView } from "./projector.js";
import { soundView } from "./sound.js";

const HOME = {
  admin: adminView,
  coord: coordinationView,
  pascom: pascomView,
  ministry: ministryView,
  sound: soundView,
  projector: projectorView
};

const EDITORS = ["admin", "coord", "sound", "ministry"];

/** Mostra a tela inicial do perfil logado (ou o editor de letras, se houver uma celebração aberta). */
export function showHome() {
  const { role } = session.me;
  if (editing.massId && EDITORS.includes(role)) {
    if (catalog.masses.some(mass => mass.id === editing.massId)) return editorView();
    editing.massId = null; // a celebração foi excluída enquanto o editor estava aberto
  }
  return HOME[role]();
}
