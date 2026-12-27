// Quem pode fazer o quê. O servidor usa esta tabela para recusar (403) e a interface para esconder botões.
// Mesmo arquivo nos dois lados: a tela nunca mostra algo que a API recusaria.

export const CAN = Object.freeze({
  manageMinistries: ["admin", "coord"],    // cria ministérios e redefine senhas
  manageMasses: ["admin", "coord"],        // cria, edita dados e exclui celebrações
  editAnyContent: ["admin", "coord"],      // edita partes e letras de qualquer celebração
  editSlides: ["admin"],                   // slides individuais, formatação, modelos
  manageNotices: ["admin", "pascom"],      // avisos
  addNovena: ["admin", "coord", "sound"],  // "Adicionar Novena - Missas Quarta-feira"
  operate: ["projector", "sound", "coord", "admin"] // controla a projeção a qualquer momento
});

export const can = (role, permission) => CAN[permission].includes(role);
