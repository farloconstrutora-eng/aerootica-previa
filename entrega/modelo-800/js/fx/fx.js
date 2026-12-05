/* Aero Ótica — animações leves do front de entrega (etapa 7, FARLO-56, spec-entrega §6).
   JS puro com a Web Animations API do navegador: sem biblioteca, sem módulos (abre por file://).
   Só transform e opacity. Sem JS, sem suporte ou com "reduzir movimento" ligado, nada muda:
   cada tela aparece na hora, como antes. Nenhum dado de negócio passa por aqui.

   Efeitos (ganchos):
   1. entrada da vitrine ........ [data-grid] (cartões de verdade, não o esqueleto)
   2. troca de passo do checkout  [data-fx="co-passo"]
   3. confirmação do pagamento .. [data-fx="pagamento-ok"]
   4. gaveta do carrinho ........ [data-fx="gaveta"] (itens ao abrir; saída ao fechar)
   5. número de notificações .... [data-not-tab] (painel; só um pulso, não trava nada) */
(function () {
  "use strict";

  var raiz = document.documentElement;
  if (!raiz.animate || !window.MutationObserver) return;

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function calmo() { return !!(mq && mq.matches); }

  var SAI = "cubic-bezier(.2,.7,.2,1)";   /* desacelera no fim */
  var ENTRA = "cubic-bezier(.4,0,1,1)";   /* acelera (saída) */

  function anima(el, quadros, ms, atraso, curva) {
    if (!el || !el.animate || calmo()) return null;
    try {
      return el.animate(quadros, { duration: ms, delay: atraso || 0, easing: curva || SAI, fill: "backwards" });
    } catch (e) { return null; }
  }
  function sobe(el, atraso, dist, ms) {
    return anima(el, [
      { opacity: 0, transform: "translateY(" + (dist || 12) + "px)" },
      { opacity: 1, transform: "none" }
    ], ms || 380, atraso);
  }
  /* Avisa quando um elemento deixa de estar [hidden] */
  function aoAparecer(lista, fn) {
    if (!lista.length) return;
    var mo = new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var el = m.target;
        if (m.oldValue !== null && !el.hidden) fn(el);
      });
    });
    lista.forEach(function (el) { mo.observe(el, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true }); });
  }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* ---------- 1. entrada da vitrine ---------- */
  function vitrine() {
    var grid = document.querySelector("[data-grid]");
    if (!grid) return;
    var io = null, vistos = {};
    function chave(c) { var a = c.querySelector("a[href]"); return a ? a.getAttribute("href") : ""; }
    function entrar() {
      if (io) { io.disconnect(); io = null; }
      var cards = $$(":scope > li.card:not(.card--sk)", grid);
      /* A grade é redesenhada a cada filtro ou atualização de estoque: só entra o cartão que não
         estava na tela antes (sem piscar o que já estava). */
      var antes = vistos; vistos = {};
      cards.forEach(function (c) { vistos[chave(c)] = 1; });
      if (calmo()) return;
      cards = cards.filter(function (c) { return !antes[chave(c)]; });
      if (!cards.length) return;
      /* Quem está na tela entra já, em cascata. Quem está abaixo fica parado no primeiro quadro
         (invisível) e entra ao rolar; assim nada aparece e some de novo, mesmo se a página ainda
         estiver pulando para #vitrine. */
      var alto = window.innerHeight || raiz.clientHeight, i = 0, fora = [];
      cards.forEach(function (c) {
        var a = sobe(c, 0, 14, 420);
        if (!a) return;
        var r = c.getBoundingClientRect();
        if (r.top < alto && r.bottom > 0) { a.effect.updateTiming({ delay: Math.min(i, 7) * 45 }); i++; }
        else if (window.IntersectionObserver) { a.pause(); c.__fx = a; fora.push(c); }
      });
      if (!fora.length) return;
      io = new IntersectionObserver(function (es) {
        var k = 0;
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          var a = e.target.__fx; e.target.__fx = null;
          if (a) { a.effect.updateTiming({ delay: Math.min(k, 3) * 60 }); a.play(); k++; }
        });
      });
      fora.forEach(function (c) { io.observe(c); });
    }
    new MutationObserver(entrar).observe(grid, { childList: true });
    entrar();
  }

  /* ---------- 2. troca de passo do checkout ---------- */
  function passos() {
    aoAparecer($$('[data-fx="co-passo"]'), function (el) {
      sobe(el, 0, 10, 320);
    });
  }

  /* ---------- 3. confirmação do pagamento ---------- */
  function confirmacao() {
    aoAparecer($$('[data-fx="pagamento-ok"]'), function (el) {
      var t = document.querySelector("[data-co-title]");
      if (t) sobe(t, 0, 8, 360);
      $$(":scope > *:not([hidden])", el).forEach(function (filho, i) { sobe(filho, 80 + Math.min(i, 6) * 70, 12, 420); });
      var wa = el.querySelector("[data-ok-wa]");
      if (wa) anima(wa, [
        { transform: "scale(.94)" }, { transform: "scale(1.03)", offset: .6 }, { transform: "none" }
      ], 520, 260);
    });
  }

  /* ---------- 4. gaveta do carrinho ---------- */
  function gaveta() {
    var paineis = $$('[data-fx="gaveta"]');
    if (!paineis.length) return;
    /* ao abrir: itens entram logo depois do painel (o deslizar do painel já está no aero.css) */
    aoAparecer(paineis.map(function (p) { return p.closest(".drawer"); }).filter(Boolean), function (d) {
      $$(".drawer__body > *", d).slice(0, 8).forEach(function (it, i) { sobe(it, 120 + i * 40, 10, 300); });
    });
    /* ao fechar: o painel sai pela direita antes de sumir (220 ms). Só nas gavetas marcadas. */
    var A = window.AERO;
    if (!A || typeof A.closeModal !== "function" || typeof A.openModal !== "function") return;
    var fechar = A.closeModal, abrir = A.openModal;
    A.closeModal = function (el) {
      var p = el && !el.hidden && el.classList && el.classList.contains("drawer") && el.querySelector('[data-fx="gaveta"]');
      if (!p || calmo()) return fechar.apply(this, arguments);
      if (el.__fxSaindo) return;
      var self = this, args = arguments, fundo = el.querySelector(".drawer__backdrop"), as = [];
      try {
        as.push(p.animate([{ transform: "none" }, { transform: "translateX(100%)" }], { duration: 220, easing: ENTRA, fill: "forwards" }));
        if (fundo) as.push(fundo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }));
      } catch (e) { return fechar.apply(self, args); }
      el.__fxSaindo = as;
      as[0].onfinish = function () {
        el.__fxSaindo = null;
        fechar.apply(self, args);
        as.forEach(function (a) { a.cancel(); });
      };
    };
    A.openModal = function (el) {
      if (el && el.__fxSaindo) { el.__fxSaindo.forEach(function (a) { a.onfinish = null; a.cancel(); }); el.__fxSaindo = null; }
      return abrir.apply(this, arguments);
    };
  }

  /* ---------- 5. número de notificações do painel ---------- */
  function notificacoes() {
    var tab = document.querySelector("[data-not-tab]");
    if (!tab) return;
    function num() { var m = /\((\d+)\)/.exec(tab.textContent); return m ? +m[1] : 0; }
    var antes = num();
    new MutationObserver(function () {
      var n = num();
      if (n > antes) anima(tab, [
        { transform: "none" }, { transform: "scale(1.16)", offset: .4 }, { transform: "none" }
      ], 420, 0);
      antes = n;
    }).observe(tab, { childList: true, characterData: true, subtree: true });
  }

  function iniciar() { vitrine(); passos(); confirmacao(); gaveta(); notificacoes(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
