# O que precisamos fazer juntos

Tudo o que depende de você (uma conta, uma chave, o celular, uma decisão). O resto eu sigo fazendo
sozinho e marco aqui quando algo novo entrar na lista. Atualizado em 03/12/2026.

**Nunca cole chaves ou senhas no chat.** Elas vão nas configurações do ambiente ou no `.env` do seu
PC, que fica fora do git.

## 1. Destravar a IA do scanner (Fase 6, e o rótulo da Fase 7)

- [ ] **Chave da Anthropic.** Sem ela nenhuma análise de foto, texto ou rótulo funciona de verdade.
  1. Crie a chave no console da Claude Platform.
  2. **Configure um limite de gastos mensal** no mesmo console. É a proteção real contra uso
     indevido (PLANO §7.10). Cada foto custa ~US$ 0,01–0,02 com o Sonnet.
  3. Onde colocar:
     - aqui na nuvem: configurações do ambiente "PROJEFIT" → segredo de rede para o host
       `api.anthropic.com`, cabeçalho `x-api-key`;
     - no seu PC: no `.env`, `ANTHROPIC_API_KEY=...` (modelo em `.env.example`);
     - na API publicada (Fase 10): com `eas env:create`, na hora do deploy (seção 3).
- [ ] **10 ou mais fotos das suas refeições, com as gramas de cada item**, para comparar o Sonnet
      com o Haiku (`npm run eval:scan`; passo a passo em `eval/README.md`).
- [ ] **Escolher o modelo padrão do scanner** depois dessa comparação (precisão × custo × tempo).
- [ ] (Opcional) **Chave grátis da USDA** em api.data.gov. Sem ela o servidor usa a `DEMO_KEY`, que
      tem limite baixo. Vai em `USDA_API_KEY`, também só no servidor.

## 2. Testes no seu celular (Android, Expo Go)

O celular não alcança o servidor desta sessão na nuvem. Os testes rodam no seu PC (`npx expo start`
com a chave no `.env`) ou com o APK, depois da Fase 10.

- [ ] **Scanner (Fase 6):** foto de um prato feito (arroz, feijão, carne, salada) → 3 ou mais itens
      com gramas plausíveis → ajustar e salvar → aparece no diário e na pizza; resposta em menos de
      10 s.
- [ ] **Lembrete de pesagem (Fase 5):** a notificação chega no horário e, tocada, abre "Registrar
      peso".
- [ ] **Código de barras (Fase 7):** um produto brasileiro da sua casa aparece com os valores por
      100 g iguais aos da embalagem. **Não precisa da chave da Anthropic**, só de internet no
      celular. Se algum valor não bater, anote o código de barras e a linha que divergiu: o app deixa
      corrigir na hora ("Corrigir dados"), e eu confiro a conversão.
- [ ] **Rótulo (Fase 7, precisa da chave):** a foto da tabela nutricional de um produto gera um
      alimento com os mesmos valores impressos. Vale testar com um produto que o código de barras
      não encontrou: depois de salvo, o mesmo código passa a abrir esse alimento.
- [ ] **Nutrientes (Fase 8, sem chave):** lance um almoço comum (por exemplo arroz, feijão e ovo) e
      abra a aba Nutrientes. Confira se as linhas e o "quem mais contribuiu" fazem sentido, se a
      tela cabe bem no seu celular e se 100 g de fígado mostram o alerta de limite superior (UL).
      Teste também a visão da semana.
- [ ] **Recursos da Fase 9 (sem chave, exceto a fila):**
  - **Lembretes de refeição:** ligue um para daqui a pouco. A notificação chega e, tocada, abre "Adicionar" na refeição certa.
  - **Exportar CSV e backup:** abre o menu de compartilhar do Android. O CSV abre certo no Planilhas/Excel, com acentos e vírgula decimal.
  - **Restaurar:** o seletor de arquivos acha o backup salvo e os dados voltam.
  - **Fila de fotos** (precisa da chave): com o modo avião ligado, tire a foto de um prato, toque em "Analisar depois", volte a internet e analise pela fila.
  - **Tema:** escuro forçado com o celular no claro (e o contrário), sem piscar ao abrir.
- [ ] **Roteiro de aceitação completo** (`docs/QA.md`, 11 passos), com o APK instalado.

## 3. Publicar a API e gerar o APK (Fase 10)

O código, o ícone e a configuração estão prontos. Faltam só os passos que exigem a sua conta e a sua chave. O passo a passo, com os comandos exatos, está no `README.md`, em "Publicar a API e gerar o APK".

- [ ] **Conta Expo** (grátis, expo.dev) e `npx eas-cli@latest login` no seu PC.
- [ ] **Variáveis de produção** (passo 2 do README): `ANTHROPIC_API_KEY`, `APP_TOKEN`, `SCAN_MODEL` e, se quiser, `USDA_API_KEY`.
  - A visibilidade é **sensitive**, porque **secret** não chega ao Hosting.
  - O comando pede o valor, então a chave não vai para o chat nem para o histórico.
- [ ] **Publicar a API** (passo 3) e me passar o endereço que aparecer, se quiser que eu confira.
- [ ] **Variáveis do app** (passo 4): o endereço da API, o mesmo `APP_TOKEN` e um e-mail de contato para o Open Food Facts.
- [ ] **Gerar e instalar o APK** (passo 5), depois fazer o roteiro do `docs/QA.md`.
- [ ] **Ícone:** criei um ícone original (linha de tendência descendo que termina numa folha, no verde do app). Se quiser outro, me diga.

## 4. Decisões suas (sem pressa; o app já funciona com o valor do plano)

- [ ] **E-mail de contato do Open Food Facts** (D-003). O Open Food Facts pede um contato no
      `User-Agent`. Até lá o app se identifica só como `ProjeFit/<versão>`. Vai em
      `EXPO_PUBLIC_CONTACT_EMAIL` (fica dentro do app; use um e-mail que possa ser público).
- [ ] **D-014 — Proteína e gordura aos 18 anos.** A tabela oficial de 4–18 anos tem faixas um pouco
      diferentes das de adulto (proteína 10–30%, gordura 25–35%). Hoje o app usa a de adulto para
      todos. Só muda os avisos do preset "personalizado" para quem tem 18 anos.
- [ ] **D-100 — Faixa de "dentro da meta".** Hoje calorias, carboidrato e gordura ficam "Dentro da
      meta" até a meta e "Acima da meta" depois dela, sem tolerância, porque o plano não define uma.
      Se quiser uma faixa (por exemplo, até 10% acima ainda conta como dentro), me diga o valor.
- [ ] **D-106 — Metas de semanas antigas.** Hoje uma semana antiga é comparada com o plano atual,
      como no diário. Se preferir as metas da época (peso e idade daquele dia), eu passo a guardar o
      histórico das metas.
- [ ] **D-015 — Meta de água aos 18 anos.** Hoje 3.000 mL (homens) e 2.200 mL (mulheres) para
      todos. A alternativa seria 2.600/1.800 mL aos 18 anos. A meta é ajustável no app de qualquer
      jeito.
