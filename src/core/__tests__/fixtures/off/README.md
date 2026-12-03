# Respostas reais do Open Food Facts

Baixadas em 03/12/2026 de `https://world.openfoodfacts.org/api/v2/product/{ean}`, sem edição. Além
dos campos da §6.3 do PLANO, vieram alguns de estudo (`nutrition_data_prepared_per`, que o app passou
a pedir — D-095 —, `nutrition_data`, `product_quantity`…); o app ignora o que não pede. Servem para conferir a normalização (`src/core/off.ts`) e o cliente do
app com dados reais: valores em g (sódio 0,6 = 600 mg), produtos só com valores "preparado",
bebidas com `nutrition_data_per` "100g" e a resposta 404 de produto não encontrado.

Dados: Open Food Facts, licença ODbL (https://opendatacommons.org/licenses/odbl/1-0/).
