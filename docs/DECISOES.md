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
