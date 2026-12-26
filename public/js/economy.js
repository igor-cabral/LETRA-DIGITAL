// Modo economia: o projetor e o som só consultam o servidor durante a projeção ou perto do horário
// das missas. Fora disso, não fazem nenhum pedido; para ver mudanças, clica-se em "Atualizar".

import { catalog, live } from "./state.js";
import { massStart } from "./util.js";

const LISTEN_BEFORE = 30 * 60 * 1000;
const LISTEN_AFTER = 3 * 60 * 60 * 1000;

export function listening() {
  if (live.massId) return true;
  const now = Date.now();
  return catalog.masses.some(mass => {
    const start = massStart(mass);
    return now >= start - LISTEN_BEFORE && now <= start + LISTEN_AFTER;
  });
}

export const listenText = () =>
  live.massId || listening() ? "Acompanhando o som e a coordenação" : "Modo economia: sem consultas";
