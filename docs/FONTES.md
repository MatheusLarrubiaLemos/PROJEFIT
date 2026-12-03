# Fontes e conferências

Todas as fórmulas e tabelas do app vêm da §5 do PLANO.md e estão implementadas em `src/core`
(com o comentário da fonte em cada tabela). Este arquivo registra as fontes oficiais, as licenças
das bases de alimentos e as conferências feitas.

## Referências científicas (PLANO §15)

- OMS — classificação do IMC em adultos (TRS 894) e circunferência da cintura (consulta de especialistas, 2008).
- OMS — Healthy diet (fact sheet) e diretrizes de gorduras e carboidratos (2023): açúcares livres, gordura saturada, trans, sódio e fibra (≥ 25 g/dia).
- OMS — Guideline: Potassium intake for adults and children (2012): ≥ 90 mmol/dia (3.510 mg),
  referência informativa no detalhe do potássio (Fase 8; a meta é a AI do IOM, §5.4).
- National Academies (2023) — Dietary Reference Intakes for Energy (equações de EER).
- Health Canada — tabelas oficiais de DRIs (vitaminas e elementos) e equações de EER.
- IOM — DRIs de macronutrientes (AMDR, fibra) e de água/eletrólitos.
- Mifflin MD et al., Am J Clin Nutr 1990 (equação Mifflin-St Jeor).
- NICE (2022) — relação cintura/estatura. SISVAN/Ministério da Saúde — IMC de pessoas idosas.
- ANVISA — IN nº 75/2020 (rotulagem frontal) e RDC nº 429/2020.
- Ministério da Saúde — Guia Alimentar para a População Brasileira, 2ª ed. (2014): classificação
  NOVA e a recomendação de evitar alimentos ultraprocessados (nota do grupo NOVA 4, Fase 7).
- GS1 — estrutura do GTIN (EAN-13, EAN-8, UPC-A, UPC-E e GTIN-14) e dígito verificador (Fase 7).

## Bases de alimentos e licenças

| Base                             | Uso no app                                    | Licença / citação obrigatória                         |
| -------------------------------- | --------------------------------------------- | ----------------------------------------------------- |
| TACO 4ª ed. (NEPA/UNICAMP, 2011) | embutida no app (Fase 2)                      | reprodução permitida citando a fonte                  |
| Open Food Facts                  | código de barras, direto do aparelho (Fase 7) | ODbL — "Dados: Open Food Facts (ODbL)"                |
| USDA FoodData Central            | casamento do scanner, no servidor (Fase 6)    | domínio público (CC0) — citar "USDA FoodData Central" |

## Conferências

### 02/12/2026 — Fórmulas e tabelas da §5 × fontes oficiais (Fase 1)

Páginas oficiais da Health Canada (lidas com navegador automatizado, pois o site recusa clientes sem
navegador), em `https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/`:

| Página                                                                                                    | O que foi conferido                                                                                                                                          | Resultado                                                 |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `equations-estimate-energy-requirement.html` (atualizada em 19/11/2025)                                   | 16 equações de EER (H/M × 4 níveis, adultos e 14–18 com +20) e faixas de PAL de adultos                                                                      | **idênticas** à §5.2                                      |
| `reference-values-vitamins-dietary-reference-intakes-tables-2005.html` e `reference-values-elements.html` | RDA/AI de 24 nutrientes × 2 sexos × 5 faixas, UL por faixa e CDRR do sódio — **420 valores**, conferidos por script célula a célula contra `src/core/dri.ts` | **sem divergências**                                      |
| `reference-values-macronutrients-dietary-reference-intakes-tables-2005.html`                              | AI de fibra (38/30; 26/25/21), AI de água total (3,7/2,7 L; 18 anos 3,3/2,3 L), AMDR                                                                         | iguais à §5.4, **exceto** a AMDR de 4–18 anos (ver D-014) |

Os vetores da §5.8 (casos A–F, pizza, tendência, ANVISA) são reproduzidos exatamente pelos testes de
`src/core/__tests__/vectors.test.ts`.

### 02/12/2026 — TACO 4ª edição × PDF oficial (Fase 2)

Arquivos oficiais do NEPA/UNICAMP (o endereço citado no plano mudou; ver D-012):

| Arquivo                                                   | Endereço                                                                                          | SHA-256                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Planilha `Taco-4a-Edicao.xlsx`                            | https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/Taco-4a-Edicao.xlsx                   | `a66b8ec528daeabc63bc2b015fc9bd8c6d76b941c2fc0ed93a4311d449302d14` |
| PDF `taco_4_edicao_ampliada_e_revisada.pdf` (164 páginas) | https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf | `2002aec5615b5b1395aaa8fa675635bbb7f712c33f278af5e332f1cac8f108c8` |

**Legenda oficial** (rodapé da Tabela 1 do PDF), aplicada em `scripts/taco/parse.ts`:
"Tr" = traço (arredonda para 0 na precisão da tabela ou fica abaixo do limite de quantificação) → **0**;
"NA" = não aplicável → **0**; "*" = "as análises estão sendo reavaliadas" → **ausente**;
célula em branco = "análises não solicitadas" → **ausente**. Os valores são arredondados para as
casas decimais publicadas no PDF.

**Como foi conferido:** `npx tsx scripts/verify-taco.ts` (precisa do `pdftotext`) compara, para
**todos** os 597 alimentos, cada linha impressa no PDF (Tabela 1, páginas de centesimal e de
minerais/vitaminas; Tabela 2, ácidos graxos) com a planilha, e depois a planilha com o
`src/data/taco.json`. Resultado: **2.040 linhas (alimento × página) e 20.680 valores iguais ao PDF;
15.522 valores iguais entre planilha e `taco.json`; sem divergências** — depois de aplicar 3 correções
em que a planilha diverge do PDF (vale o PDF, D-030):

- 17 Bolo, pronto, coco — RE e RAE em branco no PDF (planilha: "Tr");
- 58 Pastel, de queijo, frito — RE e RAE = 18 µg no PDF (planilha: em branco);
- 145 Pimentão, vermelho, cru — RE 96 e RAE 48 µg no PDF (planilha: 86 e 43).

Além disso, a planilha traz ruído de ponto flutuante (ex.: 441 Quibe, cru: gordura saturada
0,6499999999999999, publicada como 0,7); o arredondamento usa uma tolerância de 1e-9.

**20 alimentos sorteados** (semente fixa) — todos iguais ao PDF em todas as colunas:

| Nº  | Alimento                                                  | kcal | Prot. (g) | Lip. (g) | Carb. (g) | Fibra (g) | Ca (mg) | Fe (mg) | Na (mg) | Vit. C (mg) | PDF = app |
| --- | --------------------------------------------------------- | ---- | --------- | -------- | --------- | --------- | ------- | ------- | ------- | ----------- | --------- |
| 6   | Arroz, tipo 2, cru                                        | 358  | 7,2       | 0,3      | 78,9      | 1,7       | 5       | 0,6     | 1       | —           | sim       |
| 39  | Macarrão, instantâneo                                     | 436  | 8,8       | 17,2     | 62,4      | 5,6       | 18      | 0,8     | 1516    | 0           | sim       |
| 40  | Macarrão, trigo, cru                                      | 371  | 10        | 1,3      | 77,9      | 2,9       | 17      | 0,9     | 7       | 0           | sim       |
| 68  | Abóbora, moranga, refogada                                | 29   | 0,4       | 0,8      | 6         | 1,5       | 19      | 0,1     | 3       | 6,7         | sim       |
| 92  | Batata, inglesa, crua                                     | 64   | 1,8       | 0        | 14,7      | 1,2       | 4       | 0,4     | 0       | 31,1        | sim       |
| 119 | Espinafre, Nova Zelândia, cru                             | 16   | 2         | 0,2      | 2,6       | 2,1       | 98      | 0,4     | 17      | 2,4         | sim       |
| 157 | Tomate, com semente, cru                                  | 15   | 1,1       | 0,2      | 3,1       | 1,2       | 7       | 0,2     | 1       | 21,2        | sim       |
| 225 | Mamão, Formosa, cru                                       | 45   | 0,8       | 0,1      | 11,6      | 1,8       | 25      | 0,2     | 3       | 78,5        | sim       |
| 250 | Tamarindo, cru                                            | 276  | 3,2       | 0,5      | 72,5      | 6,4       | 37      | 0,6     | 0       | 7,2         | sim       |
| 297 | Lambari, congelado, frito                                 | 327  | 28,4      | 22,8     | 0         | 0         | 1881    | 0,8     | 65      | —           | sim       |
| 337 | Carne, bovina, capa de contra-filé, sem gordura, grelhada | 239  | 35,1      | 10       | 0         | 0         | 9       | 2,8     | 83      | —           | sim       |
| 383 | Carne, bovina, picanha, sem gordura, grelhada             | 238  | 31,9      | 11,3     | 0         | 0         | 4       | 3,6     | 61      | —           | sim       |
| 426 | Peru, congelado, cru                                      | 94   | 18,1      | 1,8      | 0         | 0         | 10      | 0,9     | 711     | —           | sim       |
| 427 | Porco, bisteca, crua                                      | 164  | 21,5      | 8        | 0         | 0         | 6       | 0,5     | 54      | —           | sim       |
| 473 | Cana, caldo de                                            | 65   | 0         | 0        | 18,2      | 0,1       | 9       | 0,8     | 0       | 2,8         | sim       |
| 514 | Fermento, biológico, levedura, tablete                    | 90   | 17        | 1,5      | 7,7       | 4,2       | 18      | 2,6     | 40      | 0           | sim       |
| 551 | Tapioca, com manteiga                                     | 348  | 0,1       | 10,9     | 63,6      | 0         | 30      | 0,2     | 158     | 0           | sim       |
| 552 | Tucupi, com pimenta-de-cheiro                             | 27   | 2,1       | 0,3      | 4,7       | 0,2       | 28      | 1,1     | 5       | 46,4        | sim       |
| 587 | Amêndoa, torrada, salgada                                 | 581  | 18,6      | 47,3     | 29,5      | 11,6      | 237     | 3,1     | 279     | 0           | sim       |
| 590 | Coco, cru                                                 | 406  | 3,7       | 42       | 10,4      | 5,4       | 6       | 1,8     | 15      | 2,5         | sim       |

**Observações**

- Total: **597 alimentos em 15 grupos**, igual ao arquivo oficial.
- 4 alimentos estão "em reavaliação" (`*`) na própria TACO e ficam sem energia conhecida:
  450 Iogurte, sabor abacaxi; 457 Leite, de vaca, desnatado, UHT; 458 Leite, de vaca, integral;
  591 Coco, verde, cru. Eles continuam no `taco.json` (contagem oficial), mas ficam fora da busca.
- Teor alcoólico vem do rodapé da Tabela 1: 472 Cana, aguardente (31,1 g/100 g) e 474 Cerveja, pilsen (3,6 g/100 g).
- Niacina da TACO = niacina pré-formada; a DRI é em equivalentes de niacina (NE, que somam o
  triptofano). A % da meta de niacina fica, portanto, subestimada (será explicado em "Fontes e metodologia").
- Sem dados na TACO: açúcares, vitaminas D, E, K, B12, folato e selênio (ficam ausentes, §6.2).

### 02/12/2026 — Privacidade da Claude API × texto do consentimento (Fase 3)

A tela 7 do onboarding diz o que acontece com a foto/texto enviado ao scanner (§10). Conferido
na documentação oficial em 02/12/2026 (citações curtas, em inglês):

| Página                                                                   | O que diz                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| platform.claude.com/docs/en/manage-claude/api-and-data-retention         | "Conversation content (your prompts and Claude's outputs) is not retained by default; the exception is Covered Models, which require 30-day retention." Covered Models = família Fable 5/Mythos 5. Conteúdo sinalizado: "Anthropic may retain inputs and outputs for up to 2 years." "Retained data is never used for model training without your express permission." |
| platform.claude.com/docs/en/build-with-claude/vision (FAQ)               | Apagar imagens enviadas: "No. See API and data retention for how long images are kept." (só a Files API permite apagar). "Anthropic does not use uploaded images to train models."                                                                                                                                                                                     |
| anthropic.com/legal/commercial-terms (vigente desde 17/06/2025), seção B | "Anthropic may not train models on Customer Content from Services." (Customer Content = entradas e saídas.)                                                                                                                                                                                                                                                            |

- **Divergência com a §10 do plano** ("não ficam armazenadas além da requisição"), que reflete uma
  versão antiga da FAQ de visão. O texto do app foi ajustado (D-049): não usado para treino; não
  fica guardado depois da análise com os modelos do plano (Sonnet 5.5 e Haiku 5.5, que não são
  "Covered Models"); conteúdo sinalizado pode ficar até 2 anos.
- O app envia a imagem dentro da requisição (base64), sem a Files API e sem _batch_ (que têm
  retenções próprias).
- Não lido: o artigo da central de privacidade (privacy.claude.com), por falta de acesso de rede
  nesta sessão. Reconferir as três páginas na Fase 6 e antes de publicar.

### 03/12/2026 — Open Food Facts: respostas reais × normalização (Fase 7)

Nove respostas da API v2 (`/api/v2/product/{ean}`) baixadas em 03/12/2026, sem edição, em
`src/core/__tests__/fixtures/off` (licença ODbL). Os testes de `src/core/__tests__/off-label.test.ts`
e do cliente do app usam essas respostas. O que elas mostraram:

- `<nutriente>_100g` vem em **gramas** para todos os nutrientes, inclusive sódio, minerais e
  vitaminas (sódio 0,6 = 600 mg; cálcio 0,12 = 120 mg; vitamina A 0,00045 = 450 µg). O app converte
  para a unidade do catálogo.
- A energia vem em kcal (`energy-kcal`) e em kJ (`energy-kj`, `energy`). O álcool vem em % vol.
- Bebidas podem estar cadastradas "por 100 g" (refrigerante com embalagem de 2 L). O app usa
  100 mL quando a embalagem é medida em volume (D-094).
- Alguns produtos só têm os valores do produto **preparado** (`_prepared_100g`), com a base em
  `nutrition_data_prepared_per`: o achocolatado em pó vem por 100 mL de preparado (D-095).
- Produto inexistente responde **404**, com `status: 0` no corpo.
- A leitura simulada do rótulo usada nos testes do servidor repete os números do cadastro real do
  leite condensado (305 kcal; 4 × 8 + 4 × 55 + 9 × 6 = 306 kcal).

**Ainda não conferido:** os valores de um produto lido pelo celular × a embalagem física (pronto
da Fase 7, `docs/JUNTOS.md`).
