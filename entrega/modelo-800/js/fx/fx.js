/* Aero Ótica — animações leves de todas as páginas (FARLO-56, ampliado no FARLO-78).
   JS puro com a Web Animations API do navegador: sem biblioteca, sem módulos (abre por file://).
   Só transform e opacity. Sem JS, sem suporte ou com "reduzir movimento" ligado, nada muda:
   cada tela aparece na hora, como antes. Nenhum dado de negócio passa por aqui; nenhum clique espera animação.
   Os efeitos pesados da loja (rolagem suave, topo, lente, giro, lupa) ficam em js/fx/loja.js.

   Efeitos (ganchos) e como desligar um só (apague a linha em iniciar(), no fim do arquivo):
   1. vitrine: entrada e filtros que reorganizam . vitrine()       [data-grid]
   2. troca de passo do checkout ................ passos()        [data-fx="co-passo"]
   3. confirmação do pagamento .................. confirmacao()   [data-fx="pagamento-ok"]
   4. gaveta do carrinho ........................ gaveta()        [data-fx="gaveta"]
   5. aviso (toast) da loja, entrada e saída .... toast()         [data-toast]
   6. transição vitrine ⇄ produto ............... transicao()     links para produto.html e index.html
   Painel (tudo abaixo de 250 ms):
   7. troca de aba suave ........................ abas()          .ptab / [role=tabpanel]
   8. linhas e cartões na primeira carga ........ linhas()        [data-orders], [data-prod-list], [data-cli-list], [data-not-list]
   9. status do pedido mudou (Pago → Separado → Enviado) e produto salvo ... retorno()
  10. avisos do painel com entrada .............. retorno()       [data-tab-msg], [data-od-msg]
  11. notificação nova: pulso no número e destaque da linha ... notificacoes()  [data-not-tab] */
(function () {
  "use strict";

  var raiz = document.documentElement;
  if (!raiz.animate || !window.MutationObserver) return;

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function calmo() { return !!(mq && mq.matches); }

  var SAI = "cubic-bezier(.2,.7,.2,1)";   /* desacelera no fim */
  var ENTRA = "cubic-bezier(.4,0,1,1)";   /* acelera (saída) */

  function anima(el, quadros, ms, atraso, curva, fill) {
    if (!el || !el.animate || calmo()) return null;
    try {
      return el.animate(quadros, { duration: ms, delay: atraso || 0, easing: curva || SAI, fill: fill || "backwards" });
    } catch (e) { return null; }
  }
  function sobe(el, atraso, dist, ms) {
    return anima(el, [
      { opacity: 0, transform: "translateY(" + (dist || 12) + "px)" },
      { opacity: 1, transform: "none" }
    ], ms || 380, atraso);
  }
  function pulso(el, esc, ms) {
    return anima(el, [{ transform: "none" }, { transform: "scale(" + (esc || 1.08) + ")", offset: .45 }, { transform: "none" }], ms || 240, 0);
  }
  /* destaque de fundo: uma camada ::after que acende e apaga (só opacity, ver .fx-flash no fx.css) */
  function flash(el) {
    if (!el || calmo()) return;
    el.classList.remove("fx-flash"); void el.offsetWidth; el.classList.add("fx-flash");
    setTimeout(function () { el.classList.remove("fx-flash"); }, 700);
  }
  /* Avisa quando um elemento deixa de estar [hidden] */
  function aoAparecer(lista, fn, aoSumir) {
    if (!lista.length) return;
    var mo = new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var el = m.target;
        if (m.oldValue !== null && !el.hidden) fn(el);
        else if (m.oldValue === null && el.hidden && aoSumir) aoSumir(el);
      });
    });
    lista.forEach(function (el) { mo.observe(el, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true }); });
  }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  var painel = !!$("[data-dash]");

  /* ---------- 1. vitrine: entrada e filtros que reorganizam (FLIP) ---------- */
  function vitrine() {
    var grid = $("[data-grid]");
    if (!grid) return;
    var io = null, vistos = {}, antes = null;
    function chave(c) { var a = c.querySelector("a[href]"); return a ? a.getAttribute("href") : ""; }
    function cards() { return $$(":scope > li.card:not(.card--sk)", grid); }
    /* Antes do filtro redesenhar a grade (clique em captura, antes do m800.js), guarda onde cada cartão estava */
    function fotografar() {
      if (calmo()) return;
      antes = {};
      cards().forEach(function (c) { var r = c.getBoundingClientRect(); antes[chave(c)] = { x: r.left, y: r.top, el: c }; });
    }
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("[data-f], [data-clear], [data-filter-categoria], [data-filter-linha]")) fotografar();
    }, true);

    function reorganizar(lista) {
      var pos = antes; antes = null;
      var alto = window.innerHeight || raiz.clientHeight, k = 0;
      /* quem saiu: uma cópia sem uso some no lugar onde estava */
      var ficam = {};
      lista.forEach(function (c) { ficam[chave(c)] = 1; });
      var gr = grid.getBoundingClientRect();
      Object.keys(pos).forEach(function (h) {
        if (ficam[h]) return;
        var o = pos[h], r = { top: o.y, left: o.x };
        if (r.top > alto || r.top < -400) return;
        var fant = o.el.cloneNode(true);
        fant.setAttribute("aria-hidden", "true"); fant.setAttribute("inert", "");
        fant.classList.add("fx-fantasma");
        fant.style.width = o.el.offsetWidth + "px";
        fant.style.left = (o.x - gr.left) + "px"; fant.style.top = (o.y - gr.top) + "px";
        grid.appendChild(fant);
        var a = anima(fant, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], 220, 0, ENTRA, "forwards");
        if (a) a.onfinish = function () { if (fant.parentNode) fant.parentNode.removeChild(fant); };
        else if (fant.parentNode) fant.parentNode.removeChild(fant);
      });
      lista.forEach(function (c) {
        var o = pos[chave(c)], r = c.getBoundingClientRect();
        if (r.top > alto + 200 || r.bottom < -200) return;
        if (o) {
          var dx = o.x - r.left, dy = o.y - r.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          anima(c, [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], 420, 0, SAI);
        } else {
          anima(c, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 320, 120 + Math.min(k++, 6) * 30, SAI);
        }
      });
    }

    function entrar() {
      if (io) { io.disconnect(); io = null; }
      var lista = cards();
      /* grade redesenhada por filtro: reorganiza em vez de entrar */
      if (antes && lista.length) { vistos = {}; lista.forEach(function (c) { vistos[chave(c)] = 1; }); reorganizar(lista); return; }
      antes = null;
      /* A grade também é redesenhada por atualização de estoque: só entra o cartão que não estava na tela antes. */
      var velhos = vistos; vistos = {};
      lista.forEach(function (c) { vistos[chave(c)] = 1; });
      if (calmo()) return;
      lista = lista.filter(function (c) { return !velhos[chave(c)]; });
      if (!lista.length) return;
      /* Quem está na tela entra já, em cascata. Quem está abaixo fica parado no primeiro quadro
         (invisível) e entra ao rolar. */
      var alto = window.innerHeight || raiz.clientHeight, i = 0, fora = [];
      lista.forEach(function (c) {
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
    new MutationObserver(function (ms) {
      /* ignora a entrada e saída dos fantasmas */
      var real = ms.some(function (m) {
        return Array.prototype.some.call(m.addedNodes, function (n) { return !(n.classList && n.classList.contains("fx-fantasma")); }) ||
          Array.prototype.some.call(m.removedNodes, function (n) { return !(n.classList && n.classList.contains("fx-fantasma")); });
      });
      if (real) entrar();
    }).observe(grid, { childList: true });
    entrar();
  }

  /* ---------- 2. troca de passo do checkout ---------- */
  function passos() {
    aoAparecer($$('[data-fx="co-passo"]'), function (el) { sobe(el, 0, 10, 320); });
    /* indicador de etapas: a etapa que acabou de ficar ativa dá um pulso */
    $$("[data-step-ind]").forEach(function (li) {
      new MutationObserver(function () {
        if (li.getAttribute("aria-current") === "step" || li.classList.contains("is-on") || li.classList.contains("is-current")) pulso(li, 1.06, 260);
      }).observe(li, { attributes: true, attributeFilter: ["aria-current", "class"] });
    });
  }

  /* ---------- 3. confirmação do pagamento ---------- */
  function confirmacao() {
    aoAparecer($$('[data-fx="pagamento-ok"]'), function (el) {
      var t = $("[data-co-title]");
      if (t) sobe(t, 0, 8, 360);
      /* selo de confirmado: o círculo cresce e o visto aparece logo depois (fx.css desenha o selo) */
      var selo = el.querySelector(".fx-selo");
      if (!selo && !calmo()) {
        selo = document.createElement("span");
        selo.className = "fx-selo"; selo.setAttribute("aria-hidden", "true");
        selo.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><path d="M14 24.5l7 7 13-14"/></svg>';
        el.insertBefore(selo, el.firstChild);
      }
      if (selo) {
        anima(selo, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.08)", offset: .7 }, { opacity: 1, transform: "none" }], 460, 0);
        var v = selo.querySelector("path");
        if (v) anima(v, [{ strokeDashoffset: 30 }, { strokeDashoffset: 0 }], 320, 280, SAI);
      }
      $$(":scope > *:not([hidden]):not(.fx-selo)", el).forEach(function (filho, i) { sobe(filho, 120 + Math.min(i, 6) * 70, 12, 420); });
      var wa = el.querySelector("[data-ok-wa]");
      if (wa) anima(wa, [
        { transform: "scale(.94)" }, { transform: "scale(1.03)", offset: .6 }, { transform: "none" }
      ], 520, 420);
    });
  }

  /* ---------- 4. gaveta do carrinho ---------- */
  function gaveta() {
    var paineis = $$('[data-fx="gaveta"]');
    if (!paineis.length) return;
    /* ao abrir: itens entram logo depois do painel (o deslizar do painel já está no aero.css) */
    aoAparecer(paineis.map(function (p) { return p.closest(".drawer"); }).filter(Boolean), function (d) {
      $$(".drawer__body > *, .cart-list > li", d).slice(0, 8).forEach(function (it, i) { sobe(it, 120 + i * 40, 10, 300); });
      var pe = d.querySelector(".drawer__foot");
      if (pe) sobe(pe, 200, 8, 300);
    });
    /* item removido / quantidade: o número do carrinho no cabeçalho pulsa quando muda */
    $$(".cart-count").forEach(function (n) {
      var v = n.getAttribute("data-n");
      new MutationObserver(function () {
        var nv = n.getAttribute("data-n");
        if (nv !== v && +nv > 0) pulso(n, 1.35, 320);
        v = nv;
      }).observe(n, { attributes: true, attributeFilter: ["data-n"] });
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

  /* ---------- 5. aviso (toast) da loja: entra de baixo; ao sumir, uma cópia sem uso desce e some ---------- */
  function toast() {
    $$("[data-toast]").forEach(function (t) {
      var ultimo = "";
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          if (m.type === "attributes") {
            if (m.oldValue !== null && !t.hidden) {
              ultimo = t.innerHTML;
              anima(t, [{ opacity: 0, transform: "translate(-50%, 14px)" }, { opacity: 1, transform: "translate(-50%, 0)" }], 240, 0);
            } else if (m.oldValue === null && t.hidden && !calmo() && ultimo) {
              var f = t.cloneNode(true);
              f.hidden = false; f.removeAttribute("data-toast"); f.removeAttribute("role"); f.removeAttribute("aria-live");
              f.setAttribute("aria-hidden", "true"); f.setAttribute("inert", ""); f.classList.add("fx-fantasma-fixo");
              f.innerHTML = ultimo;
              document.body.appendChild(f);
              var a = anima(f, [{ opacity: 1, transform: "translate(-50%, 0)" }, { opacity: 0, transform: "translate(-50%, 10px)" }], 200, 0, ENTRA, "forwards");
              var tira = function () { if (f.parentNode) f.parentNode.removeChild(f); };
              if (a) a.onfinish = tira; else tira();
            }
          } else if (!t.hidden && t.innerHTML !== ultimo) {
            /* aviso novo com o toast já aberto: um toque leve */
            ultimo = t.innerHTML;
            anima(t, [{ transform: "translate(-50%, 0) scale(.96)" }, { transform: "translate(-50%, 0)" }], 200, 0);
          }
        });
      }).observe(t, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true, childList: true });
    });
  }

  /* ---------- 6. transição entre a vitrine e a página do produto ----------
     Onde o navegador tem View Transitions entre páginas (Chrome/Edge 126+, Safari 18.2+, só em http/https),
     o fx.css liga @view-transition e a foto do cartão "vira" a foto do produto.
     Nos outros (e abrindo por file://), um fade simples: a página some em 150 ms e a próxima aparece. */
  function transicao() {
    if (painel) return;
    var nativo = "PageRevealEvent" in window && /^https?:$/.test(location.protocol);
    var ALVO = /(^|\/)(produto\.html|index\.html)([?#]|$)/;
    if (nativo) {
      /* a foto clicada ganha o nome compartilhado só na saída; a página do produto recebe o mesmo nome ao revelar */
      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest('a[href*="produto.html?id="]');
        var card = a && a.closest(".card");
        if (!card || calmo()) return;
        $$(".fx-vt-peca").forEach(function (x) { x.classList.remove("fx-vt-peca"); });
        var m = card.querySelector(".card__media");
        if (m) m.classList.add("fx-vt-peca");
      });
      window.addEventListener("pageshow", function () { $$(".fx-vt-peca").forEach(function (x) { x.classList.remove("fx-vt-peca"); }); });
      window.addEventListener("pagereveal", function (e) {
        var vt = e.viewTransition, m = $("[data-pdp] .pdp__main");
        if (!vt || !m) return;
        m.classList.add("fx-vt-peca");
        vt.finished.then(function () { m.classList.remove("fx-vt-peca"); }, function () { m.classList.remove("fx-vt-peca"); });
      });
      return;
    }
    /* fade de reserva */
    var corpo = document.body;
    try {
      if (sessionStorage.getItem("fx-fade") === "1") {
        sessionStorage.removeItem("fx-fade");
        anima(corpo, [{ opacity: 0 }, { opacity: 1 }], 220, 0);
      }
    } catch (er) { /* sem sessionStorage */ }
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || calmo()) return;
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      var href = a.getAttribute("href");
      if (!ALVO.test(href) || href.charAt(0) === "#") return;
      var url = new URL(a.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return; /* mesma página: só âncora */
      e.preventDefault();
      try { sessionStorage.setItem("fx-fade", "1"); } catch (er) { /* sem sessionStorage */ }
      var fim = function () { location.href = a.href; };
      var an = anima(corpo, [{ opacity: 1 }, { opacity: 0 }], 150, 0, ENTRA, "forwards");
      if (an) { an.onfinish = fim; setTimeout(fim, 400); } else fim();
    });
    /* voltar pelo navegador com a página guardada em cache: nunca fica apagada */
    window.addEventListener("pageshow", function (e) { if (e.persisted) corpo.getAnimations && corpo.getAnimations().forEach(function (a) { a.cancel(); }); });
  }

  /* ---------- 7. painel: troca de aba suave ---------- */
  function abas() {
    var tabs = $$(".ptab[role=tab]");
    if (!tabs.length) return;
    var atual = (tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || {}).id;
    var mo = new MutationObserver(function () {
      var sel = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0];
      if (!sel || sel.id === atual) return;
      atual = sel.id;
      /* a parte nova entra de leve (180 ms); a antiga já sumiu na hora, então nada espera */
      var alvo = [$(".ptab-head")].concat($$("[role=tabpanel]:not([hidden])").map(function (p) { return p.closest("[data-orders-wrap]") || p; }));
      alvo.filter(Boolean).forEach(function (el, i) {
        anima(el, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 180, i ? 30 : 0);
      });
      try { sel.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 200, easing: SAI, pseudoElement: "::after" }); } catch (e) { /* sem pseudoElement */ }
    });
    tabs.forEach(function (t) { mo.observe(t, { attributes: true, attributeFilter: ["aria-selected"] }); });
  }

  /* ---------- 8. painel: linhas e cartões entrando de leve na primeira carga ---------- */
  var LINHA = ":scope > .orow, :scope > .dcard, :scope > .prow, :scope > .crow:not(.crow--sk), :scope > .nrow, :scope > li";
  function linhas() {
    var caixas = $$("[data-orders], [data-prod-list], [data-cli-list], [data-not-list], [data-stats]");
    caixas.forEach(function (cx) {
      var feito = false;
      function ver() {
        if (feito) return;
        var l = [];
        /* as linhas podem estar dentro de uma lista ou grade */
        [cx].concat($$(":scope > ul, :scope > ol, :scope > div", cx)).forEach(function (b) { l = l.concat($$(LINHA, b)); });
        l = l.filter(function (x) { return !x.classList.contains("cstate") && !/--sk\b/.test(x.className); });
        if (!l.length) return;
        feito = true;
        if (calmo()) return;
        l.slice(0, 10).forEach(function (el, i) {
          anima(el, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 180, Math.min(i, 6) * 10);
        });
      }
      new MutationObserver(ver).observe(cx, { childList: true, subtree: true });
      ver();
    });
  }

  /* ---------- 9 e 10. painel: retorno ao mudar status, ao salvar produto e avisos ---------- */
  function retorno() {
    if (!painel) return;
    /* aviso da aba (ex.: "Produto salvo. Já está na loja.") e do pedido: entra de leve */
    function aviso(el) {
      if (!el || !el.textContent.trim()) return;
      anima(el, [{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], 200, 0);
    }
    var msg = $("[data-tab-msg]");
    if (msg) new MutationObserver(function () {
      aviso(msg);
      /* produto salvo: a linha dele acende de leve (o foco já vai para ela) */
      var t = msg.textContent;
      if (/^Produto salvo/.test(t)) setTimeout(function () {
        var f = document.activeElement, row = f && f.closest && f.closest(".prow");
        if (row) flash(row);
      }, 0);
    }).observe(msg, { childList: true, characterData: true, subtree: true });

    var corpo = $("[data-order-body]"), ultimo = { id: "", st: "" };
    if (corpo) new MutationObserver(function () {
      var tit = $("#order-title"), st = corpo.querySelector(".st");
      var id = tit ? tit.textContent : "", s = st ? st.className : "";
      if (st && id === ultimo.id && ultimo.st && s !== ultimo.st) {
        /* Pago → Separado → Enviado: o selo de status troca com um pulso e o aviso acende */
        pulso(st, 1.12, 240);
        aviso(corpo.querySelector("[data-od-msg]"));
        var lin = corpo.querySelector(".od__timeline li:last-child, .tl li:last-child, ol li:last-child");
        if (lin) anima(lin, [{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], 200, 40);
      }
      ultimo = { id: id, st: s };
    }).observe(corpo, { childList: true });
  }

  /* ---------- 11. painel: notificação nova ---------- */
  function notificacoes() {
    var tab = $("[data-not-tab]");
    if (!tab) return;
    function num() {
      var c = tab.querySelector(".ncount");
      if (c) return +c.textContent || 0;
      var m = /\((\d+)\)/.exec(tab.textContent); return m ? +m[1] : 0;
    }
    var antes = num(), novas = false;
    new MutationObserver(function () {
      var n = num();
      if (n > antes) {
        var c = tab.querySelector(".ncount") || tab;
        pulso(c, 1.25, 240);
        novas = true;
      }
      antes = n;
    }).observe(tab, { childList: true, characterData: true, subtree: true });
    /* na lista: linha "Nova" que ainda não tinha aparecido acende uma vez */
    var lista = $("[data-not-list]"), vistas = null;
    if (!lista) return;
    function chave(r) { return r.textContent.replace(/\s+/g, " ").slice(0, 120); }
    new MutationObserver(function () {
      var rs = $$(".nrow", lista);
      if (!rs.length) return;
      var agora = {};
      rs.forEach(function (r) { agora[chave(r)] = 1; });
      if (vistas) rs.forEach(function (r) { if (!vistas[chave(r)] && r.querySelector(".nbadge")) flash(r); });
      vistas = agora; novas = false;
    }).observe(lista, { childList: true, subtree: true });
  }

  function iniciar() {
    vitrine(); passos(); confirmacao(); gaveta(); toast(); transicao();
    abas(); linhas(); retorno(); notificacoes();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
