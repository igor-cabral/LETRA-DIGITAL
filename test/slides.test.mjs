import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

// Os slides medem o texto com um canvas do navegador. Aqui, cada letra mede 40 px (28 letras por linha de letra).
globalThis.document = {
  createElement: () => ({ getContext: () => ({ font: "", measureText: text => ({ width: text.length * 40 }) }) })
};

let buildDeck, noticeSlides, lyricPages, chunk, wrap;
before(async () => {
  ({ buildDeck, noticeSlides } = await import("../public/js/slides/deck.js"));
  ({ lyricPages, chunk, wrap } = await import("../public/js/slides/text.js"));
});

const WEDNESDAY = "2027-03-03";
const SUNDAY = "2027-03-07";
const part = (id, name, text = "") => ({ id, name, text });
const mass = (date, sections) => ({ date, sections });
const notice = (id, body = "Texto curto") => ({ id, title: "DIA 14", subtitle: "Aviso", body, color: "#60CAF3", icon: "alerta" });
const types = deck => deck.map(slide => slide.type);
const labels = deck => [...new Set(deck.map(slide => slide.label))];

describe("quebra de texto", () => {
  it("wrap divide por largura e nunca devolve linha vazia", () => {
    assert.deepEqual(wrap("aaaa bbbb cccc", "x", 400).map(x => x.t), ["aaaa bbbb", "cccc"]);
    assert.deepEqual(wrap("   ", "x", 330), []);
  });

  it("chunk não deixa a última página com uma linha só", () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 4).map(p => p.length), [3, 2]);
    assert.deepEqual(chunk([1, 2, 3, 4, 5, 6, 7, 8], 4).map(p => p.length), [4, 4]);
    assert.deepEqual(chunk([1, 2], 4).map(p => p.length), [2]);
    assert.deepEqual(chunk([], 4), []);
  });

  it("linha em branco separa slides e cada slide tem até 4 linhas", () => {
    const pages = lyricPages("um\ndois\n\ntres\nquatro\ncinco\nseis\nsete\n\n\n\noito");
    assert.deepEqual(pages.map(page => page.map(line => line.t)), [
      ["um", "dois"], ["tres", "quatro", "cinco"], ["seis", "sete"], ["oito"]
    ]);
    assert.ok(pages.every(page => page.length <= 4));
  });

  it("aceita texto vazio, nulo e com quebras do Windows", () => {
    assert.deepEqual(lyricPages(""), []);
    assert.deepEqual(lyricPages(null), []);
    assert.equal(lyricPages("a\r\nb\r\n\r\nc").length, 2);
  });
});

describe("montagem da missa", () => {
  const sections = [part("e", "Entrada", "oi"), part("g", "Glória", "paz"), part("f", "Canto Final", "adeus")];

  it("abre com capa e aviso de imagem; avisos entram antes do canto final", () => {
    const deck = buildDeck(mass(SUNDAY, sections), [notice("n1")]);
    assert.deepEqual(types(deck).slice(0, 3), ["capa", "imagem", "branco"]);
    assert.deepEqual(labels(deck), ["Abertura", "Aviso de imagem", "", "Entrada", "Glória", "Avisos", "Canto Final"]);
    assert.ok(!types(deck).includes("novena"));
  });

  it("às quartas a novena entra depois dos avisos e antes do canto final", () => {
    const deck = buildDeck(mass(WEDNESDAY, sections), [notice("n1")]);
    const order = labels(deck).filter(Boolean);
    assert.deepEqual(order.slice(-3), ["Avisos", "Novena", "Canto Final"]);
  });

  it("às quartas a novena entra mesmo sem avisos", () => {
    const deck = buildDeck(mass(WEDNESDAY, sections), []);
    assert.ok(types(deck).includes("novena"));
    assert.ok(!labels(deck).includes("Avisos"));
  });

  it("sem parte de canto final, avisos e novena vão para o fim", () => {
    const deck = buildDeck(mass(WEDNESDAY, [part("e", "Entrada", "oi")]), [notice("n1")]);
    assert.deepEqual(labels(deck).filter(Boolean).slice(-2), ["Avisos", "Novena"]);
  });

  it("o título da entrada é 'Canto de Entrada' e as partes são numeradas", () => {
    const deck = buildDeck(mass(SUNDAY, sections), []);
    const titles = deck.filter(s => s.type === "canto").map(s => s.title);
    assert.deepEqual(titles, ["1 – Canto de Entrada", "2 – Glória", "3 – Canto Final"]);
  });

  it("parte sem letra não gera slide nem slide em branco", () => {
    const deck = buildDeck(mass(SUNDAY, [part("e", "Entrada"), part("g", "Glória", "paz")]), []);
    assert.ok(!labels(deck).includes("Entrada"));
  });

  it("nunca há dois slides em branco seguidos e o último é em branco", () => {
    for (const date of [SUNDAY, WEDNESDAY]) {
      const deck = buildDeck(mass(date, sections), [notice("n1"), notice("n2")]);
      deck.forEach((slide, i) => assert.ok(!(slide.type === "branco" && deck[i - 1]?.type === "branco"), `branco duplo em ${i}`));
      assert.equal(deck.at(-1).type, "branco");
    }
  });

  it("as chaves são únicas e o slide mantém a chave quando outra parte muda", () => {
    const a = buildDeck(mass(SUNDAY, sections), [notice("n1")]);
    assert.equal(new Set(a.map(s => s.key)).size, a.length);

    const edited = sections.map(s => (s.id === "g" ? { ...s, text: "paz\n\nmais paz" } : s));
    const b = buildDeck(mass(SUNDAY, edited), [notice("n1")]);
    const keyOf = (deck, label) => deck.find(s => s.label === label).key;
    assert.equal(keyOf(a, "Entrada"), keyOf(b, "Entrada"));
    assert.equal(keyOf(a, "Canto Final"), keyOf(b, "Canto Final"));
  });

  it("missa sem partes ainda tem capa e aviso de imagem", () => {
    assert.deepEqual(types(buildDeck(mass(SUNDAY, []), [])), ["capa", "imagem", "branco"]);
  });
});

describe("formatação, tipos de parte e slides montados", () => {
  const sections = [part("e", "Entrada", "oi"), part("f", "Canto Final", "adeus")];
  const hash = async text => (await import("../public/js/shared/sections.js")).textHash(text);

  it("sem personalização nenhum slide leva estilo; o padrão geral e o da missa entram em cascata", () => {
    assert.ok(buildDeck(mass(SUNDAY, sections), []).every(slide => !slide.style));
    const config = { format: { title: { size: 70, color: "#ffffff", bold: true, italic: true }, song: { size: 90, color: "#ffffff", bold: false, italic: false }, prayer: { size: 54, color: "#ffffff", bold: false, italic: false } } };
    const general = buildDeck(mass(SUNDAY, sections), [], config).find(s => s.type === "canto");
    assert.equal(general.style, "--bd-size:90px");
    const own = buildDeck({ ...mass(SUNDAY, sections), format: { song: { size: 60, color: "#ff0000" } } }, [], config).find(s => s.type === "canto");
    assert.equal(own.style, "--bd-size:60px;--bd-color:#ff0000");
  });

  it("formatação de um slide só vale para ele", async () => {
    const text = "um\n\ndois";
    const manual = { ...part("e", "Entrada", text), pages: [{ lines: ["um"], format: { body: { size: 40 } } }, { lines: ["dois"] }], pagesHash: await hash(text) };
    const songs = buildDeck(mass(SUNDAY, [manual]), []).filter(s => s.type === "canto");
    assert.deepEqual(songs.map(s => s.style), ["--bd-size:40px", undefined]);
  });

  it("slides montados valem só enquanto o texto não muda; depois volta ao automático", async () => {
    const text = "a\nb\nc";
    const manual = { ...part("e", "Entrada", text), pages: [{ lines: ["a"] }, { lines: ["b", "c"] }], pagesHash: await hash(text) };
    const count = section => buildDeck(mass(SUNDAY, [section]), []).filter(s => s.type === "canto").length;
    assert.equal(count(manual), 2);
    assert.equal(count({ ...manual, text: "a\nb\nc\nd" }), 1);
  });

  it("parte fixa e resposta viram slides de oração com quem fala; a Novena explícita não duplica a de quarta", () => {
    const fixed = { ...part("p", "Oração inicial", "Dirigente: Em nome do Pai."), kind: "fixed" };
    const response = { ...part("r", "Resposta", "Amém."), kind: "response" };
    const deck = buildDeck(mass(SUNDAY, [fixed, response]), []);
    const prayers = deck.filter(s => s.type === "novena");
    assert.deepEqual(prayers.map(s => s.title), ["Oração inicial · Dirigente", "Resposta · Todos"]);
    const novena = { ...part("n", "Novena", "Todos: Ave Maria."), kind: "fixed", placement: "after-notices", source: "novena", heading: "Novena a Nossa Senhora" };
    const wed = buildDeck(mass(WEDNESDAY, [part("e", "Entrada", "oi"), novena, part("f", "Canto Final", "x")]), []);
    assert.equal(wed.filter(s => s.label === "Novena").length, 1);
    assert.deepEqual(labels(wed).filter(Boolean).slice(-2), ["Novena", "Canto Final"]);
  });
});

describe("avisos", () => {
  it("aviso curto é um slide só", () => {
    assert.equal(noticeSlides(notice("n1")).length, 1);
  });

  it("aviso muito longo é dividido em mais slides", () => {
    const longBody = Array.from({ length: 80 }, (_, i) => `palavra${i}`).join(" ");
    assert.ok(noticeSlides(notice("n1", longBody)).length > 1);
  });
});

describe("ícones dos avisos", () => {
  it("todo ícone listado tem arquivo e todo arquivo tem rótulo", async () => {
    const { readdirSync } = await import("node:fs");
    const { AVISO_ICONES } = await import("../public/js/slides/content.js");
    const files = readdirSync(new URL("../public/img/icons/", import.meta.url)).map(name => name.replace(/\.png$/, "")).sort();
    assert.deepEqual(Object.keys(AVISO_ICONES).sort(), files);
  });
});
