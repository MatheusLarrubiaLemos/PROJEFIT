# PROJEFIT

emagreça famosozora

**ProjeFit** — app de emagrecimento com IA (dieta + marcador de peso), feito com Expo (React Native) e TypeScript.
A especificação completa está em [`PLANO.md`](PLANO.md); o andamento, em [`docs/PROGRESSO.md`](docs/PROGRESSO.md).

## Rodar no celular (Android, com Expo Go)

Pré-requisitos: Node.js 22.13+ (ou 24.3+) no PC e o app **Expo Go** da Play Store no celular (já suporta o SDK 58 usado aqui).

```bash
git clone https://github.com/MatheusLarrubiaLemos/PROJEFIT.git
```

```bash
cd PROJEFIT
```

```bash
npm ci
```

```bash
npx expo start
```

Com o PC e o celular na mesma rede Wi-Fi, abra o Expo Go e leia o QR code que aparece no terminal.
Para ver no navegador do PC: `npx expo start --web`.

## Verificar o código

```bash
npm run check
```

Roda o typecheck (`tsc --noEmit`), o lint (ESLint + Prettier, sem avisos) e os testes (Jest).

## Estrutura

- `src/app/` — telas e rotas (Expo Router); `src/app/api/` terá as rotas de API do servidor.
- `src/core/` — motor nutricional puro (fórmulas da §5 do plano), com testes.
- `src/ui/` — tema, componentes e gráficos. `src/i18n/` — textos em pt-BR.
- `docs/` — progresso, decisões, fontes e roteiro de QA.

> As recomendações do app são estimativas baseadas em referências populacionais e não substituem nutricionista ou médico.
