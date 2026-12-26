import { LIMITS, NOTICE_COLORS } from "../../public/js/shared/rules.js";
import { HttpError } from "../http.js";

const BUILT_IN_ICON = /^[a-z]{1,20}$/;
const UPLOADED_ICON = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const MAX_UPLOADED_ICON = 700_000;

const validIcon = icon => BUILT_IN_ICON.test(icon) || (UPLOADED_ICON.test(icon) && icon.length < MAX_UPLOADED_ICON);

/** Valida os dados de um aviso e devolve a linha pronta para o banco. */
export function parseNotice(data) {
  const icon = String(data.icon || "alerta");
  const notice = {
    title: String(data.title || "").trim().slice(0, LIMITS.noticeTitle),
    subtitle: String(data.subtitle || "").trim().slice(0, LIMITS.noticeSubtitle),
    body: String(data.body || "").trim().slice(0, LIMITS.noticeBody),
    color: NOTICE_COLORS.includes(data.color) ? data.color : NOTICE_COLORS[0],
    icon: validIcon(icon) ? icon : "alerta"
  };
  if (!notice.subtitle || !notice.body) throw new HttpError(400, "Informe subtítulo e texto do aviso.");
  return notice;
}

export const listNotices = store => store.list("notices", { where: { active: 1 }, order: ["position", "created_at"] });
