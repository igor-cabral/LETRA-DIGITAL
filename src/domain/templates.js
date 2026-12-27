// Modelos de celebração e configuração geral (formatação padrão e Novena). Tudo guardado como JSON.

import { DEFAULT_FORMAT, cleanFormat, completeFormat } from "../../public/js/shared/format.js";
import { NOVENA_ID, defaultNovena } from "../../public/js/shared/novena.js";
import { HttpError } from "../http.js";
import { cleanSections, parseSections } from "./masses.js";

const NAME_MAX = 80;
const FORMAT_KEY = "format";

export { NOVENA_ID };

/** Valida um modelo. A Novena tem tipo próprio e sempre entra depois dos avisos. */
export function parseTemplate(data, kind) {
  const name = String(data.name || "").trim().slice(0, NAME_MAX);
  if (!name) throw new HttpError(400, "Dê um nome ao modelo.");
  if (!Array.isArray(data.sections) || !data.sections.length) throw new HttpError(400, "O modelo precisa de ao menos uma parte.");
  let sections = cleanSections(data.sections);
  if (kind === "novena") {
    sections = sections.map(section => ({
      ...section, kind: section.kind === "response" ? "response" : "fixed", placement: "after-notices", source: "novena",
      heading: section.heading || section.name
    }));
  }
  return { name, kind, sections_json: JSON.stringify(sections) };
}

export const presentTemplate = ({ sections_json, ...template }) => ({ ...template, sections: parseSections(sections_json) });

/** Formatação padrão guardada (ou a original, se a Admin nunca mudou). */
export async function readFormat(store) {
  const row = await store.get("settings", { key: FORMAT_KEY }, "value");
  try {
    return row ? completeFormat(JSON.parse(row.value)) : DEFAULT_FORMAT;
  } catch {
    return DEFAULT_FORMAT;
  }
}

export const saveFormat = (store, input) =>
  store.upsert("settings", { key: FORMAT_KEY, value: JSON.stringify(cleanFormat(input)) }, "key");

/** Partes do modelo "Novena": o personalizado pela Admin ou o padrão da paróquia. */
export async function readNovena(store) {
  const row = await store.get("templates", { id: NOVENA_ID }, "sections_json");
  const sections = row ? parseSections(row.sections_json) : [];
  return sections.length ? sections : defaultNovena();
}
