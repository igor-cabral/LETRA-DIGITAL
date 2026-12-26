// Horários. O Worker roda em UTC, então o horário da missa precisa do fuso da paróquia.

const DAY = 24 * 60 * 60 * 1000;
const offsetOf = env => env.TZ_OFFSET || "-03:00";

/** Instante de início da missa, em milissegundos. NaN se a data ou a hora forem inválidas. */
export const massStart = (mass, env) => new Date(`${mass.date}T${mass.time}:00${offsetOf(env)}`).getTime();

/** As missas saem sozinhas 1 dia depois do início; devolve o limite no formato "AAAA-MM-DDTHH:MM". */
export function purgeLimit(env, now = Date.now()) {
  const [, sign, hours, minutes] = offsetOf(env).match(/([+-])(\d\d):(\d\d)/);
  const offset = (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
  return new Date(now - DAY + offset).toISOString().slice(0, 16);
}

export const purgeExpired = (store, env) => store.cleanup(purgeLimit(env));

export const startedMoreThanADayAgo = (mass, env, now = Date.now()) => massStart(mass, env) <= now - DAY;
