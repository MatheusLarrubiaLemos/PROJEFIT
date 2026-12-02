# ProjeFit — app de emagrecimento (Expo / React Native / TypeScript)

- Especificação e definição de pronto: PLANO.md (leia a fase atual antes de codar).
  Progresso: docs/PROGRESSO.md · Decisões: docs/DECISOES.md · Fontes: docs/FONTES.md
- Verificar tudo: `npm run check` (typecheck + lint + testes). Rode antes de dizer que terminou e mostre a saída.
- Rodar: `npx expo start` (as API routes rodam junto no servidor de desenvolvimento).
- Números de nutrição só em src/core (fórmulas da §5 do PLANO). Nunca invente valores.
- Chaves só no servidor (src/app/api, src/server). Nunca em EXPO_PUBLIC_*, nunca em commit.
- Libs nativas: `npx expo install`. Consulte a doc da versão do SDK instalada (regras gerais do Expo: AGENTS.md).
- UI em pt-BR (src/i18n); código em inglês. Rotas em src/app (padrão do SDK 58).
