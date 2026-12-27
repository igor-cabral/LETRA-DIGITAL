import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp, inMinutes } from "./helpers.mjs";

/** Cria uma API nova, com os quatro perfis fixos já logados e um ministério pronto. */
async function setup() {
  const app = createApp();
  const t = {};
  for (const user of ["coordenador", "pascom", "projetor", "som"]) t[user] = await app.login(user);
  const created = await app.call("POST", "/ministries", { token: t.coordenador, body: { name: "Ministério São José" } });
  t.ministry = created.data;
  t.ministerio = await app.login(created.data.login, created.data.password);
  return { ...app, t };
}

describe("sessão", () => {
  it("entra com os quatro perfis fixos e com um ministério", async () => {
    const { t } = await setup();
    for (const token of Object.values(t).filter(x => typeof x === "string")) assert.ok(token);
  });

  it("recusa senha errada e rota sem login", async () => {
    const { call } = await setup();
    assert.equal((await call("POST", "/login", { body: { login: "coordenador", password: "x" } })).status, 401);
    assert.equal((await call("GET", "/masses")).status, 401);
    assert.equal((await call("GET", "/masses", { token: "inventado" })).status, 401);
  });

  it("logout encerra a sessão", async () => {
    const { call, t } = await setup();
    await call("POST", "/logout", { token: t.pascom });
    assert.equal((await call("GET", "/me", { token: t.pascom })).status, 401);
  });

  it("bloqueia depois de várias tentativas erradas, só para aquele login", async () => {
    const { call, login } = await setup();
    let last;
    for (let i = 0; i < 12; i++) last = await call("POST", "/login", { body: { login: "coordenador", password: `errada${i}` } });
    assert.equal(last.status, 429);
    assert.equal((await call("POST", "/login", { body: { login: "coordenador", password: "coord1234" } })).status, 429);
    assert.ok(await login("som"));
  });

  it("aceita nomes de usuário trocados por variável", async () => {
    const { call } = createApp({ SOUND_USER: "operador" });
    assert.equal((await call("POST", "/login", { body: { login: "operador", password: "som1234" } })).status, 200);
    assert.equal((await call("POST", "/login", { body: { login: "som", password: "som1234" } })).status, 401);
  });

  it("não deixa um ministério usar o login de um perfil fixo", async () => {
    const { call, t } = await setup();
    const { data } = await call("POST", "/ministries", { token: t.coordenador, body: { name: "Som" } });
    assert.notEqual(data.login, "som");
  });

  it("sem o banco configurado, /health explica e o resto responde 503", async () => {
    const { call } = createApp({ STORE: undefined });
    const health = await call("GET", "/health");
    assert.equal(health.status, 503);
    assert.match(health.data.problema, /SUPABASE_URL/);
    assert.equal((await call("GET", "/masses")).status, 503);
  });

  it("/health responde ok com o banco funcionando", async () => {
    const { call } = createApp();
    assert.deepEqual((await call("GET", "/health")).data, { ok: true, app: "LetraDigital" });
  });
});

describe("ministérios", () => {
  it("gera login e senha de 6 dígitos; só a coordenação cria", async () => {
    const { call, t } = await setup();
    assert.match(t.ministry.password, /^\d{6}$/);
    assert.equal(t.ministry.login, "saojose");
    assert.equal((await call("POST", "/ministries", { token: t.pascom, body: { name: "X" } })).status, 403);
    assert.equal((await call("POST", "/ministries", { token: t.coordenador, body: { name: " " } })).status, 400);
  });

  it("repete o nome com numeração no login", async () => {
    const { call, t } = await setup();
    const again = await call("POST", "/ministries", { token: t.coordenador, body: { name: "São José" } });
    assert.equal(again.data.login, "saojose2");
  });

  it("nova senha derruba as sessões antigas; excluir também", async () => {
    const { call, t } = await setup();
    const reset = await call("POST", `/ministries/${t.ministry.id}/reset`, { token: t.coordenador });
    assert.match(reset.data.password, /^\d{6}$/);
    assert.equal((await call("GET", "/me", { token: t.ministerio })).status, 401);

    const token = await (async () => (await call("POST", "/login", { body: { login: t.ministry.login, password: reset.data.password } })).data.token)();
    await call("DELETE", `/ministries/${t.ministry.id}`, { token: t.coordenador });
    assert.equal((await call("GET", "/me", { token })).status, 401);
  });

  it("nova senha de um ministério que não existe dá 404", async () => {
    const { call, t } = await setup();
    assert.equal((await call("POST", "/ministries/nao-existe/reset", { token: t.coordenador })).status, 404);
  });

  it("excluir o ministério deixa a missa sem atribuição", async () => {
    const { call, t } = await setup();
    await call("POST", "/masses", { token: t.coordenador, body: { title: "M", ...inMinutes(60), ministryId: t.ministry.id } });
    await call("DELETE", `/ministries/${t.ministry.id}`, { token: t.coordenador });
    const { data } = await call("GET", "/masses", { token: t.coordenador });
    assert.equal(data[0].ministry_name, null);
  });
});

describe("missas", () => {
  it("cria com as 11 partes padrão; o ministério vê só as suas", async () => {
    const { call, t } = await setup();
    const other = await call("POST", "/ministries", { token: t.coordenador, body: { name: "Outro" } });
    await call("POST", "/masses", { token: t.coordenador, body: { title: "Minha", ...inMinutes(60), ministryId: t.ministry.id } });
    await call("POST", "/masses", { token: t.coordenador, body: { title: "Alheia", ...inMinutes(90), ministryId: other.data.id } });

    const { data } = await call("GET", "/masses", { token: t.ministerio });
    assert.equal(data.length, 1);
    assert.equal(data[0].ministry_name, "Ministério São José");
    assert.equal(data[0].sections.length, 11);
    assert.equal(data[0].sections_json, undefined);
  });

  it("valida nome, data, horário e ministério", async () => {
    const { call, t } = await setup();
    const post = body => call("POST", "/masses", { token: t.coordenador, body });
    assert.equal((await post({ title: "", ...inMinutes(60) })).status, 400);
    assert.equal((await post({ title: "x", date: "2020-01-01", time: "10:00" })).status, 400);
    assert.equal((await post({ title: "x", date: "2030-13-45", time: "10:00" })).status, 400);
    assert.equal((await post({ title: "x", ...inMinutes(60), ministryId: "nao-existe" })).status, 400);
    assert.equal((await post({ title: "x", ...inMinutes(60) })).status, 201);
  });

  it("só a coordenação cria, edita e exclui", async () => {
    const { call, t } = await setup();
    const body = { title: "M", ...inMinutes(60) };
    assert.equal((await call("POST", "/masses", { token: t.ministerio, body })).status, 403);
    const { data } = await call("POST", "/masses", { token: t.coordenador, body });
    assert.equal((await call("PATCH", `/masses/${data.id}`, { token: t.ministerio, body })).status, 403);
    assert.equal((await call("PATCH", `/masses/${data.id}`, { token: t.coordenador, body: { ...body, title: "Nova" } })).status, 200);
    assert.equal((await call("PATCH", "/masses/nao-existe", { token: t.coordenador, body })).status, 404);
    assert.equal((await call("DELETE", `/masses/${data.id}`, { token: t.coordenador })).status, 200);
  });

  it("editar a missa mantém as letras", async () => {
    const { call, t } = await setup();
    const body = { title: "M", ...inMinutes(60), ministryId: t.ministry.id };
    const { data } = await call("POST", "/masses", { token: t.coordenador, body });
    const [mass] = (await call("GET", "/masses", { token: t.ministerio })).data;
    const sections = mass.sections.map((s, i) => (i ? s : { ...s, text: "Letra" }));
    await call("PUT", `/masses/${data.id}/content`, { token: t.ministerio, body: { sections } });
    await call("PATCH", `/masses/${data.id}`, { token: t.coordenador, body: { ...body, title: "Renomeada" } });
    const after = (await call("GET", "/masses", { token: t.ministerio })).data[0];
    assert.equal(after.title, "Renomeada");
    assert.equal(after.sections[0].text, "Letra");
  });

  it("apaga sozinha a missa que começou há mais de um dia", async () => {
    const { call, t, db } = await setup();
    db.prepare("INSERT INTO masses(id,title,date,time) VALUES('velha','Velha','2020-01-01','10:00')").run();
    const { data } = await call("GET", "/masses", { token: t.coordenador });
    assert.equal(data.length, 0);
  });
});

describe("letras", () => {
  async function withMass() {
    const ctx = await setup();
    const { data } = await ctx.call("POST", "/masses", { token: ctx.t.coordenador, body: { title: "M", ...inMinutes(60), ministryId: ctx.t.ministry.id } });
    return { ...ctx, id: data.id };
  }

  it("o ministério responsável e a coordenação salvam; os outros não", async () => {
    const { call, t, id } = await withMass();
    const other = await call("POST", "/ministries", { token: t.coordenador, body: { name: "Outro" } });
    const outro = await call("POST", "/login", { body: { login: other.data.login, password: other.data.password } });
    const body = { sections: [{ id: "a", name: "Entrada", text: "oi" }] };
    assert.equal((await call("PUT", `/masses/${id}/content`, { token: t.ministerio, body })).status, 200);
    assert.equal((await call("PUT", `/masses/${id}/content`, { token: t.coordenador, body })).status, 200);
    assert.equal((await call("PUT", `/masses/${id}/content`, { token: outro.data.token, body })).status, 403);
    assert.equal((await call("PUT", `/masses/${id}/content`, { token: t.projetor, body })).status, 403);
  });

  it("limita partes e tamanhos e rejeita formato inválido", async () => {
    const { call, t, id } = await withMass();
    const put = sections => call("PUT", `/masses/${id}/content`, { token: t.ministerio, body: { sections } });
    assert.equal((await put("texto")).status, 400);
    assert.equal((await call("PUT", "/masses/nao-existe/content", { token: t.ministerio, body: { sections: [] } })).status, 404);

    const many = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, name: "n".repeat(200), text: "t".repeat(60_000) }));
    assert.equal((await put([...many, null, 7])).status, 200);
    const [mass] = (await call("GET", "/masses", { token: t.ministerio })).data;
    assert.equal(mass.sections.length, 40);
    assert.equal(mass.sections[0].name.length, 60);
    assert.equal(mass.sections[0].text.length, 50_000);
  });
});

describe("projeção", () => {
  async function withLiveMass(minutes = 2) {
    const ctx = await setup();
    const { data } = await ctx.call("POST", "/masses", { token: ctx.t.coordenador, body: { title: "M", ...inMinutes(minutes), ministryId: ctx.t.ministry.id } });
    return { ...ctx, id: data.id };
  }

  it("o som escolhe a missa do projetor e a sequência cresce", async () => {
    const { call, t, id } = await withLiveMass();
    const first = await call("PUT", "/screen", { token: t.som, body: { massId: id } });
    const second = await call("PUT", "/screen", { token: t.projetor, body: { massId: null } });
    assert.equal(second.data.seq, first.data.seq + 1);
    assert.equal(second.data.massId, null);
    assert.equal((await call("PUT", "/screen", { token: t.ministerio, body: { massId: id } })).status, 403);
    assert.equal((await call("PUT", "/screen", { token: t.som, body: { massId: "nao-existe" } })).status, 404);
  });

  it("grava a posição e o slide escuro, e todos leem", async () => {
    const { call, t, id } = await withLiveMass();
    assert.equal((await call("PUT", `/live/${id}`, { token: t.som, body: { currentIndex: 4, black: true } })).status, 200);
    const { data } = await call("GET", `/live/${id}`, { token: t.projetor });
    assert.equal(data.current_index, 4);
    assert.equal(data.black, 1);
    assert.equal(typeof data.rev, "number");
    assert.ok("massId" in data.screen && "seq" in data.screen);
  });

  it("normaliza a posição enviada", async () => {
    const { call, t, id } = await withLiveMass();
    const put = currentIndex => call("PUT", `/live/${id}`, { token: t.som, body: { currentIndex } });
    await put(-5); assert.equal((await call("GET", `/live/${id}`, { token: t.som })).data.current_index, 0);
    await put(99999); assert.equal((await call("GET", `/live/${id}`, { token: t.som })).data.current_index, 5000);
    await put("abc"); assert.equal((await call("GET", `/live/${id}`, { token: t.som })).data.current_index, 0);
  });

  it("o ministério controla a própria missa só na janela de horário", async () => {
    const near = await withLiveMass(2);
    assert.equal((await near.call("PUT", `/live/${near.id}`, { token: near.t.ministerio, body: { currentIndex: 1 } })).status, 200);

    const far = await withLiveMass(120);
    const blocked = await far.call("PUT", `/live/${far.id}`, { token: far.t.ministerio, body: { currentIndex: 1 } });
    assert.equal(blocked.status, 403);
    assert.match(blocked.data.error, /cinco minutos/);
  });

  it("outro ministério e a PASCOM não controlam", async () => {
    const { call, t, id } = await withLiveMass();
    const other = await call("POST", "/ministries", { token: t.coordenador, body: { name: "Outro" } });
    const outro = (await call("POST", "/login", { body: { login: other.data.login, password: other.data.password } })).data.token;
    assert.equal((await call("PUT", `/live/${id}`, { token: outro, body: { currentIndex: 1 } })).status, 403);
    assert.equal((await call("PUT", `/live/${id}`, { token: t.pascom, body: { currentIndex: 1 } })).status, 403);
  });

  it("missa inexistente dá 404", async () => {
    const { call, t } = await setup();
    assert.equal((await call("GET", "/live/nao-existe", { token: t.som })).status, 404);
    assert.equal((await call("PUT", "/live/nao-existe", { token: t.som, body: {} })).status, 404);
  });

  it("a revisão sobe a cada mudança de conteúdo", async () => {
    const { call, t } = await setup();
    const before = (await call("GET", "/rev", { token: t.coordenador })).data.rev;
    await call("POST", "/notices", { token: t.pascom, body: { subtitle: "a", body: "b" } });
    assert.ok((await call("GET", "/rev", { token: t.coordenador })).data.rev > before);
  });

  it("/screen traz a revisão junto", async () => {
    const { call, t } = await setup();
    const { data } = await call("GET", "/screen", { token: t.projetor });
    assert.deepEqual(Object.keys(data).sort(), ["massId", "rev", "seq"]);
  });
});

describe("avisos", () => {
  const notice = { title: "DIA 14", subtitle: "Aviso", body: "Texto", color: "#60CAF3", icon: "alerta" };

  it("a PASCOM e a admin gerenciam; coordenação e ministério só leem", async () => {
    const { call, t, login } = await setup();
    assert.equal((await call("POST", "/notices", { token: t.pascom, body: notice })).status, 201);
    assert.equal((await call("POST", "/notices", { token: await login("admin"), body: notice })).status, 201);
    assert.equal((await call("POST", "/notices", { token: t.coordenador, body: notice })).status, 403);
    assert.equal((await call("POST", "/notices", { token: t.ministerio, body: notice })).status, 403);
    assert.equal((await call("GET", "/notices", { token: t.ministerio })).data.length, 2);
  });

  it("exige subtítulo e texto e corrige cor e ícone inválidos", async () => {
    const { call, t } = await setup();
    assert.equal((await call("POST", "/notices", { token: t.pascom, body: { title: "x" } })).status, 400);
    await call("POST", "/notices", { token: t.pascom, body: { ...notice, color: "vermelho", icon: "../../x" } });
    const [saved] = (await call("GET", "/notices", { token: t.pascom })).data;
    assert.equal(saved.color, "#60CAF3");
    assert.equal(saved.icon, "alerta");
  });

  it("aceita ícone enviado em PNG", async () => {
    const { call, t } = await setup();
    const icon = "data:image/png;base64,iVBORw0KGgo=";
    await call("POST", "/notices", { token: t.pascom, body: { ...notice, icon } });
    assert.equal((await call("GET", "/notices", { token: t.pascom })).data[0].icon, icon);
  });

  it("move, edita e exclui mantendo a ordem", async () => {
    const { call, t } = await setup();
    const a = (await call("POST", "/notices", { token: t.pascom, body: { ...notice, subtitle: "A" } })).data.id;
    const b = (await call("POST", "/notices", { token: t.pascom, body: { ...notice, subtitle: "B" } })).data.id;
    const c = (await call("POST", "/notices", { token: t.pascom, body: { ...notice, subtitle: "C" } })).data.id;
    const order = async () => (await call("GET", "/notices", { token: t.pascom })).data.map(n => n.subtitle).join("");

    assert.equal(await order(), "ABC");
    await call("POST", `/notices/${c}/move`, { token: t.pascom, body: { dir: -1 } });
    assert.equal(await order(), "ACB");
    await call("POST", `/notices/${a}/move`, { token: t.pascom, body: { dir: -1 } }); // já é o primeiro
    assert.equal(await order(), "ACB");
    await call("PUT", `/notices/${b}`, { token: t.pascom, body: { ...notice, subtitle: "Bb" } });
    await call("DELETE", `/notices/${a}`, { token: t.pascom });
    assert.equal(await order(), "CBb");
  });
});

describe("rotas", () => {
  it("rota e método desconhecidos dão 404", async () => {
    const { call, t } = await setup();
    assert.equal((await call("GET", "/nada", { token: t.coordenador })).status, 404);
    assert.equal((await call("DELETE", "/masses", { token: t.coordenador })).status, 404);
  });

  it("o que não é /api vai para os arquivos estáticos", async () => {
    const { env } = createApp();
    const worker = (await import("../src/index.js")).default;
    const response = await worker.fetch(new Request("http://test.local/app.js"), env, {});
    assert.equal(await response.text(), "asset");
  });
});
