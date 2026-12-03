# Fixtures do servidor

- `usda-quinoa.json`: resposta real da busca da USDA FoodData Central (recortada).
- `ai-prato-feito.json` e `ai-sem-comida.json`: respostas **simuladas** da IA no formato `MealAnalysis` (§7.4), só para testes.
  As estimativas por 100 g dos itens comuns repetem os valores da TACO (arroz 3, feijão 561,
  contra-filé 346) e da USDA (quinoa 168917). O item "sem correspondência" é sintético e
  reutiliza os valores do refrigerante tipo cola da TACO (480). O item com 5.000 g existe para
  testar o descarte por faixa (§7.4); seus números vêm da TACO (farinha de mandioca torrada, 122).
- `ai-rotulo-leite-condensado.json`: resposta **simulada** da IA no formato `LabelExtraction`
  (§7.4), só para testes. Os números repetem o cadastro real do produto no Open Food Facts
  (`src/core/__tests__/fixtures/off/leite-condensado.json`): 305 kcal, 4×8 + 4×55 + 9×6 = 306.
