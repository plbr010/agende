# Migração Vercel → Netlify: estado, passo a passo e rollback

Atualizado em 02/12/2026. **A migração não está concluída**: existe o projeto Netlify `agendeapp` (privado, plano Personal), ligado a `plbr010/agende`, e nenhuma área do sistema foi validada nele. DNS, banco, Auth de produção, Stripe e projeto Vercel não foram alterados. No Auth de **staging** foram liberados os callbacks do Deploy Preview do PR 109.

## 1. Situação encontrada

- `agendeapp.online`, `www` e `agende-lac.vercel.app` respondem **402 `DEPLOYMENT_DISABLED`** (verificado em 02/12, 14h45 de Brasília). O site está fora do ar.
- O Rastreio (`utmify-propria-base.vercel.app`) responde o mesmo erro. O status do PR 109 na Vercel informa "Account is blocked"; o motivo só aparece no painel e no e-mail da Vercel.
- Supabase segue no ar. O webhook da Stripe fica lá (Edge Function `stripe-webhook`), **não** na Vercel, e respondeu corretamente a chamadas sem assinatura (405 e 400).
- Enquanto a Vercel estiver bloqueada, voltar o DNS para ela **não** recupera o site.

## 2. O que dependia da Vercel e o que mudou

| Dependência | Mudança |
|---|---|
| `VERCEL_ENV` define produção/preview | `src/lib/deployment/hosting.ts`: usa `CONTEXT` do Netlify quando `NETLIFY=true`; Vercel e local iguais a antes |
| Trava que impede usar o banco de produção fora da produção | No Netlify exige build de produção **e** `AGENDE_RUNTIME_ENV=production`; sem isso, recusa |
| `VERCEL_URL` em links de e-mail e proteção de origem | Endereço do próprio deploy Netlify, gravado no build |
| IP do visitante no limite de agendamento | `x-nf-client-connection-ip` no Netlify; fora dele, igual a antes |
| Limite de 4,5 MB por requisição | Upload continua em 4300 KB, abaixo do limite de 6 MB do Netlify (confirmar no deploy) |
| `vercel.json` | Mantido (projeto Vercel preservado); um teste do projeto depende dele |
| Blob, KV, Cron, Analytics, Edge Config, OG, ISR da Vercel | Não são usados. Cron e imagens ficam no Supabase |

Novo: `netlify.toml` (build, Node 22) e `.netlify` no `.gitignore`. Server Actions, SSR, rotas de API e `proxy.ts` não precisaram de mudança de código.

## 3. Variáveis no Netlify (painel do site, nunca no chat nem no Git)

| Variável | Contexto | Valor |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Production | `https://wohimauqgywshbbejjcl.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production | Supabase > Agendê > Project Settings > API Keys (chave pública) |
| `SUPABASE_SERVICE_ROLE_KEY` | Production, marcada como **secret** | Mesma tela (chave secreta). Na Vercel ela é "sensitive" e não pode ser lida de volta |
| `AGENDE_RUNTIME_ENV` | **somente** Production | `production` |
| `NEXT_PUBLIC_AGENDE_WHATSAPP_NUMBER` | opcional | Vazio usa o número do código |
| `NEXT_PUBLIC_SITE_URL` e `SITE_URL` | Production, **só na virada do domínio** | `https://agendeapp.online` |
| `NEXT_PUBLIC_SUPABASE_URL` | Deploy Previews e Branch deploys | `https://fkpdudnnperufnmdwdlv.supabase.co` (staging) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Deploy Previews e Branch deploys | Chave pública do projeto `agende-staging` |
| `SUPABASE_SERVICE_ROLE_KEY` | Deploy Previews e Branch deploys, **secret** | Chave secreta do `agende-staging` (fotos) |

Não cadastre chaves da Stripe no Netlify: ficam no Supabase. Não marque as `NEXT_PUBLIC_` como secret (o valor aparece no navegador por definição). Não coloque estas variáveis no `netlify.toml`: as funções não as enxergam em execução. Depois de mudar uma variável, faça novo deploy.

## 4. Publicar na URL temporária

1. Feito: projeto `agendeapp` ligado a `plbr010/agende`, branch de produção `main`.
2. Cadastrar as variáveis da seção 3. A `main` sem esta adaptação já foi publicada uma vez ao ligar o repositório; o build passa sem variáveis, mas o site não deve funcionar.
3. Deixar a publicação automática travada (Deploys > Lock): cada deploy de produção custa 15 créditos.
4. Abrir o PR desta mudança: o Deploy Preview usa o **staging** e não custa créditos. Testar ali primeiro.
5. No Supabase **staging** > Auth > URL Configuration, liberar o endereço do preview com `/auth/callback`, `/auth/confirm` e `/auth/recovery`. Sem isso, e-mails de confirmação e recuperação não voltam ao preview.
6. Só depois de aprovado: merge e deploy de produção na URL `*.netlify.app`. Ela usa o banco **real** e o Pixel dispara: testar com contas próprias e pouco. Confirmação de e-mail nessa URL exige liberar temporariamente o endereço no Supabase de produção (pedir autorização).

Checkout: `success_url` e `cancel_url` apontam para `https://agendeapp.online` (Edge Function `stripe-billing`). Na URL temporária o retorno do pagamento só funciona depois da virada do domínio.

## 5. Roteiro de teste no Netlify (nada abaixo foi executado em Netlify ainda)

| Área | Verificar |
|---|---|
| Login/logout | Entrar, recarregar, sair; `/app` sem sessão vai para `/login?next=` |
| Cadastro | Gestor e cliente, e-mail de confirmação, `/auth/confirm`, recuperação de senha; links voltam ao mesmo host |
| Agendamentos | Criar, remarcar, concluir, cancelar; agendamento público `/p/[slug]`; confirmar que o limite por IP usa o IP real |
| Clientes, equipe, estoque, pacotes, financeiro | Criar e editar um registro em cada; convite `/convite/[token]`; disponibilidade; comissões; relatórios |
| Imagens | Foto de perfil, profissional, logo e capa perto de 4 MB (limite de payload e `sharp`) |
| Área do cliente | Agendamentos, favoritos, avaliações, perfil, descobrir |
| Super Admin | Login do administrador; `/admin` e subpáginas; conta comum é recusada |
| Pagamentos | Staging com Stripe TEST: checkout, troca anual, cancelamento. Em produção, só abrir o checkout, sem pagar |
| Público | `/`, `/profissionais`, `/demo`, `robots.txt`, `sitemap.xml`, UTMs e cookie `agende_acq`, Pixel só em produção |
| Servidor | Log das funções sem `forbidden in this runtime`; cabeçalho HSTS presente; `www` redireciona |

### Resultado no Deploy Preview com staging (04/12/2026)

Build em Linux aprovado (adaptador `@netlify/plugin-nextjs` 5.16.10, funções em `us-east-2`, verificação de segredos sem achados). Testado com as contas de teste do staging:

| Área | Resultado |
|---|---|
| Páginas públicas, `/demo`, página do salão, `robots.txt`, `sitemap.xml` | OK |
| Proteção de rotas (`/app` sem sessão vai para `/login?next=`) | OK |
| Login e saída (dona e cliente) | OK |
| Painel: agenda, clientes, equipe, serviços, estoque, pacotes, financeiro, comissões, relatórios, avaliações, configurações | Páginas abrem (200) |
| Cadastro de cliente (Server Action) | OK, depois de estender o teste grátis do salão de staging até 18/12 |
| Agendamento pelo painel | OK |
| Agendamento público pela cliente, com hash de IP para o limite | OK |
| Área do cliente | OK |
| Checkout da Stripe TEST | Abre (`cs_test`); pagamento não concluído |

Não testado: cadastro com e-mail e recuperação de senha, fotos (falta a chave secreta do staging no Netlify), Super Admin (o administrador existe só em produção), equipe/estoque/pacotes/financeiro com gravação, webhook com pagamento real e produção.

A chave pública foi cadastrada para todos os contextos; antes da produção, ela precisa valer só para Deploy Previews.

## 6. Webhooks da Stripe

Não mudam: o endereço é do Supabase. Revisão do código (o publicado na versão 7 foi lido e corresponde ao repositório):

- Segurança: assinatura HMAC sobre o corpo bruto, tolerância de 300 s, comparação em tempo constante, só aceita eventos live em produção, erros sem dados sensíveis.
- Idempotência: índice único `(provider, external_event_id)` em `billing_events`; replay de checkout já ligado não troca a assinatura; estado é sempre lido de volta na Stripe, então eventos fora de ordem não reativam plano antigo.
- Falha devolve 409, e a Stripe tenta de novo.
- No banco de produção há 0 eventos e 0 assinaturas ligadas à Stripe: **nenhum webhook real foi processado até hoje**. Falta provar com um pagamento real ou com o TEST no staging.
- Não verificado: a configuração do endpoint e os produtos/preços na conta LIVE. O conector da Stripe desta máquina só enxerga outras contas. Produtos, preços, clientes e assinaturas não foram tocados.

## 7. Virada do domínio (somente com autorização)

DNS na **Hostinger** (`hermes`/`artemis.dns-parking.com`). Não trocar os nameservers.

| Registro | Hoje (guardar) | Depois |
|---|---|---|
| `@` | A `216.198.79.1` e A `64.29.17.1` (conferir no painel se é A ou ALIAS) | A `75.2.60.5` (ou ALIAS `apex-loadbalancer.netlify.com`) |
| `www` | CNAME `717066429cc605ea.vercel-dns-017.com` | CNAME `<site>.netlify.app` |

**Não mexer** nos registros de e-mail: `send` (CNAME), `resend._domainkey` (TXT), `_dmarc` (TXT). Não há AAAA nem CAA.

Ordem: adicionar `agendeapp.online` como domínio principal no Netlify e conferir os valores que o painel mostrar; definir `NEXT_PUBLIC_SITE_URL` e `SITE_URL`; novo deploy; mudar o DNS; aguardar o certificado; testar login, cadastro e checkout no domínio. No Supabase, a Site URL e os callbacks de produção já são de `agendeapp.online` segundo a documentação do projeto (conferir no painel); não precisam mudar.

## 8. Rollback

1. **Versão ruim no Netlify**: Deploys > deploy anterior > Publish deploy. Imediato e sem custo de créditos.
2. **Problema na hospedagem**: restaurar na Hostinger os dois registros "Hoje" da seção 7. **Só funciona com a Vercel reativada.** A produção salva lá é `dpl_HhQigSmhRJz6f9RPkfWkLzMX5mit` (commit `0653338`). Propagação: minutos a horas.
3. **Código**: reverter o PR. A mudança não altera o comportamento na Vercel.
4. Banco, Auth e Stripe não mudam na migração, então não há dados para desfazer.

Manter o projeto Vercel até a validação completa. Nunca apagar o domínio dele antes disso.

## 9. Custos (consultados em 02/12/2026; confirmar em netlify.com/pricing)

| Item | Valor |
|---|---|
| Free | US$ 0, 300 créditos/mês, limite rígido: ao acabar, **o site sai do ar** |
| Personal | US$ 9/mês, 1.000 créditos |
| Pro | US$ 20/mês, 3.000 créditos |
| Consumo | Deploy de produção 15; banda 20/GB; computação 10/GB-hora; 2 por 10 mil requisições. Previews e rollback: 0 |

Com anúncios ligados, o Free é arriscado: 300 créditos equivalem a cerca de 15 GB se nada mais for usado. O uso comercial no Free não foi confirmado nos documentos lidos. Nada foi contratado.
