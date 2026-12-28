{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = (v, casas = 2) => new Intl.NumberFormat('pt-BR', {minimumFractionDigits: casas, maximumFractionDigits: casas}).format(v);
const fmtVal = it => it.valor == null ? '—' : (it.pre || '') + num(it.valor, it.casas ?? 2) + (it.suf || '');
const fmtVar = v => v == null ? '' : (v > 0 ? '+' : v < 0 ? '−' : '') + new Intl.NumberFormat('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 2}).format(Math.abs(v)) + '%';
const tri = v => v == null ? '' : `<i class="tri ${v > 0 ? 'up' : v < 0 ? 'dn' : 'eq'}" aria-hidden="true"></i>`;
const varHTML = (v, nota) => v == null ? `<span class="r">${esc(nota || 'sem variação informada')}</span>` : `${tri(v)}<span>${esc(fmtVar(v))}</span>`;

let indice = null, series = null, diaAtual = null;
const tip = $('tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14)) + 'px';
  tip.style.top = Math.max(8, y - h - 12) + 'px';
}
const hideTip = () => { tip.hidden = true; };

async function getJSON(p) {
  const r = await fetch(p, {cache: 'no-cache'});
  if (!r.ok) throw new Error(p + ' ' + r.status);
  return r.json();
}

function renderKpis(d) {
  $('kpis').innerHTML = d.destaques.map(k => `
    <div class="kpi">
      <div class="n">${esc(k.nome)}</div>
      <div class="v">${esc(fmtVal(k))}</div>
      <div class="c">${varHTML(k.var, k.nota)}<span class="r">${esc(k.ref || '')}</span></div>
    </div>`).join('');
}

function niceMax(m) {
  const steps = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20];
  return steps.find(s => s >= m) || Math.ceil(m);
}

function renderBars(d) {
  const mv = d.movimentos || {itens: []};
  $('movRef').textContent = mv.ref ? 'Variação em %, ' + mv.ref : '';
  $('movFora').textContent = mv.fora || '';
  const itens = [...mv.itens].sort((a, b) => a.var - b.var);
  if (!itens.length) { $('movBars').innerHTML = '<p class="vazio">Sem dados de variação neste dia.</p>'; return; }
  const minV = Math.min(0, ...itens.map(i => i.var)), maxV = Math.max(0, ...itens.map(i => i.var));
  const lo = minV < 0 ? -niceMax(-minV) : 0, hi = maxV > 0 ? niceMax(maxV) : 0;
  const span = hi - lo || 1, pos = v => (v - lo) / span * 100, z = pos(0);
  $('movBars').innerHTML = itens.map((i, k) => {
    const up = i.var >= 0, w = Math.abs(i.var) / span * 100;
    const left = up ? z : z - w;
    return `<div class="brow" data-k="${k}" tabindex="0">
      <span class="bn">${esc(i.nome)}</span>
      <span class="track" style="--z:${z}%"><span class="bar ${up ? 'up' : 'dn'}" style="left:${left}%;width:${Math.max(w, .6)}%"></span></span>
      <span class="bv">${esc(fmtVar(i.var))}</span>
    </div>`;
  }).join('') + (() => {
    const ticks = [];
    const st = span <= 2 ? 0.5 : span <= 5 ? 1 : span <= 10 ? 2 : 5;
    for (let t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) ticks.push(+t.toFixed(2));
    return `<div class="eixo"><span></span><span class="ticks">${ticks.map(t => `<span style="left:${pos(t)}%">${esc(t === 0 ? '0' : (t > 0 ? '+' : '−') + num(Math.abs(t), st < 1 ? 1 : 0) + '%')}</span>`).join('')}</span><span></span></div>`;
  })();
  $('movBars').querySelectorAll('.brow').forEach(el => {
    const i = itens[+el.dataset.k];
    const h = e => { const r = el.getBoundingClientRect(); showTip(`<b>${esc(i.nome)}</b>${esc(fmtVar(i.var))} no dia`, e.clientX ?? r.right, e.clientY ?? r.top); };
    el.addEventListener('pointermove', h); el.addEventListener('focus', h);
    el.addEventListener('pointerleave', hideTip); el.addEventListener('blur', hideTip);
  });
}

function renderPainel(d) {
  $('painelTab').innerHTML = d.precos.map(g => `
    <div class="grupo">
      <h3>${esc(g.grupo)}</h3>
      <table>
        <thead><tr><th>Ativo</th><th>Último</th><th>Var.</th><th>Ref.</th></tr></thead>
        <tbody>${g.itens.map(i => `<tr data-nome="${esc(i.nome)}">
          <td class="nome">${esc(i.nome)}${i.nota ? `<span class="nt">${esc(i.nota)}</span>` : ''}</td>
          <td>${esc(fmtVal(i))}</td>
          <td class="var">${i.var == null ? '<span class="r">—</span>' : `<span>${tri(i.var)}${esc(fmtVar(i.var))}</span>`}</td>
          <td class="ref">${esc(i.ref || '')}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>`).join('');
  if (indice && diaAtual === indice.dias[0].data) { miniQuadros(); textoPainel(); }
}

// Mini quadros do TradingView nas linhas que não têm fonte própria ao vivo
const MINI = {
  'S&P 500': 'FOREXCOM:SPXUSD', 'Nasdaq': 'FOREXCOM:NSXUSD', 'Dow Jones': 'FOREXCOM:DJI',
  'Ibovespa': 'BMFBOVESPA:IBOV', 'Nikkei': 'INDEX:NKY', 'Hang Seng': 'INDEX:HSI', 'Kospi': 'INDEX:KSIC',
  'DXY': 'CAPITALCOM:DXY',
  'Ouro': 'CMCMARKETS:GOLD', 'Brent': 'TVC:UKOIL', 'WTI': 'TVC:USOIL'
};
const FECHAMENTO = new Set(['INDEX:NKY', 'INDEX:HSI', 'INDEX:KSIC']);
function miniQuadros() {
  document.querySelectorAll('#painelTab tr[data-nome]').forEach(tr => {
    const sym = MINI[tr.dataset.nome]; if (!sym) return;
    const antes = [...tr.children].map(td => td.cloneNode(true));
    const td = document.createElement('td');
    td.colSpan = 4; td.className = 'mini-td';
    const rot = document.createElement('div'); rot.className = 'mini-nome'; rot.textContent = tr.dataset.nome;
    const alvo = document.createElement('div'); alvo.className = 'mini';
    td.append(rot, alvo);
    [...tr.children].forEach(c => c.remove());
    tr.append(td); tr.classList.add('com-mini');
    widgetTV(alvo, 'embed-widget-mini-symbol-overview.js', {
      symbol: sym, width: '100%', height: '100%', locale: 'br', dateRange: FECHAMENTO.has(sym) ? '1M' : '1D',
      colorTheme: 'dark', isTransparent: true, autosize: true, largeChartUrl: '',
      chartOnly: false, noTimeScale: true
    }, 'Gráfico');
    setTimeout(() => {
      if (td.isConnected && !td.querySelector('iframe')) { td.remove(); tr.append(...antes); tr.classList.remove('com-mini'); textoPainel(); }
    }, 8000);
  });
}

function renderMult() {
  if (!series || !$('mult')) return;
  $('evoTit').textContent = series.titulo || 'Evolução';
  const box = $('mult');
  box.innerHTML = series.series.map((s, k) => {
    const p = s.pontos, a = p[0][2], b = p[p.length - 1][2], v = (b / a - 1) * 100;
    const isRate = s.suf === '%';
    const chg = isRate ? (b - a >= 0 ? '+' : '−') + num(Math.abs(b - a) * 100, 0) + ' bp' : fmtVar(v);
    const t = isRate ? (b - a > 0 ? 1 : b - a < 0 ? -1 : 0) : v;
    return `<div class="sm"><div class="sm-h"><b>${esc(s.nome)}</b><span class="c">${tri(t)}${esc(chg)}</span></div>
      <div class="v">${esc((s.pre || '') + num(b, s.casas) + (s.suf || ''))}</div>
      <svg data-k="${k}" role="img" aria-label="${esc(s.nome)}: de ${esc(num(a, s.casas))} em ${esc(p[0][1])} para ${esc(num(b, s.casas))} em ${esc(p[p.length - 1][1])}"></svg></div>`;
  }).join('');
  const draw = () => box.querySelectorAll('svg').forEach(svg => drawSpark(svg, series.series[+svg.dataset.k]));
  draw();
  const roMult = new ResizeObserver(draw); roMult.observe(box);
}

function drawSpark(svg, s) {
  const W = svg.clientWidth || 260, H = 110, pl = 4, pr = 4, pt = 10, pb = 22;
  const pts = s.pontos.map(p => ({t: new Date(p[0]).getTime(), l: p[1], v: p[2]}));
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1;
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  const pad = (hi - lo) * 0.25 || Math.abs(hi) * 0.002 || 1; lo -= pad; hi += pad;
  const x = t => pl + (t - t0) / ((t1 - t0) || 1) * (W - pl - pr);
  const y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
  const gy = [lo + pad, hi - pad];
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `${gy.map(g => `<line class="gl" x1="0" x2="${W}" y1="${y(g)}" y2="${y(g)}"/>`).join('')}
    <path class="ln" d="${d}"/>
    ${pts.map((p, i) => `<circle class="pt" data-i="${i}" cx="${x(p.t)}" cy="${y(p.v)}" r="4"/>`).join('')}
    <text x="0" y="${H - 4}">${esc(pts[0].l)}</text>
    <text x="${W}" y="${H - 4}" text-anchor="end">${esc(pts[pts.length - 1].l)}</text>
    <line class="cross" y1="${pt}" y2="${H - pb}" x1="-10" x2="-10"/>
    <rect class="hit" x="0" y="0" width="${W}" height="${H}"/>`;
  const hit = svg.querySelector('.hit'), cross = svg.querySelector('.cross'), dots = svg.querySelectorAll('.pt');
  hit.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width;
    let bi = 0; pts.forEach((p, i) => { if (Math.abs(x(p.t) - mx) < Math.abs(x(pts[bi].t) - mx)) bi = i; });
    const p = pts[bi];
    cross.setAttribute('x1', x(p.t)); cross.setAttribute('x2', x(p.t));
    dots.forEach((c, i) => c.setAttribute('r', i === bi ? 6 : 4));
    showTip(`<b>${esc(s.nome)}</b>${esc(p.l)}: ${esc((s.pre || '') + num(p.v, s.casas) + (s.suf || ''))}`, e.clientX, e.clientY);
  });
  hit.addEventListener('pointerleave', () => { hideTip(); cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); dots.forEach(c => c.setAttribute('r', 4)); });
}

function renderLinha(d) {
  $('linhaDia').innerHTML = d.atualizacoes.map(u => u.texto
    ? `<li><div class="h">${esc(u.hora)}</div><div class="t">${esc(u.titulo || '')}</div><p>${esc(u.texto)}</p></li>`
    : `<li class="pend"><div class="h">${esc(u.hora)}</div><div class="t">Próxima atualização</div><p>Ainda não publicada.</p></li>`).join('');
}

const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');
function renderTend(d) {
  $('tend').innerHTML = d.tendencias.length ? d.tendencias.map((t, i) => `
    <li><span class="rk">${i + 1}</span>
      <div><p class="tt">${esc(t.titulo)}</p><p>${esc(t.texto)}</p></div>
      <div class="tags"><span class="chip">${esc(t.origem)}</span><span class="chip st-${slug(t.status)}"><i class="dot" aria-hidden="true"></i>${esc(t.status)}</span></div>
    </li>`).join('') : '<li><span></span><p class="vazio">Sem tendências registradas neste dia.</p></li>';
}

const itens = l => l.length ? l.map(n => `<div class="item"><b>${esc(n.titulo)}</b><p>${esc(n.texto)}</p></div>`).join('') : '<p class="vazio">Nada registrado neste dia.</p>';
function renderTextos(d) {
  $('noticiasL').innerHTML = itens(d.noticias);
  $('motoresL').innerHTML = itens(d.motores);
  const paises = [...new Set(d.agenda.map(a => a.pais || ''))];
  $('agendaL').innerHTML = d.agenda.length ? paises.map(pa => (pa ? `<li class="pais">${esc(pa)}</li>` : '') +
    d.agenda.filter(a => (a.pais || '') === pa).map(a => `<li><span class="h">${esc(a.hora)}</span><span>${esc(a.evento)}</span></li>`).join('')).join('')
    : '<li><span class="vazio">Sem agenda registrada.</span></li>';
  $('olho').hidden = !d.olho; $('olhoTxt').textContent = d.olho || '';
  $('fontesL').innerHTML = d.fontes.map(u => /^https:\/\//.test(u) ? `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(u.replace(/^https:\/\/(www\.)?/, '').split('/')[0])}</a> <span class="nota">${esc(u.replace(/^https:\/\//, ''))}</span></li>` : '').join('');
  $('fontesBox').hidden = !d.fontes.length;
}

function renderHist() {
  $('hist').innerHTML = indice.dias.map(x => `
    <button class="dia-b" data-d="${esc(x.data)}" aria-current="${x.data === diaAtual}">
      <span class="d">${esc(x.rotulo)}<small>${esc(x.dia_semana || '')}</small></span>
      <span class="m">${esc(x.manchete)}</span>
      <span class="vs"><span>S&amp;P ${x.sp500 == null ? '—' : tri(x.sp500) + esc(fmtVar(x.sp500))}</span><span>Ibov ${x.ibov == null ? '—' : tri(x.ibov) + esc(fmtVar(x.ibov))}</span></span>
    </button>`).join('');
}

async function abrirDia(data) {
  const ok = indice.dias.find(x => x.data === data) ? data : indice.dias[0].data;
  const d = await getJSON(`data/dias/${ok}.json`);
  diaAtual = ok;
  $('dataDia').textContent = d.rotulo + ' · atualizado às ' + d.atualizado;
  $('manchete').textContent = d.manchete;
  $('linhaFina').textContent = d.linha_fina || '';
  $('topMeta').textContent = ok === indice.dias[0].data ? 'Último resumo: ' + d.rotulo.split(',')[0] + ', ' + d.atualizado : 'Vendo o arquivo de ' + d.rotulo;
  $('kpiTit').textContent = 'Números do resumo das ' + d.atualizado + ', para comparar com agora';
  $('movTit').textContent = 'Como cada mercado andava no resumo das ' + d.atualizado;
  renderKpis(d); renderBars(d); renderPainel(d);
  if (ok === indice.dias[0].data) precosAoVivo(); renderLinha(d); renderTend(d); renderTextos(d); renderHist();
}

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) { $(go.dataset.go)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); return; }
  const db = e.target.closest('.dia-b');
  if (db) {
    const d = db.dataset.d;
    location.hash = d === indice.dias[0].data ? '' : d;
    if (d === indice.dias[0].data) abrirDia(d);
    window.scrollTo({top: 0});
  }
});
addEventListener('hashchange', () => abrirDia(location.hash.slice(1)));
setInterval(() => { if (!document.hidden && diaAtual === indice?.dias[0].data) precosAoVivo(); }, 60000);

// Cotações ao vivo (widgets gratuitos do TradingView)
const VIVO = {
  tabs: [
    {title: 'Índices', symbols: [
      {s: 'FOREXCOM:SPXUSD', d: 'S&P 500'}, {s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100'}, {s: 'FOREXCOM:DJI', d: 'Dow Jones'},
      {s: 'BMFBOVESPA:IBOV', d: 'Ibovespa'}, {s: 'INDEX:NKY', d: 'Nikkei 225'}]},
    {title: 'Moedas', symbols: [
      {s: 'FX_IDC:USDBRL', d: 'Dólar/real'}, {s: 'CAPITALCOM:DXY', d: 'DXY'}, {s: 'FX_IDC:EURUSD', d: 'Euro/dólar'}, {s: 'FX_IDC:USDJPY', d: 'Dólar/iene'}]},
    {title: 'Commodities', symbols: [
      {s: 'TVC:USOIL', d: 'Petróleo WTI'}, {s: 'TVC:UKOIL', d: 'Petróleo Brent'}, {s: 'CMCMARKETS:GOLD', d: 'Ouro'}]},
    {title: 'Cripto', symbols: [
      {s: 'BITSTAMP:BTCUSD', d: 'Bitcoin'}, {s: 'BITSTAMP:ETHUSD', d: 'Ether'}]}
  ]
};
const escuro = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
function widgetTV(alvo, arquivo, cfg, credito) {
  const box = document.createElement('div');
  box.className = 'tv tradingview-widget-container';
  const w = document.createElement('div');
  w.className = 'tradingview-widget-container__widget';
  const cr = document.createElement('div');
  cr.className = 'tv-cr tradingview-widget-copyright';
  cr.innerHTML = `<a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">${esc(credito)}</a> por TradingView`;
  const sc = document.createElement('script');
  sc.type = 'text/javascript'; sc.async = true;
  sc.src = 'https://s3.tradingview.com/external-embedding/' + arquivo;
  sc.textContent = JSON.stringify(cfg);
  box.append(w, cr, sc);
  alvo.replaceChildren(box);
  return box;
}
function montarAoVivo() {
  const dk = escuro();
  const cores = dk ? {up: '#3fa4cc', dn: '#e07f57', grid: 'rgba(36,50,60,0.6)', font: '#93a3ae', act: 'rgba(63,164,204,0.14)'}
                   : {up: '#1a86a8', dn: '#c8553a', grid: 'rgba(211,221,227,0.7)', font: '#4f5f6a', act: 'rgba(26,134,168,0.12)'};
  widgetTV($('fita'), 'embed-widget-ticker-tape.js', {
    symbols: VIVO.tabs.flatMap(t => t.symbols).map(x => ({proName: x.s, title: x.d})),
    showSymbolLogo: true, isTransparent: true, displayMode: 'adaptive', colorTheme: 'dark', locale: 'br'
  }, 'Cotações');
  const quotes = (alvo, grupos) => widgetTV(alvo, 'embed-widget-market-quotes.js', {
    width: '100%', height: '100%', symbolsGroups: grupos, showSymbolLogo: true,
    isTransparent: true, colorTheme: 'dark', locale: 'br'
  }, 'Cotações');
  const nm = x => ({name: x.s, displayName: x.d});
  quotes($('heroVivo'), [{name: 'Agora', symbols: [
    {s: 'FOREXCOM:SPXUSD', d: 'S&P 500'}, {s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100'}, {s: 'FOREXCOM:DJI', d: 'Dow Jones'},
    {s: 'BMFBOVESPA:IBOV', d: 'Ibovespa'}, {s: 'FX_IDC:USDBRL', d: 'Dólar/real'}, {s: 'CAPITALCOM:DXY', d: 'DXY'},
    {s: 'CMCMARKETS:GOLD', d: 'Ouro'}, {s: 'TVC:UKOIL', d: 'Petróleo Brent'}, {s: 'BITSTAMP:BTCUSD', d: 'Bitcoin'}].map(nm)}]);
  setTimeout(() => {
    for (const id of ['heroVivo']) if (!$(id).querySelector('iframe')) $(id).innerHTML = '<div class="vivo-off">As cotações ao vivo aparecem no site publicado.</div>';
    if (!$('fita').querySelector('iframe')) $('fita').hidden = true;
  }, 7000);
}
montarAoVivo();

// Painel de preços: preenche dólar, euro, iene e cripto com fontes grátis, a cada minuto
const FONTES = {
  'Dólar/real': {f: 'awe', k: 'USDBRL', pre: 'R$ ', casas: 4},
  'Euro': {f: 'awe', k: 'EURUSD', pre: 'US$ ', casas: 4},
  'Iene por dólar': {f: 'awe', k: 'USDJPY', casas: 2},
  'Bitcoin': {f: 'awe', k: 'BTCUSD', pre: 'US$ ', casas: 0},
  'Ether': {f: 'awe', k: 'ETHUSD', pre: 'US$ ', casas: 0}
};
const hhmm = () => new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'});
function textoPainel() {
  const vivos = document.querySelectorAll('#painelTab tr.ao-vivo').length;
  const minis = document.querySelectorAll('#painelTab tr.com-mini').length;
  if (minis) $('painelSub').textContent = 'Moedas e cripto marcadas "ao vivo" se atualizam a cada minuto. Os quadros escuros mostram o preço e o gráfico do dia pelo TradingView (Ásia com o último fechamento e o gráfico do mês). As linhas restantes mostram a última leitura do resumo, com a hora ao lado.';
  else if (vivos) $('painelSub').textContent = 'Linhas marcadas "ao vivo" se atualizam a cada minuto. As demais mostram a última leitura do resumo, com a hora ao lado, e estão ao vivo na tabela do topo.';
}
async function precosAoVivo() {
  const vals = {};
  try {
    const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-USD,USD-JPY,BTC-USD,ETH-USD', {cache: 'no-store'});
    if (r.ok) { const j = await r.json(); for (const k in j) vals[k] = {v: +String(j[k].bid).replace(',', '.'), c: +String(j[k].pctChange).replace(',', '.'), base: 'dia'}; }
  } catch (e) { console.warn('awesomeapi', e); }
  const agora = hhmm(); let vivos = 0;
  document.querySelectorAll('#painelTab tr[data-nome]').forEach(tr => {
    const f = FONTES[tr.dataset.nome]; const x = f && vals[f.k];
    if (!x || !isFinite(x.v)) return;
    const td = tr.children;
    td[1].textContent = (f.pre || '') + num(x.v, f.casas);
    td[2].innerHTML = isFinite(x.c) ? `<span>${tri(x.c)}${esc(fmtVar(x.c))}</span>` : '<span class="r">—</span>';
    td[3].innerHTML = `<span class="vivo-tag">ao vivo</span> ${esc(agora)}${x.base === '24h' ? ' · 24h' : ''}`;
    tr.classList.add('ao-vivo'); vivos++;
  });
  textoPainel();
}

(async () => {
  try {
    [indice, series] = await Promise.all([getJSON('data/index.json'), getJSON('data/series.json').catch(() => null)]);
    document.title = indice.site.nome;
    $('marca').textContent = indice.site.nome; $('rodNome').textContent = indice.site.nome;
    await abrirDia(location.hash.slice(1));
  } catch (err) {
    $('topMeta').textContent = 'Não consegui carregar os dados agora.';
    console.error(err);
  }
})();
}
