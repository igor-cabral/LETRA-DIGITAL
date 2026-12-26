// Quebra de texto em linhas e de linhas em slides, medindo com as mesmas fontes da projeção.

const canvas = document.createElement("canvas").getContext("2d");

/** Quebra uma linha em várias que cabem em `width` pixels. Devolve [{ t }]. */
export function wrap(line, font, width) {
  canvas.font = font;
  const lines = [];
  let current = "";
  for (const word of line.trim().split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && canvas.measureText(candidate).width > width) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.map(t => ({ t }));
}

/** Divide em páginas de até `max` itens, sem deixar uma última página com uma linha só. */
export function chunk(list, max) {
  const pages = [];
  for (let i = 0; i < list.length; i += max) pages.push(list.slice(i, i + max));
  const last = pages.length - 1;
  if (last > 0 && pages[last].length === 1 && pages[last - 1].length > 2) pages[last].unshift(pages[last - 1].pop());
  return pages;
}

const LYRIC_FONT = '76px "LD Inter"';
const LYRIC_WIDTH = 1144;
const LYRIC_LINES_PER_SLIDE = 4;

/** Letra -> páginas de até 4 linhas. Uma linha em branco separa os blocos. */
export function lyricPages(text) {
  return String(text || "").replace(/\r/g, "").split(/\n\s*\n/)
    .filter(block => block.trim())
    .flatMap(block => chunk(
      block.split("\n").filter(line => line.trim()).flatMap(line => wrap(line, LYRIC_FONT, LYRIC_WIDTH)),
      LYRIC_LINES_PER_SLIDE
    ));
}
