import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reservedLogins } from "../src/auth.js";
import { cleanSections, parseMass } from "../src/domain/masses.js";
import { makeLogin } from "../src/domain/ministries.js";
import { parseNotice } from "../src/domain/notices.js";
import { massStart, purgeLimit } from "../src/domain/schedule.js";
import { HttpError } from "../src/http.js";
import { findRoute, route } from "../src/router.js";
import { hashPassword, newPin, randomToken, verifyPassword } from "../src/security.js";
import { inControlWindow } from "../public/js/shared/rules.js";

const MIN = 60_000;
const rejects = (fn, status, pattern) =>
  assert.throws(fn, error => error instanceof HttpError && error.status === status && pattern.test(error.message));

describe("horários", () => {
  const env = {};
  const mass = { date: "2027-03-03", time: "19:30" };

  it("a missa começa no fuso da paróquia (-03:00 por padrão)", () => {
    assert.equal(massStart(mass, env), Date.UTC(2027, 2, 3, 22, 30));
    assert.equal(massStart(mass, { TZ_OFFSET: "+01:00" }), Date.UTC(2027, 2, 3, 18, 30));
  });

  it("o limite de exclusão é 1 dia antes, no relógio da paróquia", () => {
    const now = Date.UTC(2027, 2, 4, 22, 30); // 19:30 do dia 4, em -03:00
    assert.equal(purgeLimit(env, now), "2027-03-03T19:30");
  });

  it("o controle abre 5 minutos antes e fecha 5 horas depois", () => {
    const start = Date.UTC(2027, 2, 3, 22, 30);
    assert.equal(inControlWindow(start, start - 6 * MIN), false);
    assert.equal(inControlWindow(start, start - 5 * MIN), true);
    assert.equal(inControlWindow(start, start + 300 * MIN), true);
    assert.equal(inControlWindow(start, start + 301 * MIN), false);
  });
});

describe("validação", () => {
  const future = { title: "Missa", date: "2099-01-01", time: "10:00" };

  it("missa: aceita dados válidos e limita o título", () => {
    const parsed = parseMass({ ...future, title: "x".repeat(500), ministryId: "m1" }, {});
    assert.equal(parsed.title.length, 120);
    assert.equal(parsed.ministry_id, "m1");
    assert.equal(parseMass(future, {}).ministry_id, null);
  });

  it("missa: recusa campos faltando, data impossível e data antiga", () => {
    rejects(() => parseMass({ ...future, title: " " }, {}), 400, /Preencha/);
    rejects(() => parseMass({ ...future, date: "01/01/2099" }, {}), 400, /Preencha/);
    rejects(() => parseMass({ ...future, date: "2099-13-45" }, {}), 400, /Preencha/);
    rejects(() => parseMass({ ...future, date: "2020-01-01" }, {}), 400, /passou/);
  });

  it("partes: só objetos, no máximo 40, com nomes e textos limitados", () => {
    const parts = cleanSections([null, 3, ...Array.from({ length: 50 }, () => ({ name: "n".repeat(99), text: "t".repeat(60_000) }))]);
    assert.equal(parts.length, 40);
    assert.equal(parts[0].name.length, 60);
    assert.equal(parts[0].text.length, 50_000);
    assert.ok(parts[0].id);
    assert.equal(cleanSections([{ text: "oi" }])[0].name, "Nova parte");
  });

  it("aviso: exige subtítulo e texto; corrige cor e ícone", () => {
    rejects(() => parseNotice({ title: "x" }), 400, /subtítulo/);
    const parsed = parseNotice({ subtitle: "S", body: "B", color: "azul", icon: "../x" });
    assert.equal(parsed.color, "#60CAF3");
    assert.equal(parsed.icon, "alerta");
    assert.equal(parseNotice({ subtitle: "S", body: "B", icon: "cruz" }).icon, "cruz");
    assert.equal(parseNotice({ subtitle: "S", body: "B", icon: "data:image/svg+xml;base64,AAA" }).icon, "alerta");
  });
});

describe("logins de ministério", () => {
  it("tira acentos e palavras comuns", () => {
    assert.equal(makeLogin("Ministério de Música São José", new Set()), "saojose");
    assert.equal(makeLogin("Ministério", new Set()), "ministerio");
    assert.equal(makeLogin("Louvor e Adoração Jovem Católica", new Set()).length <= 12, true);
  });

  it("numera quando já existe e respeita os logins reservados", () => {
    assert.equal(makeLogin("São José", new Set(["saojose", "saojose2"])), "saojose3");
    assert.ok(reservedLogins({ SOUND_USER: "Operador" }).has("operador"));
    assert.ok(reservedLogins({}).has("coordenador"));
  });
});

describe("senhas e tokens", () => {
  it("confere a senha certa e recusa a errada", async () => {
    const stored = await hashPassword("123456");
    assert.match(stored, /^25000:/);
    assert.equal(await verifyPassword("123456", stored), true);
    assert.equal(await verifyPassword("654321", stored), false);
  });

  it("ainda aceita as senhas guardadas pelas versões antigas (100 mil iterações, sem prefixo)", async () => {
    const { pbkdf2Sync } = await import("node:crypto");
    const salt = Buffer.from("0123456789abcdef");
    const legacy = `${salt.toString("base64")}:${pbkdf2Sync("antiga", salt, 100_000, 32, "sha256").toString("base64")}`;
    assert.equal(await verifyPassword("antiga", legacy), true);
    assert.equal(await verifyPassword("outra", legacy), false);
  });

  it("hash corrompido ou vazio nunca autentica", async () => {
    for (const bad of [undefined, "", "x", "a:b:c:d", "25000:!!!:???"]) assert.equal(await verifyPassword("x", bad), false);
  });

  it("tokens e senhas numéricas têm o formato esperado", () => {
    assert.match(newPin(), /^\d{6}$/);
    assert.match(randomToken(), /^[A-Za-z0-9]{30,}$/);
    assert.notEqual(randomToken(), randomToken());
  });
});

describe("roteador", () => {
  const routes = [route("GET", "/a/:id", "any", () => 1), route("GET", "/a/:id/b/:other", "any", () => 2)];

  it("extrai parâmetros e só casa o caminho inteiro", () => {
    assert.deepEqual(findRoute(routes, "GET", "/a/7").params, { id: "7" });
    assert.deepEqual(findRoute(routes, "GET", "/a/7/b/8").params, { id: "7", other: "8" });
    assert.equal(findRoute(routes, "GET", "/a/7/x"), null);
    assert.equal(findRoute(routes, "POST", "/a/7"), null);
  });
});
