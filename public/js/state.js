// Todo o estado do aplicativo, em um só lugar e dividido por assunto.
// Os outros módulos importam estes objetos e os alteram diretamente.

import { DEFAULT_FORMAT } from "./shared/format.js";
import { defaultNovena } from "./shared/novena.js";
import { NOTICE_COLORS } from "./shared/rules.js";

export const TOKEN_KEY = "ld_token";
export const OFFLINE_KEY = "ld_offline";

/** Quem está logado. */
export const session = {
  token: localStorage.getItem(TOKEN_KEY) || "",
  me: null // { role, ministryId }
};

/** O que veio do servidor (e a cópia que o projetor guarda para funcionar sem internet). */
export const catalog = {
  masses: [],
  ministries: [],
  notices: [],
  templates: [],       // modelos de celebração (Admin e Coordenação)
  config: { format: DEFAULT_FORMAT, novena: defaultNovena() }, // formatação padrão e Novena
  rev: null // revisão do conteúdo: muda sempre que algo é alterado em qualquer aparelho
};

/** O que está sendo editado nas telas. */
export const editing = {
  massId: null,        // missa aberta no editor de letras (ministério)
  sections: [],        // partes dessa missa, ainda não salvas
  massFormId: null,    // missa aberta no formulário da coordenação
  noticeId: null,      // aviso aberto no formulário
  noticeIcon: "alerta",
  noticeColor: NOTICE_COLORS[0],
  adminTab: "celebracoes", // aba aberta no painel da Admin
  template: null,      // modelo aberto no formulário: { id, kind, name, sections }
  slideSection: null,  // id da parte cujos slides a Admin está montando
  pages: []            // slides dessa parte, ainda não aplicados
};

/** Apresentação em andamento (projetor) ou controle aberto (celular/som). */
export const live = {
  massId: null,
  deck: [],
  index: 0,
  black: false,
  projector: false,
  online: true,
  polling: false,
  pendingSpot: false,   // posição escolhida sem internet, ainda não enviada
  pendingScreen: false, // escolha de missa feita sem internet, ainda não enviada
  screenSeq: null,
  screenMass: null,     // missa que o som mandou para o projetor
  screenBusy: false,
  sendSeq: 0,
  sending: 0,
  sendQueue: Promise.resolve(),
  lastChange: 0,
  lastPoll: 0,
  pollTimer: null,
  autoOpened: new Set()
};

/** Controle do modo economia: quando foi a última consulta ao servidor. */
export const sync = {
  seenRev: null,
  lastSync: 0,
  lastRevCheck: 0,
  wasListening: false
};

export function resetNoticeForm() {
  editing.noticeId = null;
  editing.noticeIcon = "alerta";
  editing.noticeColor = NOTICE_COLORS[0];
}
