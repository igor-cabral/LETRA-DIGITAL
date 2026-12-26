import { listenText, listening } from "../economy.js";
import { live } from "../state.js";
import { shell } from "../ui.js";
import { $ } from "../util.js";
import { ic } from "../icons.js";
import { massList } from "./mass-list.js";

/** Mostra se o navegador já guardou o necessário para continuar sem internet. */
function showOfflineStatus() {
  const set = (ok, text) => {
    const element = $("#offline-status");
    if (element) {
      element.textContent = text;
      element.className = `pill ${ok ? "green" : "orange"}`;
    }
  };
  if (!("serviceWorker" in navigator)) return set(false, "Sem modo offline: abra por localhost ou HTTPS");
  navigator.serviceWorker.ready.then(() => set(true, live.online ? "Pronto para funcionar sem internet" : "Sem internet: usando a cópia salva"));
}

export function projectorView() {
  shell("Projetor", `<div class="page-head"><div><h1>Projetor</h1><div class="muted">A missa abre sozinha 5 minutos antes, ou escolha abaixo.</div></div><div class="row"><button data-action="sync">${ic("refresh")}Atualizar</button><span class="pill" id="offline-status">Guardando para uso sem internet...</span></div></div>${massList("project", "Projetar")}<p class="muted">Passador USB: avançar/voltar. Teclas B ou ponto: escurecer (mostra a logo). Esc: sair da projeção.</p><div class="card"><span class="pill ${listening() ? "green" : ""}" id="listen-status">${listenText()}</span><p class="muted" style="margin:10px 0 0">Para economizar, este computador só consulta o servidor durante a projeção e de 30 min antes até 3 h depois do horário das missas. Em outros momentos, para ver mudanças, clique em <b>Atualizar</b> ou recarregue a página.</p></div>`);
  showOfflineStatus();
}
