import { live } from "../state.js";
import { shell } from "../ui.js";
import { ic } from "../icons.js";
import { massList } from "./mass-list.js";

export function soundView() {
  const header = `<div class="page-head"><div><h1>Controle do projetor</h1><div class="muted">Escolha a missa exibida e controle os slides a qualquer momento.</div></div><div class="row"><button data-action="sync">${ic("refresh")}Atualizar</button><span class="pill">Responsável do som</span></div></div>`;
  const status = live.screenMass
    ? `<div class="row" style="margin-bottom:12px"><button class="danger" data-action="screen-off">${ic("stop")}Encerrar projeção</button></div>`
    : `<div class="card"><span class="pill orange">O projetor está sem apresentação</span></div>`;
  shell("Som", `${header}${status}${massList("sound-open", "Mostrar e controlar", true)}`);
}
