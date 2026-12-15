# LetraDigital

Sistema web para organização, edição e projeção de letras nas celebrações paroquiais.

## O que esta primeira versão já contempla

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

## O que mudou na v0.2.0

- Slides desenhados conforme o "Padrão Geral NSF - 2026": fundo preto, marca d'água, logos PASCOM e paróquia, título com linha azul e letra em 66 pt.
- Avisos no modelo do "Aviso Missa": título colorido, subtítulo, texto, cor, ícone, ordem, edição e prévia.
- Salvamento automático no editor; projetor e celular recarregam os slides quando o conteúdo muda.
- O projetor abre sozinho a missa do horário (5 minutos antes).
- Correções: horário do controle no fuso de Brasília (`TZ_OFFSET`, padrão `-03:00`) e limite de iterações do PBKDF2 nos Workers.
- Ajustes visuais fixos em `public/slides.js` (`CONFIG`): slide de registro de imagens.

## O que mudou na v0.3.0

- Textos centralizados e um pouco menores; sem marca d'água; logo branca.
- Escurecer a tela mostra a logo da paróquia.
- Edição de nome, data, horário e ministério da missa.
- Login `som` (senha no `SOUND_PASSWORD`): escolhe a missa do projetor e controla a qualquer momento.
- Missas excluídas automaticamente 1 dia depois do horário de início.
- Projetor guarda os slides no navegador e continua sem internet (abrir por `localhost` ou HTTPS).
- Banco criado antes: execute o `schema.sql` de novo (cria só a tabela nova). Ao publicar, defina o segredo `SOUND_PASSWORD`.

## Abrir no Windows

Dê dois cliques em `Abrir.bat` (precisa do Node.js 22.13 ou mais novo).

| Login | Senha |
|---|---|
| `coordenador` | `coord1234` |
| `pascom` | `pascom1234` |
| `projetor` | `projetor1234` |
| `ministerio` | `ministerio1234` |
| `som` | `som1234` |

As três primeiras senhas ficam no arquivo `.dev.vars`. São somente para teste local: troque antes de qualquer publicação.

## Teste local (sem Supabase nem Cloudflare)

Com Node.js 22.13 ou mais novo:

```bash
node dev-local.mjs --exemplo   # --exemplo carrega os avisos de 13/12/2026
```

Abra http://localhost:8787. Os dados ficam em `.local/`. Esse modo usa um SQLite local; na internet o banco é o Supabase.

## Publicar na internet

Veja o passo a passo em [PUBLICAR.md](PUBLICAR.md): banco no Supabase, Worker no Cloudflare e endereço `letradigital.igorcabral.dev.br`.

## Perfis

| Perfil | Acesso |
|---|---|
| Coordenação | Ministérios, credenciais, missas e avisos |
| PASCOM | Gestão de avisos e painel de coordenação |
| Ministério | Missas atribuídas, editor e controle remoto |
| Projetor | Seleciona e projeta missas |

## Observações importantes desta versão

1. O controle do ministério é liberado no servidor a partir de cinco minutos antes do horário cadastrado e permanece disponível por até cinco horas após o início.
2. O projetor e o celular consultam o servidor a cada 1 s durante a apresentação (5 s depois de 30 min sem mudanças). Não é WebSocket. Fora da apresentação, a consulta é a cada 3 s.
3. A apresentação permanece na memória do navegador do projetor durante uma queda de conexão. O controle remoto pelo celular depende de internet.
4. As letras usam Aptos e os avisos usam Calibri e Georgia, como nos arquivos de referência. Quando não estão instaladas, entram Inter, Carlito e Gelasio, incluídas em `public/fonts`.
5. Esta é uma primeira versão funcional para implantação e testes controlados. Antes de uso em celebração pública, faça testes com o computador real, projetor, passador USB, celular e rede da paróquia.
6. Configure domínio HTTPS e credenciais individuais. Não compartilhe o login de coordenação.
7. A senha inicial dos ministérios é mostrada uma única vez no momento do cadastro ou redefinição. Guarde-a com segurança.

## Próximas evoluções recomendadas

- Avisos por data/celebração.
- Histórico de apresentações e auditoria de alterações.
- Controle de conexão/estado do projetor no celular.
- Modo de rede local para controle sem internet.
- Melhorias de acessibilidade e testes de paginação com repertório real.

## O que mudou na v0.4.0 (publicação)

- Banco no **Supabase** (tabelas `ld_*`, bloqueadas para acesso direto do navegador). O Worker é o único que fala com o banco.
- `Abrir.bat` e `dev-local.mjs` continuam com SQLite local, sem internet.
- Limite de tentativas de senha (10 por aparelho e login, 50 por login, a cada 15 minutos).
- Trocar a senha ou excluir um ministério encerra as sessões dele. Senhas de ministério geradas com sorteio seguro.
- Menos pedidos ao servidor: uma consulta única por segundo na apresentação, celular com a tela apagada não consulta, e só a API passa pelo Worker (telas e imagens saem direto).
- Limpeza das missas vencidas também de hora em hora, por agendamento do Cloudflare.
- Envios de slide em fila, para a internet não aplicar um slide antigo depois do novo.

## O que mudou na v0.5.0 (visual)

- Nova logo da LetraDigital, com a logo colorida da paróquia ao lado (exceto na tela do projetor).
- Rodapé "Desenvolvido por Igor Cabral" em todas as telas, menos na projeção dos slides.
- Interface renovada: cabeçalho claro, cartões, botões com ícones, animações suaves (desligam sozinhas se o aparelho pedir menos movimento).
- Logos em `public/img/`: `ld-mark.svg`, `paroquia-colorida.png`, `igor-cabral.png`.

## Instalar como aplicativo (PWA)

- Computador (Chrome ou Edge): ícone de instalar na barra de endereço, ou menu → "Instalar LetraDigital".
- Android (Chrome): menu → "Instalar aplicativo".
- iPhone e iPad (Safari): Compartilhar → "Adicionar à Tela de Início".
- Os ícones ficam em `public/icons-pwa/` (e `public/apple-touch-icon.png`), gerados a partir de `public/img/ld-mark.svg`. O manifesto é `public/manifest.webmanifest`.
