# PLANO.md — App **Leve**: emagrecimento com IA (dieta + marcador de peso)

> Especificação completa + roteiro de execução para o **Claude Code (Opus 5.5)**.
> Versão 1.0 — 01/12/2026. "Leve" é nome provisório (trocar em `app.json` e em `src/i18n`).

---

## 0. Como usar este plano

**Você (humano) só precisa de:**
1. Uma pasta vazia no seu PC com este arquivo dentro, chamado `PLANO.md`.
2. Abrir o Claude Code **nessa pasta, no seu PC** (terminal ou app Desktop › aba Code). Rodar no PC é o que permite testar no celular pela mesma rede Wi-Fi.
3. Ter à mão: o celular de teste (Android ou iPhone), uma conta Expo (grátis), e — só na Fase 6 — uma chave da API da Anthropic (console da Claude Platform). Opcional: chave grátis da USDA (api.data.gov).

**Modo "Opus 5.5 + ultracode":**
- Inicie com `claude --effort ultracode` (liga o ultracode e o esforço `xhigh`) ou, dentro da sessão, `/effort ultracode`. Confira o modelo com `/model` (Opus 5.5 é o padrão na maioria dos planos).
- Ultracode faz o Claude orquestrar *workflows* com vários subagentes em cada tarefa grande. Gasta bem mais do seu limite de uso. Alternativa econômica: `/effort xhigh` na sessão e escrever `ultracode:` só no início dos pedidos das fases grandes (6, 8 e 9).
- No plano Pro, ative "Dynamic workflows" em `/config` antes.
- Dica por fase: `/goal Fase N do PLANO.md concluída com a Definição de Pronto atendida e npm run check passando`. Ao fim de cada fase, `/code-review` faz uma revisão independente do diff.

### 0.1 Prompt de início (copie e cole no Claude Code)

```
Leia o PLANO.md inteiro: ele é a especificação e a definição de pronto deste projeto.
Siga as "Regras para o Claude Code" (§1). Comece pela Fase 0 (§12): me faça as perguntas
listadas lá e depois execute as fases em ordem. Ao final de cada fase: rode `npm run check`,
me mostre a saída, atualize docs/PROGRESSO.md, faça o commit e só então avance para a próxima.
```

---

## 1. Regras para o Claude Code

1. **Este arquivo é a fonte da verdade.** Antes de codar, leia a fase atual e as seções que ela cita. Não pule fases. Não marque nada como feito sem evidência (comando + saída, ou print da tela).
2. **Ciclo de cada fase:** (a) quebre a fase em tarefas na task list; (b) implemente; (c) rode `npm run check` até passar; (d) teste na tela o que for visual (celular ou web); (e) peça revisão independente (`/code-review` ou um subagente revisor que compara o diff com este PLANO); (f) atualize `docs/PROGRESSO.md` (feito, como testar, pendências); (g) commit `feat(fase-N): <resumo>`.
3. **Números de saúde e nutrição vêm só da §5** (implementados em `src/core`, com testes). É proibido inventar valores. Se encontrar divergência com a fonte oficial, registre em `docs/DECISOES.md` e avise o usuário.
4. **APIs que mudam rápido** (Expo SDK, expo-sqlite, expo-camera, Expo Router API routes, EAS, SDK da Anthropic): consulte a documentação da **versão instalada** antes de usar (docs.expo.dev aceita `.md` no fim da URL; platform.claude.com/docs). Libs nativas sempre com `npx expo install <pacote>`.
5. **Segredos:** chaves (Anthropic, USDA) existem só no servidor (API routes), via variável de ambiente. Nunca em `EXPO_PUBLIC_*`, nunca em commit, nunca impressas no terminal.
6. **Pergunte só quando estiver bloqueado:** as perguntas da Fase 0 e a chave da Anthropic na Fase 6. No resto, decida pelo plano e registre a decisão em `docs/DECISOES.md`.
7. **Qualidade:** TypeScript `strict`, sem `any`; `src/core` é puro (sem React/Expo); componentes pequenos; acessibilidade (rótulos de leitor de tela, contraste AA, fonte escalável, alvos ≥ 44 pt); textos da interface em pt-BR (em `src/i18n`); código e nomes em inglês.
8. **Paralelize** com subagentes/workflows o que for independente (telas diferentes, vetores de teste, revisão contra o plano). Nunca dois agentes no mesmo arquivo.
9. Se uma biblioteca indicada não funcionar com o SDK instalado, use uma alternativa equivalente e registre em `DECISOES.md`.
10. Mantenha o `CLAUDE.md` curto (modelo na Fase 0).

---

## 2. Produto

**Visão.** App mobile (Android e iOS) que ajuda adultos a emagrecer com segurança: registra peso e altura, classifica o IMC pela OMS, calcula metas diárias individuais (calorias, macros e micronutrientes) por convenções internacionais e registra a alimentação com **scanner de IA** (foto do prato), código de barras, foto do rótulo e busca — mostrando tudo em gráficos (pizza/rosca, linha e barras).

**Princípios**
- **Ciência transparente:** cada número tem fonte, visível na tela "Fontes e metodologia".
- **Automação com controle:** a IA preenche tudo; o usuário confirma com 1 toque (ou liga o modo 100% automático).
- **Privacidade:** dados ficam no aparelho (local-first). Só a foto ou o texto da refeição sai para análise.
- **Segurança:** pisos de calorias, ritmo máximo, nenhuma meta abaixo do peso saudável, aviso de que não substitui nutricionista/médico.
- **Feito para o Brasil:** pt-BR, tabela TACO, rótulos ANVISA, comida brasileira.

**Rastreabilidade (pedido → solução)**

| # | Pedido | Como o app atende | Onde |
|---|---|---|---|
| R1 | Marcar peso e altura | Altura no perfil; registro de peso com histórico; cintura opcional | §4, §8, Fases 3 e 5 |
| R2 | Indicar acima do peso pela convenção internacional | IMC + classificação da OMS, faixa de peso saudável, risco pela cintura | §5.1, Fase 3 |
| R3 | Scanner e opção de adicionar comida | Foto (IA), código de barras, rótulo, busca, "descrever" em texto, adição rápida, recentes, favoritos | §7, §8, Fases 4, 6 e 7 |
| R4 | Tudo de app profissional: calorias, macros, micros | ~40 nutrientes por item/refeição/dia, % da meta, cobertura de dados | §5, §6, Fase 8 |
| R5 | IA reconhece a comida e marca tudo automaticamente | Claude (visão) → itens + gramas → nutrientes de base oficial → refeição pelo horário → salvar | §7, Fase 6 |
| R6 | Café da manhã, almoço e jantar | 3 refeições fixas + "Lanches" (pode ocultar) | §8.3, Fase 4 |
| R7 | Métricas de peso com gráficos | Linha com tendência, meta, faixa saudável e previsão; IMC no tempo | §5.6, §9, Fase 5 |
| R8 | Recomendação diária de macros e micros por pessoa, homem e mulher | Energia por EER 2023 (NASEM) ou Mifflin-St Jeor; AMDR; limites da OMS; DRIs por sexo e idade | §5.2–5.5, Fases 1 e 3 |
| R9 | Gráfico de pizza mostrando tudo | Rosca de macros, por refeição e por alimento; consumido × meta | §9, Fases 4 e 8 |

**Público e limites.** Adultos (≥ 18 anos). Fora do escopo desta versão: menores de idade, metas de déficit para gestantes/lactantes, condições clínicas (diabetes, doença renal etc.) — nesses casos o app orienta procurar um profissional.

---

## 3. Stack e arquitetura

| Camada | Escolha | Por quê |
|---|---|---|
| App | **Expo (React Native) + TypeScript + Expo Router**, SDK estável mais recente (SDK 58 em out/2026) | Android e iOS com um código; câmera e código de barras nativos; rotas de API no mesmo projeto |
| Banco local | **expo-sqlite + Drizzle ORM** (migrations, `useLiveQuery`) | offline, rápido, tipado |
| Estado de UI | Zustand (sessão do scanner e UI efêmera); dados persistentes vêm do SQLite | simples |
| Formulários | react-hook-form + zod | validação forte |
| Gráficos | **react-native-gifted-charts** + react-native-svg (fallback: componentes SVG próprios em `src/ui/charts`) | rosca/pizza, linha e barras |
| Câmera | expo-camera (foto + código de barras EAN/UPC), expo-image-manipulator (redimensionar/comprimir), expo-image | nativo |
| Utilidades | expo-notifications (lembretes locais), expo-haptics, expo-file-system + expo-sharing (exportar), expo-crypto (UUID), expo-localization, date-fns (pt-BR) | — |
| Servidor | **Expo Router API routes** (`app/api/**/+api.ts`) hospedadas no **EAS Hosting** (runtime Cloudflare Workers) | guarda as chaves fora do app; mesmo repositório |
| IA | **Claude API** — padrão `claude-sonnet-5-5` (visão + saída JSON estruturada); alternativa `claude-haiku-5-5` (mais barato e rápido) via variável `SCAN_MODEL` | melhor equilíbrio entre precisão e latência |
| Testes | Jest (preset jest-expo) + Testing Library; Maestro opcional para E2E | — |
| Qualidade | ESLint + Prettier + `tsc --noEmit`; GitHub Actions | — |

O código do servidor usa apenas APIs Web (`fetch`, `crypto.subtle`, `TextEncoder`) porque roda em Cloudflare Workers — nada de `fs` ou APIs exclusivas do Node.

```
┌──────────────────────── App (Expo / React Native) ─────────────────────────┐
│ Telas (Expo Router)   Motor nutricional (src/core: IMC, EER, metas, DRIs)   │
│ SQLite local: perfil · pesos · diário · alimentos · TACO embutida           │
│        │                         │                                         │
│        │ código de barras        │ foto / texto / rótulo                   │
│        ▼                         ▼                                         │
│  Open Food Facts API      API própria (EAS Hosting)                        │
│  (direto do aparelho)       /api/analyze ──► Claude (visão + JSON)         │
│                                 └─ casamento: TACO → USDA → estimativa IA  │
│                             /api/foods/usda ──► USDA FoodData Central      │
└────────────────────────────────────────────────────────────────────────────┘
```

**Estrutura de pastas**

```
leve/
├── app/                          # Expo Router (telas + API routes)
│   ├── _layout.tsx
│   ├── (onboarding)/             # boas-vindas → dados → atividade → objetivo → resumo → consentimento
│   ├── (tabs)/                   # index (Hoje) · progresso · nutrientes · perfil (+ botão central Scanner)
│   ├── scanner/index.tsx         # câmera: Prato (IA) | Código de barras | Rótulo
│   ├── scanner/revisar.tsx       # revisão do resultado da IA
│   ├── buscar.tsx · alimento/[id].tsx · peso/novo.tsx · descrever.tsx
│   └── api/
│       ├── health+api.ts
│       ├── analyze+api.ts        # foto | texto | rótulo → Claude
│       └── foods/usda+api.ts     # busca/detalhe USDA (chave no servidor)
├── src/
│   ├── core/                     # PURO e 100% testado: units, age, bmi, energy, targets, dri,
│   │                             # nutrients, portion, weight-trend, adaptive-tdee, safety, anvisa
│   ├── db/                       # schema.ts, client.ts, migrations/, repositories/
│   ├── data/taco.json            # gerado por scripts/build-taco.ts (usado no app E no servidor)
│   ├── features/                 # hooks por domínio: diary, scan, weight, profile, foods
│   ├── server/                   # só servidor: anthropic.ts, prompts.ts, schemas.ts, matching.ts,
│   │                             # usda.ts, security.ts, pricing.ts
│   ├── services/                 # off.ts (Open Food Facts), api.ts (cliente da API própria)
│   ├── ui/                       # theme.ts, components/, charts/ (MacroDonut, WeightChart…)
│   └── i18n/pt-BR.ts
├── scripts/                      # build-taco.ts, eval-scan.ts, seed-dev.ts
├── docs/                         # PROGRESSO.md, DECISOES.md, FONTES.md, QA.md
├── eval/                         # fotos de teste do usuário (fora do git) + expected.csv
├── CLAUDE.md · PLANO.md · app.json · eas.json · .env.example
```

---

## 4. Modelo de dados (SQLite + Drizzle)

Resumo — ajuste à API atual do Drizzle. Datas do diário em `YYYY-MM-DD` no fuso do aparelho; timestamps em ISO.

```ts
profile        // linha única (id = 1)
  sex: 'male' | 'female'                 // sexo biológico (equações e DRIs dependem dele). Não usar 'M'/'F': em pt-BR "M" é mulher
  birthDate: 'YYYY-MM-DD'
  heightCm: number
  activityLevel: 'inactive' | 'low_active' | 'active' | 'very_active'
  goal: 'lose' | 'maintain'
  targetWeightKg: number | null
  weeklyRateKg: 0.25 | 0.5 | 0.75 | 1.0
  energyMethod: 'eer2023' | 'mifflin'    // padrão: 'eer2023'
  macroPreset: 'balanced' | 'high_protein' | 'high_carb' | 'custom'
  customMacros: { proteinPct, carbsPct, fatPct } | null
  pregnantOrLactating: boolean
  maintenanceOverrideKcal: number | null  // calibração adaptativa aceita pelo usuário (§5.7)
  waterGoalMl: number | null
  autoLogScans: boolean                   // modo 100% automático do scanner (padrão false)
  mealsConfig: { snacksEnabled: boolean, windows: {...} }
  consentAt, createdAt, updatedAt

weight_entries   id (uuid) · date · weightKg · waistCm? · bodyFatPct? · note? · createdAt
foods            id ('taco:12' | 'off:<ean>' | 'usda:<fdcId>' | 'custom:<uuid>' | 'label:<uuid>' | 'ai:<uuid>')
                 source · sourceId · name · nameEn? · brand? · barcode? · category?
                 basis 'g'|'ml' · per100: NutrientMap · servings: [{label, amount}]
                 novaGroup? · nutriscore? · anvisaFlags? · imageUrl? · isFavorite · lastUsedAt? · timestamps
log_entries      id · date · meal 'breakfast'|'lunch'|'dinner'|'snack' · foodId? · name · brand?
                 amount · unit 'g'|'ml' · servingLabel? · nutrients: NutrientMap (absoluto, SNAPSHOT)
                 source · confidence 'alta'|'media'|'baixa'|null · scanId? · timestamps
scans            id · createdAt · mode 'photo'|'text'|'label'|'barcode' · model? · latencyMs?
                 inputTokens? · outputTokens? · costUsd? · status 'ok'|'error'|'not_food' · error?
water_entries    id · date · ml · createdAt
recipes, recipe_items   (Fase 9)
settings         key · value (json)
```

- `NutrientMap = Partial<Record<NutrientCode, number>>`. **Chave ausente = desconhecido (≠ 0).**
- `log_entries.nutrients` é uma cópia congelada: editar ou atualizar um alimento depois não muda o histórico.

---

## 5. Motor nutricional (fórmulas e tabelas oficiais)

Tudo em `src/core`, puro, com testes. Nada de números soltos em telas.

### 5.0 Convenções
- Idade = anos completos na data do cálculo. Peso usado = última pesagem. Recalcular metas quando houver nova pesagem, edição do perfil ou aniversário.
- Arredondamento: meta de kcal → `Math.round(x / 10) * 10`; gramas de macros → `Math.round`; IMC exibido com 1 casa (classificar pelo valor **não arredondado**).
- Unidades métricas (kg, cm, g, mL).

### 5.1 IMC e classificação da OMS (R2)

`IMC = peso_kg / (altura_m)²`

| IMC (kg/m²) | Classificação (OMS) | Exibir |
|---|---|---|
| < 16,0 | Magreza grau III | azul |
| 16,0 – < 17,0 | Magreza grau II | azul |
| 17,0 – < 18,5 | Magreza grau I | azul claro |
| 18,5 – < 25,0 | Peso normal (faixa saudável) | verde |
| 25,0 – < 30,0 | **Sobrepeso (pré-obesidade)** | amarelo |
| 30,0 – < 35,0 | Obesidade grau I | laranja |
| 35,0 – < 40,0 | Obesidade grau II | vermelho |
| ≥ 40,0 | Obesidade grau III | vermelho escuro |

- "**Acima do peso**" quando IMC ≥ 25 → banner: "Pela classificação da OMS, você está acima do peso (IMC 27,8 — Sobrepeso)." Cor nunca sozinha: sempre texto junto.
- **Faixa de peso saudável para a altura:** de `18,5 × h²` a `24,9 × h²`. Mostrar quantos kg faltam para entrar na faixa.
- **Cintura (opcional), OMS:** risco aumentado H ≥ 94 cm / M ≥ 80 cm; muito aumentado H ≥ 102 cm / M ≥ 88 cm. **Relação cintura/estatura:** ≥ 0,5 indica risco aumentado (NICE 2022).
- Notas fixas na tela: o IMC não diferencia músculo de gordura; para 60+ anos, o SISVAN/Ministério da Saúde usa outras faixas (adequado entre 22 e 27) — mostrar como informação, sem trocar a classificação da OMS.

### 5.2 Gasto energético de manutenção

**Método padrão: EER 2023 (National Academies — DRI de energia, EUA/Canadá).** Equações por sexo e categoria de atividade, baseadas em água duplamente marcada. Idade em anos, altura em cm, peso em kg. Nas tabelas deste plano, **H = homem e M = mulher**.

Adultos ≥ 19 anos — `EER = a + b·idade + c·altura + d·peso`

| Sexo | Categoria | a | b (idade) | c (altura) | d (peso) |
|---|---|---|---|---|---|
| H | Inativo | 753,07 | −10,83 | 6,50 | 14,10 |
| H | Pouco ativo | 581,47 | −10,83 | 8,30 | 14,94 |
| H | Ativo | 1004,82 | −10,83 | 6,52 | 15,91 |
| H | Muito ativo | −517,88 | −10,83 | 15,61 | 19,11 |
| M | Inativa | 584,90 | −7,01 | 5,72 | 11,71 |
| M | Pouco ativa | 575,77 | −7,01 | 6,60 | 12,14 |
| M | Ativa | 710,25 | −7,01 | 6,54 | 12,34 |
| M | Muito ativa | 511,83 | −7,01 | 9,07 | 12,56 |

Só para **18 anos** (faixa 14 a < 19) — `EER = a + b·idade + c·altura + d·peso + 20`

| Sexo | Categoria | a | b | c | d |
|---|---|---|---|---|---|
| H | Inativo | −447,51 | 3,68 | 13,01 | 13,15 |
| H | Pouco ativo | 19,12 | 3,68 | 8,62 | 20,28 |
| H | Ativo | −388,19 | 3,68 | 12,66 | 20,46 |
| H | Muito ativo | −671,75 | 3,68 | 15,38 | 23,25 |
| M | Inativa | 55,59 | −22,25 | 8,43 | 17,07 |
| M | Pouco ativa | −297,54 | −22,25 | 12,77 | 14,73 |
| M | Ativa | −189,55 | −22,25 | 11,74 | 18,34 |
| M | Muito ativa | −709,59 | −22,25 | 18,22 | 14,25 |

Categorias de atividade (PAL de adultos) e texto de apoio na tela:

| Categoria | PAL | Texto na tela (aproximação) |
|---|---|---|
| Inativo | 1,00–1,53 | Rotina sentada, pouca caminhada, sem exercício regular |
| Pouco ativo | 1,53–1,68 | Caminhadas ou atividades leves todos os dias, ou exercício leve algumas vezes por semana |
| Ativo | 1,68–1,85 | Exercício moderado na maioria dos dias, ou trabalho em pé/andando |
| Muito ativo | 1,85–2,50 | Treino intenso diário ou trabalho físico pesado |

**Método alternativo: Mifflin-St Jeor** (comum em apps; tende a dar valores menores).
`TMB = 10·peso + 6,25·altura − 5·idade + 5` (H) ou `− 161` (M); `gasto = TMB × fator` com fatores 1,2 / 1,375 / 1,55 / 1,725 para inativo / pouco ativo / ativo / muito ativo.

Se `maintenanceOverrideKcal` existir (§5.7), ele substitui a fórmula.

### 5.3 Meta diária de calorias (com proteções)

```
manutencao = override ?? (energyMethod === 'eer2023' ? eer(...) : mifflinTmb(...) * fator)
se goal === 'maintain' ou pregnantOrLactating:  meta = manutencao
senão:
  ritmo   = min(weeklyRateKg, 0,01 × pesoKg)          // no máximo 1% do peso por semana
  deficit = min(ritmo × 7700 / 7, 1000)               // kcal/dia; teto de 1000
  piso    = sex === 'male' ? 1500 : 1200
  meta    = min(manutencao, max(manutencao − deficit, piso))
meta = arred10(meta)
perdaSemanalEfetiva = (manutencao − meta) × 7 / 7700
```

- Sinalizar e explicar na tela quando: ritmo limitado, déficit limitado ou piso aplicado.
- Ritmos oferecidos: 0,25 / 0,5 (recomendado) / 0,75 / 1,0 kg por semana, mostrando só os permitidos pela regra de 1%.
- **Peso-meta:** IMC da meta ≥ 18,5 (bloqueio); aviso se < 20. Se o IMC atual for < 18,5, o objetivo "emagrecer" fica indisponível. Se estiver entre 18,5 e 24,9, permitir com aviso "você já está na faixa saudável".
- 7.700 kcal ≈ 1 kg é uma aproximação; dizer isso na tela de metodologia. Os pisos, o teto e a regra de 1% são **política de segurança do app** (prática conservadora comum), não norma internacional — documente assim.

### 5.4 Macronutrientes, fibras e limites (AMDR + OMS)

| Preset | Proteína | Carboidrato | Gordura |
|---|---|---|---|
| **Equilibrado (padrão)** | 25% | 45% | 30% |
| Mais proteína | 30% | 45% | 25% |
| Mais carboidrato | 20% | 55% | 25% |
| Personalizado | livre (soma 100%) | — | — |

- Todos os presets ficam dentro da AMDR (proteína 10–35%, carboidrato 45–65%, gordura 20–35%) e do teto da OMS para gordura total (≤ 30%). No personalizado: aviso se sair da AMDR ou se gordura > 30%.
- Gramas: `P = kcal×p/4`, `C = kcal×c/4`, `G = kcal×g/9`.
- **Piso de proteína:** ≥ 0,8 g × min(peso atual, peso no IMC 25). Se o preset der menos, aumentar a proteína e tirar a mesma energia do carboidrato.
- **Fibra (meta):** maior valor entre 25 g (OMS) e a AI do IOM — H 14–50 anos: 38 g; H 51+: 30 g; M 14–18: 26 g; M 19–50: 25 g; M 51+: 21 g.
- **Limites diários (OMS):** açúcares livres < 10% da energia (ideal < 5%) → `kcal×0,10/4` g; gordura saturada < 10% → `kcal×0,10/9` g; trans < 1% → `kcal×0,01/9` g; **sódio < 2.000 mg** (= 5 g de sal).
- **Potássio (meta):** AI do IOM — H 3.400 mg / M 2.600 mg (18 anos: 3.000 / 2.300). Informar também a recomendação da OMS (≥ 3.510 mg).
- **Água (bebidas), meta padrão ajustável:** 3.000 mL (H) / 2.200 mL (M) ≈ 80% da AI de água total do IOM (3,7 L / 2,7 L; 18 anos: 3,3 / 2,3 L).
- Energia por grama na pizza: proteína 4, carboidrato 4, gordura 9, álcool 7. O card de calorias usa a soma das kcal dos alimentos; a pizza usa a energia dos macros (pode diferir um pouco — normal).

### 5.5 Micronutrientes (DRIs por sexo e idade)

Fonte: DRIs (National Academies), tabelas oficiais republicadas pela Health Canada. RDA, exceto onde marcado * (AI). A faixa 14–18 só é usada para quem tem 18 anos.

**Homens**

| Nutriente | Unid. | 14–18 | 19–30 | 31–50 | 51–70 | >70 |
|---|---|---|---|---|---|---|
| Vitamina A | µg RAE | 900 | 900 | 900 | 900 | 900 |
| Vitamina C | mg | 75 | 90 | 90 | 90 | 90 |
| Vitamina D | µg | 15 | 15 | 15 | 15 | 20 |
| Vitamina E | mg | 15 | 15 | 15 | 15 | 15 |
| Vitamina K* | µg | 75 | 120 | 120 | 120 | 120 |
| Tiamina (B1) | mg | 1,2 | 1,2 | 1,2 | 1,2 | 1,2 |
| Riboflavina (B2) | mg | 1,3 | 1,3 | 1,3 | 1,3 | 1,3 |
| Niacina (B3) | mg NE | 16 | 16 | 16 | 16 | 16 |
| Vitamina B6 | mg | 1,3 | 1,3 | 1,3 | 1,7 | 1,7 |
| Folato | µg DFE | 400 | 400 | 400 | 400 | 400 |
| Vitamina B12 | µg | 2,4 | 2,4 | 2,4 | 2,4 | 2,4 |
| Ácido pantotênico* | mg | 5 | 5 | 5 | 5 | 5 |
| Colina* | mg | 550 | 550 | 550 | 550 | 550 |
| Cálcio | mg | 1300 | 1000 | 1000 | 1000 | 1200 |
| Ferro | mg | 11 | 8 | 8 | 8 | 8 |
| Magnésio | mg | 410 | 400 | 420 | 420 | 420 |
| Fósforo | mg | 1250 | 700 | 700 | 700 | 700 |
| Potássio* | mg | 3000 | 3400 | 3400 | 3400 | 3400 |
| Sódio* | mg | 1500 | 1500 | 1500 | 1500 | 1500 |
| Zinco | mg | 11 | 11 | 11 | 11 | 11 |
| Cobre | mg | 0,89 | 0,9 | 0,9 | 0,9 | 0,9 |
| Manganês* | mg | 2,2 | 2,3 | 2,3 | 2,3 | 2,3 |
| Selênio | µg | 55 | 55 | 55 | 55 | 55 |
| Iodo | µg | 150 | 150 | 150 | 150 | 150 |

**Mulheres**

| Nutriente | Unid. | 14–18 | 19–30 | 31–50 | 51–70 | >70 |
|---|---|---|---|---|---|---|
| Vitamina A | µg RAE | 700 | 700 | 700 | 700 | 700 |
| Vitamina C | mg | 65 | 75 | 75 | 75 | 75 |
| Vitamina D | µg | 15 | 15 | 15 | 15 | 20 |
| Vitamina E | mg | 15 | 15 | 15 | 15 | 15 |
| Vitamina K* | µg | 75 | 90 | 90 | 90 | 90 |
| Tiamina (B1) | mg | 1,0 | 1,1 | 1,1 | 1,1 | 1,1 |
| Riboflavina (B2) | mg | 1,0 | 1,1 | 1,1 | 1,1 | 1,1 |
| Niacina (B3) | mg NE | 14 | 14 | 14 | 14 | 14 |
| Vitamina B6 | mg | 1,2 | 1,3 | 1,3 | 1,5 | 1,5 |
| Folato | µg DFE | 400 | 400 | 400 | 400 | 400 |
| Vitamina B12 | µg | 2,4 | 2,4 | 2,4 | 2,4 | 2,4 |
| Ácido pantotênico* | mg | 5 | 5 | 5 | 5 | 5 |
| Colina* | mg | 400 | 425 | 425 | 425 | 425 |
| Cálcio | mg | 1300 | 1000 | 1000 | 1200 | 1200 |
| Ferro | mg | 15 | 18 | 18 | 8 | 8 |
| Magnésio | mg | 360 | 310 | 320 | 320 | 320 |
| Fósforo | mg | 1250 | 700 | 700 | 700 | 700 |
| Potássio* | mg | 2300 | 2600 | 2600 | 2600 | 2600 |
| Sódio* | mg | 1500 | 1500 | 1500 | 1500 | 1500 |
| Zinco | mg | 9 | 8 | 8 | 8 | 8 |
| Cobre | mg | 0,89 | 0,9 | 0,9 | 0,9 | 0,9 |
| Manganês* | mg | 1,6 | 1,8 | 1,8 | 1,8 | 1,8 |
| Selênio | µg | 55 | 55 | 55 | 55 | 55 |
| Iodo | µg | 150 | 150 | 150 | 150 | 150 |

**Limites superiores (UL) — adultos (18 anos entre parênteses) e escopo**

| Nutriente | UL | Escopo do UL | Alerta pelo diário? |
|---|---|---|---|
| Vitamina A | 3.000 µg (2.800) | só vitamina A pré-formada (retinol) | sim, usando retinol quando houver |
| Vitamina C | 2.000 mg (1.800) | total | sim |
| Vitamina D | 100 µg | total | sim |
| Vitamina E | 1.000 mg (800) | só suplemento/sintética | **não** |
| Niacina | 35 mg (30) | só sintética/fortificação | **não** |
| Vitamina B6 | 100 mg (80) | total | sim |
| Folato | 1.000 µg (800) | só ácido fólico | **não** |
| Colina | 3.500 mg (3.000) | total | sim |
| Cálcio | 2.500 mg (19–50) · 2.000 mg (51+) · (3.000) | total | sim |
| Ferro | 45 mg | total | sim |
| Magnésio | 350 mg | só farmacológico | **não** |
| Fósforo | 4.000 mg (até 70) · 3.000 mg (>70) | total | sim |
| Zinco | 40 mg (34) | total | sim |
| Cobre | 10 mg (8) | total | sim |
| Manganês | 11 mg (9) | total | sim |
| Selênio | 400 µg | total | sim |
| Iodo | 1.100 µg (900) | total | sim |
| Sódio | — | usar o limite da OMS (< 2.000 mg); informar a CDRR (2.300 mg) | sim |

Biotina, cromo, molibdênio, flúor e cloro ficam de fora: as bases de alimentos quase não trazem esses dados.

### 5.6 Peso: tendência, ritmo e previsão (R7)
- **Tendência:** média móvel exponencial com α = 0,1 por dia, ajustada ao intervalo: `α_ef = 1 − 0,9^(dias desde a pesagem anterior)`; `tendência = tendência_anterior + α_ef × (peso − tendência_anterior)`. Começa no primeiro peso. Várias pesagens no mesmo dia → usar a média do dia.
- **Ritmo semanal:** inclinação por mínimos quadrados da tendência nos últimos 28 dias × 7 (exige ≥ 4 pesagens em ≥ 10 dias).
- **Previsão da meta:** se o ritmo for de perda e a tendência > meta → semanas = (tendência − meta) / |ritmo|; mostrar a data; acima de 104 semanas, "sem previsão confiável".
- **Estatísticas:** peso inicial, atual, tendência, total perdido, % da meta, variação em 7 e 30 dias, IMC atual e classe.

### 5.7 Calibração automática do gasto (TDEE adaptativo — Fase 9)
- Janela de 21–28 dias com ≥ 80% dos dias marcados como "dia completo" e ≥ 6 pesagens.
- `gasto_observado = média_kcal_ingerida − (tendência_fim − tendência_início) × 7700 / dias`.
- Limitar a ±25% do valor da fórmula. Mostrar como **sugestão** ("seu gasto real parece ser ~X kcal; ajustar?"). Só aplica se o usuário aceitar (`maintenanceOverrideKcal`).

### 5.8 Vetores de teste obrigatórios (`src/core/__tests__`)

Valores conferidos com um script independente. Os testes devem reproduzi-los exatamente. H = homem, M = mulher.

| Caso | Entrada | Resultado esperado |
|---|---|---|
| **A** | H, 30 anos, 180 cm, 90 kg, pouco ativo, perder 0,5 kg/sem | IMC 27,7778 → 27,8 **Sobrepeso**; faixa saudável 59,9–80,7 kg; 9,3 kg acima do limite. **EER = 3095,17 → meta 2550 kcal** (déficit 550). Macros (Equilibrado): **P 159 g · C 287 g · G 85 g**. Fibra 38 g. Saturada < 28,3 g · açúcar livre < 63,8 g · trans < 2,83 g · sódio < 2.000 mg. Mifflin: TMB 1880,00; ×1,375 = 2585,00 → meta 2040 |
| **B** | M, 45 anos, 165 cm, 78 kg, inativa, perder 0,5 kg/sem | IMC 28,6501 → 28,7 **Sobrepeso**; faixa 50,4–67,8 kg; 10,2 kg acima. **EER = 2126,63 → meta 1580 kcal**. Macros: **P 99 · C 178 · G 53**. Fibra 25 g. Mifflin: TMB 1425,25; ×1,2 = 1710,30 → 1160,30 < piso → **meta 1200 (piso aplicado)**, perda efetiva ≈ 0,46 kg/sem. Micros pela faixa M 31–50 |
| **C** | M, 18 anos, 160 cm, 55 kg, pouco ativa, perder 0,25 kg/sem | usa equação 14–18 (+20): **EER = 2175,31 → meta 1900**; IMC 21,5 Peso normal (aviso "já está na faixa saudável"); DRIs da faixa 14–18 (cálcio 1300, ferro 15, fósforo 1250, magnésio 360, zinco 9) |
| **D** | 17 anos | onboarding bloqueado ("app para maiores de 18") |
| **E** | IMC 17,5 | objetivo "emagrecer" indisponível |
| **F** | caso A escolhendo peso-meta 58 kg | bloqueado (IMC 17,9); mínimo permitido 60,0 kg (18,5 × 1,80² = 59,94, arredondado para cima em 0,1) |
| **Pizza** | P 100 g, C 200 g, G 50 g | 1650 kcal de macros → 24,2% / 48,5% / 27,3% |
| **Tendência** | (dia 0: 90,0) (1: 89,6) (2: 89,8) (4: 89,2) | 90,0000 → 89,9600 → 89,9440 → 89,8026 |
| **ANVISA** | sólido, 650 mg sódio/100 g · líquido, 8 g açúcar adicionado/100 mL · sólido, 5,9 g saturada/100 g | "ALTO EM SÓDIO" · "ALTO EM AÇÚCAR ADICIONADO" · sem lupa |

Também testar: metas recalculadas após nova pesagem; aniversário muda a faixa de DRI; a soma das kcal dos macros fica a ±1% da meta; teto de déficit de 1000; regra de 1% do peso.

---

## 6. Bases de alimentos e normalização

### 6.1 Catálogo de nutrientes (`src/core/nutrients.ts`)

```
energy_kcal kcal | protein_g | carbs_g | fat_g | fiber_g | sugars_g | added_sugars_g
sat_fat_g | trans_fat_g | mono_fat_g | poly_fat_g | cholesterol_mg | alcohol_g | water_g
sodium_mg | potassium_mg | calcium_mg | iron_mg | magnesium_mg | phosphorus_mg | zinc_mg
copper_mg | manganese_mg | selenium_ug | iodine_ug
vit_a_rae_ug | retinol_ug | vit_c_mg | vit_d_ug | vit_e_mg | vit_k_ug | thiamin_mg | riboflavin_mg
niacin_mg | vit_b6_mg | folate_dfe_ug | vit_b12_ug | pantothenic_mg | choline_mg
```
Cada código tem rótulo pt-BR, unidade, casas decimais e "tipo de meta" (meta mínima, limite máximo ou só informativo).

**Totais e cobertura:** somar só valores conhecidos. Cobertura de um nutriente = kcal dos itens que têm o dado ÷ kcal total do dia. Se < 100%, mostrar "dados parciais (X%)". Nunca tratar desconhecido como zero.

### 6.2 TACO — Tabela Brasileira de Composição de Alimentos (embutida no app)
- **Fonte:** NEPA/UNICAMP, 4ª edição revisada e ampliada (2011). A reprodução é permitida desde que a fonte seja citada → citar na tela "Fontes" e em `docs/FONTES.md`.
- **Pipeline (`scripts/build-taco.ts`):** baixar a planilha/arquivo oficial do site do NEPA (se o download automático falhar, pedir ao usuário para salvar em `data/raw/`); parsear; normalizar para o catálogo; gerar `src/data/taco.json`; validar.
- **Marcadores do arquivo:** "Tr" (traços) → 0; "NA" (não aplicável) → 0; "*", "-" ou vazio (não analisado) → ausente. Confirmar a legenda no arquivo oficial e documentar.
- **Mapeamento:** Energia (kcal), Proteína, Lipídeos, Colesterol, Carboidrato (total por diferença, inclui fibra), Fibra, Cálcio, Magnésio, Manganês, Fósforo, Ferro, Sódio, Potássio, Cobre (mg), Zinco, Retinol, RAE, Tiamina, Riboflavina, Piridoxina (→ B6), Niacina (pré-formada; documentar a diferença para NE), Vitamina C; da tabela de ácidos graxos: saturados, monoinsaturados, poli-insaturados, trans.
- **Lacunas conhecidas:** açúcares, vitaminas D, E, K, B12, folato e selênio → ficam ausentes (USDA completa quando a IA casar por lá).
- **Validação:** número de itens igual ao do arquivo oficial; conferir 20 itens sorteados contra o PDF oficial e registrar em `docs/FONTES.md`.

### 6.3 Open Food Facts (código de barras — chamado direto do aparelho)
- `GET https://world.openfoodfacts.org/api/v2/product/{ean}?fields=product_name,product_name_pt,brands,quantity,serving_size,serving_quantity,nutriments,nutriscore_grade,nova_group,image_front_small_url,nutrition_data_per`
- **Obrigatório:** `User-Agent` próprio, ex.: `Leve/1.0 (email-do-usuario)`. Leitura não exige autenticação. Limites: 100 req/min para produto e 10 req/min para busca; com chamadas saindo do aparelho, o limite vale por usuário.
- **Licença ODbL:** mostrar "Dados: Open Food Facts (ODbL)" no card do produto e em "Fontes".
- **Normalização:** em geral os campos `*_100g` vêm em **gramas** (ex.: `sodium_100g: 0.4` = 400 mg). Converter para o catálogo: g→mg ×1000 (sódio, potássio, cálcio, ferro, magnésio, zinco, colesterol, vitamina C); g→µg ×1.000.000 (vitaminas A e D). Sem sódio mas com `salt_100g` → sódio = sal ÷ 2,5. Sem `energy-kcal_100g` → kcal = kJ ÷ 4,184. **Confirmar com produtos reais e cobrir com fixtures de teste.**
- **Cache:** salvar o produto em `foods` (`off:<ean>`); consultar o cache antes da rede.

### 6.4 USDA FoodData Central (no servidor)
- Chave grátis (api.data.gov), guardada no servidor; não pode ficar pública. Limite padrão: 1.000 requisições/hora (a DEMO_KEY é bem mais limitada — só para desenvolvimento). Dados em domínio público (CC0); citar "USDA FoodData Central".
- Busca: `POST https://api.nal.usda.gov/fdc/v1/foods/search?api_key=…` com `{ query, dataType: ["Foundation","SR Legacy"], pageSize: 5 }`.
- **IDs de nutriente** (confirmar com respostas reais e fixtures): 1008 kcal · 1003 proteína · 1004 gordura · 1005 carboidrato · 1079 fibra · 2000 açúcares totais · 1235 açúcares adicionados · 1258 saturada · 1257 trans · 1292 mono · 1293 poli · 1253 colesterol · 1093 sódio · 1092 potássio · 1087 cálcio · 1089 ferro · 1090 magnésio · 1091 fósforo · 1095 zinco · 1098 cobre · 1101 manganês · 1103 selênio · 1100 iodo · 1106 vit. A RAE · 1105 retinol · 1162 vit. C · 1114 vit. D (µg) · 1109 vit. E · 1185 vit. K · 1165 tiamina · 1166 riboflavina · 1167 niacina · 1175 B6 · 1190 folato DFE · 1178 B12 · 1170 pantotênico · 1180 colina · 1018 álcool · 1051 água.
- Foundation Foods às vezes não têm 1008: usar 2048 (Atwater específico), depois 2047 (Atwater geral), senão calcular pelos macros.

### 6.5 Estimativa da IA (reserva)
Quando não houver casamento confiável com TACO nem USDA, usar `estimate_per_100` da IA (kcal, proteína, carboidrato, gordura, fibra), marcar a fonte "Estimativa IA" e deixar os micros ausentes.

### 6.6 Busca local
Índice em memória da TACO + `foods` do usuário: normalizar (minúsculas, sem acentos, sem pontuação, sem stopwords "de/com/e/a/o/em/do/da"); pontuação = 0,7 × (tokens da busca presentes no nome) + 0,3 × (tokens do nome presentes na busca) + bônus de 0,1 se o preparo bater ("cozido", "frito"…) − 0,2 se conflitar ("cru" × "cozido"). Ordenar: favoritos e recentes primeiro quando empatar.

### 6.7 Selo de "lupa" da ANVISA e NOVA
- Calcular a partir dos valores por 100 g ou 100 mL (IN nº 75/2020, Anexo XV): **sólidos** — açúcares adicionados ≥ 15 g, gordura saturada ≥ 6 g, sódio ≥ 600 mg; **líquidos** — ≥ 7,5 g, ≥ 3 g, ≥ 300 mg. Mostrar "ALTO EM …". Líquido = base em mL (OFF `nutrition_data_per`/`quantity`).
- NOVA (do OFF): grupo 4 → selo "Ultraprocessado" com nota do Guia Alimentar para a População Brasileira.

---

## 7. Scanner com IA (foto, texto, rótulo) e código de barras

### 7.1 Fluxo
Câmera → foto → redimensionar (lado maior ≤ 1280 px, JPEG qualidade 0,7, sem EXIF; alvo ≤ 600 KB) → `POST /api/analyze` → Claude identifica itens e gramas → servidor casa cada item com TACO → USDA → estimativa IA e calcula os nutrientes → app mostra a **revisão já toda preenchida** (refeição escolhida pelo horário) → 1 toque em **Salvar**. Com `autoLogScans` ligado: salva direto e mostra "Desfazer / Revisar" por 6 s.

### 7.2 Contrato do endpoint
```
POST /api/analyze
Headers: content-type: application/json · x-app-token · x-device-id
Body: { mode: 'photo'|'text'|'label',
        image?: { data: <base64>, mediaType: 'image/jpeg'|'image/png'|'image/webp' },
        text?: string (≤ 500 caracteres), localTime: ISO }
200 (photo|text): { scanId, isFood, suggestedMeal, notes,
        items: [{ id, namePt, amount, unit, portionDescription, confidence, preparation,
                  match: { source: 'taco'|'usda'|'ai', foodId, name, score },
                  alternatives: [{ source, foodId, name, score }] (até 3),
                  per100: NutrientMap, nutrients: NutrientMap }],
        model, latencyMs, usage: { inputTokens, outputTokens, costUsd } }
200 (label): { scanId, label: LabelExtraction, warnings: string[] }
Erros: 400 inválido · 401 token · 413 muito grande · 429 limite · 502 falha da IA · 504 tempo esgotado
       → { error: { code, messagePt } }
```

### 7.3 Chamada ao Claude
- SDK `@anthropic-ai/sdk` (funciona em Workers) ou `fetch` direto. Modelo: `process.env.SCAN_MODEL ?? 'claude-sonnet-5-5'`.
- Mensagem com **a imagem antes do texto** (bloco `image` com `source.type: 'base64'`). Formatos aceitos: JPEG, PNG, GIF, WebP.
- **Saída estruturada:** `output_config.format` com `type: 'json_schema'`; no TypeScript, `client.messages.parse({ …, output_config: { format: zodOutputFormat(MealAnalysis) } })` e ler `parsed_output`. O JSON Schema **não aceita** `minimum`/`maximum`, `minLength`, `oneOf` nem recursão → validar faixas depois, com zod, no servidor.
- **Latência:** usar esforço baixo para o scanner (ver a página "effort" da documentação); medir.
- `max_tokens` 2048; tempo limite 30 s; repetir uma vez em 429/529/5xx (espera de 1 s e 3 s).
- Registrar `usage` (tokens) e calcular o custo com a tabela de preços em `src/server/pricing.ts` (atualizar manualmente pela página de preços).

### 7.4 Schemas (zod, em `src/server/schemas.ts`)
```ts
const Confidence = z.enum(['alta', 'media', 'baixa']);
const Prep = z.enum(['cru','cozido','frito','assado','grelhado','refogado','empanado','ensopado','outro','desconhecido']);
const Per100 = z.object({ energy_kcal: z.number(), protein_g: z.number(), carbs_g: z.number(),
                          fat_g: z.number(), fiber_g: z.number() });
const Item = z.object({
  name_pt: z.string(),            // "Arroz branco cozido"
  name_en: z.string(),            // "rice, white, cooked" (para a USDA)
  search_terms_pt: z.string(),    // "arroz tipo 1 cozido" (estilo TACO)
  preparation: Prep,
  is_beverage: z.boolean(),
  estimated_amount: z.number(),   // g (sólido) ou mL (bebida)
  portion_description: z.string(),// "4 colheres de sopa"
  confidence: Confidence,
  estimate_per_100: Per100,       // reserva (§6.5)
});
export const MealAnalysis = z.object({
  is_food: z.boolean(),
  items: z.array(Item),
  meal_type_guess: z.enum(['breakfast','lunch','dinner','snack','unknown']),
  notes_pt: z.string(),
});
export const LabelExtraction = z.object({
  legible: z.boolean(), product_name: z.string(), brand: z.string(),
  basis: z.enum(['g','ml']), serving_size: z.number().nullable(), serving_description: z.string(),
  per_100: z.object({ energy_kcal: z.number(), carbs_g: z.number(),
    total_sugars_g: z.number().nullable(), added_sugars_g: z.number().nullable(),
    protein_g: z.number(), fat_g: z.number(), sat_fat_g: z.number().nullable(),
    trans_fat_g: z.number().nullable(), fiber_g: z.number().nullable(), sodium_mg: z.number().nullable() }),
  other_nutrients: z.array(z.object({ name_pt: z.string(), amount: z.number(), unit: z.string() })),
});
```
Validação pós-resposta: quantidade entre 1 e 2.000 g/mL; kcal/100 entre 0 e 900; descartar itens inválidos e avisar em `notes`.

### 7.5 Prompts (em `src/server/prompts.ts`; versionar com `PROMPT_VERSION`)

**Foto (system):**
> Você é um nutricionista especialista em estimar refeições por foto, com foco na culinária brasileira. Identifique cada alimento visível e estime a quantidade em gramas (mL para bebidas).
> Regras: (1) um item por componente (arroz, feijão, bife, farofa, salada…); não agrupe "prato feito" como item único. (2) Use nomes brasileiros comuns e o preparo provável. (3) Estime pelo contexto visual: prato raso típico de 24–27 cm, talheres, copos, embalagens, mãos; considere a altura do alimento. (4) Gordura de preparo: itens fritos já incluem óleo absorvido — não duplique; só acrescente "Óleo de preparo (estimado)", com confiança baixa, quando houver refogado/salteado claro e o item base for cozido sem gordura. (5) Bebidas: estimar mL e marcar `is_beverage`. (6) Não invente marca; use a marca só se estiver legível. (7) Em caso de dúvida, inclua o item com confiança "baixa" e explique em `notes_pt`. (8) Sem comida na imagem → `is_food: false` e lista vazia. (9) Para cada item: `name_pt`, `name_en` (estilo USDA), `search_terms_pt` (estilo TACO), quantidade, medida caseira, confiança e `estimate_per_100`. Responda só no formato do schema.

**Texto ("descrever"):** mesmas regras; interpretar a descrição do usuário ("almocei arroz, feijão e um bife"); quando a quantidade não for dita, usar porções caseiras brasileiras típicas e confiança "media".

**Rótulo:** ler a tabela "Informação Nutricional" no formato brasileiro (RDC nº 429/2020: coluna por 100 g/100 mL e coluna por porção). Extrair os valores **por 100 g ou 100 mL** e o tamanho da porção. Não calcular nada; se não estiver legível, `legible: false`. Depois, no servidor, conferir 4P + 4C + 9G ≈ kcal (±20%) e avisar se não bater.

### 7.6 Casamento com a base (`src/server/matching.ts`)
1. Buscar na TACO com `search_terms_pt` + `name_pt` (§6.6). Pontuação ≥ 0,6 → aceitar.
2. Senão, USDA com `name_en` → primeiro resultado com energia válida.
3. Senão, estimativa da IA.
4. Devolver até 3 alternativas para o usuário trocar na revisão.
5. Nutrientes do item = `per100 × quantidade / 100`.
6. (Melhoria opcional) quando as duas melhores opções da TACO ficarem a < 0,05 de distância, uma chamada barata de texto (`claude-haiku-5-5`) escolhe entre as 5 primeiras.

### 7.7 Revisão e registro
- Refeição pelo horário (configurável): 04:00–10:29 café da manhã; 10:30–14:59 almoço; 15:00–18:29 lanche; 18:30–23:59 jantar; 00:00–03:59 lanche. Com "Lanches" desligado, usar a refeição principal mais próxima.
- Cada item: nome (toque → trocar o alimento casado), selo da fonte (TACO/USDA/OFF/IA), confiança, quantidade com ±10 g, atalhos ½× 1× 1½× 2×, kcal e P/C/G atualizando ao vivo; remover; "+ adicionar item".
- Totais com mini-rosca; observações da IA visíveis (ex.: "considerei 1 colher de óleo").
- Salvar → `log_entries` (snapshot) + alimentos em `foods` (para Recentes) + linha em `scans`.

### 7.8 Código de barras
`CameraView` com `barcodeScannerSettings` para `ean13`, `ean8`, `upc_a`, `upc_e`; ignorar leituras repetidas por 2 s; vibrar ao ler; cache → OFF → card do produto (porção da embalagem ou g/mL) → salvar. Não encontrado → oferecer "Fotografar o rótulo".

### 7.9 Rótulo
Resultado da extração vira um alimento `label:<uuid>` editável antes de salvar, com aviso se a conferência de kcal falhar.

### 7.10 Erros, limites e custos
- Sem internet: avisar e oferecer "analisar depois" (fila offline na Fase 9). Tempo esgotado ou erro da IA: mensagem amigável + tentar de novo + buscar manualmente.
- Segurança da API: `x-app-token` (barreira leve; o valor público fica no app e não é segredo de verdade) + limite por `x-device-id` e IP (best-effort) + validação de tamanho e tipo + **limite de gastos mensal configurado no console da Anthropic** (proteção real). Nunca registrar imagens em log; só metadados.
- **Custo estimado** (foto 1280×960 ≈ 1.610 tokens visuais; ~2.000 tokens de instruções/schema; 700–1.500 de saída): **≈ US$ 0,014–0,023 por análise com Sonnet 5.5** (≈ US$ 14–23 a cada 1.000 fotos); Haiku 5.5 sai bem mais barato. O raciocínio interno do modelo pode somar tokens de saída → medir o custo real pelo `usage` na Fase 6.

### 7.11 Avaliação de qualidade
`npm run eval:scan` percorre `eval/photos/*.jpg` (fotos de refeições do próprio usuário; pasta fora do git) e `eval/expected.csv` (itens e gramas anotados pelo usuário) e mostra por foto: itens, gramas, kcal, latência e custo, mais um resumo (erro médio percentual de kcal). Use para comparar Sonnet × Haiku e versões de prompt.

---

## 8. Telas e UX

### 8.1 Navegação
Abas: **Hoje · Progresso · [Scanner — botão central grande] · Nutrientes · Perfil**.

### 8.2 Onboarding (barra de progresso)
1. Boas-vindas + aviso ("não substitui nutricionista/médico").
2. Sexo biológico (explicar que as equações e DRIs dependem dele) → data de nascimento (bloquear < 18) → altura e peso atual.
3. Mulheres: "Está gestante ou amamentando?" → se sim, só "manter" + orientação profissional.
4. Nível de atividade (4 cartões com os textos da §5.2).
5. Objetivo (emagrecer/manter) → peso-meta (com a faixa saudável visível) → ritmo.
6. **Resumo:** card de IMC com a classificação da OMS e escala colorida; faixa saudável; meta diária de kcal; rosca de macros; principais micros; método usado com "ver fórmula".
7. Consentimento (LGPD, §10) → pronto.

### 8.3 Hoje (diário)
- Seletor de data (◀ Hoje ▶ + calendário).
- **Calorias:** anel consumido × meta, "restam X kcal".
- **Pizza:** rosca com controle segmentado **[Macros | Refeições | Alimentos]** (§9).
- **Refeições:** Café da manhã · Almoço · Jantar · Lanches — subtotal de kcal, itens (nome, porção, kcal, mini P/C/G), deslizar para editar/excluir, "+ Adicionar" abre: Foto (IA) · Código de barras · Buscar · Descrever (IA) · Rápido (kcal/macros) · Copiar de ontem.
- Água (+250 mL / +500 mL), destaques de fibra, sódio e açúcar (cor pelo limite da OMS) e botão "Marcar dia como completo" (usado pela §5.7).

### 8.4 Scanner e Revisar
Câmera em tela cheia; abas **Prato (IA) | Código de barras | Rótulo**; botão de disparo, galeria, flash; dica "enquadre o prato inteiro, de cima, com boa luz". Durante a análise: animação + skeleton. Revisar conforme §7.7.

### 8.5 Buscar e Detalhe do alimento
Busca com debounce; abas Todos · Recentes · Favoritos · Meus alimentos; resultados com selo da fonte e kcal/100 g; "Não achou? Descreva para a IA" e "Criar alimento". Detalhe: porção (g/mL ou porções da fonte), tabela nutricional da porção com % da meta, lupa ANVISA e NOVA, favorito, "Adicionar a [refeição]".

### 8.6 Progresso
Gráfico de peso (1M · 3M · 6M · 1A · Tudo) com pontos, tendência, linha da meta e faixa saudável sombreada; cards (atual, tendência, perdido, ritmo/semana, previsão); **card de IMC com escala da OMS** e marcador; botão "Registrar peso"; histórico editável; barras de calorias por dia × meta (7/30 dias); pizza da média semanal de macros; aderência (dias registrados).

### 8.7 Nutrientes
Dia/semana; rosca **comparativa** (anel externo = consumido, interno = meta); tabela de todos os nutrientes: consumido, meta ou limite, barra de %, estado (abaixo · adequado · acima do limite), cobertura; toque → alimentos que mais contribuíram.

### 8.8 Perfil e configurações
Dados pessoais; metas (método de energia, preset de macros, personalizado); refeições (nomes, horários, lanches on/off); scanner (modo automático, salvar fotos no aparelho); lembretes (pesagem semanal, refeições); tema claro/escuro/sistema; exportar CSV (diário e pesos); backup/restauração em JSON; **apagar todos os dados**; "Fontes e metodologia" (fórmulas com os números do usuário + referências); sobre e avisos.

### 8.9 Design system (`src/ui/theme.ts`)
Visual limpo e amigável; fonte do sistema; grade de 8 pt; cards com cantos de 16; tokens de cor semânticos — cores fixas para proteína, carboidrato, gordura e álcool em todo o app, paleta testada para contraste e daltonismo, e sempre com rótulo/percentual junto (nunca só cor); escala de IMC com rótulos; modo escuro; estados vazios amigáveis (ilustrações genéricas originais); skeletons; háptico ao salvar; animações leves.

---

## 9. Gráficos

| Componente | Onde | Especificação |
|---|---|---|
| `MacroDonut` | Hoje, Revisar, Nutrientes | Fatias por energia (P×4, C×4, G×9, álcool×7 se > 0); centro: kcal consumidas; legenda "Proteína 82/159 g (24%)"; variante `compare` (anel externo consumido, interno meta) |
| `MealPie` | Hoje (aba Refeições) | kcal por refeição; refeições vazias somem |
| `FoodPie` | Hoje (aba Alimentos) | 5 alimentos com mais kcal + "Outros" |
| `CalorieRing` | Hoje | arco consumido/meta; excedente em cor de alerta + texto |
| `WeightChart` | Progresso | pontos (pesagens), linha (tendência), tracejada (meta), faixa saudável sombreada, eixo de datas pt-BR |
| `CalorieBars` | Progresso | barras diárias + linha da meta |
| `NutrientBar` | Nutrientes | barra de % com marcador de 100% e zona de limite |
| `BmiScale` | Onboarding, Progresso | segmentos da OMS com rótulos + marcador do usuário |

Regras: no máximo 5 fatias por pizza; percentuais visíveis; descrição acessível ("Proteína 24 por cento"); funciona em tela pequena e no modo escuro.

---

## 10. Saúde, segurança e privacidade (LGPD)

- **Proteções de saúde:** idade mínima de 18; gestante/lactante sem déficit; peso-meta com IMC ≥ 18,5; pisos de 1.200/1.500 kcal; déficit ≤ 1.000 kcal/dia; ritmo ≤ 1% do peso/semana; alerta se a perda real passar de 1,5% do peso/semana por 2 semanas seguidas ("procure um profissional"). Linguagem neutra e encorajadora, sem culpa, sem "dias ruins" em vermelho gritante.
- **Avisos:** "As recomendações são estimativas baseadas em referências populacionais e não substituem nutricionista ou médico." No onboarding, em Metodologia e no Sobre.
- **LGPD:** dados de saúde são dados pessoais sensíveis → consentimento explícito na tela 7 do onboarding, com texto claro: o que fica no aparelho (tudo), o que sai (foto/texto da refeição para análise pela API da Anthropic) e para quê. Exportar e apagar tudo a qualquer momento. Sem anúncios, sem rastreadores, sem analytics por padrão.
- **Imagens:** pela documentação da Claude API, imagens enviadas não ficam armazenadas além da requisição e não são usadas para treinar modelos. Fotos salvas no aparelho só se o usuário ligar a opção.
- Se no futuro houver contas/sincronização na nuvem: política de privacidade, criptografia e revisão jurídica antes de publicar.

---

## 11. Configuração, segredos, custos, deploy e teste no celular

**Variáveis de ambiente**
| Variável | Onde | Uso |
|---|---|---|
| `ANTHROPIC_API_KEY` | servidor | Claude API |
| `SCAN_MODEL` | servidor | padrão `claude-sonnet-5-5` |
| `USDA_API_KEY` | servidor | FoodData Central (DEMO_KEY só em dev) |
| `APP_TOKEN` | servidor | confere o `x-app-token` |
| `EXPO_PUBLIC_API_URL` | app | origem da API em produção |
| `EXPO_PUBLIC_APP_TOKEN` | app | token leve (público) |
| `EXPO_PUBLIC_CONTACT_EMAIL` | app | User-Agent do Open Food Facts |

`.env` local (no `.gitignore`) + `.env.example` com placeholders. Em produção: `eas env:create` (ambiente `production`) e `eas deploy --environment production` levam as variáveis do servidor junto com as API routes.

**Custos:** Expo/EAS no plano gratuito para começar; Claude API por uso (§7.10) — configure um limite de gastos no console; USDA e Open Food Facts gratuitos; Apple Developer só se for testar/publicar no iPhone (pago, ~US$ 99/ano); Google Play cobra taxa única para publicar.

**Testar no celular (decidir na Fase 0)**
| Situação | Caminho | Custo |
|---|---|---|
| Android | (a) Expo Go, se a versão da loja for compatível com o SDK do projeto; (b) *development build* pelo EAS (`eas build --profile development --platform android`) → instalar o APK pelo link/QR → `npx expo start` | grátis |
| iPhone | (a) Expo Go da loja, se compatível; (b) *development build* pelo EAS ou `eas go` — ambos exigem Apple Developer Program | (b) pago |
| Só no PC por enquanto | `npx expo start --web` para ver as telas (câmera e SQLite têm limitações na web) | grátis |

Em 2026 o Expo Go das lojas chegou a ficar atrás do SDK mais recente (em out/2026 a loja estava no 57 e o SDK estável era o 58). O `create-expo-app` pergunta se o projeto deve ser compatível com o Expo Go da loja. Verifique a situação atual em expo.dev/go na Fase 0.

**Deploy:** API → EAS Hosting (`npx expo export` + `eas deploy`); app → EAS Build com perfis `development` (dev client, distribuição interna), `preview` (APK interno) e `production` (AAB/IPA para as lojas). O `origin` das API routes no app nativo precisa apontar para a URL publicada (seguir a doc de API routes do SDK instalado; existe opção para configurar isso automaticamente nos builds do EAS).

---

## 12. Fases de execução (com Definição de Pronto)

Cada fase termina com `npm run check` verde (saída mostrada), revisão independente, `docs/PROGRESSO.md` atualizado e commit.

### Fase 0 — Preparação
**Perguntar ao usuário (de uma vez, com opções):**
1. Celular de teste: Android ou iPhone? Tem conta Apple Developer?
2. Começar pelo Expo Go da loja (sem build, SDK compatível com a loja) ou por *development build* com o SDK mais recente?
3. Nome do app e identificador (padrão: "Leve", `com.<usuario>.leve`).
4. E-mail de contato para o User-Agent do Open Food Facts.
5. Criar repositório privado no GitHub agora (via `gh`, se estiver logado)?

**Tarefas**
- [ ] Criar o projeto com `npx create-expo-app@latest` (template padrão com Expo Router e TypeScript) conforme a resposta 2; mover o `PLANO.md` para a raiz.
- [ ] TypeScript `strict`, alias `@/`, ESLint + Prettier, Jest (jest-expo) + Testing Library.
- [ ] Scripts: `typecheck` (`tsc --noEmit`), `lint` (`eslint . --max-warnings=0`), `test` (`jest`), **`check`** (os três em sequência), `taco:build`, `eval:scan`.
- [ ] GitHub Actions: `npm ci && npm run check` em push/PR (Node compatível com o SDK; para o SDK 58, Node 22.13+ ou 24.3+ — confirmar na doc).
- [ ] `.env.example`, `.gitignore` (incluir `.env`, `eval/photos/`), `docs/` (PROGRESSO, DECISOES, FONTES, QA), `eas.json` com perfis, `expo-dev-client` se a resposta 2 for *development build*.
- [ ] `.claude/settings.json` negando leitura de segredos: `{"permissions":{"deny":["Read(./.env)","Read(./.env.local)","Read(./.env.production)"]}}`.
- [ ] `CLAUDE.md` curto, neste modelo:
```markdown
# Leve — app de emagrecimento (Expo / React Native / TypeScript)
- Especificação e definição de pronto: PLANO.md (leia a fase atual antes de codar).
  Progresso: docs/PROGRESSO.md · Decisões: docs/DECISOES.md · Fontes: docs/FONTES.md
- Verificar tudo: `npm run check` (typecheck + lint + testes). Rode antes de dizer que terminou e mostre a saída.
- Rodar: `npx expo start` (as API routes rodam junto no servidor de desenvolvimento).
- Números de nutrição só em src/core (fórmulas da §5 do PLANO). Nunca invente valores.
- Chaves só no servidor (app/api, src/server). Nunca em EXPO_PUBLIC_*, nunca em commit.
- Libs nativas: `npx expo install`. Consulte a doc da versão do SDK instalada.
- UI em pt-BR (src/i18n); código em inglês.
```
- [ ] Abas vazias navegáveis; commit inicial; repositório no GitHub se o usuário quiser.

**Pronto quando:** o app abre no celular (ou na web) com as abas; `npm run check` e o CI passam.

### Fase 1 — Motor nutricional (`src/core`)
- [ ] `units`, `age`, `bmi` (+ cintura e RCEst), `energy` (EER 2023 com a faixa 14–18; Mifflin), `targets` (calorias com proteções, presets de macros, piso de proteína, fibra, limites da OMS, potássio, água), `dri` (tabelas da §5.5 com escopo de UL), `nutrients` (catálogo), `portion` (escala, totais e cobertura), `weight-trend`, `safety`, `anvisa`.
- [ ] Testes com **todos** os vetores da §5.8 + casos de borda (limites exatos de IMC 18,5/25/30, aniversário, teto de déficit, piso).
- [ ] Cada tabela no código com comentário da fonte.

**Pronto quando:** vetores passando; cobertura de testes ≥ 95% em `src/core`.

### Fase 2 — Dados locais
- [ ] Schema Drizzle (§4) + migrations + repositórios.
- [ ] `scripts/build-taco.ts` (§6.2) → `src/data/taco.json` + carga no primeiro uso (transação).
- [ ] Índice de busca (§6.6) com testes ("arroz cozido" encontra o arroz cozido da TACO; acentos e maiúsculas não importam).
- [ ] Dados de desenvolvimento: menu só em `__DEV__` para gerar 60 dias de pesos e diário de exemplo.

**Pronto quando:** busca funcionando; dados persistem após fechar o app; 20 itens da TACO conferidos contra o PDF oficial (registro em `docs/FONTES.md`).

### Fase 3 — Onboarding, perfil, IMC (OMS) e metas
- [ ] Telas da §8.2 com validação (zod), resumo e consentimento.
- [ ] Tela de perfil com edição; recálculo automático das metas.
- [ ] Card de IMC + escala da OMS + faixa saudável + banner "acima do peso".

**Pronto quando:** os casos A e B, digitados no app, mostram exatamente os números da §5.8; casos C, D, E e F se comportam como esperado.

### Fase 4 — Diário (Hoje) com refeições e pizza
- [ ] Seções Café da manhã, Almoço, Jantar, Lanches (configurável).
- [ ] Adicionar por busca, detalhe com porção, adição rápida e copiar de ontem; editar e excluir.
- [ ] `CalorieRing`, `MacroDonut` com [Macros | Refeições | Alimentos], água, destaques.

**Pronto quando:** 3 alimentos em 3 refeições produzem totais e pizza iguais ao cálculo manual (teste automatizado + conferência na tela); funciona offline.

### Fase 5 — Peso e Progresso
- [ ] Registrar/editar/excluir pesagem (com cintura opcional).
- [ ] `WeightChart`, estatísticas, previsão, card de IMC, `CalorieBars`, pizza semanal.
- [ ] Lembrete semanal de pesagem (notificação local).

**Pronto quando:** com 60 dias de dados de exemplo os gráficos ficam fluidos; tendência e previsão batem com a §5.6.

### Fase 6 — Scanner com IA (foto e texto) — *peça a chave da Anthropic aqui*
- [ ] `app/api/analyze+api.ts` (§7.2–7.6) com segurança e limites; `src/server/*`.
- [ ] Tela de câmera, preparo da imagem, carregamento, Revisar (§7.7), refeição pelo horário, modo automático com Desfazer.
- [ ] Tela "Descrever" (modo texto).
- [ ] Testes com respostas da IA simuladas (fixtures): validação do schema, casamento, cálculo de nutrientes, erros (sem comida, tempo esgotado, item inválido).
- [ ] Registro de tokens/custo em `scans`; `npm run eval:scan` rodado em ≥ 10 fotos do usuário, comparando Sonnet × Haiku, com resultados em `docs/PROGRESSO.md`.

**Pronto quando:** no celular, uma foto de prato feito (arroz, feijão, carne, salada) vira ≥ 3 itens com gramas plausíveis; ajustar e salvar reflete no diário e na pizza; latência típica < 10 s.

### Fase 7 — Código de barras e rótulo
- [ ] Leitura de EAN/UPC, Open Food Facts direto do aparelho (§6.3), cache, normalização com fixtures, lupa ANVISA e NOVA.
- [ ] Não encontrado → foto do rótulo (§7.9) → alimento editável.

**Pronto quando:** um produto brasileiro qualquer da casa do usuário aparece com os valores por 100 g corretos; a foto de um rótulo gera um alimento com os mesmos valores impressos.

### Fase 8 — Nutrientes (micros) e relatórios
- [ ] Tela da §8.7 com % das DRIs, alertas de UL respeitando o escopo, cobertura de dados, visão semanal e "quem mais contribuiu".

**Pronto quando:** um dia montado com alimentos conhecidos mostra somas iguais ao cálculo manual; a cobertura aparece corretamente quando faltar dado (ex.: vitamina D em alimentos da TACO).

### Fase 9 — Recursos profissionais e acabamento
- [ ] Favoritos, recentes, refeições salvas/receitas, copiar refeição, lembretes de refeição.
- [ ] Calibração adaptativa do gasto (§5.7) + "Marcar dia como completo".
- [ ] Fila offline de fotos para analisar depois.
- [ ] Exportar CSV, backup/restauração JSON, apagar todos os dados.
- [ ] Modo escuro, acessibilidade (leitor de tela, contraste, fonte grande), estados vazios, hápticos, listas virtualizadas, desempenho.
- [ ] Tela "Fontes e metodologia" com as fórmulas preenchidas com os números do usuário.

**Pronto quando:** todo o `docs/QA.md` passa.

### Fase 10 — Deploy e entrega
- [ ] API no EAS Hosting com variáveis de produção; app apontando para ela.
- [ ] Build `preview` (APK) para Android e/ou TestFlight para iPhone, conforme a Fase 0.
- [ ] Ícone e splash originais (sem marcas de terceiros), nome final, textos de privacidade.
- [ ] `README.md` em pt-BR: rodar, testar, publicar a API, custos e como trocar o modelo de IA.

**Pronto quando:** o usuário instala o app no próprio celular e completa o roteiro da §13.

### Fase 11 — Futuro (opcional, fora desta entrega)
Health Connect/HealthKit (passos e peso — exige *development build*); contas e sincronização na nuvem para usar também no PC; versão web/PWA; registro de exercícios; widgets na tela inicial (Android, suportados no SDK 58) e atalhos de voz; mais idiomas; avaliar a TBCA (USP) após conferir a licença.

---

## 13. Roteiro de aceitação (QA manual — copiar para `docs/QA.md`)
1. Instalar e fazer o onboarding com os dados reais do usuário → conferir IMC, classificação da OMS, faixa saudável e meta diária.
2. Fotografar o almoço → revisar → ajustar 1 item → salvar → ver no Almoço e na pizza.
3. "Descrever": "pão francês com manteiga e café com leite" no café da manhã.
4. Escanear um código de barras de um produto da despensa; ver a lupa da ANVISA, se houver.
5. Fotografar um rótulo de um produto não encontrado.
6. Registrar o peso 3 vezes em dias diferentes (ou usar os dados de exemplo) → ver gráfico, tendência e previsão.
7. Abrir Nutrientes → conferir % das metas e a cobertura.
8. Trocar o preset de macros e o método de energia → metas atualizam.
9. Modo avião → app funciona (menos IA e código de barras novo); mensagem clara ao tentar escanear.
10. Exportar CSV, fazer backup, apagar dados, restaurar.
11. Modo escuro e fonte grande do sistema → tudo legível.

---

## 14. Riscos e decisões em aberto

| Risco | Mitigação |
|---|---|
| A IA erra porções (comum em qualquer app de foto) | revisão pré-preenchida, ajuste rápido, confiança visível, avaliação com fotos reais, prompt versionado |
| Expo Go da loja atrás do SDK | *development build* (recomendação oficial da Expo) ou SDK compatível com a loja |
| Biblioteca incompatível com o SDK | alternativa equivalente + registro em DECISOES (gráficos têm fallback SVG próprio) |
| Custo da API | limite de gastos no console, Haiku como opção, compressão de imagem, limite por aparelho |
| Lacunas da TACO | USDA no casamento; cobertura de dados visível |
| Dados do Open Food Facts incompletos ou errados | mostrar a fonte, permitir editar, conferência de kcal |
| Fórmula de gasto diferente do gasto real | método alternativo + calibração adaptativa (§5.7) |
| Uso por pessoas em risco (transtornos alimentares) | proteções da §10, linguagem cuidadosa, sem metas extremas |

Decisões a confirmar com o usuário: as 5 perguntas da Fase 0; o modelo padrão do scanner depois da avaliação da Fase 6.

---

## 15. Fontes

- OMS — Healthy diet (fact sheet): https://www.who.int/news-room/fact-sheets/detail/healthy-diet
- OMS — atualização das diretrizes de gorduras e carboidratos (2023): https://www.who.int/news/item/17-07-2023-who-updates-guidelines-on-fats-and-carbohydrates
- OMS — classificação do IMC em adultos (Obesity: preventing and managing the global epidemic, TRS 894); circunferência da cintura (consulta de especialistas da OMS, 2008)
- National Academies (2023) — Dietary Reference Intakes for Energy: https://nap.nationalacademies.org/read/26818
- Health Canada — equações de EER: https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/equations-estimate-energy-requirement.html
- Health Canada — DRIs de vitaminas: https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-vitamins-dietary-reference-intakes-tables-2005.html
- Health Canada — DRIs de minerais (elementos): https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-elements.html
- IOM — DRIs de macronutrientes (AMDR, fibra) e de água/eletrólitos; Mifflin MD et al., Am J Clin Nutr 1990 (equação Mifflin-St Jeor)
- NICE (2022) — relação cintura/estatura; SISVAN/Ministério da Saúde — IMC de pessoas idosas
- TACO 4ª ed. — NEPA/UNICAMP (2011): [www.unicamp.br/nepa/taco](https://www.unicamp.br/nepa/taco)
- ANVISA — IN nº 75/2020 (limites da rotulagem frontal) e RDC nº 429/2020: https://www.in.gov.br/en/web/dou/-/instrucao-normativa-in-n-75-de-8-de-outubro-de-2020-282071143
- Open Food Facts — API: https://openfoodfacts.github.io/openfoodfacts-server/api
- USDA FoodData Central — API: https://fdc.nal.usda.gov/api-guide
- Claude API — visão: https://platform.claude.com/docs/en/build-with-claude/vision · saída estruturada: https://platform.claude.com/docs/en/build-with-claude/structured-outputs · modelos: https://platform.claude.com/docs/en/models/overview · esforço: https://platform.claude.com/docs/en/build-with-claude/effort
- Expo — API routes: https://docs.expo.dev/router/web/api-routes/ · EAS Hosting: https://docs.expo.dev/eas/hosting/introduction/ · variáveis no EAS Hosting: https://docs.expo.dev/eas/hosting/environment-variables · SDK 58: https://expo.dev/changelog/sdk-58 · Expo Go × development build: https://docs.expo.dev/develop/development-builds/expo-go-to-dev-build/
- Claude Code — workflows e ultracode: https://code.claude.com/docs/en/workflows · boas práticas: https://code.claude.com/docs/en/best-practices
