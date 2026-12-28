# Pulso do Mercado

Site estático com os resumos diários do mercado americano e brasileiro.

## Como funciona

- `index.html`, `assets/style.css` e `assets/app.js` formam a página. Não há build: é só abrir.
- Os dados ficam em `data/`:
  - `data/index.json`: nome do site e a lista de dias do histórico (o mais novo primeiro).
  - `data/dias/AAAA-MM-DD.json`: o resumo completo de um dia (manchete, destaques, variações, painel de preços, atualizações das 8h, 12h, 15h e 18h, notícias, tendências, agenda e fontes).
  - `data/series.json`: as séries dos gráficos de evolução; cada resumo acrescenta um ponto.
- Atualizar o site é só trocar ou acrescentar esses arquivos JSON. O visual não muda.
- `#AAAA-MM-DD` no endereço abre um dia do histórico.

## Publicação

O repositório é privado. Publicar (GitHub Pages) e ligar o domínio próprio só acontece com o OK do dono.

Conteúdo informativo, não é recomendação de investimento.
