/* Painel do Castilha — aba "Onde está o cliente" (mapa de SP + listas por plano).
   Dados: mapa/resumo.json (todos os planos) e mapa/lista-<mesorregião>.json
   (Customizado e Corporate). Geometria: ../assets/mapa-sp.json. */
(function () {
  'use strict';
  var sec = document.getElementById('mapa');
  if (!sec || !document.getElementById('painel')) return;
  var PLANO = document.body.getAttribute('data-plano') || 'basico';
  var TEM_LISTA = PLANO === 'customizado' || PLANO === 'corporate';
  var CORP = PLANO === 'corporate';
  var LIMITE_EXPORT = CORP ? Infinity : 500;
  var POR_PAG = 50;

  var nfc = {};
  function nf(d) { return nfc[d] || (nfc[d] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })); }
  function fmt(v, d) { return v == null || isNaN(v) ? '—' : nf(d || 0).format(v); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function $(id) { return document.getElementById(id); }
  function json(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }

  var R = null, G = null, carregado = false;
  var st = { grupo: 'Postos', sub: '', metrica: 'qtd', mun: '', meso: '' };
  var CORES = ['#EEF2F7', '#C9D6E6', '#8CA6C6', '#4F6F98', '#2F4B73', '#1B2A41'];

  // ---------- contagens ----------
  function chaveAtual() { return st.sub ? 'S:' + st.grupo + '|' + st.sub : (st.grupo ? 'G:' + st.grupo : 'T'); }
  function valorMun(cod) {
    if (st.metrica === 'oleo') return R.oleo ? R.oleo[cod] || 0 : 0;
    var ki = R.idx[chaveAtual()]; var c = R.cont[cod];
    return ki == null || !c ? 0 : c[ki] || 0;
  }
  function quebras(vals) {
    var v = vals.filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    if (!v.length) return [];
    var q = []; for (var i = 1; i < 5; i++) q.push(v[Math.min(v.length - 1, Math.floor(v.length * i / 5))]);
    return q;
  }
  function classe(v, q) { if (!v) return 0; var i = 0; while (i < q.length && v > q[i]) i++; return i + 1; }
  function un() { return st.metrica === 'oleo' ? 'L/ano' : 'empresas'; }

  // ---------- mapa ----------
  var svg, paths = {}, tip;
  function montarMapa() {
    var box = $('mapa-svg');
    var NS = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + G.w + ' ' + G.h);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Mapa dos municípios de São Paulo colorido pela quantidade de empresas do filtro');
    var gm = document.createElementNS(NS, 'g');
    Object.keys(G.mun).forEach(function (cod) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', G.mun[cod]); p.setAttribute('class', 'mp-mun'); p.dataset.cod = cod;
      gm.appendChild(p); paths[cod] = p;
    });
    var gb = document.createElementNS(NS, 'g'); gb.setAttribute('class', 'mp-meso-g');
    Object.keys(G.meso).forEach(function (cod) {
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', G.meso[cod]); p.setAttribute('class', 'mp-meso'); gb.appendChild(p);
    });
    svg.appendChild(gm); svg.appendChild(gb); box.appendChild(svg);
    tip = el('div', 'mp-tip'); tip.hidden = true; box.appendChild(tip);
    function mostrarTip(e) {
      var cod = e.target.dataset && e.target.dataset.cod; if (!cod) { tip.hidden = true; return; }
      var m = R.mun[cod];
      tip.innerHTML = '';
      tip.appendChild(el('b', null, m[0]));
      tip.appendChild(el('span', null, R.meso[m[1]]));
      tip.appendChild(el('span', null, fmt(valorMun(cod), 0) + ' ' + un()));
      var r = box.getBoundingClientRect();
      tip.style.left = Math.min(e.clientX - r.left + 12, r.width - 190) + 'px';
      tip.style.top = (e.clientY - r.top + 12) + 'px';
      tip.hidden = false;
    }
    gm.addEventListener('mousemove', mostrarTip);
    gm.addEventListener('mouseleave', function () { tip.hidden = true; });
    gm.addEventListener('click', function (e) {
      var cod = e.target.dataset && e.target.dataset.cod; if (!cod) return;
      mostrarTip(e);
      escolherMun(st.mun === cod ? '' : cod);
    });
  }
  function pintar() {
    var cods = Object.keys(paths);
    var vals = cods.map(valorMun), q = quebras(vals);
    cods.forEach(function (c, i) {
      var p = paths[c]; p.style.fill = CORES[classe(vals[i], q)];
      p.classList.toggle('mp-sel', c === st.mun);
    });
    var leg = $('mapa-legenda'); leg.innerHTML = '';
    var lim = [0].concat(q);
    for (var i = 0; i <= q.length; i++) {
      var it = el('span', 'mp-leg-it');
      var sw = el('i'); sw.style.background = CORES[i + 1]; it.appendChild(sw);
      var a = i === 0 ? 1 : Math.floor(lim[i]) + 1, b = q[i];
      it.appendChild(document.createTextNode(b == null ? 'acima de ' + fmt(lim[i], 0) : (Math.round(a) >= Math.round(b) ? fmt(b, 0) : fmt(a, 0) + '–' + fmt(b, 0))));
      leg.appendChild(it);
    }
    var z = el('span', 'mp-leg-it'); var sz = el('i'); sz.style.background = CORES[0]; z.appendChild(sz); z.appendChild(document.createTextNode('nenhuma')); leg.appendChild(z);
    var u = el('span', 'mp-leg-un', st.metrica === 'oleo' ? 'litros de óleo de motor por ano' : 'empresas por município'); leg.appendChild(u);
    resumo(cods, vals);
  }

  // ---------- rankings ----------
  function resumo(cods, vals) {
    var tot = 0, porMeso = {};
    cods.forEach(function (c, i) { tot += vals[i]; var m = R.mun[c][1]; porMeso[m] = (porMeso[m] || 0) + vals[i]; });
    $('mapa-total').textContent = st.metrica === 'oleo' ? fmt(tot / 1e6, 1) + ' milhões de litros de óleo de motor por ano em São Paulo (estimativa Castilha, todos os veículos; o segmento escolhido vale para a lista)' : fmt(tot, 0) + ' empresas em São Paulo no filtro atual';
    var tb = $('tb-meso'); tb.innerHTML = '';
    Object.keys(porMeso).sort(function (a, b) { return porMeso[b] - porMeso[a]; }).forEach(function (m) {
      var tr = el('tr'); tr.appendChild(el('td', null, R.meso[m]));
      tr.appendChild(el('td', 'num', fmt(porMeso[m], 0)));
      tr.appendChild(el('td', 'num', tot ? fmt(porMeso[m] / tot * 100, 1) + '%' : '—'));
      tb.appendChild(tr);
    });
    var tbm = $('tb-top-mun'); tbm.innerHTML = '';
    cods.map(function (c, i) { return [c, vals[i]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 15).forEach(function (p, i) {
      var tr = el('tr'); tr.appendChild(el('td', 'num', String(i + 1)));
      var td = el('td'); var a = el('a', null, R.mun[p[0]][0]); a.href = '#mapa'; a.addEventListener('click', function (e) { e.preventDefault(); escolherMun(p[0]); }); td.appendChild(a); tr.appendChild(td);
      tr.appendChild(el('td', null, R.meso[R.mun[p[0]][1]]));
      tr.appendChild(el('td', 'num', fmt(p[1], 0))); tbm.appendChild(tr);
    });
  }

  // ---------- filtros ----------
  function preencherSubs() {
    var s = $('mapa-sub'); s.innerHTML = '';
    s.appendChild(new Option(st.grupo ? 'Todos os tipos' : '—', ''));
    var g = R.grupos.find(function (x) { return x.id === st.grupo; });
    (g ? g.subs : []).forEach(function (x) { s.appendChild(new Option(x, x)); });
    s.disabled = !g;
  }
  function montarFiltros() {
    var sg = $('mapa-grupo');
    sg.appendChild(new Option('Todos os segmentos', ''));
    R.grupos.forEach(function (g) { sg.appendChild(new Option(g.nome, g.id)); });
    sg.value = st.grupo;
    sg.addEventListener('change', function () { st.grupo = sg.value; st.sub = ''; preencherSubs(); atualizar(); });
    $('mapa-sub').addEventListener('change', function () { st.sub = $('mapa-sub').value; atualizar(); });
    preencherSubs();
    var sm = $('mapa-metrica');
    if (sm) {
      sm.addEventListener('change', function () { st.metrica = sm.value; pintar(); });
    }
  }
  function atualizar() { pintar(); if (TEM_LISTA && st.meso) trocarMeso(st.meso); }
  function escolherMun(cod) {
    st.mun = cod; pintar();
    var info = $('mapa-sel');
    if (cod) { info.textContent = 'Selecionado: ' + R.mun[cod][0] + ' (' + R.meso[R.mun[cod][1]] + '). Clique de novo para limpar.'; }
    else info.textContent = 'Clique num município para ver as empresas dele.';
    if (TEM_LISTA) {
      if (cod) { var m = R.mun[cod][1]; if (st.meso !== m) { $('lista-meso').value = m; trocarMeso(m); return; } }
      filtrarLista();
      if (cod) $('mapa-lista').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ---------- lista ----------
  var L = { rows: [], cols: [], filtradas: [], pag: 0, ordem: null }, cacheMeso = {};
  function arquivosLista() {
    var gs = st.grupo ? [st.grupo] : R.grupos.map(function (g) { return g.id; });
    return gs.map(function (g) { return R.grupos.findIndex(function (x) { return x.id === g; }); });
  }
  function trocarMeso(m) {
    st.meso = m; L.pag = 0;
    var ids = arquivosLista(), chave = m + ':' + ids.join(',');
    L.chave = chave;
    $('lista-contagem').textContent = 'Carregando empresas…';
    Promise.all(ids.map(function (i) {
      var u = 'mapa/lista-' + m + '-' + i + '.json';
      return cacheMeso[u] || (cacheMeso[u] = json(u).catch(function () { return { cols: null, data: [] }; }));
    })).then(function (ds) {
      if (L.chave !== chave) return;
      var cols = (ds.find(function (d) { return d.cols; }) || {}).cols;
      L.rows = [];
      if (cols) {
        L.cols = cols; var ix = {}; cols.forEach(function (c, i) { ix[c] = i; }); L.ix = ix;
        ds.forEach(function (d) { d.data.forEach(function (r) { if (r._q == null) r._q = norm(r[ix.nome] + ' ' + r[ix.razao] + ' ' + (ix.cnpj != null ? r[ix.cnpj] : '')); L.rows.push(r); }); });
      }
      if (!L.ix) { $('lista-contagem').textContent = 'Nenhuma empresa neste filtro.'; return; }
      filtrarLista();
    }).catch(function (e) { console.error(e); $('lista-contagem').textContent = 'Não consegui carregar a lista. Recarregue a página.'; });
  }
  function filtrarLista() {
    if (!L.ix) return;
    var ix = L.ix, q = norm($('lista-q').value), porte = $('lista-porte').value;
    L.filtradas = L.rows.filter(function (r) {
      if (st.grupo && r[ix.grupo] !== st.grupo) return false;
      if (st.sub && r[ix.sub] !== st.sub) return false;
      if (st.mun && r[ix.cod_mun] !== st.mun) return false;
      if (porte && r[ix.porte] !== porte) return false;
      if (q && r._q.indexOf(q) < 0) return false;
      return true;
    });
    if (L.ordem) { var k = ix[L.ordem.k], dir = L.ordem.dir; L.filtradas.sort(function (a, b) { return String(a[k]).localeCompare(String(b[k]), 'pt-BR') * dir; }); }
    L.pag = 0; desenharLista();
  }
  function colunasTabela() {
    var c = [['nome', 'Empresa'], ['sub', 'Tipo'], ['municipio', 'Município'], ['bairro', 'Bairro'], ['porte', 'Porte']];
    if (CORP) c = c.concat([['cnpj', 'CNPJ'], ['endereco', 'Endereço'], ['cep', 'CEP'], ['telefone', 'Telefone'], ['email', 'E-mail']]);
    return c;
  }
  function cnpjFmt(s) { s = String(s || ''); return s.length === 14 ? s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : s; }
  function desenharLista() {
    var ix = L.ix, tb = $('tb-lista'); tb.innerHTML = '';
    var n = L.filtradas.length, ini = L.pag * POR_PAG, pedaco = L.filtradas.slice(ini, ini + POR_PAG);
    $('lista-contagem').textContent = fmt(n, 0) + (n === 1 ? ' empresa' : ' empresas') + ' em ' + (st.mun ? R.mun[st.mun][0] : R.meso[st.meso]) + (n ? ' · mostrando ' + fmt(ini + 1, 0) + '–' + fmt(Math.min(n, ini + POR_PAG), 0) : '');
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
      var a = el('button', null, '← Anterior'); a.type = 'button'; a.disabled = L.pag === 0; a.onclick = function () { L.pag--; desenharLista(); };
      var b = el('button', null, 'Próxima →'); b.type = 'button'; b.disabled = L.pag >= tp - 1; b.onclick = function () { L.pag++; desenharLista(); };
      pg.appendChild(a); pg.appendChild(el('span', null, 'Página ' + (L.pag + 1) + ' de ' + tp)); pg.appendChild(b);
    }
    var be = $('lista-export');
    be.disabled = !n;
    be.textContent = !CORP && n > LIMITE_EXPORT ? 'Baixar as primeiras ' + fmt(LIMITE_EXPORT, 0) + ' (CSV)' : 'Baixar lista (CSV)';
  }
  function exportar() {
    var ix = L.ix, cols = colunasTabela();
    var linhas = L.filtradas.slice(0, LIMITE_EXPORT);
    var cab = cols.map(function (c) { return c[1]; });
    cab.splice(1, 0, 'Razão social'); cab.splice(3, 0, 'Segmento'); cab.splice(5, 0, 'Mesorregião');
    var out = [cab];
    linhas.forEach(function (r) {
      var l = cols.map(function (c) { return c[0] === 'cnpj' ? cnpjFmt(r[ix.cnpj]) : (r[ix[c[0]]] || ''); });
      l.splice(1, 0, r[ix.razao] || ''); l.splice(3, 0, r[ix.grupo]); l.splice(5, 0, R.meso[st.meso]);
      out.push(l);
    });
    var csv = '﻿' + out.map(function (l) { return l.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    var nome = 'painel-castilha-empresas-' + norm(st.mun ? R.mun[st.mun][0] : R.meso[st.meso]).replace(/[^A-Z0-9]+/g, '-').toLowerCase() + '.csv';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function montarLista() {
    var sm = $('lista-meso');
    Object.keys(R.meso).sort(function (a, b) { return R.meso[a].localeCompare(R.meso[b], 'pt-BR'); }).forEach(function (m) { sm.appendChild(new Option(R.meso[m], m)); });
    sm.addEventListener('change', function () { if (st.mun && R.mun[st.mun][1] !== sm.value) { st.mun = ''; pintar(); $('mapa-sel').textContent = 'Clique num município para ver as empresas dele.'; } trocarMeso(sm.value); });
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
    sm.value = R.meso_padrao; trocarMeso(R.meso_padrao);
  }

  // ---------- início (só quando a aba abre) ----------
  window.__abrirMapa = function () {
    if (carregado) return; carregado = true;
    Promise.all([json('mapa/resumo.json'), json('../assets/mapa-sp.json')]).then(function (a) {
      R = a[0]; G = a[1];
      R.idx = {}; R.chaves.forEach(function (k, i) { R.idx[k] = i; });
      document.querySelectorAll('.mapa-data').forEach(function (e) { e.textContent = R.fontes; });
      ['postos', 'oficinas', 'industrias', 'total'].forEach(function (k) { var e = $('mk-' + k); if (e) e.textContent = fmt(R.kpis[k], 0); });
      montarMapa(); montarFiltros(); pintar();
      if (TEM_LISTA) montarLista();
    }).catch(function (e) { console.error(e); $('mapa-total').textContent = 'Não consegui carregar o mapa. Recarregue a página.'; });
  };
  if (!sec.hidden) window.__abrirMapa();
})();
