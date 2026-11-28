/* Aero Ótica — estoque da DEMONSTRAÇÃO, compartilhado entre a loja e o painel pelo localStorage.
   Sem servidor: na versão final, o estoque fica no sistema da loja.
   Movimentações por produto: venda online, venda na loja, ajuste. */
(function () {
  "use strict";
  var A = (window.AERO = window.AERO || {});
  var KEY = "aero800-estoque";
  var KEY_MOVS = "aero800-movimentos";
  var MAX = 999;            /* limite por produto na demonstração */
  var ACABANDO = 2;         /* "Acabando" = 1 ou 2 unidades */

  function ler(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? def : v; } catch (e) { return def; }
  }
  function gravar(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: vale só nesta página */ }
  }
  function inicial() {
    var base = window.AERO_ESTOQUE_INICIAL || {};
    var m = {};
    (window.AERO_PRODUTOS || []).forEach(function (p) { m[p.id] = base[p.id] != null ? base[p.id] : 5; });
    return m;
  }
  var cache = null;
  function mapa() {
    if (cache) return cache;
    var m = ler(KEY, null);
    if (!m) { m = inicial(); gravar(KEY, m); }
    cache = m;
    return m;
  }

  function limpar(n) {
    n = Math.floor(Number(n));
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, MAX);
  }

  function mov(id, tipo, q, saldo, ref) {
    var all = ler(KEY_MOVS, {});
    var l = all[id] || [];
    l.unshift({ data: new Date().toISOString(), tipo: tipo, q: q, saldo: saldo, ref: ref || "" });
    all[id] = l.slice(0, 20);
    gravar(KEY_MOVS, all);
  }

  A.estoque = {
    MAX: MAX,
    ACABANDO: ACABANDO,
    get: function (id) { var m = mapa(); return m[id] != null ? m[id] : 0; },
    situacao: function (id) { var n = A.estoque.get(id); return n === 0 ? "esgotado" : n <= ACABANDO ? "acabando" : "ok"; },
    /* define o número (ajuste da dona) */
    set: function (id, n, tipo) {
      var m = mapa(), antes = m[id] || 0, novo = limpar(n);
      if (novo === antes) return novo;
      m[id] = novo; gravar(KEY, m);
      mov(id, tipo || "ajuste", novo - antes, novo);
      return novo;
    },
    /* baixa q unidades (venda online ou na loja); nunca fica negativo */
    baixar: function (id, q, tipo, ref) {
      var m = mapa(), antes = m[id] || 0, tira = Math.min(limpar(q), antes);
      if (!tira) return 0;
      m[id] = antes - tira; gravar(KEY, m);
      mov(id, tipo, -tira, m[id], ref);
      return tira;
    },
    movs: function (id) { return ler(KEY_MOVS, {})[id] || []; },
    restaurar: function () {
      cache = inicial(); gravar(KEY, cache);
      try { localStorage.removeItem(KEY_MOVS); } catch (e) { /* ok */ }
    },
    recarregar: function () { cache = null; },
    KEY: KEY,
    KEY_MOVS: KEY_MOVS
  };

  /* outra aba (painel ou loja) mudou o estoque: lê de novo */
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) cache = null; });
})();
