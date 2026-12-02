# Fontes e conferências

Todas as fórmulas e tabelas do app vêm da §5 do PLANO.md e estão implementadas em `src/core`
(com o comentário da fonte em cada tabela). Este arquivo registra as fontes oficiais, as licenças
das bases de alimentos e as conferências feitas.

## Referências científicas (PLANO §15)

- OMS — classificação do IMC em adultos (TRS 894) e circunferência da cintura (consulta de especialistas, 2008).
- OMS — Healthy diet (fact sheet) e diretrizes de gorduras e carboidratos (2023): açúcares livres, gordura saturada, trans, sódio.
- National Academies (2023) — Dietary Reference Intakes for Energy (equações de EER).
- Health Canada — tabelas oficiais de DRIs (vitaminas e elementos) e equações de EER.
- IOM — DRIs de macronutrientes (AMDR, fibra) e de água/eletrólitos.
- Mifflin MD et al., Am J Clin Nutr 1990 (equação Mifflin-St Jeor).
- NICE (2022) — relação cintura/estatura. SISVAN/Ministério da Saúde — IMC de pessoas idosas.
- ANVISA — IN nº 75/2020 (rotulagem frontal) e RDC nº 429/2020.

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

_Pendente (Fase 2): 20 itens da TACO sorteados conferidos contra o PDF oficial._
