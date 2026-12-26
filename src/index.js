import { handleApi } from "./api.js";
import { purgeExpired } from "./domain/schedule.js";
import { openStore } from "./store/index.js";

export default {
  // Só a API passa pelo Worker; o resto é servido direto pelos arquivos estáticos.
  fetch(req, env) {
    return new URL(req.url).pathname.startsWith("/api/") ? handleApi(req, env) : env.ASSETS.fetch(req);
  },

  // De hora em hora: apaga o que venceu (e mantém o projeto do Supabase em uso).
  async scheduled(_event, env) {
    const store = openStore(env);
    if (store) await purgeExpired(store, env);
  }
};
