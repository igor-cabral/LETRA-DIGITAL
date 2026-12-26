import { LIMITS } from "../../public/js/shared/rules.js";
import { HttpError } from "../http.js";
import { uid } from "../security.js";
import { massStart, startedMoreThanADayAgo } from "./schedule.js";

const DEFAULT_PARTS = [
  "Entrada", "Ato Penitencial", "Glória", "Salmo", "Aclamação", "Ofertório",
  "Santo", "Cordeiro", "Comunhão", "Pós-Comunhão", "Canto Final"
];

export const defaultSections = () => DEFAULT_PARTS.map(name => ({ id: uid(), name, text: "" }));

export function parseSections(json) {
  try {
    return JSON.parse(json);
  } catch {
    return [];
  }
}

/** Limpa a lista de partes enviada pelo editor: limites de tamanho e só os campos conhecidos. */
export function cleanSections(input) {
  return input
    .filter(part => part && typeof part === "object")
    .slice(0, LIMITS.parts)
    .map(part => ({
      id: String(part.id || uid()),
      name: String(part.name || "Nova parte").slice(0, LIMITS.partName),
      text: String(part.text || "").slice(0, LIMITS.partText)
    }));
}

/** Valida os dados de uma missa e devolve a linha pronta para o banco. */
export function parseMass(data, env) {
  const title = String(data.title || "").trim();
  const { date, time } = data;
  if (!title || !/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time) || Number.isNaN(massStart(data, env))) {
    throw new HttpError(400, "Preencha nome, data e horário.");
  }
  if (startedMoreThanADayAgo(data, env)) throw new HttpError(400, "Essa data já passou há mais de um dia.");
  return { title: title.slice(0, LIMITS.massTitle), date, time, ministry_id: data.ministryId || null };
}
