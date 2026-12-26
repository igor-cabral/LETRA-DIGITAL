// Teclado do passador USB (que age como um teclado) e eventos da janela.

import { hasUnsaved, saveNow } from "./editor.js";
import { changeSlide, goTo, publishScreen, setBlack, stopPresentation } from "./live.js";
import { fitSlides } from "./slides/render.js";
import { live } from "./state.js";
import { stage } from "./ui.js";
import { projectorView } from "./views/projector.js";

const NEXT = ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"];
const PREVIOUS = ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"];
const BLACK = ["b", "B", "."];

const enterFullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {});

document.addEventListener("keydown", async event => {
  if (stage.classList.contains("hidden") || !live.projector) return;
  const { key } = event;
  const handled = key === "F5" || [...NEXT, ...PREVIOUS, ...BLACK, "Escape", "Home", "End"].includes(key);
  if (!handled) return;
  event.preventDefault();

  if (key === "F5") enterFullscreen();
  else if (NEXT.includes(key)) await changeSlide(1);
  else if (PREVIOUS.includes(key)) await changeSlide(-1);
  else if (BLACK.includes(key)) await setBlack(!live.black);
  else if (key === "Home") await goTo(0, { clearBlack: false });
  else if (key === "End") await goTo(live.deck.length - 1, { clearBlack: false });
  else if (key === "Escape") {
    stopPresentation();
    projectorView();
    await publishScreen(null);
    projectorView(); // de novo, para a lista deixar de marcar a missa como "No projetor"
  }
});

stage.addEventListener("click", () => {
  if (live.projector) changeSlide(1);
});

window.addEventListener("beforeunload", event => {
  clearInterval(live.pollTimer);
  if (hasUnsaved()) {
    saveNow();
    event.preventDefault();
  }
});

window.addEventListener("resize", () => fitSlides());
