/* Painel do Castilha — aba "Onde está o cliente" (Brasil por estado e estado por município + listas por plano).
   Dados: mapa/resumo.json (todos os planos) e mapa/lista-<mesorregião>-<segmento>.json (Customizado e Corporate).
   Geometria: ../assets/mapa/geo-BR.json e ../assets/mapa/geo-<UF>.json. */
(function () {
  'use strict';
  var sec = document.getElementById('mapa');
  if (!sec || !document.getElementById('painel')) return;
  var PLANO = document.body.getAttribute('data-plano') || 'basico';
  var TEM_LISTA = PLANO === 'customizado' || PLANO === 'corporate';
  var CORP = PLANO === 'corporate';
  var LIMITE_EXPORT = CORP ? Infinity : 500;
  var POR_PAG = 50;
  var NOME_UF = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };

  var nfc = {};
  function nf(d) { return nfc[d] || (nfc[d] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })); }
  function fmt(v, d) { return v == null || isNaN(v) ? '—' : nf(d || 0).format(v); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function $(id) { return document.getElementById(id); }
  var cacheJson = {};
  function json(u) { return cacheJson[u] || (cacheJson[u] = fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })); }

  var R = null, carregado = false;
  var st = { uf: '', grupo: 'Postos', sub: '', metrica: 'qtd', mun: '', meso: '', listaUf: 'SP' };
  var CORES = ['#EEF2F7', '#C9D6E6', '#8CA6C6', '#4F6F98', '#2F4B73', '#1B2A41'];

  // ---------- contagens ----------
  function chaveAtual() { return st.sub ? 'S:' + st.grupo + '|' + st.sub : (st.grupo ? 'G:' + st.grupo : 'T'); }
  function valorMun(cod) {
    if (st.metrica === 'oleo') return R.oleo ? R.oleo[cod] || 0 : 0;
    var ki = R.idx[chaveAtual()], c = R.cont[cod];
    return ki == null || !c ? 0 : c[ki] || 0;
  }
  function somaPor(fn) { var o = {}; R.codigos.forEach(function (c) { var k = fn(c); if (k != null) o[k] = (o[k] || 0) + valorMun(c); }); return o; }
  function quebras(vals) {
    var v = vals.filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    if (!v.length) return [];
    var q = []; for (var i = 1; i < 5; i++) q.push(v[Math.min(v.length - 1, Math.floor(v.length * i / 5))]);
    return q.filter(function (x, i) { return i === 0 || x > q[i - 1]; });
  }
  function classe(v, q) { if (!v) return 0; var i = 0; while (i < q.length && v > q[i]) i++; return i + 1; }
  function textoValor(v) { return st.metrica === 'oleo' ? fmt(v / 1e6, 2) + ' mi L/ano' : fmt(v, 0) + (v === 1 ? ' empresa' : ' empresas'); }

  // ---------- mapa ----------
  var NS = 'http://www.w3.org/2000/svg', paths = {}, tip, geoAtual = null;
  function montarTip() { var box = $('mapa-svg'); tip = el('div', 'mp-tip'); tip.hidden = true; box.appendChild(tip); }
  function mostrarTip(e, titulo, linha2, valor) {
    var box = $('mapa-svg'); tip.innerHTML = '';
    tip.appendChild(el('b', null, titulo)); if (linha2) tip.appendChild(el('span', null, linha2)); tip.appendChild(el('span', null, valor));
    var r = box.getBoundingClientRect();
    tip.style.left = Math.max(4, Math.min(e.clientX - r.left + 12, r.width - 200)) + 'px';
    tip.style.top = (e.clientY - r.top + 12) + 'px'; tip.hidden = false;
  }
  function desenharGeo(G, tipo) {
    var box = $('mapa-svg'); var velho = box.querySelector('svg'); if (velho) velho.remove();
    paths = {}; geoAtual = tipo;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + G.w + ' ' + G.h); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', tipo === 'BR' ? 'Mapa do Brasil por estado' : 'Mapa dos municípios de ' + NOME_UF[tipo]);
    var g = document.createElementNS(NS, 'g');
    var fonte = tipo === 'BR' ? G.uf : G.mun;
    Object.keys(fonte).forEach(function (k) {
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', fonte[k]);
      p.setAttribute('class', tipo === 'BR' ? 'mp-mun mp-uf' : 'mp-mun'); p.dataset.cod = k; g.appendChild(p); paths[k] = p;
    });
    svg.appendChild(g);
    if (tipo !== 'BR') {
      var gb = document.createElementNS(NS, 'g');
      Object.keys(G.meso).forEach(function (k) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', G.meso[k]); p.setAttribute('class', 'mp-meso'); gb.appendChild(p); });
      svg.appendChild(gb);
    }
    box.insertBefore(svg, tip);
    g.addEventListener('mousemove', dica);
    g.addEventListener('mouseleave', function () { tip.hidden = true; });
    g.addEventListener('click', function (e) {
      var cod = e.target.dataset && e.target.dataset.cod; if (!cod) return;
      dica(e);
      if (geoAtual === 'BR') abrirUf(cod); else escolherMun(st.mun === cod ? '' : cod);
    });
  }
  function dica(e) {
    var cod = e.target.dataset && e.target.dataset.cod; if (!cod) { tip.hidden = true; return; }
    if (geoAtual === 'BR') { var t = somaPor(function (c) { return R.mun[c][2]; }); mostrarTip(e, NOME_UF[cod], 'Toque para abrir o estado', textoValor(t[cod] || 0)); }
    else { var m = R.mun[cod]; if (!m) return; mostrarTip(e, m[0], R.meso[m[1]], textoValor(valorMun(cod))); }
  }
  function pintar() {
    var vals = {}, chaves = Object.keys(paths);
    if (geoAtual === 'BR') { var t = somaPor(function (c) { return R.mun[c][2]; }); chaves.forEach(function (k) { vals[k] = t[k] || 0; }); }
    else chaves.forEach(function (k) { vals[k] = valorMun(k); });
    var q = quebras(chaves.map(function (k) { return vals[k]; }));
    chaves.forEach(function (k) { var p = paths[k]; p.style.fill = CORES[classe(vals[k], q)]; p.classList.toggle('mp-sel', k === st.mun); });
    legenda(q);
    tabelas();
  }
  function legenda(q) {
    var leg = $('mapa-legenda'); leg.innerHTML = '';
    var oleo = st.metrica === 'oleo', dv = oleo ? 1e6 : 1, dec = oleo ? 1 : 0;
    var lim = [0].concat(q);
    for (var i = 0; i <= q.length; i++) {
      var it = el('span', 'mp-leg-it'); var sw = el('i'); sw.style.background = CORES[i + 1]; it.appendChild(sw);
      var a = i === 0 ? (oleo ? 0 : 1) : lim[i] + (oleo ? 0 : 1), b = q[i];
      var txt = b == null ? 'acima de ' + fmt(lim[i] / dv, dec) : (Math.round(a / dv * 10) >= Math.round(b / dv * 10) ? fmt(b / dv, dec) : fmt(a / dv, dec) + '–' + fmt(b / dv, dec));
      it.appendChild(document.createTextNode(txt)); leg.appendChild(it);
    }
    var z = el('span', 'mp-leg-it'); var sz = el('i'); sz.style.background = CORES[0]; z.appendChild(sz); z.appendChild(document.createTextNode(oleo ? 'sem dado' : 'nenhuma')); leg.appendChild(z);
    leg.appendChild(el('span', 'mp-leg-un', (oleo ? 'milhões de litros de óleo de motor por ano' : 'empresas') + (geoAtual === 'BR' ? ' por estado' : ' por município')));
  }

  // ---------- tabelas ----------
  function tabelas() {
    var noUf = !!st.uf, filtro = function (c) { return !noUf || R.mun[c][2] === st.uf; };
    var grupos = somaPor(function (c) { return filtro(c) ? (noUf ? R.mun[c][1] : R.mun[c][2]) : null; });
    var tot = 0; Object.keys(grupos).forEach(function (k) { tot += grupos[k]; });
    var onde = noUf ? 'em ' + NOME_UF[st.uf] : 'no Brasil';
    $('mapa-total').textContent = st.metrica === 'oleo'
      ? fmt(tot / 1e6, 1) + ' milhões de litros de óleo de motor por ano ' + onde + ' (estimativa Castilha, todos os veículos; o segmento escolhido vale para a lista)'
      : fmt(tot, 0) + ' empresas ' + onde + ' no filtro atual';
    $('mapa-tit-reg').textContent = noUf ? 'Por mesorregião' : 'Por estado';
    $('mapa-th-reg').textContent = noUf ? 'Mesorregião' : 'Estado';
    $('mapa-th-pct').textContent = noUf ? '% do estado' : '% do Brasil';
    var tb = $('tb-meso'); tb.innerHTML = '';
    Object.keys(grupos).sort(function (a, b) { return grupos[b] - grupos[a]; }).forEach(function (k) {
      var tr = el('tr'), td = el('td');
      if (noUf) td.textContent = R.meso[k] || '—';
      else { var a = el('a', null, NOME_UF[k]); a.href = '#mapa'; a.addEventListener('click', function (e) { e.preventDefault(); abrirUf(k); }); td.appendChild(a); }
      tr.appendChild(td);
      tr.appendChild(el('td', 'num', st.metrica === 'oleo' ? fmt(grupos[k] / 1e6, 1) : fmt(grupos[k], 0)));
      tr.appendChild(el('td', 'num', tot ? fmt(grupos[k] / tot * 100, 1) + '%' : '—'));
      tb.appendChild(tr);
    });
    $('mapa-tit-top').textContent = 'As 15 maiores cidades' + (noUf ? ' de ' + NOME_UF[st.uf] : ' do Brasil');
    var tbm = $('tb-top-mun'); tbm.innerHTML = '';
    R.codigos.filter(filtro).map(function (c) { return [c, valorMun(c)]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 15).forEach(function (p, i) {
      var tr = el('tr'); tr.appendChild(el('td', 'num', String(i + 1)));
      var td = el('td'); var a = el('a', null, R.mun[p[0]][0] + (noUf ? '' : ' (' + R.mun[p[0]][2] + ')')); a.href = '#mapa';
      a.addEventListener('click', function (e) { e.preventDefault(); var c = p[0]; if (st.uf !== R.mun[c][2]) abrirUf(R.mun[c][2], c); else escolherMun(c); });
      td.appendChild(a); tr.appendChild(td);
      tr.appendChild(el('td', null, R.meso[R.mun[p[0]][1]] || '—'));
      tr.appendChild(el('td', 'num', st.metrica === 'oleo' ? fmt(p[1] / 1e6, 2) : fmt(p[1], 0))); tbm.appendChild(tr);
    });
  }

  // ---------- navegação Brasil / estado ----------
  function abrirBrasil() {
    st.uf = ''; st.mun = ''; $('mapa-uf').value = ''; $('mapa-voltar').hidden = true;
    $('mapa-titulo').textContent = 'Onde está o cliente — Brasil';
    $('mapa-sel').textContent = 'Toque num estado para abrir os municípios.';
    json('../assets/mapa/geo-BR.json').then(function (G) { if (st.uf) return; desenharGeo(G, 'BR'); pintar(); });
  }
  function abrirUf(uf, mun) {
    st.uf = uf; st.mun = mun || ''; $('mapa-uf').value = uf; $('mapa-voltar').hidden = false;
    $('mapa-titulo').textContent = 'Onde está o cliente — ' + NOME_UF[uf];
    $('mapa-sel').textContent = 'Carregando ' + NOME_UF[uf] + '…';
    json('../assets/mapa/geo-' + uf + '.json').then(function (G) {
      if (st.uf !== uf) return;
      desenharGeo(G, uf); pintar(); infoSel();
      if (TEM_LISTA) trocarUfLista(uf, mun ? R.mun[mun][1] : (st.listaUf === uf ? st.meso : R.meso_padrao[uf]));
    });
  }
  function infoSel() {
    if (!st.uf) return;
    $('mapa-sel').textContent = st.mun ? 'Selecionado: ' + R.mun[st.mun][0] + ' (' + (R.meso[R.mun[st.mun][1]] || st.uf) + '). Toque de novo para limpar.'
      : (TEM_LISTA ? 'Toque num município para ver as empresas dele.' : 'Toque ou passe o mouse no município para ver o número.');
  }
  function escolherMun(cod) {
    st.mun = cod; pintar(); infoSel();
    if (TEM_LISTA) {
      if (cod) { var m = R.mun[cod][1]; if (st.meso !== m || st.listaUf !== st.uf) trocarUfLista(st.uf, m); else filtrarLista(); $('mapa-lista').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else filtrarLista();
    }
  }

  // ---------- filtros ----------
  function ufsOrdenadas() { return Object.keys(NOME_UF).sort(function (a, b) { return NOME_UF[a].localeCompare(NOME_UF[b], 'pt-BR'); }); }
  function preencherSubs() {
    var s = $('mapa-sub'); s.innerHTML = '';
    s.appendChild(new Option(st.grupo ? 'Todos os tipos' : '—', ''));
    var g = R.grupos.find(function (x) { return x.id === st.grupo; });
    (g ? g.subs : []).forEach(function (x) { s.appendChild(new Option(x, x)); });
    s.disabled = !g;
  }
  function montarFiltros() {
    var su = $('mapa-uf');
    su.appendChild(new Option('Brasil (por estado)', ''));
    ufsOrdenadas().forEach(function (u) { su.appendChild(new Option(NOME_UF[u], u)); });
    su.addEventListener('change', function () { if (su.value) abrirUf(su.value); else abrirBrasil(); });
    $('mapa-voltar').addEventListener('click', abrirBrasil);
    var sg = $('mapa-grupo');
    sg.appendChild(new Option('Todos os segmentos', ''));
    R.grupos.forEach(function (g) { sg.appendChild(new Option(g.nome, g.id)); });
    sg.value = st.grupo;
    sg.addEventListener('change', function () { st.grupo = sg.value; st.sub = ''; preencherSubs(); atualizar(); });
    $('mapa-sub').addEventListener('change', function () { st.sub = $('mapa-sub').value; atualizar(); });
    preencherSubs();
    var sm = $('mapa-metrica'); if (sm) sm.addEventListener('change', function () { st.metrica = sm.value; pintar(); });
  }
  function atualizar() { pintar(); if (TEM_LISTA && st.meso) carregarLista(); }

  // ---------- lista ----------
  var L = { rows: [], filtradas: [], pag: 0, ordem: null };
  function mesosDaUf(uf) {
    var vistos = {}, out = [];
    R.codigos.forEach(function (c) { var m = R.mun[c]; if (m[2] === uf && !vistos[m[1]] && R.meso[m[1]]) { vistos[m[1]] = 1; out.push(m[1]); } });
    return out.sort(function (a, b) { return R.meso[a].localeCompare(R.meso[b], 'pt-BR'); });
  }
  function trocarUfLista(uf, meso) {
    st.listaUf = uf; $('lista-uf').value = uf;
    var sm = $('lista-meso'); sm.innerHTML = '';
    mesosDaUf(uf).forEach(function (m) { sm.appendChild(new Option(R.meso[m], m)); });
    st.meso = meso || R.meso_padrao[uf]; sm.value = st.meso;
    carregarLista();
  }
  function carregarLista() {
    L.pag = 0;
    var gs = st.grupo ? [st.grupo] : R.grupos.map(function (g) { return g.id; });
    var ids = gs.map(function (g) { return R.grupos.findIndex(function (x) { return x.id === g; }); });
    var m = st.meso, chave = m + ':' + ids.join(','); L.chave = chave;
    $('lista-contagem').textContent = 'Carregando empresas…';
    Promise.all(ids.map(function (i) { return json('mapa/lista-' + m + '-' + i + '.json').catch(function () { return { cols: null, data: [] }; }); }))
      .then(function (ds) {
        if (L.chave !== chave) return;
        var cols = (ds.find(function (d) { return d.cols; }) || {}).cols;
        L.rows = [];
        if (cols) {
          var ix = {}; cols.forEach(function (c, i) { ix[c] = i; }); L.ix = ix;
          ds.forEach(function (d) { d.data.forEach(function (r) { if (r._q == null) r._q = norm(r[ix.nome] + ' ' + r[ix.razao] + ' ' + (ix.cnpj != null ? r[ix.cnpj] : '')); L.rows.push(r); }); });
        }
        if (!L.ix) L.ix = { nome: 0 };
        filtrarLista();
      }).catch(function (e) { console.error(e); $('lista-contagem').textContent = 'Não consegui carregar a lista. Recarregue a página.'; });
  }
  function filtrarLista() {
    var ix = L.ix; if (!ix) return;
    var q = norm($('lista-q').value), porte = $('lista-porte').value;
    var mun = st.mun && R.mun[st.mun][1] === st.meso ? st.mun : '';
    L.filtradas = L.rows.filter(function (r) {
      if (st.grupo && r[ix.grupo] !== st.grupo) return false;
      if (st.sub && r[ix.sub] !== st.sub) return false;
      if (mun && r[ix.cod_mun] !== mun) return false;
      if (porte && r[ix.porte] !== porte) return false;
      if (q && r._q.indexOf(q) < 0) return false;
      return true;
    });
    if (L.ordem) { var k = ix[L.ordem.k], dir = L.ordem.dir; L.filtradas.sort(function (a, b) { return String(a[k]).localeCompare(String(b[k]), 'pt-BR') * dir; }); }
    L.pag = 0; desenharLista(mun);
  }
  function colunasTabela() {
    var c = [['nome', 'Empresa'], ['sub', 'Tipo'], ['municipio', 'Município'], ['bairro', 'Bairro'], ['porte', 'Porte']];
    if (CORP) c = c.concat([['cnpj', 'CNPJ'], ['endereco', 'Endereço'], ['cep', 'CEP'], ['telefone', 'Telefone'], ['email', 'E-mail']]);
    return c;
  }
  function cnpjFmt(s) { s = String(s || ''); return s.length === 14 ? s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : s; }
  function lugar(mun) { return mun ? R.mun[mun][0] + ' (' + R.mun[mun][2] + ')' : (R.meso[st.meso] || '') + ' (' + st.listaUf + ')'; }
  function desenharLista(mun) {
    var ix = L.ix, tb = $('tb-lista'); tb.innerHTML = '';
    var n = L.filtradas.length, ini = L.pag * POR_PAG, pedaco = L.filtradas.slice(ini, ini + POR_PAG);
    $('lista-contagem').textContent = fmt(n, 0) + (n === 1 ? ' empresa' : ' empresas') + ' em ' + lugar(mun) + (n ? ' · mostrando ' + fmt(ini + 1, 0) + '–' + fmt(Math.min(n, ini + POR_PAG), 0) : '');
    pedaco.forEach(function (r) {
      var tr = el('tr');
      colunasTabela().forEach(function (c) {
        var v = r[ix[c[0]]];
        if (c[0] === 'nome') { var td = el('td'); td.appendChild(el('b', null, v)); if (r[ix.razao] && r[ix.razao] !== v) td.appendChild(el('span', 'lista-razao', r[ix.razao])); tr.appendChild(td); return; }
        if (c[0] === 'cnpj') v = cnpjFmt(v);
        tr.appendChild(el('td', c[0] === 'cep' || c[0] === 'cnpj' || c[0] === 'telefone' ? 'num' : null, v || '—'));
      });
      tb.appendChild(tr);
    });
    var pg = $('lista-pag'); pg.innerHTML = '';
    var tp = Math.ceil(n / POR_PAG);
    if (tp > 1) {
      var a = el('button', null, '← Anterior'); a.type = 'button'; a.disabled = L.pag === 0; a.onclick = function () { L.pag--; desenharLista(mun); };
      var b = el('button', null, 'Próxima →'); b.type = 'button'; b.disabled = L.pag >= tp - 1; b.onclick = function () { L.pag++; desenharLista(mun); };
      pg.appendChild(a); pg.appendChild(el('span', null, 'Página ' + (L.pag + 1) + ' de ' + tp)); pg.appendChild(b);
    }
    var be = $('lista-export'); be.disabled = !n;
    be.textContent = !CORP && n > LIMITE_EXPORT ? 'Baixar as primeiras ' + fmt(LIMITE_EXPORT, 0) + ' (CSV)' : 'Baixar lista (CSV)';
    be.dataset.mun = mun || '';
  }
  function exportar() {
    var ix = L.ix, cols = colunasTabela(), mun = $('lista-export').dataset.mun;
    var cab = cols.map(function (c) { return c[1]; });
    cab.splice(1, 0, 'Razão social'); cab.splice(3, 0, 'Segmento'); cab.splice(5, 0, 'UF', 'Mesorregião');
    var out = [cab];
    L.filtradas.slice(0, LIMITE_EXPORT).forEach(function (r) {
      var l = cols.map(function (c) { return c[0] === 'cnpj' ? cnpjFmt(r[ix.cnpj]) : (r[ix[c[0]]] || ''); });
      l.splice(1, 0, r[ix.razao] || ''); l.splice(3, 0, r[ix.grupo]); l.splice(5, 0, st.listaUf, R.meso[st.meso] || '');
      out.push(l);
    });
    var csv = '﻿' + out.map(function (l) { return l.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    var nome = 'painel-castilha-empresas-' + norm(lugar(mun)).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.csv';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function montarLista() {
    var su = $('lista-uf');
    ufsOrdenadas().forEach(function (u) { su.appendChild(new Option(NOME_UF[u], u)); });
    su.addEventListener('change', function () { if (st.mun && R.mun[st.mun][2] !== su.value) { st.mun = ''; if (st.uf) { pintar(); infoSel(); } } trocarUfLista(su.value); });
    $('lista-meso').addEventListener('change', function () { st.meso = $('lista-meso').value; if (st.mun && R.mun[st.mun][1] !== st.meso) { st.mun = ''; if (st.uf) { pintar(); infoSel(); } } carregarLista(); });
    var t; $('lista-q').addEventListener('input', function () { clearTimeout(t); t = setTimeout(filtrarLista, 150); });
    $('lista-porte').addEventListener('change', filtrarLista);
    $('lista-export').addEventListener('click', exportar);
    var thr = $('lista-cab'); thr.innerHTML = '';
    colunasTabela().forEach(function (c) {
      var th = el('th', 'ord', c[1]); th.tabIndex = 0;
      function ord() { var dir = L.ordem && L.ordem.k === c[0] ? -L.ordem.dir : 1; L.ordem = { k: c[0], dir: dir }; thr.querySelectorAll('th').forEach(function (x) { x.removeAttribute('aria-sort'); }); th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); filtrarLista(); }
      th.addEventListener('click', ord); th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ord(); } });
      thr.appendChild(th);
    });
    trocarUfLista('SP');
  }

  // ---------- início (só quando a aba abre) ----------
  window.__abrirMapa = function () {
    if (carregado) return; carregado = true;
    montarTip();
    json('mapa/resumo.json').then(function (r) {
      R = r; R.idx = {}; R.chaves.forEach(function (k, i) { R.idx[k] = i; });
      R.codigos = Object.keys(R.mun);
      document.querySelectorAll('.mapa-data').forEach(function (e) { e.textContent = R.fontes; });
      ['postos', 'oficinas', 'industrias', 'total'].forEach(function (k) { var e = $('mk-' + k); if (e) e.textContent = fmt(R.kpis[k], 0); });
      montarFiltros();
      if (TEM_LISTA) montarLista();
      abrirBrasil();
    }).catch(function (e) { console.error(e); $('mapa-total').textContent = 'Não consegui carregar o mapa. Recarregue a página.'; });
  };
  if (!sec.hidden) window.__abrirMapa();
})();
