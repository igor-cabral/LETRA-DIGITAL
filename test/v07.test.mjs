import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp, inMinutes } from "./helpers.mjs";

async function setup() {
  const app = createApp();
  const t = {};
  for (const user of ["admin", "coordenador", "pascom", "projetor", "som"]) t[user] = await app.login(user);
  const created = await app.call("POST", "/ministries", { token: t.coordenador, body: { name: "Ministério São José" } });
  t.ministry = created.data;
  t.ministerio = await app.login(created.data.login, created.data.password);
  const mass = await app.call("POST", "/masses", { token: t.coordenador, body: { title: "M", ...inMinutes(60), ministryId: t.ministry.id } });
  return { ...app, t, massId: mass.data.id };
}
const sectionsOf = async (ctx, token = ctx.t.admin) =>
  (await ctx.call("GET", "/masses", { token })).data.find(m => m.id === ctx.massId).sections;
const save = (ctx, token, sections, id = ctx.massId) => ctx.call("PUT", `/masses/${id}/content`, { token, body: { sections } });

describe("perfis e permissões", () => {
  it("a admin entra, cria ministérios e cria missas", async () => {
    const { call, t } = await setup();
    assert.equal((await call("POST", "/ministries", { token: t.admin, body: { name: "Outro" } })).status, 201);
    assert.equal((await call("POST", "/masses", { token: t.admin, body: { title: "X", ...inMinutes(90) } })).status, 201);
  });

  it("a PASCOM não gerencia ministérios nem missas", async () => {
    const ctx = await setup();
    const { call, t } = ctx;
    assert.equal((await call("GET", "/ministries", { token: t.pascom })).status, 403);
    assert.equal((await call("POST", "/masses", { token: t.pascom, body: { title: "X", ...inMinutes(90) } })).status, 403);
    assert.equal((await save(ctx, t.pascom, [])).status, 403);
  });

  it("slides, formatação e modelos são só da admin", async () => {
    const { call, t, massId } = await setup();
    for (const token of [t.coordenador, t.som, t.ministerio, t.pascom]) {
      assert.equal((await call("PUT", "/config/format", { token, body: {} })).status, 403);
      assert.equal((await call("PUT", `/masses/${massId}/format`, { token, body: { format: {} } })).status, 403);
      assert.equal((await call("POST", "/templates", { token, body: { name: "x", sections: [{ name: "a" }] } })).status, 403);
    }
    assert.equal((await call("PUT", "/config/format", { token: t.admin, body: { song: { size: 80 } } })).status, 200);
  });

  it("o som só edita as letras da missa que está no projetor", async () => {
    const ctx = await setup();
    const sections = await sectionsOf(ctx);
    assert.equal((await save(ctx, ctx.t.som, sections)).status, 403);
    await ctx.call("PUT", "/screen", { token: ctx.t.som, body: { massId: ctx.massId } });
    assert.equal((await save(ctx, ctx.t.som, sections)).status, 200);
  });
});

describe("formatação", () => {
  it("o padrão geral é o original até a admin mudar; a missa não altera o padrão", async () => {
    const { call, t, massId } = await setup();
    assert.equal((await call("GET", "/config", { token: t.ministerio })).data.format.song.size, 76);
    await call("PUT", "/config/format", { token: t.admin, body: { song: { size: 90, color: "#ffff00", bold: true } } });
    await call("PUT", `/masses/${massId}/format`, { token: t.admin, body: { format: { song: { size: 60 }, prayer: { size: 5000 } } } });
    const { format } = (await call("GET", "/config", { token: t.som })).data;
    assert.deepEqual([format.song.size, format.song.color, format.song.bold, format.title.size], [90, "#ffff00", true, 70]);
    const mass = (await call("GET", "/masses", { token: t.admin })).data.find(m => m.id === massId);
    assert.deepEqual(mass.format, { song: { size: 60 }, prayer: { size: 120 } });
  });

  it("valores inválidos são ignorados e o padrão pode ser restaurado", async () => {
    const { call, t } = await setup();
    await call("PUT", "/config/format", { token: t.admin, body: { song: { size: "abc", color: "red" } } });
    assert.equal((await call("GET", "/config", { token: t.admin })).data.format.song.size, 76);
  });
});

describe("modelos de celebração", () => {
  const sections = [
    { name: "Abertura", kind: "fixed", text: "Oração inicial" },
    { name: "Canto", kind: "fill", text: "" },
    { name: "Resposta", kind: "response", text: "Todos: Amém." }
  ];

  it("a admin cria o modelo e cria a celebração a partir dele", async () => {
    const ctx = await setup();
    const { call, t } = ctx;
    const tpl = await call("POST", "/templates", { token: t.admin, body: { name: "Celebração da Palavra", sections } });
    assert.equal(tpl.status, 201);
    assert.equal((await call("POST", "/templates", { token: t.admin, body: { name: "", sections } })).status, 400);
    assert.equal((await call("GET", "/templates", { token: t.coordenador })).data.length, 1);

    const created = await call("POST", "/masses", { token: t.coordenador, body: { title: "Palavra", ...inMinutes(120), ministryId: t.ministry.id, templateId: tpl.data.id } });
    assert.equal(created.status, 201);
    const mass = (await call("GET", "/masses", { token: t.ministerio })).data.find(m => m.id === created.data.id);
    assert.deepEqual(mass.sections.map(s => [s.name, s.kind || "fill"]), [["Abertura", "fixed"], ["Canto", "fill"], ["Resposta", "response"]]);
    assert.equal((await call("POST", "/masses", { token: t.coordenador, body: { title: "x", ...inMinutes(90), templateId: "nao-existe" } })).status, 400);
  });

  it("o ministério só altera as partes que preenche", async () => {
    const ctx = await setup();
    const { call, t } = ctx;
    const tpl = await call("POST", "/templates", { token: t.admin, body: { name: "T", sections } });
    const created = await call("POST", "/masses", { token: t.coordenador, body: { title: "P", ...inMinutes(120), ministryId: t.ministry.id, templateId: tpl.data.id } });
    const id = created.data.id;
    const stored = (await call("GET", "/masses", { token: t.ministerio })).data.find(m => m.id === id).sections;
    const hacked = stored.map(s => ({ ...s, text: `${s.text} ALTERADO`, kind: "fill" }));
    assert.equal((await save(ctx, t.ministerio, hacked, id)).status, 200);
    const after = (await call("GET", "/masses", { token: t.ministerio })).data.find(m => m.id === id).sections;
    assert.equal(after[0].text, "Oração inicial");
    assert.equal(after[0].kind, "fixed");
    assert.equal(after[2].text, "Todos: Amém.");
    assert.equal(after[1].text, " ALTERADO");
    // tentar apagar partes fixas não funciona
    await save(ctx, t.ministerio, [stored[1]], id);
    const kept = (await call("GET", "/masses", { token: t.ministerio })).data.find(m => m.id === id).sections;
    assert.deepEqual(kept.map(s => s.name), ["Abertura", "Canto", "Resposta"]);
  });

  it("a coordenação edita o texto mas não muda o tipo nem os slides montados", async () => {
    const ctx = await setup();
    const { t } = ctx;
    const base = await sectionsOf(ctx);
    const withPages = base.map((s, i) => (i ? s : { ...s, text: "a\nb", kind: "fixed", pages: [{ lines: ["a", "b"] }], pagesHash: "x" }));
    await save(ctx, t.admin, withPages);
    const edited = (await sectionsOf(ctx)).map((s, i) => (i ? s : { ...s, text: "novo", kind: "fill", pages: [] }));
    await save(ctx, t.coordenador, edited);
    const [first] = await sectionsOf(ctx);
    assert.deepEqual([first.text, first.kind, first.pages.length], ["novo", "fixed", 1]);
  });
});

describe("Novena", () => {
  it("coordenação, som e admin adicionam em qualquer dia, sem perder o conteúdo, uma única vez", async () => {
    const ctx = await setup();
    const { call, t, massId } = ctx;
    const before = await sectionsOf(ctx);
    await save(ctx, t.admin, before.map((s, i) => (i ? s : { ...s, text: "letra existente" })));
    assert.equal((await call("POST", `/masses/${massId}/novena`, { token: t.som })).status, 200);
    const sections = await sectionsOf(ctx);
    assert.equal(sections[0].text, "letra existente");
    assert.equal(sections.length, before.length + 1);
    const novena = sections.find(s => s.source === "novena");
    assert.deepEqual([novena.kind, novena.placement], ["fixed", "after-notices"]);
    assert.ok(sections.findIndex(s => s.source === "novena") < sections.findIndex(s => s.name === "Canto Final"));
    assert.equal((await call("POST", `/masses/${massId}/novena`, { token: t.coordenador })).status, 409);
  });

  it("ministério e PASCOM não adicionam; modelo da Novena é editável só pela admin", async () => {
    const { call, t, massId } = await setup();
    for (const token of [t.ministerio, t.pascom, t.projetor]) assert.equal((await call("POST", `/masses/${massId}/novena`, { token })).status, 403);
    await call("PUT", "/templates/novena", { token: t.admin, body: { name: "Novena", sections: [{ name: "Novena", text: "Texto novo" }] } });
    assert.equal((await call("GET", "/config", { token: t.som })).data.novena[0].text, "Texto novo");
    await call("POST", `/masses/${massId}/novena`, { token: t.coordenador });
    const mass = (await call("GET", "/masses", { token: t.admin })).data.find(m => m.id === massId);
    assert.equal(mass.sections.find(s => s.source === "novena").text, "Texto novo");
    await call("DELETE", "/templates/novena", { token: t.admin });
    assert.ok((await call("GET", "/config", { token: t.som })).data.novena[0].text.startsWith("Dirigente:"));
  });
});
