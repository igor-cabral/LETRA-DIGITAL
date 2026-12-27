// Roda o mesmo Worker no computador, sem conta Cloudflare:  node dev/server.mjs [--exemplo]
// Usa o SQLite do próprio Node (22.13 ou mais novo) no lugar do Supabase. Só para testes locais.

import http from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import worker from "../src/index.js";
import { hashPassword } from "../src/security.js";
import { migrate, sqliteStore } from "./sqlite-store.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const read = file => readFileSync(path.join(root, file), "utf8");
const port = Number(process.env.PORT || 8787);

// ── banco ─────────────────────────────────────────────────────────────────────
mkdirSync(path.join(root, ".local"), { recursive: true });
const db = new DatabaseSync(path.join(root, ".local", "letradigital.sqlite"));
db.exec(read("dev/schema.sql"));
migrate(db);
if (process.argv.includes("--exemplo")) db.exec(read("dev/exemplos/avisos-2026-12-13.sql"));

// Ministério de teste já pronto (não recria se você mudar a senha; volta se for excluído).
db.prepare("INSERT OR IGNORE INTO ministries(id, name, login, password_hash) VALUES('ministerio-teste', 'Ministério de Teste', 'ministerio', ?)")
  .run(await hashPassword("ministerio1234"));

// ── variáveis: .dev.vars (se existir) por cima das senhas padrão de teste ──────
const devVars = {};
if (existsSync(path.join(root, ".dev.vars"))) {
  for (const line of read(".dev.vars").split("\n")) {
    const match = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (match) devVars[match[1]] = match[2];
  }
}

// ── arquivos estáticos (no Cloudflare, quem faz isso é o próprio serviço) ───────
const MIME = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  png: "image/png", svg: "image/svg+xml", ico: "image/x-icon", webmanifest: "application/manifest+json",
  otf: "font/otf", ttf: "font/ttf", txt: "text/plain; charset=utf-8"
};

const assets = {
  async fetch(req) {
    let file = path.join(publicDir, decodeURIComponent(new URL(req.url).pathname));
    if (file === publicDir || file === publicDir + path.sep) file = path.join(publicDir, "index.html");
    if (!file.startsWith(publicDir + path.sep) || !existsSync(file)) return new Response("Não encontrado", { status: 404 });
    return new Response(readFileSync(file), { headers: { "content-type": MIME[file.split(".").pop()] || "application/octet-stream" } });
  }
};

const env = {
  COORD_PASSWORD: "coord1234", PROJECTOR_PASSWORD: "projetor1234", PASCOM_PASSWORD: "pascom1234", SOUND_PASSWORD: "som1234",
  ADMIN_PASSWORD: "admin1234",
  ...devVars,
  STORE: sqliteStore(db),
  ASSETS: assets
};

// ── servidor HTTP: converte Node <-> Request/Response do Worker ───────────────
http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const hasBody = !["GET", "HEAD"].includes(req.method);
    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method, headers: req.headers, body: hasBody ? Buffer.concat(chunks) : undefined
    });
    const response = await worker.fetch(request, env, {});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500);
    res.end();
  }
}).listen(port, () => {
  console.log(`LetraDigital (teste local): http://localhost:${port}`);
  for (const net of Object.values(networkInterfaces()).flat()) {
    if (net.family === "IPv4" && !net.internal) console.log(`Celular na mesma rede Wi-Fi:  http://${net.address}:${port}`);
  }
  if (!existsSync(path.join(root, ".dev.vars"))) console.log("Sem o arquivo .dev.vars: coord1234, pascom1234, projetor1234, som1234");
  console.log("Ministério de teste: ministerio / ministerio1234");
  console.log("Deixe esta janela aberta enquanto usar o sistema.");
});
