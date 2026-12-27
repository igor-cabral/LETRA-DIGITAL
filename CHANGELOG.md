# Histórico de versões

## 0.7.0 · Admin, formatação, modelos e Novena

- **Perfil Admin** (`admin` / segredo `ADMIN_PASSWORD`): tudo da coordenação, avisos, edição de qualquer celebração, montagem de slides, formatação e modelos.
- **Permissões revistas**: coordenação não cria avisos nem altera formatação; PASCOM só vê a tela de avisos (e a API recusa o resto); som edita as letras da celebração em exibição; ministério e som não alteram partes fixas. Tabela única em `shared/roles.js`, usada pela API e pela interface.
- **Formatação** padrão, por celebração e por slide (tamanho, cor, negrito, itálico), sem alterar o padrão geral. O visual padrão não mudou.
- **Montagem de slides** pela Admin: editar linhas, mover, dividir, juntar e excluir slides.
- **Modelos de celebração** com partes preenchidas pelo ministério, orações fixas e respostas da assembleia; celebrações criadas a partir deles.
- **"Adicionar Novena - Missas Quarta-feira"** (coordenação, som, admin): modelo cadastrado e editável, inserido em qualquer celebração sem perder o conteúdo. A Novena automática das quartas continua.
- Banco: tabelas `settings` e `templates`, colunas `template_id` e `format_json` em `masses` (SQLite migra sozinho; no Supabase, rode o `schema.sql` de novo).
- Testes: 80 automáticos; conferido também em PostgreSQL real, offline e modo economia.

## 0.6.0 · código reorganizado

Nenhuma função mudou: das 60 telas comparadas com a versão anterior, 59 ficaram idênticas ao pixel (na outra, 7 pixels de ruído de um ícone), e os fluxos de projeção, modo economia e uso sem internet passam nos mesmos testes de antes.

- **Servidor** em módulos pequenos: `index.js` só despacha; rotas em `src/routes/`, regras em `src/domain/`, senhas e tokens em `security.js`, login em `auth.js`, banco atrás de uma interface única (`src/store/`).
- **Rotas declarativas**: cada rota diz método, caminho, quem pode usar e o que faz. A checagem de permissão fica em um lugar só.
- **Navegador** em módulos ES (`public/js/`): estado, telas, apresentação ao vivo, modo economia e eventos separados. `app.js` (470 linhas) e `slides.js` viraram 30 arquivos curtos.
- **Regras compartilhadas** entre servidor e navegador em `public/js/shared/rules.js` (limites e janela do controle), para nunca divergirem.
- **Testes automáticos** (`npm test`): API completa, regras, montagem dos slides e lista de arquivos do modo offline.
- **Lista do modo offline gerada** (`npm run precache`) e conferida por teste: não dá mais para esquecer um arquivo.
- Pequenos endurecimentos: a missa só aceita um ministério que existe; data impossível (como 30/02) é recusada; nova senha de ministério inexistente responde 404; letras com formato inválido são descartadas.
- Pastas: `public/css/`, `dev/` (servidor local, SQLite, exemplos), `test/`.

## 0.5.3 · modo economia

- Projetor e som só consultam o servidor durante a projeção e de 30 min antes até 3 h depois do horário das missas (`LISTEN_BEFORE` e `LISTEN_AFTER` em `public/js/economy.js`). Fora disso, não fazem nenhum pedido.
- Botão **Atualizar** nas telas do projetor e do som, e atualização automática ao voltar para a aba (no máximo a cada 30 s).
- Ao entrar no horário de uma missa, o computador atualiza uma vez sozinho e passa a acompanhar a escolha do som.
- Coordenação, PASCOM e ministérios checam mudanças a cada 30 s, só com a página à vista.
- A animação de entrada só toca ao trocar de tela, não a cada atualização (antes a tela do controle piscava a cada toque).

## 0.5.0 · visual e PWA

- Nova logo da LetraDigital, com a logo colorida da paróquia ao lado (exceto na tela do projetor).
- Rodapé "Desenvolvido por Igor Cabral" em todas as telas, menos na projeção dos slides.
- Interface renovada: cabeçalho claro, cartões, botões com ícones, animações suaves (desligam sozinhas se o aparelho pedir menos movimento).
- Logos em `public/img/`: `ld-mark.svg`, `paroquia-colorida.png`, `igor-cabral.png`.

## 0.4.0 · publicação

- Banco no **Supabase** (tabelas `ld_*`, bloqueadas para acesso direto do navegador). O Worker é o único que fala com o banco.
- `Abrir.bat` e `dev/server.mjs` continuam com SQLite local, sem internet.
- Limite de tentativas de senha (10 por aparelho e login, 50 por login, a cada 15 minutos).
- Trocar a senha ou excluir um ministério encerra as sessões dele. Senhas de ministério geradas com sorteio seguro.
- Menos pedidos ao servidor: uma consulta única por segundo na apresentação, celular com a tela apagada não consulta, e só a API passa pelo Worker (telas e imagens saem direto).
- Limpeza das missas vencidas também de hora em hora, por agendamento do Cloudflare.
- Envios de slide em fila, para a internet não aplicar um slide antigo depois do novo.

## 0.3.0

- Textos centralizados e um pouco menores; sem marca d'água; logo branca.
- Escurecer a tela mostra a logo da paróquia.
- Edição de nome, data, horário e ministério da missa.
- Login `som` (senha no `SOUND_PASSWORD`): escolhe a missa do projetor e controla a qualquer momento.
- Missas excluídas automaticamente 1 dia depois do horário de início.
- Projetor guarda os slides no navegador e continua sem internet (abrir por `localhost` ou HTTPS).
- Banco criado antes: execute o `schema.sql` de novo (cria só a tabela nova). Ao publicar, defina o segredo `SOUND_PASSWORD`.

## 0.2.0

- Slides desenhados conforme o "Padrão Geral NSF - 2026": fundo preto, marca d'água, logos PASCOM e paróquia, título com linha azul e letra em 66 pt.
- Avisos no modelo do "Aviso Missa": título colorido, subtítulo, texto, cor, ícone, ordem, edição e prévia.
- Salvamento automático no editor; projetor e celular recarregam os slides quando o conteúdo muda.
- O projetor abre sozinho a missa do horário (5 minutos antes).
- Correções: horário do controle no fuso de Brasília (`TZ_OFFSET`, padrão `-03:00`) e limite de iterações do PBKDF2 nos Workers.
- Ajustes visuais fixos em `public/js/slides/deck.js` (`SHOW_IMAGE_NOTICE`): slide de registro de imagens.

## 0.1.0 · primeira versão

- Login para coordenação, ministério e computador do projetor.
- Cadastro de ministérios com login e senha gerados automaticamente.
- Cadastro de missas e atribuição de ministério.
- Editor com partes dinâmicas: adicionar, remover e reordenar.
- Divisão automática de letras em slides.
- Avisos administrados pela coordenação/PASCOM.
- Novena de Nossa Senhora de Fátima inserida automaticamente nas quartas-feiras, depois dos avisos e antes do Canto Final.
- Projeção em tela cheia.
- Atalhos de teclado e passador USB.
- Controle pelo celular, com sincronização periódica.
- Cache local da apresentação já carregada: se a internet cair, o projetor mantém o slide atual; o controle remoto não continuará sincronizando.
