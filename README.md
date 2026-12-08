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

## Publicar a API e gerar o APK (Fase 10)

As rotas de API (`src/app/api`) rodam no **EAS Hosting**. O APK é gerado pelo **EAS Build**. Os dois precisam de uma conta Expo (grátis em expo.dev). Rode tudo no seu PC, na pasta do projeto.

### 1. Entrar na conta e ligar o projeto

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

### 2. Variáveis do ambiente `production` (servidor)

A chave fica só no servidor. Use a visibilidade **sensitive**, porque variáveis **secret** não chegam ao EAS Hosting.

```bash
npx eas-cli@latest env:set --environment production --name ANTHROPIC_API_KEY --visibility sensitive
```

```bash
npx eas-cli@latest env:set --environment production --name APP_TOKEN --visibility sensitive
```

```bash
npx eas-cli@latest env:set --environment production --name SCAN_MODEL --value claude-sonnet-5-5 --visibility plaintext
```

```bash
npx eas-cli@latest env:set --environment production --name USDA_API_KEY --visibility sensitive
```

- O comando pede o valor quando falta `--value`. Assim a chave não fica no histórico do terminal.
- `APP_TOKEN` é um texto aleatório qualquer. O mesmo valor vai no app (passo 4).
- `USDA_API_KEY` é opcional.

### 3. Publicar a API

```bash
npx expo export --platform web
```

```bash
npx eas-cli@latest deploy --prod --environment production
```

- O comando mostra o endereço, algo como `https://projefit.expo.app`.
- Ao mudar uma variável, rode os dois comandos de novo, porque cada publicação é fixa.

### 4. Variáveis do app (ambiente `preview`, usado pelo APK)

Estas vão **dentro** do aplicativo e são públicas por natureza. Nunca ponha uma chave aqui.

```bash
npx eas-cli@latest env:set --environment preview --name EXPO_PUBLIC_API_URL --value https://projefit.expo.app --visibility plaintext
```

```bash
npx eas-cli@latest env:set --environment preview --name EXPO_PUBLIC_APP_TOKEN --visibility plaintext
```

```bash
npx eas-cli@latest env:set --environment preview --name EXPO_PUBLIC_CONTACT_EMAIL --visibility plaintext
```

- Use o endereço do passo 3 e o mesmo `APP_TOKEN` do passo 2.
- O e-mail de contato vai no User-Agent do Open Food Facts, como eles pedem.

### 5. Gerar o APK

```bash
npx eas-cli@latest build --platform android --profile preview
```

Ao terminar, o EAS mostra um link e um QR code. Abra no celular, baixe e instale (o Android pede para permitir "fontes desconhecidas").

### Custos

- **IA:** cada foto, descrição ou rótulo analisado é uma chamada paga à API da Anthropic, cobrada por tokens. Os preços atuais estão em anthropic.com/pricing. O servidor limita os pedidos por aparelho (§7.10).
- **EAS:** o plano grátis tem um limite mensal de builds e de pedidos no Hosting. Os números atuais estão em expo.dev/pricing.
- **Grátis:** Open Food Facts, TACO e USDA (com chave própria).

### Trocar o modelo de IA

- **Valores aceitos em `SCAN_MODEL`:** `claude-sonnet-5-5` (padrão) e `claude-haiku-5-5` (mais barato). Qualquer outro valor usa o padrão.
- **Comparar antes de trocar:** `npm run eval:scan` compara os dois com as fotos de teste e precisa da chave no `.env`.
- **Trocar:** mude a variável no ambiente `production` e publique de novo (passo 3). O APK não precisa ser refeito.

## Estrutura

- `src/app/` — telas e rotas (Expo Router); `src/app/api/` terá as rotas de API do servidor.
- `src/core/` — motor nutricional puro (fórmulas da §5 do plano), com testes.
- `src/ui/` — tema, componentes e gráficos. `src/i18n/` — textos em pt-BR.
- `docs/` — progresso, decisões, fontes e roteiro de QA.

> As recomendações do app são estimativas baseadas em referências populacionais e não substituem nutricionista ou médico.
