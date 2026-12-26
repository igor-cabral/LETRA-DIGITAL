// Atualiza, em public/sw.js, a lista de arquivos guardados para uso sem internet e a versão do cache.
//   node dev/precache.mjs           reescreve o trecho gerado
//   node dev/precache.mjs --check   só confere (sai com erro se estiver desatualizado)

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const swPath = path.join(publicDir, "sw.js");

const SKIP = new Set(["sw.js"]);
const SKIP_EXTENSION = /\.txt$/; // licenças das fontes: ninguém precisa delas offline

function walk(dir) {
  return readdirSync(dir).sort().flatMap(name => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? walk(file) : [file];
  });
}

function precacheList() {
  const files = walk(publicDir)
    .map(file => `/${path.relative(publicDir, file).split(path.sep).join("/")}`)
    .filter(url => !SKIP.has(url.slice(1)) && !SKIP_EXTENSION.test(url));
  return ["/", ...files];
}

function generatedBlock() {
  const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const lines = precacheList().map(url => `  ${JSON.stringify(url)}`).join(",\n");
  return `const CACHE = "letradigital-${version}";\nconst FILES = [\n${lines}\n];`;
}

const START = "// ── gerado por `node dev/precache.mjs` (rode de novo ao adicionar arquivos em public/) ──\n";
const END = "\n// ── fim do trecho gerado ──";

export function render(source) {
  const from = source.indexOf(START) + START.length;
  const to = source.indexOf(END);
  if (from < START.length || to < 0) throw new Error("sw.js perdeu os marcadores do trecho gerado.");
  return source.slice(0, from) + generatedBlock() + source.slice(to);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const current = readFileSync(swPath, "utf8");
  const next = render(current);
  if (process.argv.includes("--check")) {
    if (next !== current) {
      console.error("public/sw.js está desatualizado: rode `node dev/precache.mjs`.");
      process.exit(1);
    }
    console.log("public/sw.js está em dia.");
  } else {
    writeFileSync(swPath, next);
    console.log(`public/sw.js atualizado: ${precacheList().length} arquivos.`);
  }
}
