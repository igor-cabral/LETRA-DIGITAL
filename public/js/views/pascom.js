import { shell } from "../ui.js";
import { afterNoticesRender, noticesPanel } from "./notices.js";

/** A PASCOM só cria e edita avisos. */
export function pascomView() {
  shell("PASCOM", `<div class="page-head"><div><h1>Avisos da comunidade</h1><div class="muted">Os avisos entram nos slides antes do canto final.</div></div><span class="pill">PASCOM</span></div>${noticesPanel()}`);
  afterNoticesRender();
}
