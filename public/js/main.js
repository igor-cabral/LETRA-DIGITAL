// Ponto de entrada: liga os eventos, o vigia do modo economia e o modo offline, e abre o aplicativo.

import "./actions.js";
import "./forms.js";
import "./keyboard.js";
import { loadApp } from "./session.js";
import { startWatching } from "./watch.js";

startWatching();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
loadApp();
