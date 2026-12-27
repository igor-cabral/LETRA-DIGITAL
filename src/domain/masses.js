import { cleanPageFormat } from "../../public/js/shared/format.js";
import { LIMITS } from "../../public/js/shared/rules.js";
import { KINDS, isLocked } from "../../public/js/shared/sections.js";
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

const MAX_PAGES = 80;
const MAX_PAGE_LINES = 12;
const MAX_LINE = 240;

/** Slides montados à mão: linhas, quem fala e formatação própria do slide. */
function cleanPages(input) {
  if (!Array.isArray(input)) return null;
  return input.slice(0, MAX_PAGES).filter(page => Array.isArray(page?.lines)).map(page => {
    const clean = { lines: page.lines.slice(0, MAX_PAGE_LINES).map(line => String(line).slice(0, MAX_LINE)) };
    if (page.speaker) clean.speaker = String(page.speaker).slice(0, 20);
    const format = cleanPageFormat(page.format);
    if (Object.keys(format).length) clean.format = format;
    return clean;
  });
}

/** Limpa uma parte. Campos de estrutura só aparecem quando fogem do padrão (parte comum de canto). */
function cleanSection(part) {
  const section = {
    id: String(part.id || uid()),
    name: String(part.name || "Nova parte").slice(0, LIMITS.partName),
    text: String(part.text || "").slice(0, LIMITS.partText)
  };
  if (KINDS.includes(part.kind) && part.kind !== "fill") section.kind = part.kind;
  if (part.placement === "after-notices") section.placement = part.placement;
  if (part.heading) section.heading = String(part.heading).slice(0, LIMITS.partName);
  if (part.source === "novena") section.source = "novena";
  const pages = cleanPages(part.pages);
  if (pages?.length && part.pagesHash) Object.assign(section, { pages, pagesHash: String(part.pagesHash).slice(0, 16) });
  return section;
}

/** Limpa a lista de partes enviada pelo editor: limites de tamanho e só os campos conhecidos. */
export function cleanSections(input) {
  return input.filter(part => part && typeof part === "object").slice(0, LIMITS.parts).map(cleanSection);
}

const STRUCTURE = ["kind", "placement", "heading", "source", "pages", "pagesHash"];

/** Copia a estrutura (tipo, posição, slides montados) da parte guardada para a parte recebida. */
function withStoredStructure(section, stored) {
  const base = { id: section.id, name: section.name, text: section.text };
  if (!stored) return base;
  const kept = Object.fromEntries(STRUCTURE.filter(key => stored[key] !== undefined).map(key => [key, stored[key]]));
  return { ...base, ...kept };
}

/**
 * Aplica o que cada perfil pode mudar nas partes de uma celebração.
 *   admin        tudo: estrutura, tipos e slides montados
 *   coord        nomes, letras, ordem, incluir e excluir; mantém tipo e slides de cada parte
 *   ministry/som só as partes de canto; partes fixas e respostas ficam onde estavam, intactas
 */
export function mergeSections(role, stored, incoming) {
  const cleaned = cleanSections(incoming);
  if (role === "admin") return cleaned;
  const byId = new Map(stored.map(section => [section.id, section]));
  const structured = cleaned.map(section => withStoredStructure(section, byId.get(section.id)));
  if (role === "coord") return structured;

  const free = structured.filter(section => !isLocked(byId.get(section.id)) && !isLocked(section));
  const result = free.map(section => (byId.has(section.id) ? section : withStoredStructure(section, null)));
  stored.forEach((section, index) => {
    if (isLocked(section)) result.splice(Math.min(index, result.length), 0, section);
  });
  return result.slice(0, LIMITS.parts);
}

/** Estrutura das partes de uma celebração criada a partir de um modelo (ids novos, texto do modelo). */
export const sectionsFromTemplate = sections => sections.map(section => ({ ...section, id: uid() }));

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
