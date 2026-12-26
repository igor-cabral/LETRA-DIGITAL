# LetraDigital

Letras, avisos e projeção das celebrações da Paróquia Nossa Senhora de Fátima. A coordenação cria as missas, cada ministério de música escreve as letras, a PASCOM cadastra os avisos, e o computador do projetor mostra tudo no padrão da paróquia, controlado pelo passador USB, pelo celular ou pelo responsável do som.

Versão 0.6.0 · [histórico](CHANGELOG.md) · [como publicar](PUBLICAR.md)

## Rodar no computador

Precisa do Node.js 22.13 ou mais novo. No Windows, dê dois cliques em `Abrir.bat`. Em qualquer sistema:

```bash
npm run dev        # http://localhost:8787, com os avisos de exemplo
npm test           # todos os testes automáticos
```

Os dados ficam em `.local/` (SQLite). Senhas de teste, só para o computador:

| Login | Senha |
|---|---|
| `coordenador` | `coord1234` |
| `pascom` | `pascom1234` |
| `projetor` | `projetor1234` |
| `som` | `som1234` |
| `ministerio` | `ministerio1234` |

Na internet, as senhas fixas são segredos do Cloudflare e o banco é o Supabase (veja [PUBLICAR.md](PUBLICAR.md)).

## Perfis

| Perfil | O que faz |
|---|---|
| Coordenação | Ministérios (login e senha automáticos), missas, avisos |
| PASCOM | Avisos (usa o mesmo painel da coordenação; o servidor recusa o resto) |
| Ministério | Letras das suas missas; controle pelo celular de 5 min antes até 5 h depois do início |
| Som | Escolhe a missa do projetor e controla os slides a qualquer momento |
| Projetor | Projeta em tela cheia; abre sozinho a missa 5 min antes; segue sem internet |

## Estrutura

```
src/                     Servidor (Cloudflare Worker)
  index.js               Entrada: /api vai para a API, o resto para os arquivos estáticos
  api.js                 Despacha a rota, confere o login e as permissões, trata erros
  router.js              route(método, caminho, quem pode, função)
  routes/                Uma rota por assunto: session, ministries, masses, notices, live
  domain/                Regras puras: validação de missa e aviso, login de ministério, horários
  auth.js  security.js   Entrar e abrir sessão · senhas (PBKDF2), tokens e sorteios
  store/                 Banco atrás de uma interface única (index.js descreve o contrato)
public/                  Navegador (arquivos estáticos)
  js/                    Módulos ES, de baixo para cima:
    shared/rules.js        Limites e janela do controle, usados também pelo servidor
    state.js util.js api.js icons.js ui.js
    slides/                Quebra de texto, montagem da missa (deck.js) e desenho (render.js)
    data.js economy.js editor.js
    views/                 Uma tela por arquivo
    live.js watch.js       Apresentação ao vivo · vigia do modo economia
    session.js actions.js forms.js keyboard.js main.js
  css/  img/  fonts/  icons-pwa/  sw.js  manifest.webmanifest
dev/                     Só para o computador: servidor local, banco SQLite, exemplos, gerador do sw.js
test/                    Testes (node:test, sem dependências)
supabase/schema.sql      Banco de produção
```

**Como as peças se encaixam**

- Cada tela do navegador consulta a API; a API consulta o banco **uma vez por pedido** (`store.poll` traz a sessão, a revisão do conteúdo, o projetor e a posição dos slides juntos).
- O banco tem duas implementações com o mesmo contrato: `src/store/supabase.js` (produção) e `dev/sqlite-store.mjs` (local e testes). O servidor nunca sabe qual está usando.
- A revisão (`rev`) sobe a cada alteração; é assim que projetor, celular e editor sabem que precisam atualizar.
- A projeção e o controle compartilham a posição no servidor, consultada 1 vez por segundo. Fora da projeção, projetor e som não consultam nada (modo economia, em `public/js/economy.js`).

## Como estender

**Nova rota da API.** Crie a função em `src/routes/<assunto>.js` e registre com `route("GET", "/caminho/:id", ["coord"], função)`. O terceiro argumento é quem pode usar: `PUBLIC`, `ANY` ou a lista de perfis. Se a rota altera conteúdo, embrulhe a função em `touching(...)` para os outros aparelhos atualizarem.

**Novo ícone de aviso.**
1. Coloque o PNG (fundo transparente) em `public/img/icons/`, com nome de letras minúsculas, até 20 letras.
2. Acrescente `nome: "Rótulo"` em `AVISO_ICONES`, em `public/js/slides/content.js`.
3. Rode `npm run precache` (o teste avisa se esquecer).

**Mudar o texto da novena ou do aviso de imagem**: `public/js/slides/content.js`.

**Novo arquivo em `public/`**: rode `npm run precache` para o modo offline guardá-lo; isso também atualiza a versão do cache (vem do `package.json`).

## Limites e regras

Limites de tamanho e a janela do controle ficam em `public/js/shared/rules.js`. Fuso da paróquia: `TZ_OFFSET` (padrão `-03:00`). Missas são apagadas 1 dia depois do início. Login com mais de 10 tentativas erradas por aparelho (ou 50 por login) é bloqueado por 15 minutos.

## API

Todas em `/api`. Sem login: `GET /health`, `POST /login`, `POST /logout`. As demais exigem `Authorization: Bearer <token>`.

| Rota | Quem |
|---|---|
| `GET /me`, `GET /rev`, `GET /screen` | qualquer perfil |
| `PUT /screen` | projetor, som, coordenação |
| `GET /live/:massId` | qualquer perfil |
| `PUT /live/:massId` | projetor, som, coordenação; ministério dono da missa, dentro da janela |
| `GET /ministries` | coordenação, PASCOM |
| `POST /ministries`, `POST /ministries/:id/reset`, `DELETE /ministries/:id` | coordenação |
| `GET /masses` | todos (o ministério vê só as suas) |
| `POST /masses`, `PATCH /masses/:id`, `DELETE /masses/:id` | coordenação |
| `PUT /masses/:id/content` | coordenação; ministério dono da missa |
| `GET /notices` | qualquer perfil |
| `POST /notices`, `PUT /notices/:id`, `POST /notices/:id/move`, `DELETE /notices/:id` | coordenação, PASCOM |

## Observações

- As letras usam Aptos e os avisos usam Calibri e Georgia, como nos arquivos de referência. Sem elas instaladas, entram Inter, Carlito e Gelasio, que acompanham o sistema em `public/fonts` (licenças em `LICENCAS.txt`).
- O uso sem internet exige abrir o projetor por HTTPS (ou `localhost`) uma vez com conexão.
- Antes de uma celebração pública, teste com o computador, o projetor, o passador USB, o celular e a rede da paróquia.
