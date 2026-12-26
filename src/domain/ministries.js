import { LIMITS } from "../../public/js/shared/rules.js";
import { HttpError } from "../http.js";

export function parseMinistryName(data) {
  const name = String(data.name || "").trim().slice(0, LIMITS.ministryName);
  if (!name) throw new HttpError(400, "Informe o nome do ministério.");
  return name;
}

/** "Ministério São José" -> "saojose"; acrescenta 2, 3... se o login já existir. */
export function makeLogin(name, taken) {
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/\b(ministerio|de|da|do|musica)\b/g, "")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12) || "ministerio";
  let login = base;
  for (let n = 2; taken.has(login); n++) login = `${base}${n}`;
  return login;
}
