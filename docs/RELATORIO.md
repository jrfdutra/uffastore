# Relatório final — Uffa Store

Data: 5 de dezembro de 2026<br>
Site: https://www.uffastore.pt · Repositório: `main`

## 1. Resumo executivo

A loja foi auditada de ponta a ponta: código, rotas, integrações, dados da Shopify, formulários, SEO, segurança e artefactos de entrega. Foram removidos os sinais de demonstração visíveis ao público, os descontos simulados no cliente e o catálogo fictício. O catálogo passa a ser integralmente gerido na Shopify; o site-local deixou de inventar produtos, preços ou stock.

Estado final: **site limpo, funcional e seguro para operação real**. A validação automática está toda verde (lint, tipos, 174 testes unitários e 43 testes E2E) e as 32 páginas de produto respondem em produção sem imagens quebradas. Continuam pendentes decisões do titular — dados legais (NIF e telefone), preço comparado do Jordan, códigos de desconto e validação do carrossel Instagram — descritas na secção 7.

## 2. Correções aplicadas

| Área                  | Antes                                                         | Depois                                                      |
| --------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| Aviso de demonstração | Diálogo «Site em desenvolvimento» e «nenhuma compra é real»   | Removido                                                    |
| Testemunhos           | Depoimentos falsos na home                                    | Removidos                                                   |
| Catálogo local        | Produtos fictícios com preço 0,20 € e assets gerados          | Removido; Shopify é a fonte única                           |
| Cupões                | UFFA10 / PORTO20 / VIP15 descontavam no browser               | Código é apenas enviado à Shopify, que valida e aplica      |
| Newsletter            | POST direto ao FormSubmit com caixa exposta                   | Endpoint próprio `/api/newsletter` via Resend, com honeypot |
| Endpoints públicos    | Sem limite de pedidos                                         | Limite por IP: 6 mensagens / 10 min por endpoint            |
| Logs                  | E-mails de clientes em `console.log`                          | Removidos; apenas número da encomenda e motivo              |
| Textos de erro        | 404 e erro geral em inglês                                    | Traduzidos para português                                   |
| Dependências          | Vite 8.1.5 e Zod 3 com avisos de segurança                    | Vite 8.4.0, Zod 4.6.7, `npm audit` limpo                    |
| Cabeçalhos / CSP      | CSP mínima, sem allowlist de fontes, imagens e API            | CSP completa com allowlist de Google Fonts, `cdn.shopify.com` e Storefront API |
| Endpoints com token   | `/api/nps` e `/api/orders/tracking` sem limite de pedidos     | Limite por IP (20/min e 10/min) contra força-bruta e abuso  |
| Origem dos pedidos    | Aceitava origem ausente e subdomínios forjados do Host        | Allowlist fixa; origem ausente/externa é rejeitada          |
| Confirmação de compra | Nome e e-mail no `localStorage` sem prazo                     | Registo expira ao fim de 7 dias e é rejeitado se corrompido |
| Termos                | Sem direito de livre resolução                                | Secção de 14 dias (direito de desistência) acrescentada     |
| Configuração          | Wrapper Lovable no Vite                                       | Configuração explícita do projeto                           |
| Produto TESTE         | Visível no catálogo a 0,50 €                                  | Arquivado como rascunho na Shopify                          |
| Repositório           | Backups de 115 MB, pastas antigas, dry-runs e scripts one-off | Artefactos obsoletos removidos                              |

## 3. Catálogo publicado

- **32 produtos** ativos na Shopify.
- **5 marcas**: Adidas, New Balance, Nike, Puma, Vans.
- **776 variantes**, das quais **393 disponíveis**.
- **40 imagens** de produto na Shopify (inclui as fotos por cor e a galeria).
- Quantidades de stock nunca são mostradas ao cliente; apenas os tamanhos disponíveis.
- Fotografias preferenciais: 4:5 (1600×2000 ou 2048×2560), WebP/JPEG com fundo limpo.

| Produto                           | Marca       | Preço a partir de | Variantes disp./total | Handle                                        |
| --------------------------------- | ----------- | ----------------: | --------------------: | --------------------------------------------- |
| ADIDAS CAMPUS 00                  | Adidas      |           84,90 € |                 22/22 | `adidas-campus-00`                            |
| ADIDAS CAMPUS 00 CRIANÇA          | Adidas      |          104,99 € |                 16/16 | `adidas-campus-00-crianca`                    |
| ADIDAS CAMPUS 00 OFFWHITE         | Adidas      |          129,99 € |                 22/22 | `adidas-campus-00-offwhite`                   |
| ADIDAS CAMPUS 00 W/ DOUBLE LACES  | Adidas      |          169,99 € |                 22/22 | `adidas-campus-00-w-double-laces`             |
| ADIDAS SUPERSTAR CRIANÇA          | Adidas      |           54,99 € |                   8/8 | `adidas-superstar-crianca`                    |
| ADIDAS SUPERSTAR W/ ROPE LACE     | Adidas      |          124,99 € |                   2/2 | `adidas-superstar-bege-rosa`                  |
| AIR FORCE FLORA W/ ROPE LACE      | Nike        |          179,99 € |                 45/45 | `air-force-floral-w-rope-laces`               |
| AIR FORCE GOLD CHARM              | Nike        |          124,99 € |                 29/29 | `air-force-gold-charm`                        |
| AIR FORCE ROPE LACE W LANVIN      | Nike        |          179,99 € |                 30/30 | `air-force-with-rope-laces`                   |
| AIR FORCE SHINE                   | Nike        |          179,99 € |                 15/15 | `air-force-shine`                             |
| AIR FORCE W ROPE LACE             | Nike        |          154,99 € |                   1/1 | `air-force-w-rope-lace`                       |
| AIR FORCE W ROPE LACE OFFWHITE    | Nike        |          149,99 € |                 13/13 | `air-force-w-rope-lace-offwhite`              |
| AIR FORCE W/ PEARL DIAMONDS       | Nike        |          189,99 € |                 15/15 | `air-force-w-pearl-diamonds`                  |
| AIR FORCE W/ ROPE LACES           | Nike        |          124,99 € |                 58/58 | `nike-air-force-chapa-dourada`                |
| NEW BALANCE 530                   | New Balance |           29,99 € |                   2/2 | `new-balance-530`                             |
| NIKE AIR FORCE                    | Nike        |           69,99 € |                  2/58 | `nike-air-force-branco-laranja`               |
| NIKE AIR FORCE CRIANÇA            | Nike        |          100,00 € |                 16/16 | `nike-air-force-crianca-azul-bebe`            |
| NIKE AIR MORE UPTEMPO LOW         | Nike        |          159,99 € |                  1/29 | `nike-air-more-uptempo-low`                   |
| NIKE DUNK LOW                     | Nike        |          119,99 € |                 22/29 | `nike-dunk-low`                               |
| NIKE DUNK LOW PANDA ULTIMATE      | Nike        |          104,99 € |                   1/1 | `nike-dunk-low-panda-ultimate`                |
| NIKE DUNK PANDA W/ ROPE LACES     | Nike        |          139,99 € |                 22/29 | `nike-dunk-panda-w-rope-laces`                |
| NIKE JORDAN 1º PAR DA LOJA        | Nike        |          699,99 € |                   1/1 | `nike-jordan-1º-par-da-loja`                  |
| NIKE JORDAN SKYLINE W/ ROPE LACES | Nike        |          124,99 € |                   2/2 | `nike-jordan-skyline-w-rope-laces`            |
| NIKE P6000                        | Nike        |           74,99 € |                  2/58 | `nike-p6000`                                  |
| NIKE P6000 ALL BLACK              | Nike        |           69,99 € |                  1/29 | `nike-p6000-all-black`                        |
| NIKE VALENTINE DAY DUNK           | Nike        |           84,99 € |                   1/1 | `nike-valentine-day-dunk`                     |
| NIKE VOMERO 5                     | Nike        |           79,99 € |                  3/87 | `nike-vomero-5`                               |
| NIKE VOMERO 5 RNR W/ CUTE CORD    | Nike        |           69,99 € |                 8/100 | `nike-vomero-5-rnr`                           |
| PEARL FORCE W/ ROPE LACES         | Nike        |          124,99 € |                  4/29 | `nike-air-force-perolas-simbolo-w-rope-laces` |
| PUMA CA PRO CLASSIC               | Puma        |           69,99 € |                   2/2 | `puma-ca-pro-classic`                         |
| PUMA CARINA STREET W/ ROPE LACE   | Puma        |           44,99 € |                   4/4 | `puma-carina-street`                          |
| VANS KNU SKOOL W/ ROPE LACES      | Vans        |           99,98 € |                   1/1 | `vans-knu-skool-w-rope-laces`                 |

## 4. Jornada do cliente

1. **Home** — proposta de valor, campanhas, categorias, destaques e newsletter.
2. **Catálogo** — filtros por marca, campanha, escalão, cor e preço; URL partilhável.
3. **Produto** — galeria, cor, tamanhos disponíveis, preço, personalização e favoritos.
4. **Carrinho** — resumo local, partilha e código de desconto opcional.
5. **Checkout** — recolha no Porto ou envio; pagamento seguro na Shopify.
6. **Confirmação** — resumo da encomenda e próximos passos.
7. **Rastreio** — código CTT ou link assinado enviado por e-mail.
8. **Pós-compra** — aviso de expedição e pesquisa de satisfação aos 8 dias.

## 5. Segurança e privacidade

- Webhooks Shopify com verificação HMAC, deduplicação e validação de loja/tópico.
- Links mágicos assinados, com validade configurável; tokens não aparecem em URL pública.
- Endpoints de contacto, pedido de produto e newsletter validam corpo, tipos, tamanhos, Origem/Referer e limite por IP.
- `/api/nps` e `/api/orders/tracking` têm limite por IP, além da validação de token/segredo.
- A allowlist de origem é fixa (domínio canónico e `localhost` apenas em pedidos locais); não deriva do Host do pedido.
- Cabeçalhos de segurança completos em `vercel.json`, incluindo CSP com `default-src 'self'`.
- Logs não contêm dados pessoais; a confirmação de compra no browser expira ao fim de 7 dias.
- Nenhum token Admin da Shopify está versionado; todos os segredos vêm de `.env`.
- `npm audit`: 0 vulnerabilidades.

## 6. Validação

- `npm run typecheck`: OK.
- `npm run lint`: OK, sem avisos.
- `npm test`: 174/174 testes passam.
- `npm run build`: OK (Vercel/Nitro).
- `npm run test:e2e`: 43/43 testes passam (desktop + mobile, contra o build de produção).
- Produção: home, catálogo, ajuda, favoritos e as **32 páginas de produto** com HTTP 200.
- Sem imagens quebradas, sem erros de consola e `og:image` presente em todos os produtos.

## 7. Pendências

### A decidir

1. **NIF e telefone de atendimento** — preencher `company.nif` e `company.phone` em `src/lib/legal.ts`. Até lá, os campos ficam ocultos nas páginas legais (`isProvided`), mas a loja deve exibir os dados reais antes de comunicar em grande escala.
2. **Preço comparado do NIKE JORDAN 1º PAR DA LOJA** — o preço atual é 699,99 €, mas o preço comparado está em 164,99 € (abaixo do atual). O site mostra «164,99 €» riscado antes de «699,99 €», o que parece um aumento de preço. Opções: remover o preço comparado ou corrigi-lo para um valor superior ao atual.
3. **Códigos de desconto** — confirmar no admin da Shopify quais devem ficar ativos. A API Admin não tem o scope `read_price_rules`, por isso a verificação tem de ser manual.
4. **Carrossel Instagram (250,00 €)** — validar a claim «sem mensalidades» e o âmbito do pacote (design, desenvolvimento, alojamento, domínio, manutenção) antes de publicar. Os diapositivos estão em `instagram/` (1080×1350, 2x).
5. **ADIDAS CAMPUS 00 OFFWHITE sem foto própria** — a imagem foi removida a pedido. Até ser adicionada uma nova, o produto mostra a fotografia padrão UFFA no catálogo e na página.

### Resolvidas

- **Capa da campanha** — a data «CAMPANHA ATÉ 27/11» foi substituída por «UM MÊS INTEIRO DE DESCONTOS, PARA QUEM PISA FORTE NO ESTILO.» nas versões desktop e mobile (`public/capas/uffa-black-month*.webp`).
- **Publicação** — todo o código está committed e pushed; o deploy automático da Vercel está em produção.
- **Fotografias e variantes** — Nike Air Force (Branca/Preta), Air Force W/ Rope Laces, Air Force W Rope Lace, Air Force Gold Charm, Air Force Rope Lace W Lanvin, Dunk Low, Campus 00 Offwhite e Puma CA Pro Classic atualizados na Shopify.
- **Preços de campanha** — Air Force W/ Rope Laces a 124,99 € (antes 149,99 €), Air Force W Rope Lace a 154,99 € (antes 179,99 €) e Air Force Gold Charm a 124,99 € (antes 174,99 €).

## 8. Ficheiros de entrega

- `docs/RELATORIO.md` — este relatório.
- `docs/mapa-site.pdf` — mapa visual e documentação do site.
- `docs/apresentacao-site-uffa.pptx` — apresentação final.
- `docs/assets/instagram/slide-1.png` a `slide-8.png` — carrossel instrutivo para Instagram.
