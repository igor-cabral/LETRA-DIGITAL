// Formatação dos slides: padrão geral (Admin) → ajuste da celebração → ajuste de um slide.
// Três grupos de texto: título, canto (letras) e oração (novena e partes fixas).

export const GROUPS = ["title", "song", "prayer"];
export const GROUP_NAMES = { title: "Títulos", song: "Letras dos cantos", prayer: "Orações e respostas" };

/** Valores iguais ao visual original: sem personalização, os slides ficam como sempre foram. */
export const DEFAULT_FORMAT = Object.freeze({
  title: Object.freeze({ size: 70, color: "#ffffff", bold: true, italic: true }),
  song: Object.freeze({ size: 76, color: "#ffffff", bold: false, italic: false }),
  prayer: Object.freeze({ size: 54, color: "#ffffff", bold: false, italic: false })
});

export const SIZE_RANGE = Object.freeze({ title: [24, 90], song: [24, 120], prayer: [24, 120] });

/** Um grupo: só entram os campos válidos (os demais herdam do nível acima). */
function cleanGroup(input, group) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  const [min, max] = SIZE_RANGE[group] || SIZE_RANGE.song;
  const size = Number(input.size);
  if (input.size !== "" && input.size != null && Number.isFinite(size)) out.size = Math.min(max, Math.max(min, Math.round(size)));
  if (typeof input.color === "string" && /^#[0-9a-f]{6}$/i.test(input.color)) out.color = input.color.toLowerCase();
  for (const flag of ["bold", "italic"]) if (typeof input[flag] === "boolean") out[flag] = input[flag];
  return out;
}

/** Formatação parcial (da celebração): só os grupos e campos informados. */
export function cleanFormat(input) {
  const out = {};
  for (const group of GROUPS) {
    const clean = cleanGroup(input?.[group], group);
    if (Object.keys(clean).length) out[group] = clean;
  }
  return out;
}

/** Padrão geral completo: o que a Admin não definiu volta ao original. */
export const completeFormat = input => resolveFormat(DEFAULT_FORMAT, cleanFormat(input));

/** Sobrepõe `override` (parcial) em `base` (completo). */
export function resolveFormat(base, override) {
  return Object.fromEntries(GROUPS.map(group => [group, { ...base[group], ...cleanGroup(override?.[group], group) }]));
}

/** Formatação de um slide de página (`page.format = { title, body }`). */
export function cleanPageFormat(input) {
  const out = {};
  const title = cleanGroup(input?.title, "title");
  const body = cleanGroup(input?.body, "song");
  if (Object.keys(title).length) out.title = title;
  if (Object.keys(body).length) out.body = body;
  return out;
}

const VARS = { size: v => `${v}px`, color: v => v, bold: v => (v ? 700 : 400), italic: v => (v ? "italic" : "normal") };
const VAR_NAME = { size: "size", color: "color", bold: "weight", italic: "style" };

/** Variáveis CSS só dos campos que diferem do original (nada muda se tudo for padrão). */
export function styleVars(title, body, bodyGroup) {
  const out = [];
  const add = (prefix, value, original) => {
    for (const field of Object.keys(VARS)) if (value[field] !== original[field]) out.push(`--${prefix}-${VAR_NAME[field]}:${VARS[field](value[field])}`);
  };
  add("ti", title, DEFAULT_FORMAT.title);
  add("bd", body, DEFAULT_FORMAT[bodyGroup]);
  return out.join(";");
}
