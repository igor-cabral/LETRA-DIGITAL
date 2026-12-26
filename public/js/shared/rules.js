// Regras compartilhadas entre o servidor (src/) e o navegador (public/js/).
// O mesmo arquivo roda nos dois lados: nada de DOM nem de APIs do Worker aqui.

export const NOTICE_COLORS = [
  "#60CAF3", "#F2AA84", "#E59EDD", "#A6CAEC", "#E0B34A",
  "#B4E5A2", "#D86DCB", "#FFFF00", "#4E95D9"
];

export const LIMITS = Object.freeze({
  ministryName: 80,
  massTitle: 120,
  parts: 40,
  partName: 60,
  partText: 50_000,
  noticeTitle: 30,
  noticeSubtitle: 45,
  noticeBody: 600
});

const MINUTE = 60_000;

/** O controle da missa abre 5 minutos antes do horário e fecha 5 horas depois. */
const CONTROL_OPENS_BEFORE = 5 * MINUTE;
const CONTROL_CLOSES_AFTER = 300 * MINUTE;

export function inControlWindow(startMs, nowMs = Date.now()) {
  return nowMs >= startMs - CONTROL_OPENS_BEFORE && nowMs <= startMs + CONTROL_CLOSES_AFTER;
}
