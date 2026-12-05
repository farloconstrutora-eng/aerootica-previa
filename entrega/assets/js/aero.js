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

  A.ready = function (fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  };
  A.ready(function () { header(); map(); year(); });
})();
