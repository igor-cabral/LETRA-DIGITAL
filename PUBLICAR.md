# Publicar o LetraDigital

Endereço final: **https://letradigital.igorcabral.dev.br**
Banco: Supabase (projeto `utunygxjodqftllsziwb`). Site: Cloudflare Workers.

## 1. Banco (Supabase)

1. Abra o projeto no Supabase → **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Pode rodar de novo sem problema.
3. Vá em **Project Settings → API Keys** e crie (ou copie) uma chave **secret** (`sb_secret_...`).
   - Ela dá acesso total ao banco. Use só no passo 3. Nunca em arquivo do projeto, no GitHub ou em conversa.
   - A chave `publishable` não é usada por este sistema.

## 2. Código (GitHub)

Antes, confira que está tudo certo com `npm test`.

```bash
git init -b main
git add .
git commit -m "LetraDigital"
git remote add origin https://github.com/igor-cabral/LETRA-DIGITAL.git
git push -u origin main
```

Confirme que `.dev.vars` e `.local/` não foram enviados (o `.gitignore` já os exclui).
O repositório pode ficar **privado**: ele tem conteúdo da paróquia e senhas de teste nos exemplos.

> **Atualizando da 0.6.x para a 0.7.0:** rode de novo o `supabase/schema.sql` no SQL Editor (é seguro repetir: só acrescenta as tabelas `ld_settings`, `ld_templates` e duas colunas em `ld_masses`) e crie o segredo `ADMIN_PASSWORD` antes do deploy.

## 3. Site (Cloudflare)

1. Cloudflare → **Workers & Pages → Create → Import a repository** e escolha `LETRA-DIGITAL`.
2. Nome do Worker: `letradigital` (igual ao `name` do `wrangler.toml`). Comando de deploy: `npx wrangler deploy`.
3. Depois de criado, em **Settings → Variables and Secrets**, adicione como **Secret**:

| Nome | Valor |
|---|---|
| `SUPABASE_SECRET_KEY` | a chave `sb_secret_...` |
| `ADMIN_PASSWORD` | senha do login `admin` (novo na 0.7.0) |
| `COORD_PASSWORD` | senha do login `coordenador` |
| `PASCOM_PASSWORD` | senha do login `pascom` |
| `PROJECTOR_PASSWORD` | senha do login `projetor` |
| `SOUND_PASSWORD` | senha do login `som` |

   Use senhas fortes e diferentes das de teste. Login sem senha definida não consegue entrar.
4. O domínio `letradigital.igorcabral.dev.br` já está no `wrangler.toml`. Isso exige que `igorcabral.dev.br` seja um site da mesma conta Cloudflare. O registro DNS é criado no deploy.
5. Faça o deploy de novo (qualquer commit, ou **Deployments → Retry**) para valerem os segredos.

## 4. Conferir

- Abra `https://letradigital.igorcabral.dev.br/api/health`. O correto é `{"ok":true,...}`. Se vier `ok:false`, o texto diz o que falta (chave, tabelas ou permissão).
- Entre como `coordenador`, cadastre um ministério e uma missa.
- No computador do projetor, entre como `projetor` **uma vez com internet** e espere "Pronto para funcionar sem internet".

## Observações

- Fuso: horário de Brasília (`-03:00`). Para mudar, crie a variável `TZ_OFFSET`.
- Limite do plano gratuito do Cloudflare: 100 mil pedidos por dia. Uma missa com projetor e celular usa cerca de 8 mil.
- O Supabase gratuito pausa projetos sem uso por uma semana. O agendamento de hora em hora do Worker ajuda a manter o banco ativo.
- Para trocar a senha de um login fixo, altere o segredo no Cloudflare. Quem já entrou continua até a sessão vencer (14 dias) ou sair.
