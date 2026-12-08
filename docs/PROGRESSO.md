# Progresso

Andamento das fases do PLANO.md (§12). Cada fase: o que foi feito, como testar e pendências.

## Fase 0 — Preparação ✅ (02/12/2026)

**Feito**

- Respostas da Fase 0: Android; nome **ProjeFit** (`com.matheuslarrubialemos.projefit`); e-mail do Open Food Facts fica para depois; repositório GitHub já existente. Ver `docs/DECISOES.md` (D-001 a D-012).
- Projeto criado com `create-expo-app` (template padrão do **SDK 58**: React Native 0.88, React 19.3, TypeScript 6, Expo Router). O Expo Go da Play Store já suporta o SDK 58, então não precisa de _development build_.
- TypeScript `strict` com alias `@/` → `src/`; ESLint (config do Expo) + Prettier, com `any` proibido e `src/core` proibido de importar React/Expo; Jest (`jest-expo`) + Testing Library + `expo-router/testing-library`.
- Scripts: `typecheck`, `lint`, `test`, `check` (os três em sequência), `taco:build` e `eval:scan` (ainda stubs: Fases 2 e 6), `format`.
- GitHub Actions (`.github/workflows/ci.yml`): `npm ci && npm run check` em push/PR, Node 22.
- `.env.example`, `.gitignore` (`.env`, `eval/photos/`, `data/raw/`, `coverage/`), `eas.json` (perfis development/preview/production), `.claude/settings.json` (nega leitura de `.env*`), `CLAUDE.md`, `PLANO.md` na raiz, `docs/` (PROGRESSO, DECISOES, FONTES, QA).
- Navegação: abas **Hoje · Progresso · [Scanner] · Nutrientes · Perfil** com botão central grande que abre o scanner em tela cheia; telas provisórias; tema claro/escuro (contraste AA); textos em `src/i18n/pt-BR.ts`; `<html lang="pt-BR">` na web.

**Como testar**

- `npm run check` → typecheck, lint e 7 testes de navegação passando.
- `npx expo start` e abrir no Expo Go (Android) ou `npx expo start --web` → as 4 abas navegam e o botão da câmera abre o Scanner.
- Conferido na web (capturas em 390×844, claro e escuro): abas, botão central, tela do scanner, sem erros no console.

**Pendências / observações**

- Ícone e splash ainda são os do template (troca na Fase 10).
- O teste no celular depende de rodar `npx expo start` no PC (esta sessão roda na nuvem; ver D-011).
- SDK 58 exige que o `src/app/+html.tsx` customizado renderize `headNodes`/`bodyNodes` (sem isso a web fica sem estilos e sem JavaScript) — já corrigido.

## Fase 1 — Motor nutricional (`src/core`) ✅ (02/12/2026)

**Feito**

- Módulos puros (sem React/Expo, garantido pelo ESLint): `units`, `age`, `bmi` (classes da OMS, faixa saudável, peso-meta mínimo, cintura e RCEst, nota do SISVAN), `energy` (EER 2023 com a faixa 14–18; Mifflin; calibração), `targets` (calorias com piso/teto/regra de 1% e sinalizações, presets de macros, piso de proteína, AMDR/OMS, fibra, limites da OMS, potássio, água), `dri` (tabelas da §5.5 com AI/RDA e UL com escopo e alertas), `nutrients` (catálogo de 39 nutrientes; divisão de energia da pizza), `portion` (escala, totais só com valores conhecidos, cobertura), `weight-trend` (tendência, ritmo, previsão, estatísticas), `safety` (idade, objetivos, peso-meta, alerta de perda rápida), `anvisa` (lupa e NOVA) e `daily-targets` (junta tudo a partir do perfil, do peso e da data).
- Cada tabela no código cita a fonte. Conferência com as fontes oficiais registrada em `docs/FONTES.md`: EER e PAL idênticas; 420 valores de DRI/UL sem divergência; uma divergência de AMDR para 18 anos registrada em D-014.
- 124 testes, incluindo **todos os vetores da §5.8** (casos A–F, pizza, tendência, ANVISA) e as bordas: limites exatos do IMC, aniversário mudando a faixa de DRI e a equação de EER, teto de déficit, regra de 1%, pisos, macros a ±1% da meta, recálculo após nova pesagem.
- Cobertura em `src/core`: **100%** (linhas, ramos, funções); o `npm test` exige ≥ 95%.

**Como testar**

- `npm run check` → typecheck, lint e testes com a tabela de cobertura de `src/core`.
- Os números aparecem nas telas a partir da Fase 3 (onboarding e perfil).

**Pendências / observações**

- Revisão independente (`/code-review`): 10 achados, 9 corrigidos (alerta de perda rápida pelo peso real, bases velhas nas variações de 7/30 dias, cobertura com energia desconhecida, peso-meta atingido, `roundTo` com números minúsculos, piso de proteína em divisões extremas, mínimo do peso-meta, faixa 24,9–25, textos no `i18n`) e 1 virou pergunta ao usuário (água aos 18 anos, D-015).
- Perguntas ao usuário: D-014 (AMDR oficial de 4–18 anos nos avisos do personalizado para quem tem 18 anos?) e D-015 (meta de água 2.600/1.800 mL aos 18 anos?).
- Calibração adaptativa do gasto (§5.7) fica para a Fase 9, como no plano.

## Fase 2 — Dados locais ✅ (02/12/2026)

**Feito**

- **Banco local** (expo-sqlite + Drizzle): schema da §4 (`profile`, `weight_entries`, `foods`, `log_entries`, `scans`, `water_entries`, `settings`), migration gerada pelo drizzle-kit e embutida no app, repositórios por domínio, inicialização única (abrir → migrar → carregar a TACO) com tela de "Preparando…".
- **TACO oficial embutida**: `npm run taco:build` baixa a planilha do NEPA/UNICAMP e gera `src/data/taco.json` (597 alimentos, 15 grupos); carga no primeiro uso, numa transação, preservando favoritos/recentes quando os dados mudam.
- **Conferência com o PDF oficial**: os **597 alimentos** (não só 20), 20.680 valores iguais ao PDF, sem divergências após 3 correções documentadas — `scripts/verify-taco.ts` e docs/FONTES.md (com a tabela dos 20 sorteados).
- **Busca local (§6.6)** em `src/core/search.ts` (pura): normalização, pontuação 0,7/0,3, bônus/penalidade de preparo, desempate por favoritos e recentes; busca enquanto digita.
- **Refeição pelo horário** (§7.7) em `src/core/meals.ts`.
- **Menu de desenvolvimento** (só em `__DEV__`, no Perfil): gerar/apagar 60 dias de exemplo e testar a busca.
- Testes: 168 no total (repositórios, carga da TACO com rollback, parser da TACO, dados de exemplo, busca na TACO real, provider do banco com "Tentar de novo", navegação com o banco); `src/core` com **100%** de cobertura.
- Revisão independente (`/code-review`): 10 achados, todos corrigidos (substituição completa em `upsertFood`/`saveProfile`, dados de exemplo numa transação só e com horário local, validação do download da TACO, correção de digitação restrita, remoção de itens que saem da TACO, texto do menu no i18n, plurais do português na busca, edição de pesagem sem mudanças, "Tentar de novo" e fechamento da conexão quando o banco falha ao abrir).

**Como testar**

- `npm run check`.
- `npx expo start` (ou `--web`) → aba **Perfil** → "Desenvolvimento": a contagem mostra 597 alimentos; digite "arroz cozido" na busca; toque em "Gerar 60 dias de exemplo"; feche e abra o app (ou recarregue a página) — os dados continuam lá.
- Conferido na web com Playwright: TACO carregada, busca ("Arroz, integral/tipo 1/tipo 2, cozido"), 42 pesagens e 693 itens gerados e **mantidos após recarregar a página**, sem erros no console.

**Pendências / observações**

- Para reconferir a TACO: baixar o PDF para `data/raw/` e rodar `npx tsx scripts/verify-taco.ts` (precisa do `pdftotext`).
- `data/raw/` fica fora do git (arquivos baixados); o `src/data/taco.json` gerado vai no git.

## Fase 3 — Onboarding, perfil, IMC e metas ✅ (02/12/2026)

**Feito**

- **Onboarding (§8.2)**, 7 telas:
  - boas-vindas;
  - dados: sexo, nascimento DD/MM/AAAA, altura, peso;
  - gestação/lactação, só para mulheres;
  - atividade;
  - objetivo: peso-meta e ritmo pela regra de 1%;
  - resumo;
  - consentimento (LGPD).
  - Validação com zod e bloqueios da §5: menor de 18 anos; "emagrecer" indisponível com IMC < 18,5 ou gestação; peso-meta com IMC ≥ 18,5 e menor que o peso atual.
  - Nada é gravado antes do consentimento. Ao concluir, perfil e primeira pesagem são gravados numa transação.
- **Resumo e Perfil:**
  - Card de IMC da OMS: escala de 8 classes com marcador, faixa saudável e distância até ela, banner "acima do peso" e notas (músculo; 60+ pelo SISVAN).
  - Meta de kcal com as proteções explicadas e "ver a fórmula" (EER 2023 ou Mifflin, com os números do usuário).
  - Rosca de macros com legenda (gramas e %), fibra, limites da OMS e principais micros da faixa de DRI.
- **Perfil:**
  - Dados com edição (react-hook-form + zod, mesmas regras do onboarding).
  - Escolha do método de energia (EER 2023 ou Mifflin) e da divisão de macros (3 presets + personalizado, soma 100%).
  - Metas recalculadas na hora (§5.0) e na virada do dia.
- **Base técnica:**
  - Rotas protegidas: sem perfil, onboarding; com perfil, abas.
  - Telas reativas ao banco (`mutate` / `useDbQuery`).
  - Componentes Button, TextField (foco visível), ChoiceCard (rádio acessível), Card, Banner, ProgressSteps e Screen.
  - Gráficos MacroDonut e BmiScale em SVG próprio, com cores validadas para contraste e daltonismo (D-041 a D-043).
- **Testes:** 228 (26 suítes), `src/core` com **100%**.
  - Casos **A e B da §5.8 digitados na interface**, com os números exatos: IMC 27,8 / 28,7; faixas 59,9–80,7 / 50,4–67,8 kg; 9,3 / 10,2 kg acima; metas 2.550 / 1.580 kcal; macros 159·287·85 / 99·178·53 g; fibra, limites e sódio.
  - **C**: equação 14–18, meta 1.900, "já está na faixa". **D**: 17 anos bloqueado. **E**: IMC 17,5 sem "emagrecer". **F**: meta 58 kg bloqueada, mínimo 60,0 kg.
  - Também cobertos: edição do perfil, Perfil sem pesagem, virada do dia, troca de sexo, ritmo pela regra de 1%, numeração das etapas e escala de IMC.
- **Conferido na web** (Playwright; 390, 360 e 320 dp; claro e escuro), sem erros no console:
  - fluxo completo do caso A (IMC 27,8, 2.550 kcal) até as abas;
  - Perfil inteiro e edição (90 → 88 kg mudou o IMC para 27,2);
  - foco dos campos;
  - IMCs extremos (14,8 e 46,3).
  - Corrigidos nessa conferência: erro de `transform-origin` da rosca na web, nomes da escala de IMC sobrepostos, contorno do navegador dentro dos campos, aviso de `initialRouteName` obsoleto e numeração das etapas para homens ("de 6").
- **Revisão independente** (`/code-review`): 9 achados, todos corrigidos.
  - A edição arredondava altura/peso/meta e podia criar pesagem.
  - As metas não mudavam na virada do dia.
  - A pergunta de gestação vinha respondida depois de trocar o sexo.
  - O Perfil ficava vazio sem pesagem.
  - A edição travava com o peso-meta já atingido.
  - O menu de desenvolvimento não atualizava os cards.
  - O ritmo era trocado sem aparecer.
  - A regra da equação de EER e o limite de 30 kg estavam repetidos na interface.
  - Um teste de navegação ficava sem `finally`.
- **Texto do consentimento** conferido com a documentação atual da Anthropic: a §10 do plano estava desatualizada. Texto corrigido e divergência registrada (D-049; docs/FONTES.md).

**Como testar**

- `npm run check`.
- Rodar o app:

  ```bash
  npx expo start
  ```

  Abra no Expo Go (Android) ou use `--web`. Sem perfil, o app abre em "Boas-vindas".

- Digite o caso A:
  - Homem, 01/01/1996, 180 cm, 90 kg, Pouco ativo, Emagrecer, meta 80 kg, 0,5 kg/sem.
  - O resumo deve mostrar: IMC 27,8 (Sobrepeso), faixa 59,9–80,7 kg, 9,3 kg acima, meta 2.550 kcal, P 159 g · C 287 g · G 85 g.
  - Aceite o consentimento: o app vai para as abas.
- No **Perfil**, toque em "Editar dados" e mude o peso: o IMC e as metas mudam na hora. Teste também "Ver a fórmula" e os presets de macros.
- Para refazer o onboarding, apague os dados do app (Android: Configurações → Apps → Expo Go → Limpar dados; web: limpar os dados do site).

**Pendências / observações**

- O consentimento promete "exportar ou apagar todos os seus dados… no Perfil". Esses recursos estão na **Fase 9** (§8.8), antes da entrega.
- Fase 6: o servidor deve aceitar só `claude-sonnet-5-5` e `claude-haiku-5-5` em `SCAN_MODEL`, por causa da retenção (D-049). Reconferir a documentação de privacidade da Anthropic.
- Perguntas ao usuário continuam abertas: D-014 (AMDR aos 18 anos) e D-015 (água aos 18 anos).
- Largura-alvo mínima: 360 dp (D-042).

## Fase 4 — Diário (Hoje) com refeições e pizza ✅ (02/12/2026)

**Feito**

- **Hoje (§8.3):**
  - Seletor de data ◀ Hoje ▶ com calendário. "Hoje" vira à meia-noite.
  - **Anel de calorias** (consumido × meta, "Restam X" ou "X acima da meta" com ícone de atenção).
  - **Pizza** com [Macros | Refeições | Alimentos]:
    - Macros pela energia de cada um, com legenda "Proteína 46/159 g (36%)".
    - kcal por refeição; refeições vazias somem.
    - 5 alimentos com mais kcal, ou os 4 maiores + "Outros".
  - Refeições Café da manhã · Almoço · Jantar · Lanches, com subtotal e itens (nome, porção, kcal, mini P/C/G). "Lanches" pode ser desligado no Perfil.
  - **Água** (+250 / +500 mL, desfazer).
  - **Destaques** de fibra, sódio e açúcar adicionado (status pelo limite da OMS, ícone + texto, "dados parciais" quando falta dado).
- **Adicionar:**
  - Busca com atraso enquanto digita, abas Todos · Recentes · Favoritos, selo da fonte e kcal/100 g.
  - Detalhe do alimento: porção (porções da fonte ou g/mL), tabela da porção com % da meta ("do limite" para sódio etc.), lupa da ANVISA/NOVA quando houver, favorito, "Adicionar ao almoço".
  - **Adição rápida** (kcal + macros opcionais) e **copiar de ontem**.
  - Foto e código de barras já levam ao scanner (Fases 6–7).
- **Editar e excluir:** tocar no item edita (quantidade, refeição; kcal/macros na adição rápida). Deslizar mostra Editar/Excluir. Leitores de tela têm as mesmas ações. Excluir mostra "Desfazer".
- **Core** (puro, 100%):
  - `diary.ts`: resumo do dia, pizza com "Outros", calorias × meta, adição rápida, reescala, estado diante da meta.
  - `goals.ts`: meta diária de cada nutriente. Para o sódio vale o limite da OMS (2.000 mg), não a AI de 1.500 mg.
- **Cores novas** validadas (refeições, alimentos, status) nos dois modos (D-058).
- **Testes:** 277 (34 suítes), `src/core` com **100%**.
  - **Pronto da fase, automatizado:**
    - Pela interface, pão francês 50 g no café, arroz tipo 1 cozido 150 g no almoço e peito de frango grelhado 120 g no jantar.
    - Resultado: 532,8 kcal, restam 2.017, P 46 · C 71 · G 5 g; pizza 36% / 56% / 8%; refeições 28/36/36%.
    - Tudo igual ao cálculo manual, escrito no teste.
  - Também cobertos: o mesmo cálculo no core, editar, excluir/desfazer, copiar de ontem, adição rápida, água, trocar de dia e todas as escritas no banco.
- **Conferido na web** (390 × 844, claro e escuro): o mesmo fluxo pela tela mostra os mesmos números, sem erros no console (corrigido no caminho: botão dentro de botão no calendário).
- **Revisão independente** (`/code-review`): 9 achados, todos corrigidos.
  - Toque duplo em "Desfazer" reinseria o mesmo item.
  - Toque duplo em Copiar/Adicionar/Salvar gravava em dobro.
  - A ordem das cópias podia mudar.
  - "5.000" nas mensagens era lido como 5.
  - O rótulo de cobertura falava em "calorias" quando não era o caso.
  - Itens copiados não iam para "Recentes".
  - O arredondamento da porção era diferente no chip.
  - Os fatores 4/9/7 estavam fixos no texto.
  - O mês do calendário era escrito fora do i18n.
- **Offline:** tudo é local (SQLite + TACO embutida). Nada do diário usa rede.

**Como testar**

- `npm run check`.
- `npx expo start` (Expo Go no Android) ou `--web`, já com perfil:
  - Em **Hoje**, toque em "Adicionar" no café da manhã → Buscar → "pão francês" → 50 g → "Adicionar ao café da manhã".
  - Faça o mesmo com arroz tipo 1 cozido 150 g no almoço e peito de frango grelhado 120 g no jantar.
  - Confira: 533 consumidas, "Restam 2.017 kcal", pizza 36/56/8%. Troque as abas da pizza.
  - Deslize um item para a esquerda (Editar/Excluir) e toque em "Desfazer".
  - Teste água, "Copiar de ontem" (◀ para ontem, registre algo, volte) e a adição rápida.

**Pendências / observações**

- Nomes e horários das refeições, "Meus alimentos"/"Criar alimento", "copiar refeição" e "Marcar dia como completo" ficam para a Fase 9 (D-068). "Descrever (IA)", foto e código de barras ficam para as Fases 6–7.
- A meta de calorias de dias passados usa as metas atuais. O plano não pede histórico de metas.
- O primeiro CI da fase (`7fa875a`) falhou: dois testes de fluxo pela interface passaram de 5 s no runner do GitHub. Corrigido em `fad7ab2`, com limite de 30 s para todos os testes em `jest.config.js`. CI verde.

## Fase 5 — Peso e Progresso ✅ (02/12/2026)

**Feito**

- **Progresso (§8.6):**
  - **Gráfico de peso** com períodos 1M · 3M · 6M · 1A · Tudo: pontos das pesagens, linha da tendência, meta tracejada e faixa saudável sombreada. Tocar ou arrastar mostra o dia ("Hoje: 88,0 kg (tendência 89,7 kg)").
  - **Cards:** atual, tendência, perdido, ritmo/semana, variação em 7 e 30 dias, previsão da meta e caminho até a meta.
  - **Card de IMC** com a escala da OMS e **alerta de perda rápida** (§10).
  - **Calorias por dia × meta** (7/30 dias) com aderência ("6 de 7 dias registrados").
  - **Pizza da média semanal** de macros e **histórico de pesagens** editável, 10 por vez.
- **Pesagem:** registrar, editar e excluir (com "Desfazer"); data pelo calendário (até hoje), cintura e observação opcionais.
- **Lembrete semanal de pesagem** (notificação local, `expo-notifications`) no Perfil:
  - dia da semana e horário escolhidos;
  - permissão pedida ao ligar, com canal no Android;
  - tocar na notificação abre "Registrar peso", também com o app fechado;
  - o lembrete salvo é reagendado ao abrir o app;
  - na web aparece desativado, com explicação.
- **Core:** `progress.ts` (calorias por dia, aderência, média dos dias registrados, média semanal de macros, recorte do período). A tendência é calculada sobre todo o histórico e só depois recortada.
- **Gráficos** em SVG próprio (linha e barras), com seleção por toque e fonte do sistema nos eixos (D-072, D-073).
- **Testes:** 301 (40 suítes), `src/core` com **100%**.
  - **Pronto da fase, pela interface:**
    - Pesagens de 90, 89 e 88 kg em dias seguidos mostram **tendência 89,7 kg**, igual à conta à mão da §5.6: 90 → 89,9 → 89,71.
    - Com 60 dias de exemplo, a tendência e a **previsão** na tela são iguais às do motor (`weightStats`/`goalForecast`).
  - Também cobertos: registrar/editar/excluir, períodos, histórico, aderência 7/30 e o lembrete (agendamento semanal, sem permissão, ligar/desligar rápido, toque com o app fechado).
- **Conferido na web com 60 dias de exemplo** (claro e escuro), sem erros no console:
  - trocar o período leva ~80–100 ms, contando dois quadros de tela;
  - arrastar sobre o gráfico leva ~19 ms por movimento;
  - gráfico com uma só pesagem também conferido.
- **Revisão independente** (`/code-review`): 10 achados, todos corrigidos.
  - A seleção das barras se perdia ao trocar 7/30.
  - O toque na notificação com o app fechado se perdia.
  - Mudanças rápidas no lembrete deixavam um agendamento velho para trás.
  - Períodos curtos geravam datas repetidas ou futuras no eixo.
  - Erros do lembrete eram mostrados como "sem permissão".
  - O lembrete não era reagendado ao abrir o app.
  - "Mostrar mais" trazia 20 itens em vez de 10.
  - A média de kcal era calculada na tela, fora do core.
  - Havia um texto fora do i18n.
  - Data inválida aparecia como "futura".

**Como testar**

- `npm run check`.
- Rodar o app:

  ```bash
  npx expo start
  ```

  No Perfil → "Desenvolvimento" → "Gerar 60 dias de exemplo"; depois a aba **Progresso**.
  - Troque os períodos e arraste o dedo sobre o gráfico.
  - Toque em "Registrar peso".
  - Toque numa pesagem do histórico para editar ou excluir (e "Desfazer").
  - Troque 7/30 dias nas calorias.

- **Lembrete (só no celular):** Perfil → "Lembretes" → ligar, escolher o dia e o horário. Para testar sem esperar a semana, escolha o dia de hoje e um horário próximo.

**Pendências / observações**

- O lembrete foi testado com o módulo simulado e na web (desativado). Falta conferir a notificação num Android de verdade (Expo Go).
- Lembretes de refeições ficam para a Fase 9 (§8.8).

## Fase 6 — Scanner com IA (foto e texto) 🟡 código pronto, falta a chave da Anthropic (03/12/2026)

**Feito**

- **Servidor (`/api/analyze`, §7.2–7.6, §7.10):**
  - Claude Sonnet 5.5 com troca automática para o Haiku 5.5; Haiku 5.5 no modo texto.
  - Saída validada com zod e faixas do §7.4: itens fora delas são descartados com aviso.
  - Casamento com TACO → USDA → estimativa da IA, com até 3 alternativas e `per100` (D-085).
  - Segurança: `APP_TOKEN` obrigatório (falha fechado), limites por aparelho e por IP, tamanho e assinatura da imagem conferidos, log só com metadados, chave só no servidor (D-082).
  - Tokens e custo por análise (D-086).
- **App:**
  - Câmera com obturador, galeria e permissão negada (leva às configurações).
  - Preparo da imagem: lado maior 1280 px, JPEG 0,7 (0,5 acima de 600 KB), sem EXIF (D-091).
  - Tela de análise com tempo e "Tentar de novo"; **Revisar** (§7.7) com trocar o alimento, ajustar gramas, remover, "Adicionar item" pela busca, totais e refeição pelo horário.
  - **Descrever** (modo texto, até 500 caracteres).
  - **Modo automático** (Perfil → Scanner) com aviso de 6 s: "Desfazer" e "Revisar".
  - Cada análise fica em `scans` (status, tokens, custo, latência).
- **`npm run eval:scan`** (§7.11): fotos em `eval/photos/` e gabarito em `eval/expected.csv` (fora do git). Prepara as fotos como o app, roda Sonnet × Haiku pelo mesmo código do servidor e gera o resumo em Markdown (erro médio de kcal, viés, itens reconhecidos, latência mediana/p90, % abaixo de 10 s, custo). Guia em `eval/README.md`.
- **Testes:** 402 (51 suítes), `src/core` com **100%**.
  - Servidor com respostas simuladas (fixtures): schema, faixas, casamento, nutrientes, sem comida, todos os itens descartados, tempo esgotado, erros da API, limites (inclusive `x-forwarded-for` forjado), token, tamanho e tipo da imagem.
  - Telas (12 cenários): foto → revisão → salvar no diário; trocar/remover; adicionar pela busca; sem comida; erro 504 e "Tentar de novo"; modo automático com Desfazer e Revisar; galeria; sem permissão; Descrever; "Editar descrição".
  - `eval:scan`: leitura do gabarito, notas, resumo e preparo da foto com `sharp`.
- **Conferido na web** (360 dp, claro e escuro), com a resposta da IA **simulada** (interceptada no navegador): revisão, troca de alimento, totais (680 kcal = soma dos itens), aviso "5 itens salvos em Lanches.", Descrever e "sem comida". Sem a chave, o servidor real responde 502 "A análise por IA ainda não está configurada no servidor.", como esperado. Ajustes vistos: campo de quantidade vazando da linha e "Código de barras" cortado (D-090).
- **Revisão independente** (`/code-review`): 10 achados; 9 corrigidos, 1 mantido por decisão.
  - Salvar de novo sobrescrevia um alimento USDA/IA já gravado.
  - Com todos os itens descartados, a resposta dizia "é comida" com lista vazia.
  - Análises que perdiam a vez (outra foto tirada antes) não eram registradas em `scans`.
  - A câmera podia disparar antes de estar pronta ao voltar para ela.
  - Erro ao abrir a galeria não era tratado.
  - O app desistia antes do pior caso do servidor (agora 60 s).
  - O limite por IP confiava em `x-forwarded-for` (forjável).
  - O `eval:scan` calculava kcal fora de `src/core`; nomes de variáveis em português.
  - Mantido: sair da revisão durante a análise cancela o salvamento automático (D-089).

**Como testar**

- `npm run check`.
- Com a chave (no `.env` da raiz, nunca no git):

  ```bash
  npx expo start
  ```

  Variáveis no servidor: `ANTHROPIC_API_KEY`, `APP_TOKEN` (o mesmo em `EXPO_PUBLIC_APP_TOKEN`) e, opcional, `USDA_API_KEY`. Modelo do scanner: `SCAN_MODEL` (`claude-sonnet-5-5` ou `claude-haiku-5-5`).
  - Diário → "Escanear" → foto de um prato → Revisar → Salvar.
  - Aba "Descrever": "arroz, feijão, um bife e salada".

- Avaliação: coloque ≥ 10 fotos em `eval/photos/`, preencha `eval/expected.csv` (modelo em `eval/expected.example.csv`) e rode:

  ```bash
  npm run eval:scan
  ```

**Pendências / observações**

- **Bloqueado pela chave da Anthropic** (`ANTHROPIC_API_KEY`), que ainda não foi configurada. Nenhuma chamada real foi feita; todo teste com a IA até aqui usa respostas simuladas.
  - Falta: `eval:scan` com ≥ 10 fotos do usuário (Sonnet × Haiku), com os resultados nesta seção.
  - Falta o "pronto da fase" no celular: prato feito → ≥ 3 itens com gramas plausíveis, salvar e ver no diário e na pizza, latência típica < 10 s.
  - Depois da avaliação, confirmar com o usuário o modelo padrão do scanner (PLANO, "Decisões a confirmar").
- As abas "Código de barras" e "Rótulo" passaram a funcionar na Fase 7.

## Fase 7 — Código de barras e rótulo 🟡 código pronto, falta o teste no celular e a chave da Anthropic (03/12/2026)

**Feito**

- **Código de barras (§7.8):**
  - Leitura pela câmera de EAN-13, EAN-8, UPC-A e UPC-E, com o dígito verificador conferido. O UPC-E é expandido e o GTIN-14 de caixa vira o EAN-13 (D-093).
  - Leitura repetida não reabre o produto: o mesmo código só conta depois de 2 s fora do quadro. Leitura aceita vibra.
  - "Digitar o código" quando a câmera não lê, ou sem permissão.
  - Busca primeiro no aparelho (cache) e depois no **Open Food Facts**, direto do celular, com prazo de 10 s. O produto encontrado fica salvo e abre sem internet.
  - Sem internet, tempo esgotado ou OFF fora do ar: mensagem e "Tentar de novo". "Cancelar" durante a busca.
- **Open Food Facts → alimento (§6.3, §6.7):**
  - Unidades convertidas para o catálogo (sódio, vitaminas, minerais), kJ → kcal e sal → sódio quando falta o valor direto. Base 100 g ou 100 mL.
  - Porções (a declarada e a embalagem inteira).
  - **Selos da lupa** calculados pelo app (IN 75/2020) e **NOVA 4**, com a recomendação do Guia Alimentar.
  - Foto do produto e atribuição "Dados: Open Food Facts (ODbL)" (D-094).
  - Produto sem calorias → "Fotografar o rótulo" ou "Preencher à mão". Se o OFF só tiver os valores do **preparado** (ex.: achocolatado com leite), dá para usá-los, com a base do preparo (100 mL; D-095).
- **Rótulo pela IA (§7.5, §7.9):**
  - O modo `label` do `/api/analyze` agora funciona: prompt próprio, só a coluna por 100 g/100 mL, "ilegível" quando não dá para ler. Mesmos limites e segurança do modo foto (D-097).
  - Tela do rótulo: foto (câmera ou galeria) → leitura → **formulário preenchido para conferir** → salvar como alimento `label:<uuid>`, com o código de barras quando veio de "não encontrado".
  - Erro: "Tentar de novo". Ilegível: "Tirar outra foto" ou "Preencher à mão".
- **Formulário do alimento** (rótulo, cadastro à mão e "Corrigir dados" de produtos do OFF, de rótulo e criados à mão):
  - As linhas da tabela brasileira (RDC 429/2020), base, porção e faixas vindas de `src/core/ranges.ts` (D-098).
  - **Aviso ao vivo** quando as kcal não batem com 4P + 4C + 9G (±20% ou 10 kcal; D-096), também no detalhe do alimento.
- **Navegação:** produto, cadastro e correção abertos pelo scanner são modais. "Código de barras" na tela "Adicionar" abre o scanner já nessa aba (D-099).
- **Testes:** 481 (58 suítes), `src/core` com **100%**.
  - Normalização do OFF conferida com **9 respostas reais** salvas em `src/core/__tests__/fixtures/off`, entre elas: leite integral (por 100 mL); refrigerante cadastrado "por 100 g" com embalagem de 2 L (vira 100 mL); leite condensado ("alto em açúcar adicionado"); achocolatado (só preparado, por 100 mL); "não encontrado".
  - GTIN: verificador, as quatro regras de expansão do UPC-E, UPC-A, GTIN-14 e o tipo informado pela câmera.
  - Servidor: modo `label` com a leitura **simulada** de um rótulo de leite condensado (fixture): calorias que batem e que não batem, ilegível, sem chave, imagem inválida e erros do modelo.
  - Telas (12 cenários): encontrado e leitura repetida; voltar sem reabrir; cache sem internet; preparado; sem internet e "Tentar de novo"; cancelar com a rede travada; correção sem macros; digitar; não encontrado → à mão → corrigir com aviso de kcal; atalho de "Adicionar"; rótulo → formulário → salvar → o código passa a abrir o alimento; ilegível; sem chave e "Tentar de novo".
- **Conferido na web** (360 dp, claro e escuro), com o OFF interceptado pelos **JSONs reais** das fixtures e a leitura do rótulo **simulada**:
  - fluxo inteiro, do código digitado até "Adicionar ao diário";
  - rótulo salvo e reaberto pelo código **sem consultar o OFF** (cache);
  - preparado salvo por 100 mL;
  - sem internet e "Tentar de novo".

  O console só teve os erros esperados (404 do "não encontrado", 401 do servidor e falta de internet). O servidor real respondeu 401 "O servidor não reconheceu o app", porque o servidor de desenvolvimento daqui não tem `APP_TOKEN` e falha fechado (D-082). Ajustes vistos: botões com texto longo quebravam a linha alinhados à esquerda; o achocolatado preparado era gravado por 100 g em vez de 100 mL.

- **Revisão independente** (`/code-review`): 10 achados; 9 corrigidos, 1 mantido por decisão.
  - Nomes longos do OFF impediam salvar a correção.
  - Porções antigas ficavam na unidade errada depois de trocar g ↔ mL.
  - Corrigir um produto do OFF exigia macros que ele nunca teve.
  - O cabeçalho User-Agent podia quebrar a consulta ao OFF na web.
  - O detalhe do alimento mantinha a porção antiga depois de corrigir.
  - Favoritar mudava qual alimento um código abria.
  - O aviso de "buscando" impedia fechar o scanner (agora há "Cancelar").
  - Faixas de nutrientes definidas fora de `src/core`.
  - Avisos do servidor sobre o rótulo eram guardados e nunca mostrados (agora a conta é refeita ao vivo no formulário).
  - Mantido: UPC-E digitado à mão pode ser lido como EAN-8 (D-093).

**Como testar**

- `npm run check`.
- Rodar o app (com a chave no `.env` para o rótulo; o código de barras não precisa dela):

  ```bash
  npx expo start
  ```

  - Diário → "Escanear" → aba "Código de barras" → aponte para um produto da casa. Confira os valores por 100 g com a embalagem.
  - "Digitar": `7891000412855` (achocolatado, só valores do preparado) ou `7890000000000` (não encontrado → "Fotografar o rótulo").
  - Aba "Rótulo": foto da tabela nutricional → conferir → salvar.

**Pendências / observações**

- **Pronto da fase, no celular** (ver `docs/JUNTOS.md`):
  - um produto brasileiro da casa com os valores por 100 g iguais aos da embalagem;
  - a foto de um rótulo gerando um alimento com os mesmos valores impressos. Depende da chave da Anthropic (Fase 6).

  Até aqui, o OFF foi testado com respostas reais gravadas e a leitura do rótulo com uma resposta simulada.

- O leitor de código na web baixa o WASM do zxing de uma CDN que esta sessão não alcança. Na conferência ele foi servido do `node_modules`. No Android o leitor é nativo.
- Sem o e-mail de contato (D-003), o app se identifica ao OFF só como `ProjeFit/<versão>`.
- "Meus alimentos" e "Criar alimento" fora do scanner ficam para a Fase 9 (reaproveitando o mesmo formulário).

## Fase 8 — Nutrientes e relatórios ✅ (03/12/2026)

**Feito**

- **Relatório em `src/core/nutrient-report.ts`** (100% de cobertura): para o dia ou a semana, cada nutriente do catálogo com o valor (média por dia com registro na semana), a meta ou o limite e de onde vem (plano, OMS, RDA ou AI), o UL com o escopo, a %, o estado e a cobertura. Também "quem mais contribuiu" e os alimentos sem o dado.
- **Aba Nutrientes (§8.7):**
  - **Dia ou semana.** Na semana, os 7 dias até a data escolhida, com quantos dias entraram na média. As setas andam 7 dias e param em hoje (D-101).
  - **Rosca comparativa:** o anel de fora mostra o consumido e o de dentro, a meta. Legenda "Proteína 15/159 g · 18% (meta 25%)" (D-107).
  - **Tabela por grupo** (energia e macros, gorduras, minerais, vitaminas, outros). Cada linha tem "consumido de meta", a barra de % com marcador em 100%, o estado com ícone e texto, a % e "dados parciais (X%)" quando falta dado (D-100, D-104, D-108).
  - **Alerta no topo** quando algo passa do limite superior (UL), respeitando o escopo: o da vitamina A é comparado com o retinol; os da vitamina E, niacina, folato e magnésio não alertam (D-102).
  - **Avisos:** cobertura de dados; sem metas antes da primeira pesagem; dia ou semana vazios, com atalho para o diário; o aviso de que o app não substitui nutricionista ou médico.
- **Detalhe por nutriente** (toque na linha):
  - o valor no período, a barra e o estado;
  - as referências: meta e fonte, UL e escopo, sal equivalente, AI e CDRR do sódio, OMS para potássio e fibra, notas da niacina e dos açúcares (D-103);
  - a cobertura e "quem mais contribuiu", com quantidade e fatia;
  - os alimentos sem o dado, à parte (D-105).
- **Pronto da fase, conferido nos testes:** um dia com alimentos da TACO (arroz 150 g, feijão 100 g, ovo 50 g), com as contas à mão no cabeçalho do teste.
  - **Somas iguais:** 341 kcal, ferro 2,2 mg, cálcio 57,5 mg, potássio 347 mg, sódio 76,5 mg, retinol 16 µg, colesterol 198,5 mg.
  - **Vitamina D:** "Sem dados" (a TACO não traz).
  - **Vitamina C:** "dados parciais (22%)" (só o feijão traz: 76 de 341 kcal).
  - **Fígado grelhado:** alerta de UL para retinol (14.574 µg) e cobre (12,58 mg). A vitamina A (RAE) e a niacina não alertam.
- **Testes:** 515 (60 suítes), `src/core` com **100%**. Núcleo com 19 casos do relatório. Telas com 14 cenários:
  - dia montado à mão;
  - quem contribuiu;
  - sem dados e parciais;
  - referências do sódio;
  - UL com escopo;
  - semana com média e alerta;
  - setas da semana;
  - estados vazios;
  - sem metas;
  - quantidades pequenas.
- **Conferido na web** (360 dp, claro e escuro), lançando os alimentos pelo diário de verdade:
  - dia;
  - as cinco seções;
  - detalhes de ferro, vitamina C, sódio e retinol;
  - alerta de UL com o fígado;
  - semana e semana vazia.

  Ajustes vistos: um título no cartão de referências e "<1%" no lugar de "0%" para quem contribuiu pouco.

- **Revisão independente** (`/code-review`): 8 achados; 7 corrigidos, 1 mantido por decisão.
  - Na semana, ▶ não voltava à semana de hoje depois de escolher um dia no calendário.
  - Quantidade pequena aparecia como "0 mg".
  - O cartão de referências podia aparecer vazio.
  - O aviso de cobertura sumia sem metas.
  - Um alimento podia aparecer entre quem contribuiu e entre os sem dado.
  - O leitor de tela dizia "Diário de …" no seletor de data.
  - O aviso médico tinha sumido da aba.
  - Mantido: semanas antigas usam as metas do plano atual, como o diário (D-106).

**Como testar**

- `npm run check`.
- Rodar o app:

  ```bash
  npx expo start
  ```

  - Lance arroz, feijão e ovo no diário e abra a aba **Nutrientes**. Toque em "Ferro" para ver quem mais contribuiu.
  - Lance 100 g de "fígado grelhado" e veja o alerta de UL.
  - Troque para **Semana** e ande com as setas.
  - Também dá para gerar 60 dias de exemplo (Perfil → "Desenvolvimento").

**Pendências / observações**

- Conferir a tela num Android de verdade (Expo Go) junto com os outros testes no celular (`docs/JUNTOS.md`).
- O app não guarda o histórico das metas: uma semana antiga é comparada com o plano de hoje (D-106).

## Fase 9 — Recursos profissionais e acabamento ✅ (08/12/2026)

**Feito**

- **Calibração do gasto (§5.7)** em `src/core/adaptive-tdee.ts`, com 100% de cobertura.
  - Cartão em Progresso: mostra o que falta, a sugestão e a conta. Dá para aceitar e voltar à fórmula (D-109).
  - "Marcar dia como completo" no fim do Hoje (D-110).
- **Receitas, refeições salvas e copiar refeição** (D-111, D-112).
  - Na busca: aba "Meus", "Criar alimento" e "Criar receita".
  - Editor de receita com valores por 100 g do rendimento.
  - "Salvar refeição" e "Refeições salvas", além de "Copiar refeição" de outro dia.
- **Dados (Perfil):**
  - exportar o diário e as pesagens em CSV (D-113);
  - backup e restauração em JSON, com validação completa (D-114);
  - apagar todos os dados, com confirmação.
- **Lembretes de refeição** por refeição. Tocar abre "Adicionar" na refeição (D-115).
- **Fila de fotos:** "Analisar depois" quando a análise falha, com aviso no Hoje e a tela "Fotos para analisar" (D-116).
- **Fontes e metodologia:** as contas com os números da pessoa e as referências (D-118).
- **Sobre e privacidade.**
- **Tema claro/escuro/sistema** (D-117).
- **Toque háptico** ao salvar.

**Verificação**

- `npm run check`: typecheck e lint limpos, 70 suítes e 566 testes, `src/core` com 100%.
- **Conferência na web**, tema claro e escuro, sem erros no console. Ajustes vistos:
  - nome do ingrediente espremido no editor de receita;
  - abas da busca quebrando palavra;
  - aviso que não aparecia no Perfil.
- **Revisão independente** (`/code-review`): 9 achados, todos corrigidos.
  - Id repetido ao adicionar refeição salva ou receita.
  - Foto saindo da fila antes da análise dar certo.
  - Backup inválido podendo travar o app.
  - Restaurar apagando a fila.
  - Lembretes agendados pela metade.
  - Fórmula no CSV.
  - Data inválida no backup.
  - Números fixos nos textos.
  - Tema piscando ao abrir.

**Como testar**

- `npm run check`.
- `npx expo start`, depois:
  - **Perfil:**
    - exporte o CSV e o backup;
    - apague tudo e restaure o backup;
    - troque o tema;
    - abra "Fontes e metodologia".
  - **Buscar → "Criar receita":** adicione dois ingredientes e informe o rendimento.
  - **Hoje:** salve uma refeição e adicione-a em outro dia.

**Pendências / observações**

- **No celular** (`docs/JUNTOS.md`):
  - lembretes de refeição;
  - compartilhar e escolher arquivo;
  - fila de fotos sem internet.
- A calibração precisa de 3 a 4 semanas de uso real para sugerir algo.
