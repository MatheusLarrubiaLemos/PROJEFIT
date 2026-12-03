# Avaliação do scanner (`npm run eval:scan`)

Mede o scanner com fotos das **suas** refeições (PLANO §7.11): para cada foto e cada modelo
(Sonnet 5.5 e Haiku 5.5), mostra os itens, gramas, kcal, latência e custo, e compara com o que
você anotou. No fim, um resumo por modelo em Markdown para colar em `docs/PROGRESSO.md`.

## 1. Fotos

Coloque as fotos em `eval/photos/` (`.jpg`, `.jpeg`, `.png` ou `.webp`). Essa pasta **não vai
para o git**. Use fotos tiradas como no app: o prato inteiro, de cima, com boa luz. Para a
Fase 6, pelo menos 10 fotos variadas (prato feito, lanche, café da manhã, bebida…).

## 2. Gabarito: `eval/expected.csv`

Copie `eval/expected.example.csv` para `eval/expected.csv` e anote **uma linha por item**, com o
que realmente estava no prato (de preferência pesado na balança):

| coluna     | o que é                                                                 |
|------------|-------------------------------------------------------------------------|
| `foto`     | nome do arquivo em `eval/photos/`                                       |
| `alimento` | nome do alimento (serve para ver se o scanner o reconheceu)             |
| `gramas`   | quantidade em g (ou mL para bebidas); vírgula decimal vale: `100,5`     |
| `taco`     | o alimento na TACO: número ou nome exato — kcal = TACO × gramas / 100   |
| `kcal`     | ou as kcal do item direto (ex.: do rótulo); se preenchido, vale este    |

- Separador `;` (o do Excel em português) ou `,` — o do cabeçalho manda.
- Linhas vazias ou começando com `#` são ignoradas.
- Em `taco`, o nome exato é o que a busca do app mostra para alimentos da TACO (ex.:
  `Arroz, tipo 1, cozido`; acentos, maiúsculas e vírgulas não importam). O número é o da
  coluna "Número do Alimento" da tabela oficial.

## 3. Rodar

Precisa da `ANTHROPIC_API_KEY` no ambiente ou no `.env` da pasta do projeto (nunca no git):

```bash
npm run eval:scan
```

Opções (depois de `--`):

```bash
npm run eval:scan -- --models haiku --only prato-1.jpg
```

- `--models sonnet,haiku` — quais modelos (padrão: os dois)
- `--only <foto>` — uma foto só
- `--dir <pasta>` — outra pasta no lugar de `eval/`

Cada foto custa alguns centavos de dólar por modelo (§7.10). As fotos são preparadas como no
app (lado maior ≤ 1280 px, JPEG 0,7, sem EXIF) e passam pelo mesmo código do servidor (faixas
do §7.4, casamento com TACO/USDA do §7.6).

## 4. Como ler

- **Erro médio de kcal**: média, foto a foto, de |previsto − gabarito| / gabarito.
- **Viés**: a mesma média com sinal (+ = o scanner superestima).
- **Itens reconhecidos**: itens do gabarito que o scanner achou (palavra de alimento em comum).
- **Latência**: da foto já reduzida até os itens casados (no app soma o envio); inclui falhas.
- **Custo**: pelo `usage` de cada resposta, com os preços do modelo que respondeu.

Os resultados completos ficam em `eval/results/` (fora do git): um `.md` com o resumo e um
`.json` com todas as respostas.
