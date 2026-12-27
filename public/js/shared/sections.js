// Partes de uma celebração: tipos, regras de bloqueio e texto-base. Compartilhado entre servidor e navegador.
//   fill      preenchida pelo ministério (cantos)
//   fixed     oração fixa (só quem tem permissão altera)
//   response  resposta da assembleia (idem)

export const KINDS = ["fill", "fixed", "response"];
export const KIND_NAMES = { fill: "Preenchida pelo ministério", fixed: "Oração fixa", response: "Resposta da assembleia" };

export const kindOf = section => (KINDS.includes(section?.kind) ? section.kind : "fill");

/** Parte que ministério e som não podem alterar nem mover. */
export const isLocked = section => kindOf(section) !== "fill";

/** Impressão digital do texto: separa slides montados à mão de um texto que mudou depois. */
export function textHash(text) {
  let hash = 5381;
  for (const char of String(text || "")) hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  return (hash >>> 0).toString(36);
}
