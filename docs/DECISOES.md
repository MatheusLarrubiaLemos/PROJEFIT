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
