import { listNotices, parseNotice } from "../domain/notices.js";
import { CAN } from "../../public/js/shared/roles.js";
import { json } from "../http.js";
import { ANY, route } from "../router.js";
import { uid } from "../security.js";
import { touching } from "./touching.js";

const EDITORS = CAN.manageNotices;

async function create({ store, body }) {
  const notice = parseNotice(await body());
  const positions = (await store.list("notices", { columns: "position" })).map(row => row.position);
  const id = uid();
  await store.insert("notices", { id, ...notice, position: Math.max(0, ...positions) + 1 });
  return json({ id }, 201);
}

async function update({ store, params, body }) {
  await store.update("notices", { id: params.id }, parseNotice(await body()));
  return { ok: true };
}

async function remove({ store, params }) {
  await store.remove("notices", { id: params.id });
  return { ok: true };
}

/** Troca o aviso de lugar com o vizinho e renumera a fila; só grava as posições que mudaram. */
async function move({ store, params, body }) {
  const { dir } = await body();
  const queue = await listNotices(store);
  const from = queue.findIndex(notice => notice.id === params.id);
  const to = from + (Number(dir) < 0 ? -1 : 1);
  if (from >= 0 && queue[to]) {
    [queue[from], queue[to]] = [queue[to], queue[from]];
    await Promise.all(queue.flatMap((notice, index) =>
      notice.position === index + 1 ? [] : [store.update("notices", { id: notice.id }, { position: index + 1 })]));
  }
  return { ok: true };
}

export const noticeRoutes = [
  route("GET", "/notices", ANY, ({ store }) => listNotices(store)),
  route("POST", "/notices", EDITORS, touching(create)),
  route("PUT", "/notices/:id", EDITORS, touching(update)),
  route("POST", "/notices/:id/move", EDITORS, touching(move)),
  route("DELETE", "/notices/:id", EDITORS, touching(remove))
];
