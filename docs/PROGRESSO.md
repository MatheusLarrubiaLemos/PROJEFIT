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
