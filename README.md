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
| `admin` | `admin1234` |
| `coordenador` | `coord1234` |
| `pascom` | `pascom1234` |
| `projetor` | `projetor1234` |
| `som` | `som1234` |
| `ministerio` | `ministerio1234` |

Na internet, as senhas fixas são segredos do Cloudflare e o banco é o Supabase (veja [PUBLICAR.md](PUBLICAR.md)).

## Perfis

| Perfil | O que faz |
|---|---|
| Admin | Tudo da coordenação, mais: avisos, edição de qualquer celebração, montagem de slides (texto, linhas, ordem, divisão e agrupamento), formatação padrão e por celebração, modelos de celebração, modelo da Novena |
| Coordenação | Ministérios (login e senha automáticos), senhas, criar celebrações (inclusive por modelo), editar dados e conteúdo, "Adicionar Novena". Não cria avisos, não monta slides, não altera formatação |
| Som | Escolhe a missa do projetor e controla os slides a qualquer momento; edita as letras da celebração em exibição; "Adicionar Novena" em qualquer celebração |
| Ministério | Letras das suas celebrações (partes fixas e respostas ficam bloqueadas); controle pelo celular de 5 min antes até 5 h depois do início |
| PASCOM | Só cria e edita avisos |
| Projetor | Projeta em tela cheia; abre sozinho a missa 5 min antes; segue sem internet |

A tabela de quem pode o quê fica em `public/js/shared/roles.js` e vale na API e na interface. O que cada perfil pode mudar dentro das partes de uma celebração é decidido em `mergeSections` (`src/domain/masses.js`).

### Formatação, modelos e Novena

- **Formatação** (`public/js/shared/format.js`): três grupos (títulos, letras, orações) com tamanho, cor, negrito e itálico. Ordem de precedência: padrão geral (`settings`) → formatação da celebração (`masses.format_json`) → formatação de um slide. Sem personalização, o visual é idêntico ao da 0.6.0.
- **Tipos de parte**: `fill` (ministério preenche), `fixed` (oração fixa) e `response` (resposta da assembleia). Só `fill` pode ser alterada ou movida por ministério e som.
- **Slides montados**: a Admin pode fixar os slides de uma parte; valem enquanto o texto não mudar (`pagesHash`), depois a divisão volta a ser automática.
- **Modelos** (`templates`): modelos de celebração e o modelo `novena`. A Novena padrão está em `public/js/shared/novena.js` e a Admin pode personalizá-la ou voltar ao padrão.
- **Novena**: "Adicionar Novena - Missas Quarta-feira" insere o modelo antes do canto final, depois dos avisos, sem tocar no conteúdo existente. Às quartas, sem Novena explícita, ela continua entrando sozinha como antes.

Limites de tamanho e a janela do controle ficam em `public/js/shared/rules.js`. Fuso da paróquia: `TZ_OFFSET` (padrão `-03:00`). Missas são apagadas 1 dia depois do início. Login com mais de 10 tentativas erradas por aparelho (ou 50 por login) é bloqueado por 15 minutos.

## API

Todas em `/api`. Sem login: `GET /health`, `POST /login`, `POST /logout`. As demais exigem `Authorization: Bearer <token>`.

| Rota | Quem |
|---|---|
| `GET /me`, `GET /rev`, `GET /screen` | qualquer perfil |
| `PUT /screen` | projetor, som, coordenação, admin |
| `GET /live/:massId` | qualquer perfil |
| `PUT /live/:massId` | projetor, som, coordenação, admin; ministério dono da missa, dentro da janela |
| `GET /ministries` | coordenação, admin |
| `POST /ministries`, `POST /ministries/:id/reset`, `DELETE /ministries/:id` | coordenação, admin |
| `GET /masses` | todos (o ministério vê só as suas) |
| `POST /masses` (aceita `templateId`), `PATCH /masses/:id`, `DELETE /masses/:id` | coordenação, admin |
| `PUT /masses/:id/content` | coordenação, admin; ministério dono; som na missa que está no projetor (cada perfil só altera o que lhe cabe) |
| `PUT /masses/:id/format` | admin |
| `POST /masses/:id/novena` | coordenação, som, admin |
| `GET /config` (formatação padrão e Novena) | qualquer perfil |
| `PUT /config/format` | admin |
| `GET /templates` | coordenação (só celebrações), admin (todos) |
| `POST /templates`, `PUT /templates/:id` (inclui `novena`), `DELETE /templates/:id` | admin |
| `GET /notices` | qualquer perfil |
| `POST /notices`, `PUT /notices/:id`, `POST /notices/:id/move`, `DELETE /notices/:id` | PASCOM, admin |

## Observações

- As letras usam Aptos e os avisos usam Calibri e Georgia, como nos arquivos de referência. Sem elas instaladas, entram Inter, Carlito e Gelasio, que acompanham o sistema em `public/fonts` (licenças em `LICENCAS.txt`).
- O uso sem internet exige abrir o projetor por HTTPS (ou `localhost`) uma vez com conexão.
- Antes de uma celebração pública, teste com o computador, o projetor, o passador USB, o celular e a rede da paróquia.
