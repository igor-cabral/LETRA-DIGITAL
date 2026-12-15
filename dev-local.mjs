// Executa o mesmo Worker no computador, sem conta Cloudflare: node dev-local.mjs [--exemplo]
// Usa o SQLite do próprio Node (22.13 ou mais novo) no lugar do Supabase. Só para testes locais.
import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { sqliteStore } from "./dev/store-sqlite.mjs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(path.join(root, f), "utf8");
mkdirSync(path.join(root, ".local"), { recursive: true });
const db = new DatabaseSync(path.join(root, ".local", "letradigital.sqlite"));
db.exec(read("schema.sql"));
if (process.argv.includes("--exemplo")) db.exec(read("exemplos/avisos-2026-12-13.sql"));

// ministério de teste já pronto (não recria se você mudar a senha; volta se for excluído)
const salt = randomBytes(16);
db.prepare("INSERT OR IGNORE INTO ministries(id,name,login,password_hash) VALUES('ministerio-teste','Ministério de Teste','ministerio',?)")
  .run(`${salt.toString("base64")}:${pbkdf2Sync("ministerio1234", salt, 100000, 32, "sha256").toString("base64")}`);

const types = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", png: "image/png", svg: "image/svg+xml", ico: "image/x-icon", webmanifest: "application/manifest+json", otf: "font/otf", ttf: "font/ttf", txt: "text/plain; charset=utf-8" };
const assets = { fetch: async req => {
  const dir = path.join(root, "public");
  let file = path.join(dir, decodeURIComponent(new URL(req.url).pathname));
  if (file === dir + path.sep || file === dir) file = path.join(dir, "index.html");
  if (!file.startsWith(dir + path.sep) || !existsSync(file)) return new Response("Não encontrado", { status: 404 });
  return new Response(readFileSync(file), { headers: { "content-type": types[file.split(".").pop()] || "application/octet-stream" } });
} };

const vars = {};
if (existsSync(path.join(root, ".dev.vars"))) for (const line of read(".dev.vars").split("\n")) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/); if (m) vars[m[1]] = m[2];
}
const env = { COORD_PASSWORD: "coord1234", PROJECTOR_PASSWORD: "projetor1234", PASCOM_PASSWORD: "pascom1234", SOUND_PASSWORD: "som1234", ...vars, STORE: sqliteStore(db), ASSETS: assets };
const { default: worker } = await import(pathToFileURL(path.join(root, "src", "index.js")));
const port = Number(process.env.PORT || 8787);

http.createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c);
    const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
    const response = await worker.fetch(request, env, {});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) { console.error(e); res.writeHead(500); res.end(); }
}).listen(port, () => {
  console.log(`LetraDigital (teste local): http://localhost:${port}`);
  for (const n of Object.values(networkInterfaces()).flat()) if (n.family === "IPv4" && !n.internal) console.log(`Celular na mesma rede Wi-Fi:  http://${n.address}:${port}`);
  if (!existsSync(path.join(root, ".dev.vars"))) console.log("Sem o arquivo .dev.vars: coord1234, pascom1234, projetor1234, som1234");
  console.log("Ministério de teste: ministerio / ministerio1234");
  console.log("Deixe esta janela aberta enquanto usar o sistema.");
});
