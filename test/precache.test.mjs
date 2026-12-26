import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { render } from "../dev/precache.mjs";

it("a lista de arquivos do modo offline (public/sw.js) está em dia", () => {
  const current = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.equal(render(current), current, "rode: node dev/precache.mjs");
});
