/* Painel do Castilha — scripts. Números vêm de data/dados.js; aqui só se calcula e desenha. */
(function () {
  'use strict';
  var CFG = window.CONFIG || {};

  // ---------- 1. Acesso: só dentro da área de membros (iframe) ----------
  function dentroDeIframe() { try { return window.self !== window.top; } catch (e) { return true; } }
  function acessoLocal() {
    var h = location.hostname;
    return location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
  }
  var liberado = (!CFG.EXIGIR_AREA_DE_MEMBROS || dentroDeIframe() || acessoLocal()) && !!document.getElementById('painel');
  var mail = CFG.CONTATO || 'castilha@asap-deal.com';
  if (!liberado) {
    var b = document.getElementById('bloqueio');
    document.getElementById('bloqueio-venda').href = CFG.URL_VENDA || '#';
    var m = document.getElementById('bloqueio-mail'); m.href = 'mailto:' + mail; m.textContent = mail;
    b.hidden = false;
    var p = document.getElementById('painel'); if (p) p.remove();
    return;
  }
  document.getElementById('painel').hidden = false;
  document.querySelectorAll('.contato-mail').forEach(function (a) { a.href = 'mailto:' + mail; a.textContent = mail; });
  document.querySelectorAll('.site-url').forEach(function (s) { s.textContent = String(CFG.SITE_URL || '').replace(/^https?:\/\//, ''); });
  // links externos dentro do iframe abrem fora dele
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) { a.target = '_top'; });
  document.querySelectorAll('a.upgrade').forEach(function (a) { a.href = CFG.URL_UPGRADE || CFG.URL_VENDA || '#'; a.target = '_top'; });
  // submenu: some com os atalhos de blocos que não estão neste plano
  document.querySelectorAll('.subnav a').forEach(function (a) { if (!document.getElementById(a.getAttribute('href').slice(1))) a.remove(); });

  // ---------- 2. Formatação pt-BR ----------
  var nfCache = {};
  function nf(dec) { return nfCache[dec] || (nfCache[dec] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec })); }
  function fmt(v, dec) { if (dec == null) dec = 1; return (v == null || isNaN(v)) ? '—' : nf(dec).format(v); }
  function sgn(v, dec) { if (v == null || isNaN(v)) return '—'; return (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), dec == null ? 1 : dec); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim(); }
  function dataBR(iso) { var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

  // ---------- 3. Dados ----------
  var D = window.DADOS || { bases: {} };
  var PEND = window.PENDENTE || {};
  var B = {};
  Object.keys(D.bases).forEach(function (k) {
    var b = D.bases[k];
    if (b.cols) B[k] = b.data.map(function (r) { var o = {}; b.cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
    else B[k] = b.rows;
  });
  if (typeof Proxy === 'function') B = new Proxy(B, { get: function (o, k) { return k in o ? o[k] : []; } });
  function linha(base, campo, valor) { return (B[base] || []).find(function (r) { return String(r[campo]) === String(valor); }); }

  // Números PENDENTE DECISÃO THIAGO (ver data/dados.js)
  (function () {
    var a = linha('numero_afiado_2025', 'id', 'acabados'); if (a && PEND.acabados_2025_mi_l != null) a.base = PEND.acabados_2025_mi_l;
    var m = linha('oleo_motor_grupo', 'grupo', 'Motos'); if (m && PEND.motos_modelo_mi_l != null) m.modelo_municipios_mi_l = PEND.motos_modelo_mi_l;
    document.querySelectorAll('[data-pend]').forEach(function (el) {
      var v = PEND[el.getAttribute('data-pend')];
      el.textContent = el.hasAttribute('data-txt') ? String(v == null ? '—' : v) : fmt(v, Number.isInteger(v) ? 0 : 1);
    });
  })();

  // Cálculos (mesmos do painel original)
  B.var_2026 = (B.parcial_2026 || []).map(function (r) { return { id: r.id, grupo: r.grupo, var_pct: r1((r.v2026 / r.v2025 - 1) * 100) }; });
  (function () {
    var a = linha('serie_mercado', 'ano', 2026), b = linha('serie_mercado', 'ano', 2025);
    B.serie_var_2026 = a && b ? r1((a.mercado_aparente / b.mercado_aparente - 1) * 100) : null;
  })();
  B.conc_total = (B.concessionarias_total || []).slice().sort(function (a, b) { return a.ano - b.ano; }).map(function (r, i, t) {
    return { ano: r.ano, total: r.total, var_pct: i ? r1((r.total / t[i - 1].total - 1) * 100) : null };
  });
  B.conc_pct = (B.concessionarias_tipo || []).map(function (t) { return { tipo: t.tipo, pct_medio: t.oleo_grupo_2025 ? r1(t.y2025 / t.oleo_grupo_2025 * 100) : null }; });
  (function () {
    var ufs = B.oleo_motor_uf || [];
    var tot = ufs.reduce(function (s, r) { return s + r.total_l; }, 0);
    B.share_uf = ufs.map(function (r) { return { uf: r.uf, share_pct: r1(r.total_l / tot * 100) }; });
    var top = ufs.map(function (r) { return r.total_l; }).sort(function (a, b) { return b - a; }).slice(0, 5).reduce(function (s, v) { return s + v; }, 0);
    B.top5_uf_share = r1(top / tot * 100);
  })();
  (function () {
    var t = linha('manutencao_produtos', 'produto', 'Total geral');
    B.manut_var_2026 = t ? r1((t.rs_mi_2026_est / t.rs_mi_2025 - 1) * 100) : null;
  })();
  (function () {
    var a = linha('comb_serie', 'id', '2026a'), b = linha('comb_serie', 'id', '2025');
    B.comb_var_anual = a && b ? ['diesel', 'gasolina_c', 'etanol', 'total'].map(function (p) { return { produto: p, var_pct: r1((a[p] / b[p] - 1) * 100) }; }) : [];
  })();

  // ---------- 4. Números soltos no texto ----------
  document.getElementById('data-atualizacao').textContent = dataBR(D.atualizado);
  document.querySelectorAll('.data-atual').forEach(function (e) { e.textContent = dataBR(D.atualizado); });
  document.querySelectorAll('.n').forEach(function (el) {
    var src = el.getAttribute('data-src'), field = el.getAttribute('data-field'), where = el.getAttribute('data-where');
    var dec = el.hasAttribute('data-dec') ? +el.getAttribute('data-dec') : 1;
    var modo = el.getAttribute('data-fmt') || '';
    var v = B[src];
    if (field) {
      var row = null;
      if (Array.isArray(v)) {
        if (where) { var i = where.indexOf('='); row = linha(src, where.slice(0, i), where.slice(i + 1)); } else row = v[0];
      }
      v = row ? row[field] : null;
    }
    if (modo === 'txt') { el.textContent = v == null ? '—' : String(v).toLowerCase(); return; }
    if (modo === 'pct') {
      el.textContent = sgn(v, dec) + '%';
      if (v > 0) el.classList.add('sobe'); else if (v < 0) el.classList.add('desce');
      return;
    }
    el.textContent = fmt(v, dec);
  });

  // ---------- 5. Tabelas simples ----------
  function tabela(id, rows, cols, rowCls) {
    var tb = document.getElementById(id); if (!tb) return;
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      if (rowCls) { var c = rowCls(r); if (c) tr.className = c; }
      cols.forEach(function (c) {
        var td = document.createElement('td'), v = r[c.k];
        if (c.num) td.className = 'num';
        td.textContent = c.f ? c.f(v, r) : (v == null ? '—' : String(v));
        if (c.sinal && v != null) td.classList.add(v > 0 ? 'sobe' : v < 0 ? 'desce' : '');
        tr.appendChild(td);
      });
      frag.appendChild(tr);
    });
    tb.replaceChildren(frag);
  }
  var n0 = function (v) { return fmt(v, 0); }, n1 = function (v) { return fmt(v, 1); };
  var pct = function (v) { return sgn(v, 1) + '%'; };

  (function () {
    var vm = {}; B.var_2026.forEach(function (r) { vm[r.id] = r.var_pct; });
    tabela('tb-parcial', B.parcial_2026.map(function (r) { return Object.assign({}, r, { var_pct: vm[r.id] }); }),
      [{ k: 'grupo' }, { k: 'v2025', num: 1, f: n1 }, { k: 'v2026', num: 1, f: n1 }, { k: 'var_pct', num: 1, sinal: 1, f: pct }],
      function (r) { return ['lub_sem_basicos', 'total_painel'].indexOf(r.id) >= 0 ? 'forte' : (['motos_4t', 'diesel_motor'].indexOf(r.id) >= 0 ? 'recuo' : ''); });
  })();
  tabela('tb-comb', B.combustiveis_2026, [{ k: 'combustivel' }, { k: 'jan_ago_2026_mil_m3', num: 1, f: n0 }, { k: 'var_jan_ago_pct', num: 1, sinal: 1, f: pct }, { k: 'ano_2025_mil_m3', num: 1, f: n1 }]);
  tabela('tb-grupo', B.oleo_motor_grupo, [{ k: 'grupo' }, { k: 'afiado_mi_l', num: 1, f: n1 }, { k: 'modelo_municipios_mi_l', num: 1, f: n1 }, { k: 'frota_circulante', num: 1, f: n0 }, { k: 'l_por_veiculo_modelo', num: 1, f: n1 }]);
  tabela('tb-canais-leves', B.canais_leves.slice().sort(function (a, b) { return b.ano - a.ano; }),
    [{ k: 'ano' }, { k: 'total', num: 1, f: n1 }, { k: 'oficinas', num: 1, f: n1 }, { k: 'postos', num: 1, f: n1 }, { k: 'autocenter', num: 1, f: n1 }, { k: 'concessionarias', num: 1, f: n1 }, { k: 'faca_voce_mesmo', num: 1, f: n1 }, { k: 'frotas', num: 1, f: n1 }]);
  tabela('tb-canais-grupos', B.canais_grupos_2025,
    [{ k: 'grupo' }, { k: 'oficinas', num: 1, f: n1 }, { k: 'postos', num: 1, f: n1 }, { k: 'autocenter', num: 1, f: n1 }, { k: 'concessionarias', num: 1, f: n1 }, { k: 'faca_voce_mesmo', num: 1, f: n1 }, { k: 'frotas', num: 1, f: n1 }, { k: 'total', num: 1, f: n1 }]);
  (function () {
    var pm = {}; B.conc_pct.forEach(function (r) { pm[r.tipo] = r.pct_medio; });
    tabela('tb-conc', B.concessionarias_tipo.map(function (r) { return Object.assign({}, r, { pct_medio: pm[r.tipo] }); }),
      [{ k: 'tipo' }, { k: 'baixo_2025', num: 1, f: n1 }, { k: 'y2025', num: 1, f: n1 }, { k: 'alto_2025', num: 1, f: n1 },
        { k: 'oleo_grupo_2025', num: 1, f: function (v) { return v == null ? 'sem denominador' : n1(v); } },
        { k: 'pct_medio', num: 1, f: function (v) { return v == null ? '—' : fmt(v, 1) + '%'; } }]);
  })();
  tabela('tb-manut', B.manutencao_produtos,
    [{ k: 'produto' }, { k: 'volume_2025', num: 1, f: n1 }, { k: 'unidade' }, { k: 'rs_mi_2025', num: 1, f: n0 }, { k: 'rs_mi_baixo', num: 1, f: n0 }, { k: 'rs_mi_alto', num: 1, f: n0 }, { k: 'confianca' }, { k: 'volume_2026_est', num: 1, f: n1 }, { k: 'rs_mi_2026_est', num: 1, f: n0 }],
    function (r) { return r.produto === 'Total geral' ? 'forte' : ''; });
  tabela('tb-manut-det', B.manutencao_detalhe,
    [{ k: 'produto' }, { k: 'grupo_veiculo' }, { k: 'volume_2025', num: 1, f: n1 }, { k: 'unidade' }, { k: 'rs_mi_2025', num: 1, f: n0 }, { k: 'rs_mi_baixo', num: 1, f: n0 }, { k: 'rs_mi_alto', num: 1, f: n0 }, { k: 'confianca' }, { k: 'rs_mi_2026_est', num: 1, f: n0 }]);
  tabela('tb-comb-misturas', B.comb_misturas, [{ k: 'produto' }, { k: 'mistura' }, { k: 'pct', num: 1, f: function (v) { return fmt(v, 0) + '%'; } }, { k: 'vigencia' }]);
  tabela('tb-comb-uf', B.comb_uf.slice().sort(function (a, b) { return b.total - a.total; }),
    [{ k: 'uf' }, { k: 'total', num: 1, f: n1 }, { k: 'diesel', num: 1, f: n1 }, { k: 'gasolina_c', num: 1, f: n1 }, { k: 'etanol', num: 1, f: n1 }, { k: 'valor_rs_bi', num: 1, f: function (v) { return fmt(v, 2); } }, { k: 'fator_otto', num: 1, f: function (v) { return fmt(v, 3); } }, { k: 'fator_diesel', num: 1, f: function (v) { return fmt(v, 3); } }]);

  // ---------- 6. Tabelas de municípios: busca, filtro, ordenação, paginação ----------
  var TEM_DDD = (B.municipios[0] || B.comb_municipios[0] || {}).ddd !== undefined;
  var topPendente = {};
  function topCidades(id, rows, campo, div, un, cor, st) { topPendente[id] = [rows, campo, div, un, cor, st]; if (window.__desenharTop) window.__desenharTop(id); }
  function tabelaMunicipios(o) {
    if (!document.getElementById(o.tabela)) return;
    var linhas = B[o.base].map(function (r) { return Object.assign({ _q: norm(r.municipio) }, r); });
    var st = { uf: '', ddd: '', q: '', col: 'ranking', asc: true, pag: 0 };
    var selDdd = o.ddd && document.getElementById(o.ddd);
    if (selDdd) {
      var ddds = Array.from(new Set(linhas.map(function (r) { return r.ddd; }).filter(function (d) { return d != null; }))).sort(function (a, b) { return a - b; });
      selDdd.replaceChildren(new Option('Todos os DDDs', ''));
      ddds.forEach(function (d) { selDdd.appendChild(new Option('DDD ' + d, String(d))); });
      selDdd.addEventListener('change', function () { st.ddd = selDdd.value; st.pag = 0; filtrar(); });
    }
    var POR_PAG = 50;
    var sel = document.getElementById(o.sel), inp = document.getElementById(o.busca);
    var tab = document.getElementById(o.tabela), tb = tab.querySelector('tbody');
    var cont = document.getElementById(o.contagem), pag = document.getElementById(o.paginacao);
    var ufs = Array.from(new Set(linhas.map(function (r) { return r.uf; }))).sort();
    sel.replaceChildren(new Option('Todos os estados', ''));
    ufs.forEach(function (u) { sel.appendChild(new Option(u, u)); });
    var filtradas = [];
    function filtrar() {
      var q = norm(st.q);
      var soDdd = selDdd && /^\d{2}$/.test(q) ? +q : null; // digitar 11 na busca = DDD 11
      filtradas = linhas.filter(function (r) {
        return (!st.uf || r.uf === st.uf) && (!st.ddd || String(r.ddd) === st.ddd) && (!q || (soDdd != null ? r.ddd === soDdd : r._q.indexOf(q) >= 0));
      });
      var c = st.col, tipo = (tab.querySelector('th[data-col="' + c + '"]') || {}).dataset || {}, dir = st.asc ? 1 : -1;
      filtradas.sort(function (a, b) {
        var x = a[c], y = b[c];
        if (tipo.tipo === 't') return dir * String(x).localeCompare(String(y), 'pt-BR');
        if (x == null) return 1; if (y == null) return -1;
        return dir * (x - y);
      });
      st.pag = Math.min(st.pag, Math.max(0, Math.ceil(filtradas.length / POR_PAG) - 1));
      desenhar();
      if (o.aoFiltrar) o.aoFiltrar(filtradas, st);
    }
    function desenhar() {
      var ini = st.pag * POR_PAG, pedaco = filtradas.slice(ini, ini + POR_PAG);
      var frag = document.createDocumentFragment();
      pedaco.forEach(function (r) {
        var tr = document.createElement('tr');
        o.colunas(r).forEach(function (c) {
          var td = document.createElement('td');
          td.className = c[1] || ''; td.textContent = c[0];
          tr.appendChild(td);
        });
        frag.appendChild(tr);
      });
      tb.replaceChildren(frag);
      var t = filtradas.length;
      cont.textContent = t === 0 ? 'Nenhum município encontrado com esse filtro.'
        : 'Mostrando ' + fmt(ini + 1, 0) + '–' + fmt(ini + pedaco.length, 0) + ' de ' + fmt(t, 0) + (t === 1 ? ' município' : ' municípios') + '.';
      var paginas = Math.max(1, Math.ceil(t / POR_PAG));
      pag.replaceChildren();
      if (paginas > 1) {
        var ant = document.createElement('button'); ant.type = 'button'; ant.textContent = '‹ Anterior'; ant.disabled = st.pag === 0;
        ant.onclick = function () { st.pag--; desenhar(); };
        var info = document.createElement('span'); info.textContent = 'Página ' + fmt(st.pag + 1, 0) + ' de ' + fmt(paginas, 0);
        var prox = document.createElement('button'); prox.type = 'button'; prox.textContent = 'Próxima ›'; prox.disabled = st.pag >= paginas - 1;
        prox.onclick = function () { st.pag++; desenhar(); };
        pag.append(ant, info, prox);
      }
      tab.querySelectorAll('th.ord').forEach(function (th) {
        if (th.dataset.col === st.col) th.setAttribute('aria-sort', st.asc ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
      });
    }
    sel.addEventListener('change', function () { st.uf = sel.value; st.pag = 0; filtrar(); });
    var timer; inp.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { st.q = inp.value; st.pag = 0; filtrar(); }, 120); });
    tab.querySelectorAll('th.ord').forEach(function (th) {
      th.tabIndex = 0;
      function ordenar() {
        var c = th.dataset.col;
        if (st.col === c) st.asc = !st.asc; else { st.col = c; st.asc = th.dataset.tipo === 't' || c === 'ranking'; }
        st.pag = 0; filtrar();
      }
      th.addEventListener('click', ordenar);
      th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordenar(); } });
    });
    filtrar();
  }
  tabelaMunicipios({
    base: 'municipios', sel: 'lub-uf', ddd: 'lub-ddd', busca: 'lub-q', tabela: 'tab-lub-mun', contagem: 'lub-count', paginacao: 'lub-pag',
    aoFiltrar: function (rows, st) { topCidades('ch-top-mun', rows, 'total_l', 1e6, 'mi L', 'c1', st); },
    colunas: function (r) { return [[n0(r.ranking), 'num'], [r.municipio], [r.uf]].concat(TEM_DDD ? [[r.ddd == null ? '—' : String(r.ddd), 'num']] : []).concat([[n0(r.total_l), 'num'], [n0(r.leves_l), 'num'], [n0(r.motos_l), 'num'], [n0(r.caminhoes_l), 'num'], [n0(r.onibus_l), 'num']]); }
  });
  tabelaMunicipios({
    base: 'comb_municipios', sel: 'comb-uf-sel', ddd: 'comb-ddd', busca: 'comb-q', tabela: 'tab-comb-mun', contagem: 'comb-count', paginacao: 'comb-pag',
    aoFiltrar: function (rows, st) { topCidades('ch-top-comb', rows, 'total', 1, 'm³', 'c2', st); },
    colunas: function (r) {
      return [[n0(r.ranking), 'num'], [r.municipio], [r.uf]].concat(TEM_DDD ? [[r.ddd == null ? '—' : String(r.ddd), 'num']] : []).concat([[n0(r.gasolina), 'num'], [n0(r.etanol), 'num'], [n0(r.diesel), 'num'], [n0(r.total), 'num'], [n1(r.valor_rs_mi), 'num'],
        [r.realizado == null ? 'aguardando' : n0(r.realizado), 'num pend'], ['—', 'num pend']]);
    }
  });

  // ---------- 7. Gráficos (Chart.js) ----------
  var C = { c1: '#2F4B73', c2: '#E07A1F', c3: '#8CA6C6', c4: '#A9521A', c5: '#E8B57E', c6: '#5E6B7D', navy: '#1B2A41' };
  var temChart = typeof window.Chart === 'function';
  var ROT = {}; // rótulos por gráfico (fora das opções do Chart.js)
  if (temChart) {
    Chart.defaults.locale = 'pt-BR';
    Chart.defaults.font.family = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = '#5B6778';
    Chart.defaults.borderColor = '#E6EBF1';
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation = { duration: 350 };
    Chart.defaults.plugins.legend.labels.boxWidth = 12;
    Chart.defaults.plugins.legend.labels.boxHeight = 12;
    Chart.defaults.plugins.legend.position = 'top';
    Chart.defaults.plugins.legend.align = 'start';
    Chart.defaults.plugins.tooltip.backgroundColor = '#1B2A41';
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.titleFont = { weight: '600' };

    // rótulo no fim das barras / no topo das colunas
    Chart.register({
      id: 'rotulos',
      afterDatasetsDraw: function (chart) {
        var opts = ROT[chart.canvas.id];
        if (!opts || !opts.texto) return;
        var ctx = chart.ctx, horiz = chart.options.indexAxis === 'y';
        var metas = chart.getSortedVisibleDatasetMetas();
        var ultimo = opts.dataset != null ? chart.getDatasetMeta(opts.dataset) : metas[metas.length - 1];
        if (!ultimo || ultimo.hidden) return;
        ctx.save();
        ctx.font = '500 11px ' + Chart.defaults.font.family;
        ctx.fillStyle = '#1B2A41';
        ultimo.data.forEach(function (el, i) {
          var t = opts.texto(i); if (t == null) return;
          var x = el.x, y = el.y;
          if (opts.empilhado) {
            metas.forEach(function (m) { var e = m.data[i]; if (!e) return; if (horiz) x = Math.max(x, e.x); else y = Math.min(y, e.y); });
          }
          if (horiz) { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x + 6, y); }
          else { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(t, x, y - 4); }
        });
        ctx.restore();
      }
    });
  }

  function eixoNum(dec, extra) { return Object.assign({ ticks: { callback: function (v) { return fmt(v, dec || 0); } }, grid: { color: '#EEF1F5' } }, extra || {}); }
  function semGrade() { return { grid: { display: false }, ticks: { autoSkip: false } }; }

  // Linhas com o último ponto (2026 anualizado) vazado e tracejado
  function linhas(id, o) {
    if (!document.getElementById(id)) return null;
    var rows = o.rows, idxAnual = o.anual ? rows.findIndex(o.anual) : -1;
    return new Chart(document.getElementById(id), {
      type: 'line',
      data: {
        labels: rows.map(function (r) { return o.rotuloX ? o.rotuloX(r) : String(r[o.x]); }),
        datasets: o.series.map(function (s) {
          return {
            label: s.label, data: rows.map(function (r) { return r[s.key]; }), borderColor: s.cor, backgroundColor: s.cor,
            borderWidth: 2.25, tension: 0, spanGaps: false,
            pointRadius: function (c) { return c.dataIndex === idxAnual ? 5 : 2.5; },
            pointBackgroundColor: function (c) { return c.dataIndex === idxAnual ? '#fff' : s.cor; },
            pointBorderWidth: function (c) { return c.dataIndex === idxAnual ? 2 : 1; },
            pointHoverRadius: 5,
            segment: { borderDash: function (c) { return c.p1DataIndex === idxAnual ? [5, 4] : undefined; } }
          };
        })
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: o.series.length > 1 },
          tooltip: {
            callbacks: {
              title: function (it) { return o.titulo ? o.titulo(rows[it[0].dataIndex]) : it[0].label; },
              label: function (c) { return ' ' + c.dataset.label + ': ' + (c.raw == null ? 'sem dado' : o.tip(c.raw)); }
            }
          }
        },
        scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 10 } }, y: eixoNum(0, { min: o.yMin, ticks: { callback: o.eixo || function (v) { return fmt(v, 0); } } }) }
      }
    });
  }

  // Barras horizontais (simples ou empilhadas)
  function barrasH(id, o) {
    if (!document.getElementById(id)) return null;
    ROT[id] = { texto: o.rotulo ? function (i) { return o.rotulo(o.rows[i]); } : null, empilhado: !!o.empilhado, dataset: o.rotuloDataset };
    return new Chart(document.getElementById(id), {
      type: 'bar',
      data: {
        labels: o.rows.map(function (r) { return r[o.label]; }),
        datasets: o.series.map(function (s) {
          return { label: s.label, data: o.rows.map(function (r) { return r[s.key]; }), backgroundColor: s.cor, borderRadius: 3, barPercentage: s.barra || 0.8, categoryPercentage: 0.85, grouped: s.grouped !== false };
        })
      },
      options: {
        indexAxis: 'y',
        layout: { padding: { right: o.folga == null ? 90 : o.folga } },
        interaction: { mode: 'index', intersect: false, axis: 'y' },
        plugins: {
          legend: { display: o.series.length > 1 },
          tooltip: {
            callbacks: {
              title: function (it) { return o.titulo ? o.titulo(o.rows[it[0].dataIndex]) : it[0].label; },
              label: function (c) { return ' ' + (c.dataset.label ? c.dataset.label + ': ' : '') + o.tip(c.raw, o.rows[c.dataIndex], c); },
              afterBody: o.depois ? function (it) { return o.depois(o.rows[it[0].dataIndex]); } : undefined
            }
          }
        },
        scales: {
          x: eixoNum(0, { stacked: !!o.empilhado, beginAtZero: true, ticks: { callback: function (v) { return fmt(v, 0); }, maxTicksLimit: 6 } }),
          y: Object.assign(semGrade(), { stacked: !!o.empilhado })
        }
      }
    });
  }

  function seTem(id, fn) { if (document.getElementById(id)) { try { fn(); } catch (e) { console.error(id, e); } } }
  var PALETA = [C.c1, C.c2, C.c3, C.c4, C.c5, C.c6, '#B8C2CF', '#3E7C8A'];
  function pizza(id, pares, un, dec) {
    if (!temChart) return;
    pares = pares.filter(function (p) { return p[1] != null && p[1] > 0; });
    var tot = pares.reduce(function (s, p) { return s + p[1]; }, 0);
    ROT[id] = null;
    return new Chart(document.getElementById(id), {
      type: 'doughnut',
      data: { labels: pares.map(function (p) { return p[0]; }), datasets: [{ data: pares.map(function (p) { return p[1]; }), backgroundColor: PALETA.slice(0, pares.length), borderColor: '#fff', borderWidth: 2 }] },
      options: {
        cutout: '58%',
        plugins: {
          legend: { position: 'right', align: 'center', labels: { generateLabels: function (ch) {
            return ch.data.labels.map(function (l, i) { return { text: l + ' · ' + fmt(pares[i][1] / tot * 100, 0) + '%', fillStyle: PALETA[i], strokeStyle: PALETA[i], index: i }; });
          } } },
          tooltip: { callbacks: { label: function (c) { return ' ' + fmt(c.raw, dec == null ? 1 : dec) + un + ' · ' + fmt(c.raw / tot * 100, 1) + '%'; } } }
        }
      }
    });
  }
  var topCharts = {};
  window.__desenharTop = function (id) {
    var a = topPendente[id]; if (!a || !temChart || !document.getElementById(id)) return;
    var sec = document.getElementById(id).closest('.painel-aba'); if (sec && sec.hidden) return;
    var rows = a[0].slice().sort(function (x, y) { return (y[a[1]] || 0) - (x[a[1]] || 0); }).slice(0, 10).map(function (r) { return { nome: r.municipio + ' (' + r.uf + ')', v: r[a[1]] / a[2] }; });
    var st = a[5], tit = document.getElementById(id + '-tit');
    if (tit) tit.textContent = 'As 10 maiores' + (st.uf ? ' de ' + st.uf : '') + (st.ddd ? ' no DDD ' + st.ddd : '') + (st.q && !st.uf && !st.ddd ? ' da busca' : '');
    if (topCharts[id]) topCharts[id].destroy();
    topCharts[id] = barrasH(id, { rows: rows, label: 'nome', folga: 70, series: [{ key: 'v', label: '', cor: C[a[4]] }], rotulo: function (r) { return fmt(r.v, a[2] === 1 ? 0 : 1) + ' ' + a[3]; }, tip: function (v) { return fmt(v, a[2] === 1 ? 0 : 1) + ' ' + a[3]; } });
  };

  var graficos = {
    lubrificantes: function () {
      var serie = B.serie_mercado;
      seTem('ch-pz-parcial', function () {
        var ids = { oleo_motor: 'Óleo de motor', hidraulicos: 'Hidráulicos', transmissao: 'Transmissão e engrenagens', industriais: 'Industriais e especiais', graxas: 'Graxas e parafinas', outros: 'Outros acabados' };
        pizza('ch-pz-parcial', Object.keys(ids).map(function (k) { return [ids[k], (linha('parcial_2026', 'id', k) || {}).v2026]; }), ' mi L');
      });
      seTem('ch-var-grupo', function () {
        var vm = {}; B.var_2026.forEach(function (r) { vm[r.id] = r.var_pct; });
        var nomes = { motos_4t: 'Motos 4T', graxas: 'Graxas', transmissao: 'Transmissão', oleo_motor: 'Óleo de motor', lub_sem_basicos: 'Acabado total', outros: 'Outros', diesel_motor: 'Motor diesel', hidraulicos: 'Hidráulicos', industriais: 'Industriais', basicos: 'Básicos' };
        var rows = Object.keys(nomes).map(function (k) { return { nome: nomes[k], v: vm[k] }; }).filter(function (r) { return r.v != null; }).sort(function (a, b) { return b.v - a.v; });
        barrasH('ch-var-grupo', { rows: rows, label: 'nome', folga: 50, series: [{ key: 'v', label: '', cor: rows.map(function (r) { return r.v >= 0 ? C.c1 : C.c2; }) }], rotulo: function (r) { return sgn(r.v, 1) + '%'; }, tip: function (v) { return sgn(v, 1) + '% vs jan–out 2025'; } });
      });
      linhas('ch-serie', {
        rows: serie, x: 'ano', anual: function (r) { return r.anualizado; }, yMin: 800,
        rotuloX: function (r) { return r.ano === 2026 ? '2026*' : String(r.ano); }, titulo: function (r) { return r.periodo; },
        series: [{ key: 'mercado_aparente', label: 'Mercado aparente total (ANP)', cor: C.c1 }, { key: 'vendas_acabado', label: 'Vendas de acabado', cor: C.c2 }, { key: 'basico_rerrefino', label: 'Básico com rerrefino', cor: C.c3 }],
        tip: function (v) { return fmt(v, 0) + ' mi L'; }
      });
      linhas('ch-ratio', {
        rows: serie.filter(function (r) { return r.lub_por_mil_l_comb != null; }), x: 'ano', yMin: 0,
        series: [{ key: 'lub_por_mil_l_comb', label: 'L por mil L de combustível', cor: C.c2 }], tip: function (v) { return fmt(v, 1) + ' L'; }
      });
      linhas('ch-indices', {
        rows: serie.filter(function (r) { return r.idx_lub != null; }), x: 'ano', yMin: 50,
        series: [{ key: 'idx_lub', label: 'Lubrificantes', cor: C.c1 }, { key: 'idx_comb', label: 'Combustíveis', cor: C.c2 }, { key: 'idx_frota', label: 'Frota', cor: C.c3 }, { key: 'idx_pib', label: 'PIB', cor: C.c6 }],
        tip: function (v) { return fmt(v, 0); }
      });
      var g = B.oleo_motor_grupo, totA = g.reduce(function (s, r) { return s + r.afiado_mi_l; }, 0);
      barrasH('ch-grupo', {
        rows: g, label: 'grupo', folga: 110, rotuloDataset: 0,
        series: [{ key: 'afiado_mi_l', label: 'Checagem com combustível (número afiado)', cor: C.c1 }, { key: 'modelo_municipios_mi_l', label: 'Modelo por município', cor: C.c3 }],
        rotulo: function (r) { return fmt(r.afiado_mi_l) + ' mi L · ' + fmt(r.afiado_mi_l / totA * 100, 0) + '%'; },
        tip: function (v) { return fmt(v) + ' mi L'; },
        depois: function (r) { return ['Frota circulante: ' + fmt(r.frota_circulante, 0)]; }
      });
      var sh = {}; B.share_uf.forEach(function (r) { sh[r.uf] = r.share_pct; });
      var ufs = B.oleo_motor_uf.slice().sort(function (a, b) { return b.total_l - a.total_l; }).map(function (r) {
        return { uf: r.uf, leves: r.leves_l / 1e6, motos: r.motos_l / 1e6, caminhoes: r.caminhoes_l / 1e6, onibus: r.onibus_l / 1e6, total: r.total_l / 1e6 };
      });
      barrasH('ch-uf', {
        rows: ufs, label: 'uf', empilhado: true, folga: 92,
        series: [{ key: 'leves', label: 'Leves', cor: C.c1 }, { key: 'motos', label: 'Motos', cor: C.c2 }, { key: 'caminhoes', label: 'Caminhões', cor: C.c3 }, { key: 'onibus', label: 'Ônibus', cor: C.c4 }],
        rotulo: function (r) { return fmt(r.total, 1) + ' · ' + fmt(sh[r.uf], 1) + '%'; },
        titulo: function (r) { return r.uf + ' · ' + fmt(r.total, 1) + ' mi L'; },
        tip: function (v) { return fmt(v, 1) + ' mi L'; },
        depois: function (r) { return ['% do Brasil: ' + fmt(sh[r.uf], 1) + '%']; }
      });
      var nomes = [['oficinas', 'Oficinas independentes'], ['postos', 'Postos de combustível'], ['autocenter', 'Autocenter / troca rápida'], ['concessionarias', 'Concessionárias'], ['faca_voce_mesmo', 'Faça você mesmo'], ['frotas', 'Frotas c/ manutenção própria']];
      seTem('ch-pz-grupo', function () { pizza('ch-pz-grupo', g.map(function (r) { return [r.grupo, r.afiado_mi_l]; }), ' mi L'); });
      seTem('ch-pz-uf', function () {
        var o = ufs.slice(0, 6).map(function (r) { return [r.uf, r.total]; }); o.push(['Demais estados', ufs.slice(6).reduce(function (s, r) { return s + r.total; }, 0)]);
        pizza('ch-pz-uf', o, ' mi L');
      });
      if (!document.getElementById('ch-canais')) return;
      var l25 = linha('canais_leves', 'ano', 2025);
      var canais = nomes.map(function (n) { return { canal: n[1], key: n[0], v: l25[n[0]] }; }).sort(function (a, b) { return b.v - a.v; });
      seTem('ch-pz-canais', function () { pizza('ch-pz-canais', canais.map(function (r) { return [r.canal, r.v]; }), ' mi L'); });
      barrasH('ch-canais', {
        rows: canais, label: 'canal', folga: 110,
        series: [{ key: 'v', label: '', cor: canais.map(function (r) { return r.key === 'concessionarias' ? C.c2 : C.c1; }) }],
        rotulo: function (r) { return fmt(r.v) + ' mi L · ' + fmt(r.v / l25.total * 100, 1) + '%'; },
        titulo: function (r) { return r.canal + ', 2025'; },
        tip: function (v) { return fmt(v) + ' mi L (' + fmt(v / l25.total * 100, 1) + '% dos leves)'; }
      });
      var tipos = [['Carros e comerciais leves', C.c1], ['Motos', C.c2], ['Caminhões', C.c3], ['Ônibus', C.c4], ['Tratores', C.c5], ['Colheitadeiras', C.c6]];
      var anos = [2021, 2022, 2023, 2024, 2025];
      var totAno = {}; B.conc_total.forEach(function (t) { totAno[t.ano] = t.total; });
      ROT['ch-conc'] = { texto: function (i) { return fmt(totAno[anos[i]]); }, empilhado: true };
      new Chart(document.getElementById('ch-conc'), {
        type: 'bar',
        data: {
          labels: anos.map(String),
          datasets: tipos.map(function (t) {
            var row = linha('concessionarias_tipo', 'tipo', t[0]) || {};
            return { label: t[0], data: anos.map(function (a) { return row['y' + a]; }), backgroundColor: t[1], stack: 's', barPercentage: 0.7 };
          })
        },
        options: {
          layout: { padding: { top: 22 } },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            tooltip: {
              callbacks: {
                label: function (c) { return ' ' + c.dataset.label + ': ' + fmt(c.raw) + ' mi L'; },
                footer: function (it) { return 'Total: ' + fmt(totAno[anos[it[0].dataIndex]]) + ' mi L'; }
              }
            }
          },
          scales: { x: { stacked: true, grid: { display: false } }, y: eixoNum(0, { stacked: true, beginAtZero: true }) }
        }
      });
      var marcas = B.concessionarias_marca.slice().sort(function (a, b) { return (a.marca === 'Demais marcas') - (b.marca === 'Demais marcas') || b.y2025 - a.y2025; });
      barrasH('ch-marcas', {
        rows: marcas, label: 'marca', folga: 40,
        series: [{ key: 'y2025', label: '', cor: C.c1, barra: 0.75 }],
        rotulo: function (r) { return fmt(r.y2025); },
        titulo: function (r) { return r.marca + (r.garantia_anos ? ' · garantia ' + fmt(r.garantia_anos, 0) + ' anos' : ''); },
        tip: function (v) { return '2025: ' + fmt(v) + ' mi L'; },
        depois: function (r) { return [2021, 2022, 2023, 2024].map(function (a) { return a + ': ' + fmt(r['y' + a]) + ' mi L'; }); }
      });
    },

    combustiveis: function () {
      seTem('ch-pz-comb', function () { var a = linha('comb_serie', 'id', '2025'); pizza('ch-pz-comb', [['Diesel B', a.diesel], ['Gasolina C', a.gasolina_c], ['Etanol hidratado', a.etanol]], ' mil m³', 0); });
      var cs = B.comb_serie.filter(function (r) { return r.tipo_periodo !== 'parcial até ago'; });
      linhas('ch-comb-serie', {
        rows: cs, x: 'ano', anual: function (r) { return r.tipo_periodo === 'anualizado'; }, yMin: 0,
        rotuloX: function (r) { return r.ano === 2026 ? '2026*' : String(r.ano); }, titulo: function (r) { return r.periodo; },
        eixo: function (v) { return fmt(v / 1000, 0); },
        series: [{ key: 'diesel', label: 'Diesel B', cor: C.c1 }, { key: 'gasolina_c', label: 'Gasolina C', cor: C.c2 }, { key: 'etanol', label: 'Etanol hidratado', cor: C.c3 }],
        tip: function (v) { return fmt(v, 0) + ' mil m³'; }
      });
      linhas('ch-comb-etanol', {
        rows: B.comb_serie.filter(function (r) { return r.tipo_periodo === 'ano completo' && r.etanol_otto_geq_pct != null; }), x: 'ano', yMin: 0,
        eixo: function (v) { return fmt(v, 0) + '%'; },
        series: [{ key: 'etanol_otto_geq_pct', label: 'Etanol no ciclo Otto', cor: C.c3 }], tip: function (v) { return fmt(v, 1) + '%'; }
      });
      var usos = B.comb_diesel_usos.slice().sort(function (a, b) { return b.pct - a.pct; });
      barrasH('ch-comb-usos', {
        rows: usos, label: 'setor', folga: 50,
        series: [{ key: 'pct', label: '', cor: usos.map(function (r) { return r.setor === 'Transporte rodoviário' ? C.c1 : r.setor === 'Agropecuária' ? C.c2 : C.c3; }) }],
        rotulo: function (r) { return fmt(r.pct, 1) + '%'; }, tip: function (v) { return fmt(v, 1) + '%'; }
      });
      var uf = B.comb_uf.slice().sort(function (a, b) { return b.total - a.total; });
      var tot = uf.reduce(function (s, r) { return s + r.total; }, 0);
      barrasH('ch-comb-uf', {
        rows: uf, label: 'uf', empilhado: true, folga: 92,
        series: [{ key: 'diesel', label: 'Diesel B', cor: C.c1 }, { key: 'gasolina_c', label: 'Gasolina C', cor: C.c2 }, { key: 'etanol', label: 'Etanol hidratado', cor: C.c3 }],
        rotulo: function (r) { return fmt(r.total, 0) + ' · ' + fmt(r.total / tot * 100, 1) + '%'; },
        titulo: function (r) { return r.uf + ' · ' + fmt(r.total, 0) + ' mil m³'; },
        tip: function (v) { return fmt(v, 0) + ' mil m³'; },
        depois: function (r) { return ['Fator Otto: ' + fmt(r.fator_otto, 2), 'Fator diesel: ' + fmt(r.fator_diesel, 2)]; }
      });
      function dist(id, produto, cor) {
        var rows = B.comb_distribuidoras.filter(function (r) { return r.produto === produto; }).sort(function (a, b) { return b.pct - a.pct; });
        barrasH(id, { rows: rows, label: 'empresa', folga: 50, series: [{ key: 'pct', label: '', cor: cor }], rotulo: function (r) { return fmt(r.pct, 1) + '%'; }, tip: function (v) { return fmt(v, 2) + '%'; } });
      }
      dist('ch-comb-dist-diesel', 'Diesel B', C.c1);
      dist('ch-comb-dist-gas', 'Gasolina C', C.c2);
      dist('ch-comb-bandeiras', 'Postos por bandeira', C.c6);
    },

    manutencao: function () {
      seTem('ch-pz-manut', function () {
        var r = B.manutencao_produtos.filter(function (x) { return x.produto !== 'Total geral'; }).sort(function (a, b) { return b.rs_mi_2025 - a.rs_mi_2025; });
        var o = r.slice(0, 6).map(function (x) { return [x.produto.replace(' (câmbio automático)', '').replace(' (pesados)', ' pesados'), x.rs_mi_2025]; });
        o.push(['Demais itens', r.slice(6).reduce(function (s, x) { return s + x.rs_mi_2025; }, 0)]);
        pizza('ch-pz-manut', o, ' R$ mi', 0);
      });
      var curto = function (p) { return p.replace(' (câmbio automático)', '').replace(' (pesados)', ' pesados'); };
      var rows = B.manutencao_produtos.filter(function (r) { return r.produto !== 'Total geral'; }).sort(function (a, b) { return b.rs_mi_2025 - a.rs_mi_2025; })
        .map(function (r) { return Object.assign({ nome: curto(r.produto), faixa: [r.rs_mi_baixo, r.rs_mi_alto] }, r); });
      barrasH('ch-manut', {
        rows: rows, label: 'nome', folga: 120, rotuloDataset: 1,
        rotulo: function (r) { return fmt(r.rs_mi_2025, 0) + ' · ' + String(r.confianca).toLowerCase(); },
        series: [{ key: 'rs_mi_2025', label: 'R$ mi, cenário médio', cor: C.c2, barra: 0.9, grouped: false }, { key: 'faixa', label: 'Faixa baixo–alto', cor: 'rgba(94,107,125,.45)', barra: 0.22, grouped: false }],
        titulo: function (r) { return r.produto; },
        tip: function (v, r, c) { return c.datasetIndex === 0 ? 'R$ ' + fmt(v, 0) + ' mi' : fmt(r.rs_mi_baixo, 0) + '–' + fmt(r.rs_mi_alto, 0); },
        depois: function (r) { return ['Volume 2025: ' + fmt(r.volume_2025, 1) + ' ' + r.unidade, '2026 estimado: R$ ' + fmt(r.rs_mi_2026_est, 0) + ' mi', 'Confiança: ' + r.confianca]; }
      });
    }
  };

  // ---------- 8. Abas (gráfico só é desenhado quando a aba aparece) ----------
  var desenhadas = {};
  function abrir(id, rolar) {
    if (!document.getElementById(id)) id = 'lubrificantes';
    document.querySelectorAll('.aba').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.aba === id)); });
    document.querySelectorAll('.painel-aba').forEach(function (s) { s.hidden = s.id !== id; });
    if (id === 'mapa' && window.__abrirMapa) window.__abrirMapa();
    if (temChart && !desenhadas[id] && graficos[id]) {
      desenhadas[id] = true;
      try { graficos[id](); } catch (e) { console.error('Erro ao desenhar gráficos de ' + id, e); }
    }
    Object.keys(topPendente).forEach(function (k) { window.__desenharTop(k); });
    if (rolar) window.scrollTo(0, 0);
  }
  document.querySelectorAll('.aba').forEach(function (b) {
    b.addEventListener('click', function () { abrir(b.dataset.aba, false); try { history.replaceState(null, '', '#' + b.dataset.aba); } catch (e) { /* file:// */ } });
  });
  var abas = ['lubrificantes', 'combustiveis', 'manutencao', 'mapa'];
  var hash = (location.hash || '').slice(1);
  if (abas.indexOf(hash) < 0) {
    // âncora interna (#municipios etc.): abre a aba que contém o bloco
    var alvo = hash && document.getElementById(hash), sec = alvo && alvo.closest('.painel-aba');
    hash = sec ? sec.id : 'lubrificantes';
  }
  abrir(hash, false);
  // links do submenu levam ao bloco certo mesmo em outra aba
  document.querySelectorAll('.subnav a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var alvo = document.getElementById(a.getAttribute('href').slice(1)); if (!alvo) return;
      e.preventDefault();
      var sec = alvo.closest('.painel-aba'); if (sec && sec.hidden) abrir(sec.id, false);
      if (alvo.tagName === 'DETAILS') alvo.open = true;
      alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  window.addEventListener('beforeprint', function () { abas.forEach(function (a) { abrir(a, false); }); document.querySelectorAll('.painel-aba').forEach(function (s) { s.hidden = false; }); });
})();
