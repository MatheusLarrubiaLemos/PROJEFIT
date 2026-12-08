# Decisões do projeto

Registro das decisões tomadas durante a execução do PLANO.md (regra §1.6). Mais recente no fim.

## Fase 0 — Preparação (02/12/2026)

- **D-001 — Nome e identificador.** Nome **ProjeFit**, identificador `com.matheuslarrubialemos.projefit` (Android `package` e iOS `bundleIdentifier`). O plano usa "Leve" como nome provisório.
  _Motivo:_ resposta do usuário na Fase 0. O nome fica em `app.json` (`expo.name`) e em `src/i18n/pt-BR.ts` (`appName`).
- **D-002 — Celular e forma de teste.** Celular de teste: **Android**. Projeto no **Expo SDK 58** (o mais recente) testado pelo **Expo Go da loja**, sem _development build_ por enquanto (`expo-dev-client` não instalado).
  _Motivo:_ resposta do usuário (Android). A pergunta "Expo Go × development build" ficou sem conflito: em 02/12/2026 `https://api.expo.dev/v2/versions` informa `expoGoSdkVersion: 58.0.0` e a página expo.dev/go mostra "SDK 58 (latest)". O `eas.json` tem o perfil `development` como APK interno; quando surgir uma lib nativa fora do Expo Go (ex.: Health Connect, Fase 11), instalar `expo-dev-client` e ligar `developmentClient: true`.
- **D-003 — Contato do Open Food Facts.** E-mail: **definir depois**. `EXPO_PUBLIC_CONTACT_EMAIL` fica vazio no `.env.example`; até ser preenchido, o app usará um User-Agent genérico `ProjeFit/<versão>` (Fase 7).
  _Motivo:_ resposta do usuário. Preencher antes de publicar.
- **D-004 — Repositório.** O já existente `MatheusLarrubiaLemos/PROJEFIT`, branch de trabalho `claude/vigilant-ramanujan-g8pswb`.
  _Motivo:_ a pergunta 5 da Fase 0 já estava respondida pelo ambiente.
- **D-005 — Rotas em `src/app/`.** Padrão do template do SDK 58, em vez de `app/` na raiz como desenhado na §3. O resto segue a §3 (`src/core`, `src/db`, `src/ui`…). Alias `@/` → `src/`. As API routes ficarão em `src/app/api/**`.
  _Motivo:_ convenção atual do `create-expo-app`; evita configuração fora do padrão.
- **D-006 — Abas JavaScript.** `Tabs` do expo-router (React Navigation bottom tabs) em vez das _NativeTabs_ do template.
  _Motivo:_ a §8.1 pede um botão central grande para o Scanner; a barra nativa não permite um botão customizado assim.
- **D-007 — Botão central do Scanner.** Fica numa rota-âncora `(tabs)/scan` com `tabBarButton` próprio que abre `/scanner` (modal em tela cheia). A rota `/scan` aberta por URL redireciona para Hoje; o link direto do scanner é `/scanner`. A pilha raiz usa `unstable_settings.anchor = '(tabs)'` para o scanner abrir sobre as abas. Barra de abas com 60 pt + área segura e rótulos 12/16 (o padrão de 49 pt cortava os rótulos).
  _Motivo:_ padrão documentado do expo-router; testado em `__tests__/navigation-test.tsx` e conferido na web.
- **D-008 — Ícones.** `@expo/vector-icons` (MaterialCommunityIcons).
  _Motivo:_ funciona em Android, iOS, web e Expo Go.
- **D-009 — Qualidade.** TypeScript 6.0 (padrão do template) com `strict`; `types: ["jest", "node"]` explícito; ESLint proíbe `any` e proíbe React/Expo dentro de `src/core`; Prettier integrado ao ESLint (guia oficial do Expo). `PLANO.md` e `AGENTS.md` ficam fora do Prettier (texto original).
  _Motivo:_ regra §1.7.
- **D-010 — Web com servidor.** `web.output: "server"` mantido do template. No SDK 58, o `src/app/+html.tsx` customizado precisa renderizar `headNodes` e `bodyNodes` de `useServerDocumentContext()`.
  _Motivo:_ necessário para as API routes no EAS Hosting (Fases 6 e 10); sem os nós, a web fica sem estilos e sem JavaScript (verificado).
- **D-011 — Ambiente de execução.** O Claude Code está rodando numa **sessão na nuvem** (não no PC do usuário). Verificação visual pela **web** (capturas com Playwright); teste no celular pelo usuário com `npx expo start` no PC e o Expo Go (mesma rede Wi-Fi). Foi criado o ambiente de nuvem "PROJEFIT" com acesso a docs.expo.dev, expo.dev, api.expo.dev, Open Food Facts, USDA, UNICAMP (TACO), Health Canada e Drizzle.
  _Motivo:_ esses hosts eram bloqueados no ambiente padrão.
- **D-012 — Endereço da TACO.** O endereço citado no plano (`www.unicamp.br/nepa/taco`) responde 404; o arquivo oficial será localizado no site do NEPA na Fase 2.
  _Motivo:_ verificado com `curl` em 02/12/2026.
- **D-013 — Rotas tipadas no CI.** `experiments.typedRoutes` fica ligado, mas os tipos (`.expo/types`) só são gerados pelo `expo start`; no CI o `tsc` usa tipos de rota mais frouxos. Aceito: a navegação é coberta pelos testes de `__tests__/navigation-test.tsx`.
  _Motivo:_ revisão da Fase 0.

## Fase 1 — Motor nutricional (02/12/2026)

- **D-014 — AMDR para quem tem 18 anos (divergência registrada).** O plano usa a AMDR de adultos (proteína 10–35%, carboidrato 45–65%, gordura 20–35%) para todos. A tabela oficial (Health Canada, "Reference values for macronutrients") traz, para 4–18 anos, proteína **10–30%** e gordura **25–35%**. Mantido o valor do plano (regra §1.3); efeito só nos avisos do preset **personalizado** para usuários de 18 anos (os três presets ficam dentro das duas faixas). _Aguardando confirmação do usuário._
- **D-015 — Água para quem tem 18 anos.** A §5.4 dá a meta padrão 3.000 mL (H) / 2.200 mL (M) e cita a AI de água total de 18 anos (3,3/2,3 L) sem dar outra meta. O app usa **3.000/2.200 para todos** (valor do plano) e mostra a AI como informação; a meta é ajustável. Se o usuário quiser, aplicar a mesma regra (≈ 80% da AI) aos 18 anos daria 2.600/1.800 mL. _Aguardando confirmação do usuário._
- **D-016 — Tipo de meta `target`.** Além de "meta mínima", "limite máximo" e "informativo" (§6.1), energia, carboidrato e gordura usam `target` (meta aproximada: nem muito abaixo nem muito acima), para a tela de Nutrientes (§8.7) mostrar "acima" também para eles.
- **D-017 — Açúcares livres.** O limite da OMS é para açúcares **livres**; as bases e os rótulos trazem açúcares **adicionados**. O app compara `added_sugars_g` com o limite de 10% da energia, como a melhor aproximação disponível.
- **D-018 — Ritmo semanal e estatísticas de peso.** Janela de 28 dias = a data de referência e os 27 dias anteriores; exige ≥ 4 pesagens (dias distintos) cobrindo ≥ 10 dias. A tendência numa data é a da última pesagem até ela (a média exponencial só muda com pesagem nova). Variações de 7 e 30 dias usam a tendência, mas só se houver pesagem até 3 dias (7 d) ou 7 dias (30 d) antes da data de comparação — senão "sem dados" (evita contar semanas sem pesagem como 7 dias). "Total perdido" e "% da meta" usam o peso (média do dia) inicial e atual. Estatísticas "na data X" só usam pesagens até X.
- **D-019 — Alerta de perda rápida (§10).** Pelo **peso real** (médias do dia), como diz o plano ("perda real"): marcos em −14, −7 e 0 dias, cada um = média das pesagens a até 1 dia da data. Alerta se as duas semanas tiverem perda > 1,5% cada; sem pesagem perto de algum marco, não alerta. (Uma primeira versão usava a tendência, que atrasa demais e não disparava numa perda real de 2%/semana — achado da revisão.)
- **D-020 — Bordas da política de calorias.** "Piso aplicado" é sinalizado sempre que manutenção − déficit < piso (inclui o caso de manutenção abaixo do piso, em que a meta = manutenção). A perda semanal efetiva nunca é negativa (o arredondamento para dezenas pode subir a meta em até 5 kcal).
- **D-021 — Peso-meta.** Além do bloqueio por IMC < 18,5 e do aviso por IMC < 20 (§5.3), o peso-meta precisa ser **menor que o peso atual** quando o objetivo é emagrecer. Para gestante/lactante ou IMC < 18,5, o objetivo efetivo vira "manter" (§5.3 e §10).
- **D-022 — Peso-meta atingido.** Quando o objetivo é emagrecer e o peso atual chega ao peso-meta (≤), o objetivo efetivo vira "manter" e as metas sinalizam `targetReached` para a tela sugerir revisar a meta — evita seguir em déficit abaixo da meta escolhida.
- **D-023 — Textos de domínio no `src/i18n`.** Nomes das classes de IMC, níveis de atividade, nutrientes e selos "ALTO EM …" ficam em `src/i18n/pt-BR.ts`, indexados pelos códigos do `src/core` (com `satisfies` garantindo que nenhum código fique sem texto). Assim o `core` só tem números e códigos (regra §1.7); o "rótulo pt-BR" do catálogo da §6.1 é `t.nutrients[code]`.
- **D-024 — Faixa saudável × classe do IMC.** A faixa de peso usa 18,5 e 24,9 (§5.1), mas a posição "acima/dentro/abaixo" segue a classe da OMS (normal = 18,5 ≤ IMC < 25): com IMC entre 24,9 e 25 a pessoa está "dentro", sem contradizer a classe "Peso normal".
- **D-025 — Mínimo do peso-meta.** O bloqueio usa o mesmo número mostrado na tela (IMC 18,5 arredondado para cima em 0,1 kg; ex.: 60,0 kg para 1,80 m), em vez do IMC 18,5 sem arredondar.
- **D-026 — Cobertura com energia desconhecida.** Se algum item do dia não tiver kcal conhecida, a cobertura de todos os nutrientes (inclusive a energia) passa a ser a fração de itens com o dado, para o card de calorias também mostrar "dados parciais".
- **D-027 — Piso de proteína em divisões extremas.** Se o carboidrato não bastar para pagar o piso de proteína (só em divisões personalizadas extremas, ex.: 0% de carboidrato), o resto sai da gordura; a energia dos macros nunca passa da meta.

## Fase 2 — Dados locais (02/12/2026)

- **D-028 — Drizzle estável.** `drizzle-orm` 0.45.4 e `drizzle-kit` 0.31.11 (tag `latest`), em vez do 1.0 RC que a documentação atual sugere com `expo-sqlite@next`. O `expo-sqlite` segue a versão do SDK 58 (`npx expo install`).
- **D-029 — Abertura do banco.** O banco abre com `openDatabaseAsync` dentro de uma inicialização única e memorizada (abrir → migrations do Drizzle → carga da TACO), e o `DatabaseProvider` mostra "Preparando a tabela de alimentos…" até terminar (em caso de erro: mensagem + "Tentar de novo"; a conexão que falhou é fechada). Motivo: no SDK 58 o SQLite da web roda num _worker_ e as chamadas síncronas falham antes de ele carregar (erro real encontrado no teste na web); a abertura também não pode acontecer no render do servidor. Na web o Metro envia os cabeçalhos COOP/COEP exigidos (`metro.config.js`); no EAS Hosting eles serão configurados na Fase 10.
- **D-030 — Normalização da TACO.** Planilha e PDF oficiais do site atual do NEPA (resolve D-012). Marcadores pela legenda oficial; valores arredondados para as casas do PDF (com tolerância de 1e-9 para o ruído de ponto flutuante da planilha); onde planilha e PDF divergem (3 alimentos, só vitamina A), vale o PDF. Também: `water_g` vem da umidade (código já existente no catálogo da §6.1); álcool dos 2 itens do rodapé; nomes limpos (chamadas de nota "1"/"2" e espaços duplicados); gordura trans = 18:1t + 18:2t (se só um isômero aparece no perfil, o outro conta como não detectado; se nenhum, fica ausente). Detalhes e conferência completa em docs/FONTES.md.
- **D-031 — Vitamina A (RAE).** Só quando a TACO publica o RAE; não é derivado do retinol (não inventar valores). O alerta de UL usa o retinol (§5.5), que a TACO tem.
- **D-032 — Alimentos sem energia conhecida.** Os 4 itens "em reavaliação" da TACO continuam nos dados (contagem oficial de 597), mas ficam fora da busca.
- **D-033 — Busca.** Além da fórmula da §6.6: um termo com 3+ letras casa com o começo de uma palavra (busca enquanto digita: "feij" → "feijão"); plurais do português são unificados (pães → pão, limões → limão, cereais → cereal, pastéis → pastel, açúcares → açúcar, nozes → noz, pudins → pudim, franceses → francês, ovos → ovo; regras aplicadas até estabilizar, iguais para a busca e para os nomes) e também o gênero dos preparos ("cozida" = "cozido"); desempate depois de favoritos e recentes: nome mais curto e ordem alfabética.
- **D-034 — Testes do banco.** Os repositórios usam a API síncrona do Drizzle e aceitam qualquer banco SQLite (`AppDb`): no app, o expo-sqlite; nos testes, o sql.js (WebAssembly, sem compilação nativa) com as **mesmas migrations**. No Jest, `expo-crypto.randomUUID` é simulado com o Web Crypto do Node.
- **D-035 — Menu de desenvolvimento.** Só em `__DEV__`, no Perfil: contagens, "Gerar 60 dias de exemplo" (pesagens, diário com alimentos reais da TACO e água; determinístico) e "Apagar dados de exemplo" (só linhas com id `dev-…`), mais um campo para testar a busca.
- **D-036 — Refeição pelo horário (§7.7).** Janelas padrão do plano guardadas no perfil (`mealsConfig`). Com "Lanches" desligado, um horário de lanche vai para a refeição principal mais próxima medindo até o **fim** da janela anterior ou o início da próxima (às 15:10, o almoço que acabou às 14:59, e não o jantar das 18:30); empate → a que terminou.
- **D-037 — Schema.** Sem chaves estrangeiras: o diário guarda a cópia congelada dos nutrientes e sobrevive à exclusão do alimento. Booleanos como inteiro, mapas de nutrientes e listas em JSON. Tabelas de receitas ficam para a Fase 9, como no plano.
- **D-038 — React Compiler.** O template liga o React Compiler; dependências artificiais em `useMemo` (ex.: `void version`) não são respeitadas por ele. Estados recalculados após ações ficam em `useState` explícito.
- **D-039 — Substituição completa nos repositórios.** `upsertFood` e `saveProfile` gravam todas as colunas: campo opcional ausente vira `null` (ou o padrão do plano). O Drizzle omite chaves `undefined` no `ON CONFLICT … SET`, e o valor antigo ficaria no banco (ex.: marca ou selo da ANVISA de uma versão anterior do produto). Para mudanças parciais: `updateProfile`/`updateWeight`/`updateLogEntry`. Achado da revisão da Fase 2.
- **D-040 — Robustez do pipeline da TACO.** Só o erro de digitação conhecido da planilha é corrigido (`,0,02` → 0,02); qualquer outro texto fora da legenda faz o build falhar. O download é validado como XLSX (assinatura ZIP) antes de salvar. Numa nova versão dos dados, itens da TACO que saíram são removidos da tabela (o diário guarda cópias).

## Fase 3 — Onboarding, perfil, IMC e metas (02/12/2026)

- **D-041 — Cores dos gráficos.** Conferidas com o validador da skill de dataviz em 02/12/2026.
  - **Macros** (ordem fixa P → C → G → Álcool, iguais em todo o app): claro `#257de0 / #f47230 / #00b894 / #f2a600`; escuro `#338ced / #e76624 / #00a888 / #d28e05`. Vizinhos da rosca, com a volta, passam em tudo. No claro, o pior par tem ΔE 11,8 em daltonismo e 23,8 em visão normal; no escuro, 11,1 e 21,1. No claro, carboidrato, gordura e álcool ficam abaixo de 3:1 contra o branco (aviso do validador). Por isso a legenda com nome, gramas e % fica sempre visível e há 2 px de espaço entre as fatias. Os textos usam as cores de texto, nunca a da série.
  - **Escala de IMC** (§5.1):
    - Os azuis da magreza formam uma escala ordinal de um só matiz e passam em tudo.
    - O normal é verde.
    - Do sobrepeso à obesidade III vai amarelo → laranja → vermelho → vermelho-escuro. Esse braço passa em luminosidade monotônica, com degraus ≥ 0,06.
  - **Desvio registrado:** o validador quer um só matiz em escala ordinal (o braço quente varia 52–54°) e cinza no meio de escala divergente. Valem as cores da tabela da §5.1 (convenção de semáforo). Classes vizinhas são parecidas de propósito, então a cor nunca está sozinha: limites e nomes dos grupos embaixo, valor e nome da classe no card, descrição para o leitor de tela.
- **D-042 — Larguras da escala de IMC.** As 8 classes têm peso 1, exceto Normal e Sobrepeso, com peso 3 (escala ordinal, não proporcional ao IMC). Com peso 1, "Normal" e "Sobrepeso" se sobrepunham (visto na web). Com peso 3, cabem sem encostar numa tela de 360 dp, e o marcador ganha resolução onde está a maioria das pessoas.
  - Os limites escritos (16 … 40) vêm de `BMI_CLASSES` (src/core). As classes abertas são desenhadas de 13 a 16 e de 40 a 50, só para posicionar o marcador.
  - O rótulo "Você: 27,8" fica preso às bordas nos IMCs extremos.
  - Largura-alvo mínima: 360 dp. Em 320 dp os nomes ficam colados, sem sobrepor.
- **D-043 — Gráficos com SVG próprio.** A rosca e a escala usam componentes próprios em `src/ui/charts` (react-native-svg + View), o _fallback_ previsto na §3, sem o react-native-gifted-charts. Motivo: controle dos 2 px entre fatias, da legenda, da descrição acessível e do mesmo desenho no nativo e na web.
  - A rosca começa às 12 h, no sentido horário, e mostra no máximo 5 fatias (o resto vira "Outros").
  - A variante comparativa (anel externo = consumido, interno = meta) já existe para a Fase 8. O anel cinza só aparece vazio.
  - A rotação usa `transform="rotate(-90 c c)"`: `rotation/origin` do react-native-svg gera `transform-origin`, que o React DOM rejeita (erro na web).
  - Reavaliar a biblioteca nos gráficos de linha e barras (Fase 5).
- **D-044 — Onboarding sem gravar nada antes do consentimento.** O rascunho fica só na memória (zustand): fechar o app no meio perde o rascunho. Só o "Concluir" da tela 7 grava o perfil (com `consentAt`) e a primeira pesagem, numa transação, como pede a LGPD para dados sensíveis (§10).
  - Validação com zod, com os mesmos schemas na edição do perfil. Data de nascimento digitada com máscara DD/MM/AAAA, sem seletor nativo: funciona no Expo Go e na web e é acessível.
  - Homens pulam a etapa de gestação e veem "Etapa N de 6"; mulheres veem "de 7".
- **D-045 — Rotas protegidas.** `Stack.Protected` usa a existência do perfil: sem perfil, só o grupo `(onboarding)`; com perfil, as abas, o scanner e a edição. Ao concluir o onboarding a guarda vira e o app abre em "/". O `anchor` do onboarding é `boas-vindas`; o `initialRouteName` está obsoleto no SDK 58.
- **D-046 — Telas que reagem ao banco.** As gravações passam por `mutate(db, …)` (ou chamam `notifyDbChanged()` depois de uma transação). As leituras usam `useDbQuery`, um contador de versão com `useSyncExternalStore`. Assim funcionam igual no app (expo-sqlite, nativo e web) e nos testes (sql.js), sem depender do _change listener_ do expo-sqlite. Leituras são síncronas (D-034). Na web, o expo-sqlite mostra uma vez, só em desenvolvimento, o aviso "Using synchronous SQLite operations…" (esperado).
- **D-047 — Edição do perfil.** Usa react-hook-form + zodResolver, com `useWatch` no lugar de `watch` (o `watch` faz o React Compiler pular o componente). Se o peso mudar, a pesagem de hoje é criada ou atualizada, e as metas são recalculadas na hora (§5.0).
- **D-048 — Micros em destaque.** A §8.2 pede "principais micros" sem listar quais. No resumo e no perfil: cálcio, ferro, vitamina D, vitamina C, vitamina A (RAE), B12, magnésio e zinco, com os valores da faixa de DRI do usuário. A lista completa fica na tela de Nutrientes (Fase 8).
- **D-049 — Texto do consentimento × documentação atual da Anthropic (divergência registrada).** A §10 diz que, "pela documentação da Claude API, imagens enviadas não ficam armazenadas além da requisição e não são usadas para treinar modelos". A documentação conferida em 02/12/2026 (docs/FONTES.md) diz outra coisa:
  - o conteúdo das conversas **não é retido por padrão**;
  - os "Covered Models" (família Fable 5/Mythos 5) exigem **30 dias** de retenção;
  - conteúdo **sinalizado** por violar as políticas pode ser mantido **por até 2 anos**;
  - os Termos Comerciais proíbem treinar com o conteúdo do cliente.

  O texto da tela 7 agora diz: não é usado para treinar modelos e não fica guardado depois da análise, exceto conteúdo sinalizado, mantido por até 2 anos. Vale para os modelos do plano (`claude-sonnet-5-5`, `claude-haiku-5-5`), que não são "Covered Models". **Fase 6:** o servidor só aceita esses dois em `SCAN_MODEL`. Trocar por um "Covered Model" exige mudar este texto antes.

- **D-050 — Nome da classe no banner.** O card mostra o nome da tabela da §5.1 ("Sobrepeso (pré-obesidade)"). O banner usa o nome curto do exemplo da §5.1, "Pela classificação da OMS, você está acima do peso (IMC 27,8 — Sobrepeso).", sem parênteses dentro de parênteses.
- **D-051 — Foco visível nos campos.** O campo focado ganha borda de 2 px na cor primária (ou na de erro). Na web, o anel de foco padrão do navegador desenhava um retângulo dentro da caixa arredondada; foi trocado por contorno sólido de 0 px.
- **D-052 — Objetivo gravado não trava a edição.** Na edição do perfil, um "emagrecer" já gravado não é barrado de novo (IMC < 18,5 ou gestação), e o mesmo peso-meta pode já ter sido atingido. O motor já trata esses estados: passa a manter o peso e mostra o aviso (§5). Escolher "emagrecer" agora, ou um peso-meta novo, segue as regras do onboarding. O mínimo do peso-meta (IMC ≥ 18,5) vale sempre. Achado da revisão da Fase 3.
- **D-053 — Números exatos nos campos editáveis.** Campos preenchidos com valores gravados (altura, peso, peso-meta, macros personalizados) usam a escrita mais curta que volta ao mesmo número, com vírgula ("175,5", "89,45", "80"). Salvar sem mexer não muda nada nem cria pesagem.
- **D-054 — Data de hoje em telas abertas.** `useToday` muda à meia-noite e quando o app volta ao primeiro plano. O Perfil recalcula idade, faixa de DRI e metas na virada do dia, sem precisar de outra gravação.
- **D-055 — Perfil sem pesagem.** Mostra os dados com o aviso "Nenhuma pesagem registrada…" e o botão de edição. Informar o peso registra a primeira pesagem e libera o IMC e as metas. Isso pode acontecer quando o histórico de pesagens ficar editável (Fase 5).
- **D-056 — Ritmo efetivo.** `clampWeeklyRate` (src/core) dá o ritmo que vale para o peso: o escolhido, se couber na regra de 1%; senão o maior permitido. É o que aparece marcado no onboarding e na edição, e o que é salvo.
- **D-057 — Gestação depois de trocar o sexo.** No onboarding, mudar o sexo apaga a resposta anterior sobre gestação/lactação: escolher "Homem" grava "não", e voltar para "Mulher" não pode herdar isso. Na edição, um perfil de homem que passa a mulher precisa responder a pergunta.

## Fase 4 — Diário (Hoje) com refeições e pizza (02/12/2026)

- **D-058 — Cores das pizzas de refeições e de alimentos.** Conferidas com o validador da skill de dataviz.
  - **Refeições:** violeta em 4 degraus na ordem do app (café → almoço → jantar → lanches), como escala ordinal de um matiz. Claro `#b1a3f1 / #8f7aea / #6a4ce2 / #4a2fb5`; escuro do menos ao mais contrastado com a superfície. Passa em tudo: espalhamento de 8°, degraus ≥ 0,06, ponta clara a 2,24:1 no claro e escura a 3,22:1 no escuro.
  - **Alimentos:** magenta em 5 degraus pela posição em kcal, com o 1º mais contrastado. Claro `#862552 → #ef93b7`; escuro `#f9c6da → #cc3f77`. Passa em tudo. "Outros" fica cinza: `#9a9a9a` no claro (2,8:1), `#707070` no escuro (3,5:1).
  - Matizes diferentes dos macros, para não sugerir "proteína = café da manhã".
  - **Status:** paleta fixa da skill, verde `#0aac23` para "bom" e laranja `#f18a59` para "atenção", sem vermelho gritante (§10). Sempre com ícone e texto.
- **D-059 — Pizza de alimentos com no máximo 5 fatias.** A §9 diz "5 alimentos com mais kcal + Outros", mas a regra geral é de no máximo 5 fatias. Com até 5 alimentos aparecem todos; com mais, os 4 maiores e "Outros" (com a contagem). O mesmo alimento em várias refeições soma numa fatia. Adições rápidas se agrupam pelo nome.
- **D-060 — Centro e legenda das pizzas.** O centro mostra as kcal consumidas, a soma dos alimentos (§9). A pizza de macros usa a energia dos macros (§5.4), com a nota de que pode diferir um pouco. A legenda segue o formato da §9: "Proteína 46/159 g (36%)".
- **D-061 — Açúcar nos destaques.** O limite da OMS é para açúcares livres (§5.4). O app compara os **açúcares adicionados** (rótulos/Open Food Facts), a aproximação usual. A TACO não tem açúcares, então dias só com TACO mostram "sem dados"; a cobertura parcial aparece como "dados parciais (X% das calorias)".
- **D-062 — Meta de cada nutriente** (`src/core/goals.ts`, também para a Fase 8). Primeiro as DRIs da faixa (§5.5), depois as metas da §5.3–§5.4 por cima. **Sódio:** vale o limite da OMS (< 2.000 mg), não a AI de 1.500 mg do IOM, que estava na lista de micros e teria virado a "meta" (pego no teste). Nos limites, a tela fala em "% do limite".
- **D-063 — Adição rápida.** Origem `quick`, sem alimento da base, quantidade simbólica de 1. Kcal obrigatória; macros opcionais, e em branco ficam desconhecidos (≠ 0). Na edição de um item rápido, mudam nome, kcal e macros.
- **D-064 — Editar a quantidade.** Escala a cópia gravada no item, sem recalcular pelo alimento: o histórico não depende de mudanças posteriores no alimento (§4). Com outra quantidade, o rótulo da porção ("1 unidade") é apagado.
- **D-065 — Excluir com "Desfazer".** O item sai na hora e um aviso de 6 s oferece "Desfazer", que o devolve igual (mesmo id e horário, na mesma posição). Não há diálogo de confirmação porque `Alert` não funciona na web. A exclusão é feita deslizando, pelo botão da edição ou pelas ações de acessibilidade "Editar" e "Excluir" (leitores de tela, sem gesto).
- **D-066 — "Copiar de ontem".** Copia todos os itens do dia anterior ao dia exibido, nas mesmas refeições, como itens novos. Aparece no "+ Adicionar" de qualquer refeição, como na §8.3. "Copiar uma refeição" é da Fase 9.
- **D-067 — Datas.** "Hoje" acompanha a virada do dia; um dia escolhido fica fixo até a pessoa voltar. O calendário é próprio (grade do mês, domingo primeiro), sem biblioteca nativa, e funciona no Expo Go e na web. Dias futuros são permitidos (planejar refeições).
- **D-068 — Escopo da Fase 4 × fases seguintes.**
  - Entram agora: a busca com as abas Todos · Recentes · Favoritos e a estrela de favorito no detalhe, porque os dados já existiam.
  - Ficam para a Fase 9, onde o plano os coloca: "Meus alimentos"/"Criar alimento" (com receitas), "copiar refeição" e "Marcar dia como completo" (com a calibração).
  - "Descrever (IA)" entra na Fase 6. "Foto (IA)" e "Código de barras" já levam ao scanner, que ganha função nas Fases 6–7.
- **D-069 — "Lanches" desligado.** A seção some do dia, a menos que ele já tenha lanches registrados (dado nunca fica escondido). O interruptor fica no Perfil, em "Refeições" (§8.8). Nomes e horários das refeições ficam para as configurações da Fase 9.
- **D-070 — Consultas com parâmetro.** `useDbQuery(query, key)` refaz a consulta quando a chave muda (ex.: a data do diário), além de quando o banco muda.
- **D-071 — Testes de interface.** No Jest, o `ReanimatedSwipeable` vira só o seu conteúdo (não há gesto). Os testes excluem pelas ações de acessibilidade, que chamam as mesmas funções. Os fluxos inteiros têm limite de 30 s e a busca espera até 5 s: com o servidor do Expo rodando ao lado, o padrão de 5 s falhou uma vez.

## Fase 5 — Peso e Progresso (02/12/2026)

- **D-072 — Gráficos de linha e barras com SVG próprio** (reavaliação prevista em D-043). O SVG próprio continua, sem react-native-gifted-charts. Motivo: controle da faixa saudável sombreada, da meta tracejada, da seleção por toque e do mesmo desenho no nativo e na web, sem dependência nova. Desempenho medido na web com 60 dias de exemplo: trocar o período leva ~90 ms (com dois quadros de tela) e arrastar sobre o gráfico, ~19 ms por movimento.
- **D-073 — Gráfico de peso.**
  - A tendência é calculada sobre todo o histórico e só depois recortada no período: o começo do período herda a tendência certa.
  - O eixo inclui a meta, para a linha dela sempre aparecer. A faixa saudável é sombreada só na parte visível.
  - Acima de 150 pesagens no período, só a linha de tendência é desenhada.
  - Tocar ou arrastar escolhe o dia mais próximo. A escolha guarda a data, então uma pesagem nova não faz a leitura pular.
  - A versão em tabela é o histórico, logo abaixo. Os textos dos eixos usam a fonte do sistema, inclusive na web.
- **D-074 — Estatísticas na data de hoje.** `weightStats(asOf: hoje)`: o ritmo usa os 28 dias até hoje e a previsão parte de hoje. Com várias pesagens no mesmo dia, "Atual" é a média do dia (§5.6).
- **D-075 — Calorias por dia.** Dia sem registro não tem barra, só uma marca curta no zero. A aderência conta os dias com pelo menos um item. Na descrição acessível, a média de kcal considera só os dias registrados.
- **D-076 — Pizza da semana.** Média por **dia registrado** nos últimos 7 dias: dias sem nada não puxam a média para baixo. Nessa média, macro desconhecido conta como 0.
- **D-077 — Pesagem.** Data até hoje (sem futuro); peso de 30 a 300 kg, a mesma faixa do onboarding; cintura opcional de 40 a 250 cm; observação de até 200 caracteres. Excluir oferece "Desfazer".
- **D-078 — Lembrete semanal de pesagem.**
  - É notificação **local** (`expo-notifications`). A documentação do SDK 58 confirma que notificações locais funcionam no Expo Go; push não.
  - Padrão: desligado, segunda às 8h. Horários oferecidos: 7h, 8h, 9h e 20h.
  - A permissão é pedida ao ligar. No Android 13+, o canal é criado antes, porque sem ele o pedido não aparece. Permissão negada desliga o lembrete e explica o motivo.
  - Tocar na notificação abre "Registrar peso".
  - Na web não há lembretes: o módulo é carregado sob demanda, só no celular.
  - Falta testar no Android de verdade (o Jest usa um mock).
- **D-079 — Alerta de perda rápida** (§10). Aparece no topo do Progresso quando `rapidLossAlert` (core) dispara, com o limite (1,5%/semana) vindo do core.

## Fase 6 — Scanner com IA, foto e texto (03/12/2026)

- **D-080 — Reserva do Sonnet 5.5.** Se o Sonnet 5.5 recusar, o próprio servidor da Anthropic tenta o Sonnet 5 (_server-side fallback_, beta `server-side-fallback-2026-07-01`).
  - O Sonnet 5 vai nomeado, e não pela lista `default`, que pode incluir modelos com retenção de 30 dias (D-049).
  - O Haiku 5.5 não tem reserva.
  - O custo vem do `usage` de cada modelo que respondeu (`usage.iterations`), com o preço dele. O `scans.model` guarda quem respondeu.
- **D-081 — Chamada ao Claude** (§7.3).
  - **`max_tokens` 4096**, não 2048: o raciocínio interno do modelo também conta como saída, e um prato com muitos itens pode ser cortado. Só os tokens gerados são cobrados.
  - Usa `create` + conferência com zod, no lugar de `messages.parse`. Assim o `stop_reason` é lido antes: recusa vira `ai_refused` e resposta cortada vira `ai_invalid`, em vez de "JSON inválido". Usa o formato zod da API beta, porque a reserva da D-080 é beta.
  - Esforço `low`.
  - **Prazo total de 30 s**, somando as tentativas. Há uma nova tentativa em 429/529 (depois de 3 s) ou em 5xx/falha de conexão (depois de 1 s), só se ainda sobrarem 8 s.
  - O endereço da API é fixo (`https://api.anthropic.com`): o SDK leria `ANTHROPIC_BASE_URL` do ambiente, e a chave não deve ir a outro lugar.
  - `SCAN_MODEL` só aceita os dois modelos do plano. Um valor fora da lista usa o Sonnet 5.5.
- **D-082 — Segurança e limites do `/api/analyze`** (§7.10).
  - Servidor sem `APP_TOKEN` recusa tudo (401): falha fechado.
  - Limites: por aparelho, 10 por minuto e 150 por dia; por IP, 30 por minuto e 500 por dia. O IP tem limite maior porque várias pessoas podem sair pelo mesmo IP (Wi-Fi, NAT da operadora).
  - Os limites ficam na memória de cada instância do servidor (_best-effort_). A proteção real é o limite mensal de gastos no console da Anthropic.
  - O IP vem só de `cf-connecting-ip`, posto pela plataforma de hospedagem. O `x-forwarded-for` é ignorado: qualquer cliente o forja e trocaria de "IP" a cada pedido. Sem o cabeçalho (desenvolvimento local), todos contam como um IP só.
  - O `x-device-id` é um UUID aleatório, gravado nas configurações do app na primeira análise. Também pode ser forjado; por isso o limite por IP existe junto.
  - O tamanho é conferido antes de ler o corpo e depois. A imagem vai até 1,2 MB e o tipo declarado precisa bater com a assinatura do arquivo (JPEG, PNG ou WebP).
  - O texto do "Descrever" vai entre marcas no prompt, sem `<` e `>`, para não fechar a marca.
  - O log tem só metadados (id, modo, status, código, modelo, latência, nº de itens, tokens, custo). Nunca leva a imagem nem o texto.
- **D-083 — Contrato: extensões ao §7.2.**
  - As alternativas trazem `per100`: trocar o alimento na revisão é instantâneo, sem nova chamada.
  - Cada item traz `nameEn`, guardado em `foods.name_en`.
  - A resposta traz a `promptVersion` (comparação no `eval:scan`).
  - `notes` é uma lista: a observação da IA mais os avisos do servidor (itens descartados, itens demais).
  - Códigos de erro: `invalid_request`, `unsupported_mode`, `invalid_image`, `unauthorized`, `too_large`, `rate_limited`, `ai_not_configured`, `ai_refused`, `ai_invalid`, `ai_busy`, `ai_error`, `timeout`. A mensagem em pt-BR vem do i18n. 429 leva `retry-after`.
  - O modo `label` responde 400 `unsupported_mode` até a Fase 7. Sem a chave da Anthropic, a resposta é 502 `ai_not_configured`.
- **D-084 — Bebidas: 1 mL ≈ 1 g.** Itens com `is_beverage` chegam em mL e são casados com alimentos por 100 g (TACO/USDA) como se 1 mL fosse 1 g, sem tabela de densidades. Para bebidas à base de água o erro é pequeno (suco ≈ 1,04 g/mL, leite ≈ 1,03). A unidade mostrada e gravada é mL; alimentos novos da USDA/IA ficam com `basis = 'ml'`.
- **D-085 — Casamento com a base** (§7.6).
  - A TACO é aceita com pontuação ≥ 0,6 **e** pelo menos uma palavra de alimento em comum (`sharesFoodWord`). Só com a pontuação, o preparo em comum bastava numa busca de duas palavras ("quinoa cozida" × "Cará, cozido" = 0,6).
  - Até 3 alternativas. Quando o escolhido vem da TACO ou da USDA, a estimativa da IA sempre está entre elas, como reserva.
  - A melhoria opcional do item 6 (desempate pelo Haiku) fica de fora. Volta se o `eval:scan` mostrar escolhas erradas na TACO.
- **D-086 — Registro em `scans`.** A linha é gravada quando a análise volta, com status `ok`, `not_food` ou `error`, tokens, custo e código do erro. Não espera o "Salvar": o custo de revisões abandonadas também conta, e o de análises que perderam a vez (a pessoa tirou outra foto antes da primeira voltar): são gravadas, mas não substituem a atual. A latência é medida no app e inclui o envio.
- **D-087 — O que vai para o diário.**
  - Nome do item: o da TACO, quando casado com ela (como na busca). Para USDA e IA, o nome em português dado pela IA, porque os nomes da USDA são em inglês.
  - Itens da USDA e da IA viram linhas em `foods` (nome em pt, `name_en`, base g ou mL) para aparecer em Recentes. Os da TACO só são marcados como usados. Um alimento USDA/IA que já existe não é sobrescrito: a primeira gravação vale.
  - O rótulo da porção ("4 colheres de sopa") só fica se a quantidade não foi mudada.
- **D-088 — Refeição de destino.** Quem escolhe é o app: vem da rota (aberto pelo diário) ou do horário, com a configuração da pessoa (§7.7, inclusive "Lanches" desligado). O `suggestedMeal` do servidor usa a configuração padrão e é só informativo. A refeição pode ser trocada na revisão.
- **D-089 — Modo automático** (§7.1).
  - Desligado por padrão; o interruptor fica em Perfil → Scanner.
  - Salva direto só quando há comida e pelo menos um item válido; senão, abre a revisão.
  - O aviso fica 6 s com duas ações. "Desfazer" tira os itens do diário. "Revisar" tira os itens e reabre a revisão com eles, para ajustar e salvar de novo.
  - Sair da revisão enquanto a análise roda cancela o salvamento automático (sair = desistir). A análise ainda é registrada em `scans`.
- **D-090 — Telas do scanner.**
  - A câmera só fica montada com a tela em foco (libera a câmera ao sair).
  - As abas "Código de barras" e "Rótulo" mostram "Chega numa próxima versão" até a Fase 7. Galeria e "Descrever" ficam sempre disponíveis, inclusive sem permissão da câmera. Permissão negada de vez leva às configurações do aparelho.
  - Revisar e Descrever abrem como **modais**, porque abrem por cima do scanner, que é modal de tela cheia. O expo-router avisa que uma tela sem `presentation`, empilhada sobre um modal, vai mudar de comportamento numa versão futura. A busca aberta por "Adicionar item" na revisão também é modal (pelo parâmetro `pick=scan`).
  - No modo texto, "sem comida" e "erro" oferecem "Editar descrição", que volta com o texto enviado, no lugar de "Tirar outra foto".
  - O controle segmentado passa a quebrar em até 2 linhas: "Código de barras" não cabia em 360 dp (visto na web), e fontes grandes também precisam.
  - Na web, o campo de quantidade precisou de `minWidth: 0`: o `<input>` tem largura padrão de ~20 caracteres e vazava da linha.
- **D-091 — Preparo da imagem** (§7.1).
  - A API contextual do expo-image-manipulator do SDK 58 decodifica já reduzida (`maxWidth`/`maxHeight` 1280). Se o decodificador ainda entregar mais de 1280 px, reduz de novo; nunca amplia.
  - JPEG 0,7. Acima de 600 KB, grava de novo em 0,5. Acima de 1,2 MB (limite do servidor), avisa e não envia.
  - As regras ficam em `image-spec.ts`, sem código nativo, e o `eval:scan` usa as mesmas.
- **D-092 — `npm run eval:scan`** (§7.11).
  - Usa o mesmo caminho do servidor: `processAnalysis` (faixas do §7.4 e casamento do §7.6), extraído do handler.
  - O preparo da foto usa o **sharp** (nova dependência de desenvolvimento, só para o script). Aplica a orientação do EXIF e não grava metadados.
  - Gabarito em `eval/expected.csv`, uma linha por item: `foto;alimento;gramas;taco;kcal`. As kcal vêm da TACO (número ou nome exato) × gramas, ou direto da coluna `kcal`.
  - Métricas por modelo: erro médio absoluto de kcal e viés (com sinal), itens reconhecidos (palavra de alimento em comum), latência mediana e p90 (inclui as falhas), fração abaixo de 10 s, custo médio e total.
  - Chave recusada (401/403) interrompe tudo; outras falhas entram no resumo.
  - Os resultados ficam em `eval/results/` (fora do git). O guia está em `eval/README.md`.

## Fase 7 — Código de barras e rótulo (03/12/2026)

- **D-093 — Leitura do código de barras** (§7.8).
  - A câmera lê EAN-13, EAN-8, UPC-A e UPC-E. A chave no cache e no Open Food Facts é a forma que o OFF usa:
    - UPC-A ganha um 0 na frente (13 dígitos);
    - UPC-E é expandido para UPC-A antes;
    - GTIN-14 que começa com 0 (caixa) vira o EAN-13;
    - EAN-8 fica com 8 dígitos.
  - O dígito verificador descarta leituras erradas da câmera e códigos digitados errado.
  - **UPC-E digitado.** Sem o tipo informado pela câmera, um código de 8 dígitos que passa no verificador do EAN-8 é buscado como EAN-8; senão, como UPC-E. Um UPC-E que por acaso também passe no verificador do EAN-8 (cerca de 1 em 10) é buscado como EAN-8. Mantido assim (apontado na revisão): o UPC-E é raro em produtos brasileiros, pela câmera não há ambiguidade e o "não encontrado" ainda oferece o rótulo e o cadastro à mão.
  - A câmera repete a mesma leitura várias vezes por segundo. O mesmo código só conta de novo depois de 2 s fora do quadro, e cada leitura repetida renova a espera. A espera também recomeça ao voltar do produto, em "Ler outro código" e em "Cancelar": a embalagem ainda na frente da câmera não reabre o produto.
  - Leitura aceita vibra (`expo-haptics`, nova dependência). Falha da vibração é ignorada.
  - Ordem da busca:
    1. cache (`foods`): qualquer alimento com esse código, seja do OFF, de um rótulo ou criado à mão. Com mais de um, vale o criado por último;
    2. Open Food Facts, com prazo de 10 s.
  - "Cancelar" durante a busca descarta a resposta que chegar depois.
  - Código de barras não gera linha em `scans`: não tem custo.
  - Na web, o leitor (polyfill `barcode-detector`) baixa o WASM do zxing de uma CDN. No Android o leitor é nativo.
- **D-094 — Open Food Facts → catálogo** (§6.3, §6.7). Conferido com respostas reais salvas em `src/core/__tests__/fixtures/off`.
  - **Unidades.** Os campos `_100g` vêm em gramas e são convertidos para a unidade do catálogo (sódio 0,6 → 600 mg; vitamina A 0,00045 → 450 µg), com 6 casas para tirar o ruído do ponto flutuante.
  - **Energia:** `energy-kcal`; sem ele, kJ ÷ 4,184.
  - **Sódio:** `sodium`; sem ele, sal ÷ 2,5.
  - **Álcool** vem em % vol, não em gramas: só o "0" é aproveitado (0 g).
  - **Folato** fica de fora: o rótulo traz folato ou ácido fólico em µg, e o catálogo usa DFE.
  - Valor ausente fica ausente (desconhecido ≠ 0).
  - **Base:** 100 mL quando o OFF diz "100ml" ou quando a embalagem é medida em volume (bebidas cadastradas "por 100 g", como refrigerantes); senão 100 g.
  - **Porções:** a declarada e a embalagem inteira, até 2.000 g/mL (o teto de quantidade do app). A embalagem só entra se estiver na mesma base e for diferente da porção. O nome da porção sai do texto do OFF, sem a medida: "1 colher de sopa (10 g)" → "1 colher de sopa".
  - **Selos da lupa** (IN 75/2020): calculados pelo app com os valores por 100 (`anvisaFlags`), não lidos do OFF.
  - **NOVA e Nutri-Score:** NOVA (1–4) e Nutri-Score (a–e) são guardados quando válidos. No grupo NOVA 4, o detalhe mostra o selo de ultraprocessado junto da lupa e a recomendação do Guia Alimentar (2014) de evitar ultraprocessados. O Nutri-Score não é mostrado: o modelo de rotulagem frontal adotado no Brasil é a lupa.
  - **Nome, marca e imagem:** nome em `product_name_pt`, senão `product_name`; marca, a primeira da lista; imagem só por https.
  - **User-Agent** `ProjeFit/<versão> (contato)` só no celular. Na web o navegador manda o próprio, e um cabeçalho a mais forçaria uma pré-verificação de CORS.
  - **Atribuição** no detalhe do produto: "Dados: Open Food Facts (ODbL)".
- **D-095 — Produto incompleto e "preparado".**
  - Produto sem as calorias do produto como vendido não é gravado. O painel oferece "Fotografar o rótulo" e "Preencher à mão", este com nome, marca e código já preenchidos.
  - Se o OFF tiver os valores do produto preparado (`_prepared_100g`, ex.: achocolatado em pó preparado com leite), o painel oferece também usar esses valores.
    - Vira `off:<código>` com "(preparado)" no nome e sem porções.
    - A base é a do preparo (`nutrition_data_prepared_per`): o achocolatado vem por 100 mL, não por 100 g.
    - Para isso o app pede ao OFF um campo além da lista da §6.3.
- **D-096 — Conferência das calorias** (§7.5).
  - 4P + 4C + 9G é comparado às kcal declaradas, com folga de 20% ou de 10 kcal, a que for maior. Os 10 kcal evitam alarme em produtos quase sem calorias, em que o arredondamento do rótulo pesa.
  - É só um aviso, não bloqueia nada. Aparece no formulário (ao vivo, enquanto a pessoa corrige) e no detalhe dos alimentos do OFF, de rótulo e criados à mão.
  - Não aparece quando falta algum dos quatro valores (ex.: margarina sem proteína e carboidrato no OFF).
  - O álcool não entra na conta: em bebidas alcoólicas o aviso pode aparecer.
- **D-097 — Leitura do rótulo pela IA** (§7.5, §7.9).
  - **Prompt** próprio, com versão separada da do prato (`LABEL_PROMPT_VERSION`). O modelo só copia a coluna por 100 g/100 mL e não calcula nada. Sem essa coluna, ou sem leitura possível, responde `legible: false`.
  - **Mesmo modelo, prazo e limites do modo foto** (D-080 a D-082). O modo `label` deixa de responder 400 (D-083).
  - **Resposta:** a do §7.2 (`{ scanId, label, warnings }`), mais modelo, versão do prompt, latência e uso, como no modo foto.
  - **Registro em `scans`:** cada leitura é uma linha `label`: `ok`, `not_food` quando ilegível, ou `error`. Uma leitura antiga que volte depois de "Tentar de novo" é registrada, mas não substitui a atual.
  - **Avisos do servidor:** a conferência de kcal não é repetida no app como aviso fixo. O formulário refaz a mesma conta ao vivo, acompanhando as correções.
  - **Alimento salvo:** `label:<uuid>`. Leva o código de barras quando a foto veio de "não encontrado", e a próxima leitura do código já o encontra no cache.
  - **Outras linhas do rótulo** (vitaminas, minerais, gorduras mono e poli-insaturadas, colesterol) entram no alimento quando o nome e a unidade são reconhecidos. Não aparecem no formulário, mas são mantidas ao salvar e ao corrigir.
- **D-098 — Formulário do alimento:** rótulo, cadastro à mão e "Corrigir dados".
  - **Campos:** as linhas da tabela brasileira (RDC nº 429/2020), na ordem do rótulo: valor energético, carboidratos, açúcares totais e adicionados, proteínas, gorduras totais, saturadas e trans, fibra e sódio. Mais nome, marca, base (g ou mL) e porção.
  - **Obrigatórios:** alimento novo exige as calorias e os três macros (a pizza do dia). Na correção, só os que o alimento já tinha: um produto do OFF sem carboidratos pode ser corrigido sem inventar o valor.
  - **Faixas:**
    - porção de 1 a 2.000;
    - kcal de 0 a 900 por 100;
    - gramas até 100 por 100;
    - sódio até 40.000 mg por 100 (sal puro ≈ 39.300 mg).

    Ficam em `src/core/ranges.ts`, as mesmas do servidor (§7.5); antes estavam repetidas no servidor e no app.

  - **O que pode ser corrigido:** os alimentos do OFF, de rótulo e criados à mão. TACO, USDA e estimativas da IA, não.
  - **Porções ao corrigir:** as outras porções ficam só se a base não mudou, porque uma porção em g não serve para um alimento em mL. Uma porção com o mesmo nome da editada é trocada por ela.
  - **Diário:** itens já lançados não mudam. Cada item guarda a sua cópia dos valores (D-037, D-064).
  - **Sem aviso de "salvo":** o formulário abre como modal e o aviso só aparece nas telas das abas. A tela do alimento, aberta em seguida, já confirma.
- **D-099 — Navegação do scanner.**
  - **Modais:** produto, cadastro e correção abertos pelo scanner são modais (parâmetro `from=scanner`), pelo mesmo motivo da D-090. Abertos pela busca do diário, são telas normais.
  - **Atalho em "Adicionar":** "Código de barras" abre o scanner já nessa aba (`tab=barcode`).
  - **Abas novas:** "Código de barras" e "Rótulo" deixam de mostrar "Chega numa próxima versão" (D-090).
  - **Sem câmera:** a aba do código oferece "Digitar" e "À mão"; a do rótulo, "Galeria" e "À mão". Os textos de permissão ficaram genéricos ("use as opções abaixo").
  - **Botões:** texto longo quebra a linha centralizado (visto na web, em 360 dp).

## Fase 8 — Nutrientes e relatórios (03/12/2026)

- **D-100 — Estado de cada nutriente** (§8.7). Sempre ícone + texto, nunca só a cor.
  - **Meta mínima** (proteína, fibra, vitaminas e minerais com RDA/AI): "Abaixo da meta" ou "Meta atingida".
  - **Limite máximo** (saturada, trans, açúcares adicionados, sódio): "Dentro do limite" ou "Acima do limite".
  - **Meta aproximada** (energia, carboidrato, gordura): "Dentro da meta" até a meta, "Acima da meta" depois dela. O PLANO não define uma faixa de tolerância, e o app não inventa uma.
  - **Limite superior (UL)** vem antes de tudo: "Acima do limite superior (UL)", em laranja, com alerta no topo da tela.
  - Nutriente sem nenhum dado: "Sem dados", sem estado. Sem meta nem limite: "Informativo".
- **D-101 — Semana.** Os 7 dias que terminam na data escolhida, com a **média por dia com registro** (a mesma regra da pizza da semana, D-076): dias sem nada não puxam a média para baixo. O texto diz quantos dias entraram.
  - As setas andam 7 dias e **param em hoje** quando o passo o cruzaria. Assim, depois de escolher um dia no calendário, ▶ sempre volta à semana que termina hoje.
  - Semanas futuras são permitidas, como os dias futuros do diário (D-067).
  - O leitor de tela diz "Nutrientes da semana de … a …"; no modo dia, "Nutrientes de …".
- **D-102 — Limite superior (UL) pelo escopo** (§5.5).
  - **Alerta pelo diário:** só os UL que valem para o total ingerido (vitaminas C, D e B6, colina, cálcio, fósforo, ferro, zinco, cobre, manganês, selênio e iodo) e o da vitamina A.
  - **Vitamina A:** o UL vale só para a vitamina A pré-formada. Por isso é comparado com a linha do **retinol**, que não tem meta: a barra e a % são do UL ("486% do UL"). A linha da vitamina A (RAE) mostra a meta e, no detalhe, explica para onde foi o UL.
  - **Vitamina E, niacina, folato e magnésio:** o UL vale só para suplementos, a forma sintética, o ácido fólico ou o magnésio de remédios. Aparece no detalhe, com essa explicação, e não gera alerta.
- **D-103 — Referências do detalhe.** Os números vêm de `src/core` (`ExtraReference`); os textos em `src/i18n` não têm números de nutrição.
  - **Sódio:** o limite da OMS (2.000 mg), o sal equivalente (× 2,5), a AI do IOM (1.500 mg) e a CDRR (2.300 mg).
  - **Potássio:** a recomendação mínima da OMS (3.510 mg).
  - **Fibra:** a recomendação mínima da OMS (25 g). A meta é a maior entre ela e a AI do IOM.
  - **Notas fixas:**
    - niacina: a TACO traz a pré-formada; a DRI é em equivalentes de niacina;
    - açúcares adicionados: o limite da OMS é para açúcares livres.
- **D-104 — Cobertura de dados** (§6.1). Calculada pela energia: a fração das kcal do período que vem de alimentos com o dado.
  - A linha mostra "dados parciais (X%)" quando parte dos alimentos não tem o nutriente, e "Sem dados" quando nenhum tem. Exemplo: a TACO não tem vitaminas D, E, K e B12, folato nem açúcares.
  - Um aviso no topo explica a soma parcial quando algum nutriente com meta ou limite estiver parcial ou sem dados. Ele aparece também sem metas calculadas, por exemplo antes da primeira pesagem.
- **D-105 — "Quem mais contribuiu"** (§8.7).
  - **Chave do alimento:** a mesma da pizza de alimentos (`foodKeyOf`: o id do alimento, ou o nome na adição rápida). Todas as vezes em que o alimento aparece no período são somadas. Na semana, o valor é por dia com registro.
  - **Ordem:** quem somou mais primeiro; empates em ordem alfabética. Valores zero ficam de fora.
  - **Fatia:** a do total do período. Um valor que não é zero, mas arredondaria para zero, aparece como "<1%" e "<1 mg" (o leitor de tela diz "menos de 1%").
  - **Sem esse dado:** os alimentos sem o nutriente aparecem à parte ("não entram na soma"). Um alimento com o dado em algum registro (cada registro guarda a sua cópia dos valores, D-037) aparece só entre quem contribuiu.
- **D-106 — Metas em qualquer período:** as do **plano atual** (perfil, idade de hoje e último peso), como no diário. O app não guarda o histórico das metas. Uma semana antiga é comparada com o plano de agora; a revisão apontou isso e foi mantido.
- **D-107 — Rosca comparativa** (§9, MacroDonut `compare`).
  - **Anéis:** o de fora mostra as kcal consumidas de cada macro; o de dentro, as kcal das metas (P/C/G). O álcool entra no anel de fora só quando há.
  - **Legenda:** "Proteína 15/159 g · 18% (meta 25%)". No centro, as kcal (na semana, "kcal/dia").
- **D-108 — Barra de % (`NutrientBar`).**
  - **Escala:** até 150%, com o marcador de 100% sempre na mesma posição.
  - **Limites:** a área depois de 100% fica levemente laranja, e o que passar da meta ou do limite é desenhado em laranja.
  - **Leitor de tela:** a barra fica escondida, porque a linha já diz valor, %, estado e cobertura numa frase.
  - **Detalhe:** abre em `/nutrientes/[code]?date&period` como tela comum.
  - O componente "Em construção" saiu do código, porque Nutrientes era a última aba provisória.

## Fase 9 — Recursos profissionais e acabamento (08/12/2026)

- **D-109 — Calibração do gasto (§5.7).**
  - **Janela:** de 21 a 28 dias, terminando no último dia fechado (hoje, se já foi marcado como completo; senão ontem).
  - **Condições:** ≥ 80% dos dias marcados como "dia completo" e ≥ 6 pesagens. Vale a janela mais longa que cumprir as duas.
  - **Limites:** o resultado fica limitado a ±25% da fórmula.
  - **Aplicação:** é só sugestão. Aceitar grava `maintenanceOverrideKcal`, e dá para voltar à fórmula.
- **D-110 — "Dia completo".** É marcado pela pessoa, no fim do diário. A média da calibração usa só esses dias, para que um dia esquecido não pareça um dia de pouca comida.
- **D-111 — Receitas.**
  - **Rendimento:** o peso pronto informado ou, sem ele, a soma dos ingredientes (1 mL ≈ 1 g).
  - **Valores:** por 100 g do rendimento.
  - **Nutriente faltando:** um nutriente só entra se todos os ingredientes o tiverem. Senão fica "sem dado" (§6.1).
  - **Na busca:** a receita vira um alimento de "Meus" e é editável pelo detalhe.
- **D-112 — Refeições salvas e copiar refeição.** Os itens são cópias congeladas, como no diário (D-037). Ao adicionar, cada item é um registro novo com id novo (a revisão achou um erro de id repetido).
- **D-113 — Exportar CSV.**
  - **Formato:** separador `;`, vírgula decimal, BOM do UTF-8 e `\r\n`, como Excel e Planilhas em pt-BR esperam.
  - **Valores:** os números saem como foram gravados.
  - **Fórmulas:** texto que começa com `= + - @` ganha um apóstrofo, para não virar fórmula.
- **D-114 — Backup em JSON.**
  - **O que entra:** perfil, diário, pesagens, alimentos próprios, receitas, refeições salvas, configurações e o uso dos alimentos TACO.
  - **O que fica de fora:**
    - a TACO, que vem com o app;
    - a fila de fotos;
    - as configurações do aparelho (versão da TACO, id do aparelho).
  - **Restaurar:**
    - valida tudo antes (datas reais, faixas do onboarding, perfil que gera metas);
    - troca os dados numa transação;
    - não mexe na fila.
  - **Apagar tudo** apaga também a fila.
- **D-115 — Lembretes de refeição.**
  - Um aviso diário por refeição, com horários fixos a escolher (07–09h, 12–13h, 16–17h, 19–20h).
  - Tocar abre "Adicionar" naquela refeição.
  - Se agendar falhar no meio, nenhum fica agendado.
  - Não existem na web.
- **D-116 — Fila de fotos.** Quando a análise falha (sem internet, por exemplo), "Analisar depois" guarda a foto no aparelho. A foto sai da fila só quando a análise dá certo. O Hoje mostra quantas fotos estão esperando.
- **D-117 — Tema.** Claro, escuro ou o do sistema, gravado em configuração. Vale no app todo e é aplicado antes da pintura, sem piscar.
- **D-118 — Metodologia.** Mostra as contas com os números da pessoa. Todo número do texto vem das constantes de `src/core` (inclusive o piso de proteína e o IMC de referência, `PROTEIN_FLOOR_MAX_BMI`).
