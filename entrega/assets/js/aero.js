/* Aero Ótica — funções comuns dos dois modelos. JS puro, sem módulos (abre por file://).
   Sem rastreamento. */
(function () {
  "use strict";

  var A = (window.AERO = window.AERO || {});

  /* Contato da loja: do site atual (aerootica.com.br, 27/11). PROVISÓRIO: a confirmar com a cliente. */
  A.loja = {
    whatsapp: "5562998472767",
    telefone: "(62) 99847-2767",
    email: "contato@aerootica.com.br",
    instagram: "@aerootica"
  };

  A.base = document.documentElement.getAttribute("data-base") || "../";

  A.wa = function (texto) {
    return "https://wa.me/" + A.loja.whatsapp + "?text=" + encodeURIComponent(texto);
  };

  A.fmt = function (n) {
    return "R$ " + Number(n).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  A.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  A.produtos = function () { return window.AERO_PRODUTOS || []; };
  A.produto = function (id) {
    var l = A.produtos();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  };
  A.cat = function (p) { return (window.AERO_CATEGORIAS || {})[p.categoria] || ""; };
  A.linha = function (p) { return (window.AERO_LINHAS || {})[p.linha] || ""; };

  /* Espaço de imagem (spec-entrega §4): mesmo tamanho da foto que vai entrar, para nada pular quando ela chegar */
  A.ph = function (tipo, ratio) {
    return '<span class="ph-img" style="--ph-ratio: ' + ratio.replace(":", " / ") + '" role="img" aria-label="Espaço para imagem: ' +
      A.esc(tipo.toLowerCase()) + ", " + ratio + '"><span class="ph-img__txt">Espaço para imagem<br><small>' + A.esc(tipo) + " · " + ratio + "</small></span></span>";
  };
  /* Foto idx do produto ({ url, alt } do contrato) ou null quando não tem */
  A.foto = function (p, idx) {
    var f = p && p.fotos && p.fotos[idx || 0];
    return f && f.url ? f : null;
  };
  /* <img> da foto do produto (idx = 0 principal) ou o espaço de imagem 4:5 quando o produto não tem foto */
  A.img = function (p, idx, sizes, extra) {
    var f = A.foto(p, idx);
    if (!f) return A.ph("Foto do produto", "4:5");
    return '<img src="' + A.esc(f.url) + '" width="800" height="1000" alt="' + A.esc(f.alt || p.nome) +
      (idx ? ", detalhe" : "") + '" ' + (extra || 'loading="lazy" decoding="async"') + ">";
  };

  /* ---------- Peças da vitrine usadas pela loja (m800.js) e pela prévia do painel (produtos.js) ----------
     Uma fonte só para o cliente e a Daniella verem a mesma coisa. Dinheiro em centavos (contrato §1). */
  A.ACABANDO = 2; /* PROVISÓRIO: "Acabando" = 1 ou 2 peças (a confirmar com a cliente) */
  function brl(c) { return "R$ " + (c / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  /* "2026-12-06" no fuso do navegador (a loja é de Goiânia; a data da promoção vale até o fim desse dia) */
  A.hoje = function () {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  };
  /* Promoção valendo agora: preço promocional entre zero e o preço normal e dentro da data (contrato §2, Produto) */
  A.promo = function (p) {
    var por = p && +p.precoPromocional, de = p && +p.preco;
    if (!(por > 0 && por < de)) return null;
    if (p.promocaoAte && String(p.promocaoAte).slice(0, 10) < A.hoje()) return null;
    return { de: de, por: por, off: Math.max(1, Math.round((1 - por / de) * 100)) };
  };
  function meta(p) { return [A.cat(p), A.linha(p)].filter(Boolean).join(" · ") || "&nbsp;"; }
  A.precoAtual = function (p) { var o = A.promo(p); return o ? o.por : p.preco; };
  /* Bloco de preço. onde: "card" (vitrine), "pdp" (página do produto) ou "cart" (carrinho e resumo).
     Com promoção: preço normal riscado em cima, preço promocional grande com centavos sobrescritos e o selo "36% OFF". */
  A.preco = function (p, onde, extra) {
    var o = A.promo(p), cls = onde === "pdp" ? "pdp__price" : onde === "cart" ? "small muted" : "card__price";
    if (!o) return '<p class="' + cls + '">' + brl(p.preco) + (extra || "") + "</p>";
    var r = brl(o.por).split(","), sr = "De " + brl(o.de) + " por " + brl(o.por) + ", " + o.off + "% de desconto";
    if (onde === "cart") {
      return '<p class="price price--cart"><span class="sr-only">' + sr + '</span><span aria-hidden="true"><s class="price__old">' + brl(o.de) +
        '</s> <span class="price__now">' + brl(o.por) + '</span> <span class="price__off">' + o.off + "% OFF</span></span></p>";
    }
    return '<div class="price price--' + onde + '"><p class="sr-only">' + sr + "</p>" +
      '<s class="price__old" aria-hidden="true">' + brl(o.de) + "</s>" +
      '<p class="price__row" aria-hidden="true"><span class="price__now">' + r[0] + '<sup class="price__c">' + r[1] + "</sup></span>" +
      '<span class="price__off">' + o.off + "% OFF</span></p>" + (extra ? '<p class="price__extra">' + extra + "</p>" : "") + "</div>";
  };
  /* Botão "Adicionar ao carrinho" (vitrine e página do produto). Texto num span e a ponta da seta em SVG (aria-hidden):
     a linha embaixo do texto, a seta e a troca para "Item adicionado" ficam no css/fx.css e no m800.js (FARLO-89). */
  A.ROTULO_ADD = "Adicionar ao carrinho";
  A.botaoAdd = function (cls, attrs) {
    return '<button class="' + cls + ' fx-add" type="button"' + (attrs || "") + '><span class="fx-add__txt">' + A.ROTULO_ADD +
      '<svg class="fx-add__ponta" viewBox="0 0 8 10" aria-hidden="true" focusable="false"><path d="M1.5 1.5 6.5 5 1.5 8.5" pathLength="1"/></svg>' +
      "</span></button>";
  };
  /* Cartão da vitrine. o.estoque: peças disponíveis; o.wa: link "Avise-me" (só na loja); o.previa: sem links nem botões vivos */
  A.card = function (p, o) {
    o = o || {};
    var n = Math.max(0, o.estoque | 0), fora = n === 0, href = o.previa ? null : "produto.html?id=" + encodeURIComponent(p.id);
    var link = function (txt, attrs) { return href ? '<a href="' + href + '"' + (attrs || "") + ">" + txt + "</a>" : txt; };
    return '<li class="card' + (fora ? " card--out" : "") + '">' +
      '<div class="card__media">' + (href ? '<a href="' + href + '" tabindex="-1" aria-hidden="true">' + A.img(p, 0, "(min-width: 900px) 24vw, 50vw") + "</a>" : A.img(p, 0, "320px")) +
        (A.promo(p) ? '<span class="promo-tag">Promoção</span>' : "") +
        (fora ? '<span class="stock-tag">Esgotado</span>' : "") +
      "</div>" +
      '<div class="card__body">' +
        '<p class="card__meta">' + meta(p) + "</p>" +
        '<h3 class="card__name">' + link(A.esc(p.nome)) + "</h3>" +
        A.preco(p, "card") +
        (!fora && n <= A.ACABANDO ? '<p class="stock-few">' + (n === 1 ? "Última unidade" : "Últimas " + n + " unidades") + "</p>" : "") +
      "</div>" +
      '<div class="card__actions">' +
        (fora
          ? '<button class="btn" type="button" disabled aria-disabled="true">Esgotado</button>' +
            (o.wa ? '<a class="link link--quiet" href="' + o.wa + '" target="_blank" rel="noopener">Avise-me pelo WhatsApp</a>' : '<span class="link link--quiet">Avise-me pelo WhatsApp</span>')
          : A.botaoAdd("btn", href ? ' data-add="' + A.esc(p.id) + '"' : ' tabindex="-1"') +
            (href ? '<a class="link link--quiet" href="' + href + '">Ver detalhes</a>' : '<span class="link link--quiet">Ver detalhes</span>')) +
      "</div>" +
    "</li>";
  };
  /* Galeria da página do produto: foto grande com setas (2 fotos ou mais) e miniaturas. cur = foto aberta */
  A.galeria = function (p, cur, extra) {
    var l = (p.fotos || []).filter(function (f) { return f && f.url; }), varias = l.length > 1, temFoto = l.length > 0;
    cur = Math.max(0, Math.min(cur || 0, l.length - 1));
    var thumbs = varias ? l.map(function (f, i) {
      return '<button type="button" class="pdp__thumb" data-photo="' + i + '" aria-label="Foto ' + (i + 1) + " de " + l.length + '" aria-pressed="' + (i === cur) + '">' + A.img(p, i, "96px") + "</button>";
    }).join("") : "";
    return '<div class="pdp__gallery' + (varias ? "" : " pdp__gallery--uma") + '">' +
      '<div class="pdp__main">' + A.img(p, cur, "(min-width: 900px) 50vw, 100vw", extra || 'fetchpriority="high"') +
        (varias ? '<button class="icon-btn pdp__arrow pdp__arrow--prev" type="button" data-photo-step="-1" aria-label="Foto anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>' +
          '<button class="icon-btn pdp__arrow pdp__arrow--next" type="button" data-photo-step="1" aria-label="Próxima foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>' +
          '<p class="pdp__count" aria-hidden="true" data-photo-count>' + (cur + 1) + " / " + l.length + "</p>" : "") +
        /* sem foto, nada para ampliar: o botão fica desligado (textos-entrega §5) */
        '<button class="icon-btn pdp__zoom" type="button" data-pdp-zoom aria-label="Ampliar foto"' + (temFoto ? "" : " disabled") + ">" + A.icons.zoom + "</button>" +
      "</div>" +
      (varias ? '<div class="pdp__thumbs">' + thumbs + "</div>" : "") +
    "</div>";
  };
  /* Troca a foto aberta da galeria já desenhada em box (setas, miniaturas e contador) */
  A.galeriaVer = function (box, p, i) {
    var n = (p.fotos || []).length;
    if (!n) return 0;
    i = (i + n) % n;
    var main = box.querySelector(".pdp__main img, .pdp__main .ph-img");
    if (main) main.outerHTML = A.img(p, i, "(min-width: 900px) 50vw, 100vw", 'loading="eager"');
    box.querySelectorAll("[data-photo]").forEach(function (x) { x.setAttribute("aria-pressed", +x.getAttribute("data-photo") === i ? "true" : "false"); });
    var c = box.querySelector("[data-photo-count]"); if (c) c.textContent = (i + 1) + " / " + n;
    return i;
  };
  /* Cabeça da página do produto: categoria, nome e bloco de preço */
  A.pdpCabeca = function (p, fora, tag) {
    var esg = fora ? ' <span class="stock-tag stock-tag--inline">Esgotado</span>' : "";
    return '<p class="card__meta">' + meta(p) + "</p>" +
      "<" + (tag || "h1") + ' class="pdp__title">' + A.esc(p.nome) + "</" + (tag || "h1") + ">" +
      A.preco(p, "pdp", esg);
  };

  A.icons = {
    wa: '<svg class="ico ico-wa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.42-.08-.12-.27-.2-.57-.34m-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.37l-.36-.22-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.41Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8v6M8 11h6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>'
  };

  /* Cabeçalho: borda ao rolar; menu do celular */
  function header() {
    var h = document.querySelector(".site-header");
    if (h) {
      var on = function () { h.classList.toggle("is-scrolled", window.scrollY > 8); };
      on();
      window.addEventListener("scroll", on, { passive: true });
    }
    var btn = document.querySelector(".menu-btn");
    var nav = document.getElementById("mobile-nav");
    if (!btn || !nav) return;
    var set = function (open) {
      nav.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
      btn.innerHTML = open ? A.icons.close : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>';
    };
    btn.addEventListener("click", function () { set(nav.hidden); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !nav.hidden) { set(false); btn.focus(); } });
  }

  /* Janela modal acessível */
  var lastFocus = null;
  A.openModal = function (el) {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add("is-locked");
    var f = el.querySelector("[autofocus], input, button, a[href]");
    if (f) setTimeout(function () { f.focus(); }, 30);
  };
  A.closeModal = function (el) {
    el.hidden = true;
    if (!document.querySelector(".modal:not([hidden]), .drawer:not([hidden])")) document.body.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  function trap(e) {
    var open = document.querySelector(".modal:not([hidden]), .drawer:not([hidden])");
    if (!open) return;
    if (e.key === "Escape") { A.closeModal(open); return; }
    if (e.key !== "Tab") return;
    var items = open.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, [tabindex="0"]');
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener("keydown", trap);
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-close]");
    if (c) A.closeModal(c.closest(".modal, .drawer"));
  });

  /* Foto ampliada (só quando o produto tem foto) */
  A.zoom = function (p, idx) {
    var m = document.getElementById("photo-modal"), f = A.foto(p, idx);
    if (!m || !f) return;
    m.querySelector(".modal__img").innerHTML = '<img src="' + A.esc(f.url) + '" width="800" height="1000" alt="' + A.esc(f.alt || p.nome) + '">';
    m.querySelector(".modal__panel").setAttribute("aria-label", p.nome + ", foto ampliada");
    A.openModal(m);
  };

  /* Máscaras e validação */
  A.digits = function (s) { return String(s || "").replace(/\D/g, ""); };
  A.maskPhone = function (v) {
    var d = A.digits(v).slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  };
  A.maskDate = function (v) {
    var d = A.digits(v).slice(0, 8);
    if (d.length > 4) return d.slice(0, 2) + "/" + d.slice(2, 4) + "/" + d.slice(4);
    if (d.length > 2) return d.slice(0, 2) + "/" + d.slice(2);
    return d;
  };
  A.maskCep = function (v) {
    var d = A.digits(v).slice(0, 8);
    return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
  };
  A.validPhone = function (v) {
    var d = A.digits(v);
    return (d.length === 10 || d.length === 11) && d[0] !== "0";
  };
  A.validDate = function (v) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v || "");
    if (!m) return false;
    var dd = +m[1], mm = +m[2], yy = +m[3];
    var dt = new Date(yy, mm - 1, dd);
    var now = new Date();
    return dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd && yy > 1900 && dt < now;
  };
  /* Cartão: só números, grupos de 4, até 19 dígitos */
  A.maskCard = function (v) {
    return A.digits(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
  };
  /* Validade MM/AA: barra automática, mês de 01 a 12 */
  A.maskExp = function (v, apagando) {
    var d = A.digits(v);
    if (d.length && d[0] > "1") d = "0" + d;            /* "4" vira "04" */
    if (d.length >= 2) {
      var mm = +d.slice(0, 2);
      if (mm < 1 || mm > 12) d = d.slice(0, 1) + d.slice(2); /* "13" ou "00": o 2º dígito não entra */
    }
    d = d.slice(0, 4);
    if (d.length > 2) return d.slice(0, 2) + "/" + d.slice(2);
    if (d.length === 2 && !apagando) return d + "/";
    return d;
  };
  A.maskCvv = function (v) { return A.digits(v).slice(0, 4); };
  A.validCard = function (v) { var n = A.digits(v).length; return n >= 13 && n <= 19; };
  A.validExp = function (v) {
    var m = /^(\d{2})\/(\d{2})$/.exec(v || "");
    if (!m || +m[1] < 1 || +m[1] > 12) return false;
    var now = new Date(), yy = 2000 + +m[2];
    return yy > now.getFullYear() || (yy === now.getFullYear() && +m[1] >= now.getMonth() + 1);
  };
  A.validCvv = function (v) { var n = A.digits(v).length; return n === 3 || n === 4; };
  /* CPF: 000.000.000-00, com os dígitos verificadores */
  A.maskCpf = function (v) {
    var d = A.digits(v).slice(0, 11);
    if (d.length > 9) return d.slice(0, 3) + "." + d.slice(3, 6) + "." + d.slice(6, 9) + "-" + d.slice(9);
    if (d.length > 6) return d.slice(0, 3) + "." + d.slice(3, 6) + "." + d.slice(6);
    if (d.length > 3) return d.slice(0, 3) + "." + d.slice(3);
    return d;
  };
  A.validCpf = function (v) {
    var d = A.digits(v);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0;
      for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== +d[t]) return false;
    }
    return true;
  };

  /* Aplica a máscara mantendo o cursor no mesmo dígito (para editar ou apagar no meio) */
  A.bindMasks = function (root) {
    root.querySelectorAll("[data-mask]").forEach(function (i) {
      var kind = i.getAttribute("data-mask");
      var fn = { phone: A.maskPhone, date: A.maskDate, cep: A.maskCep, card: A.maskCard, exp: A.maskExp, cvv: A.maskCvv, cpf: A.maskCpf }[kind];
      if (!fn) return;
      i.addEventListener("input", function (e) {
        var apagando = e && e.inputType && e.inputType.indexOf("delete") === 0;
        var pos = i.selectionStart == null ? i.value.length : i.selectionStart;
        var antes = A.digits(i.value.slice(0, pos)).length;
        var noFim = pos >= i.value.length;
        var novo = fn(i.value, apagando);
        if (novo === i.value) return;
        i.value = novo;
        if (noFim || document.activeElement !== i) return;
        var c = 0, k = 0;
        while (k < novo.length && c < antes) { if (/\d/.test(novo[k])) c++; k++; }
        try { i.setSelectionRange(k, k); } catch (err) { /* campo sem seleção */ }
      });
    });
  };
  /* Marca um campo como inválido (ou limpa) */
  A.mark = function (input, bad) {
    var f = input.closest(".field, .check-wrap");
    if (f) f.classList.toggle("is-invalid", !!bad);
    input.setAttribute("aria-invalid", bad ? "true" : "false");
    return !bad;
  };

  /* Mapa: o iframe do Google só entra no clique (peso e privacidade) */
  function map() {
    document.querySelectorAll("[data-map-load]").forEach(function (b) {
      b.addEventListener("click", function () {
        var box = b.closest(".map");
        var q = encodeURIComponent("Aero Ótica Galeria One Vila Rosa Goiânia");
        box.innerHTML = '<iframe title="Mapa da Aero Ótica" src="https://www.google.com/maps?q=' + q + '&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>';
      });
    });
  }

  /* Ano no rodapé */
  function year() {
    document.querySelectorAll("[data-year]").forEach(function (e) { e.textContent = new Date().getFullYear(); });
  }

  /* Pedido pago (FARLO-108): a mesma confirmação no checkout (Pix) e na pedido.html (volta do Asaas).
     Preenche [data-ok-sub], [data-ok-cartao], [data-ok-list] e [data-ok-wa] dentro de el. */
  function okMoney(c) { return window.AeroAPI ? window.AeroAPI.centavos(c || 0) : String(c); }
  function okData(iso) { var p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function okFrete(v) { return v === null || v === undefined ? "A combinar" : v === 0 ? "Grátis" : okMoney(v); }
  /* Mensagem para o WhatsApp da Daniella (textos-entrega 2.5): sem CPF, e-mail, senha nem cartão; linha sem dado sai */
  A.pedidoMsg = function (o) {
    var e = o.entrega || {}, pg = o.pagamento || {};
    return "Olá, Aero Ótica! Acabei de pagar um pedido pelo site.\n\n" +
      "Pedido nº " + o.numero + "\n\n" +
      "Itens:\n" + o.itens.map(function (i) { return "• " + i.quantidade + "x " + i.nome + " — " + okMoney(i.quantidade * i.precoUnit); }).join("\n") + "\n\n" +
      "Subtotal: " + okMoney(o.subtotal) + "\n" +
      "Frete: " + (o.frete === null ? "a combinar" : o.frete === 0 ? "Grátis" : okMoney(o.frete)) + "\n" +
      "Total: " + okMoney(o.total) + "\n" +
      "Pagamento: " + (pg.metodo === "cartao" ? "Cartão em " + (pg.parcelas || 1) + "x" : "Pix") + "\n\n" +
      "Entrega:\n" + e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "") + "\n" +
      e.bairro + ", " + e.cidade + " - " + e.uf + ", CEP " + A.maskCep(e.cep || "") + "\n\n" +
      "Meus dados:\n" +
      "• Nome: " + o.cliente.nome + "\n" +
      "• Telefone: " + A.maskPhone(o.cliente.telefone || "");
  };
  A.pedidoOk = function (el, o) {
    var e = o.entrega || {}, pg = o.pagamento || {};
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    el.querySelector("[data-ok-sub]").textContent = "Recebemos o pagamento do pedido nº " + o.numero + ". Para a gente combinar os detalhes, envie o pedido para o WhatsApp da loja.";
    var cartao = el.querySelector("[data-ok-cartao]");
    cartao.hidden = pg.metodo !== "cartao";
    cartao.textContent = "Pagamento aprovado no cartão em " + (pg.parcelas || 1) + "x.";
    el.querySelector("[data-ok-list]").innerHTML =
      row("Itens", o.itens.map(function (i) { return i.quantidade + "x " + A.esc(i.nome); }).join("<br>")) +
      row("Entrega para", A.esc(e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "")) + "<br>" + A.esc(e.bairro + ", " + e.cidade + " - " + e.uf) + ', <span style="white-space:nowrap">CEP ' + A.esc(A.maskCep(e.cep || "")) + "</span>") +
      row("Telefone", A.esc(A.maskPhone(o.cliente.telefone || ""))) +
      row("Frete", o.frete === null ? "Frete a combinar pelo WhatsApp" : okFrete(o.frete)) +
      /* PROVISÓRIO: previsão pelo prazo da loja */
      (e.prazo ? row("Previsão de entrega", okData(e.prazo)) : "") +
      row("Forma de pagamento", pg.metodo === "cartao" ? "Cartão de crédito em " + (pg.parcelas || 1) + "x" : "Pix") +
      row("Total", okMoney(o.total) + (o.frete === null ? " + frete" : ""));
    el.querySelector("[data-ok-wa]").href = A.wa(A.pedidoMsg(o));
  };

  A.ready = function (fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  };
  A.ready(function () { header(); map(); year(); });
})();
