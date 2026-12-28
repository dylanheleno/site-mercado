# Como os resumos atualizam o site

Cada resumo (8h, 12h, 15h e 18h, dias úteis) prepara uma atualização num pull request. Nada vai ao ar sem o OK do dono, porque o site publica direto da branch `main`.

## Passos para a sessão do resumo

1. Clonar `dylanheleno/site-mercado` e criar a branch `resumo/AAAA-MM-DD-HHh` a partir da `main` (ex.: `resumo/2026-12-29-08h`).
2. Abrir ou criar `data/dias/AAAA-MM-DD.json`, copiando o formato de um dia existente (`data/dias/2026-12-28.json` é o modelo completo).
   - 8h: cria o arquivo do dia com `manchete`, `linha_fina`, `destaques` (até 6), `movimentos`, `precos`, `motores`, `noticias`, `agenda`, `olho`, `fontes`, e a lista `atualizacoes` com o item `8h` preenchido e `12h`, `15h`, `18h` com `titulo` e `texto` nulos.
   - 12h, 15h, 18h: abre o arquivo do dia, preenche o item da hora em `atualizacoes`, troca `atualizado`, `manchete`, `linha_fina`, `destaques`, `movimentos` e os itens de `precos` que mudaram, e acrescenta `tendencias`, `noticias` e `fontes`. Não apaga o que veio das horas anteriores.
   - Agenda: cada evento leva `pais` (`EUA` ou `Brasil`), com os EUA primeiro, e a hora de Brasília.
   - Números sempre como número (`7390`, `-0.55`), nunca texto. `var` é a variação em % ou `null`. `ref` diz a hora ou o dia do número. Um dado que não apareceu fica de fora ou com `valor: null`, nunca inventado.
   - Tendências: `origem` (Notícias, Reddit, X, Dados de mercado) e `status` (`confirmado`, `especulação` ou `não confirmado`).
3. Em `data/index.json`, pôr o dia no topo de `dias` (ou atualizar a linha dele) com `manchete` curta, `sp500` e `ibov` (variação em % ou `null`).
4. Em `data/series.json`, acrescentar no fim de cada série o ponto novo `["AAAA-MM-DDTHH:MM", "DD/MM HHh", valor]`, só para os números que saíram no resumo.
5. Rodar `python3 scripts/validar.py` e corrigir até aparecer "Tudo certo".
6. Fazer commit, enviar a branch e abrir um pull request para a `main` com o título `Resumo DD/MM HHh`. Não fazer merge.
7. No post do canal, avisar que a atualização do site está pronta para o OK, com o link do pull request.

Depois do OK do dono, o merge na `main` publica a atualização em finance.aiworksfor.life em cerca de um minuto.
