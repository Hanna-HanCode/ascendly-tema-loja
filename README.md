# Tema Ascendly

Tema Online Store 2.0 das lojas que o lançador do Ascendly sobe na Shopify.
Especificação: `D:/projetos/sdd/shopify-lojas` (DEC-003, DEC-052, RF-030 a RF-036).

## Regras do tema
- Só seções com campos: nenhum campo `html` ou `liquid` no `{% schema %}` (RF-034).
- Nenhuma cor fixa: cores e fontes vêm de `config/settings_data.json` pelas variáveis de `snippets/variaveis-css.liquid` (RF-036).
- `shopify theme check` sem erro (RNF-004).

## Comandos
- `npm run checar`: as duas checagens do tema e o `shopify theme check`.
- `npm run testar`: testes das checagens.
- `node scripts/testar-receita.mjs`: receita → arquivos do tema.
- `node scripts/testar-barra.mjs`, `testar-compra.mjs`, `testar-teclado.mjs`: na loja de desenvolvimento (o uso está no topo de cada um).

## Como o tema chega na loja
O Ascendly manda o ZIP da release ao serviço do Ateliê, que roda `shopify theme push` com a senha do Theme Access da loja (DEC-051, DIV-05).
