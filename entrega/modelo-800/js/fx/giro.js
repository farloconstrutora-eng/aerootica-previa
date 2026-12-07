/* Aero Ótica — giro de 360° por sequência de quadros (FARLO-78). Usado no topo da loja e na página do produto.
   Sem biblioteca. Expõe window.FXGiro.

   Como ligar:
     <div data-fx="giro" data-frames="a.webp, b.webp, ...">   (24 a 36 imagens, na ordem do giro)
   Com data-frames vazio, desenha quadros PROVISÓRIOS (óculos em traço + indicador de ângulo) até chegarem
   as fotos de 360°. As imagens só carregam quando o bloco chega perto da tela: primeiro o quadro 0, depois
   o resto, um por vez, no tempo livre do navegador. Enquanto um quadro não chegou, mostra o mais próximo já carregado.

   API:
     var g = FXGiro.criar(el, { frames: [...], rotulo: "Giro 360°" });
     g.ir(0..1)    posição do giro (0 = frente, 1 = volta completa)
     g.angulo()    ângulo atual em graus
     g.destruir()
   Só desenha num <canvas> (aria-hidden). O elemento original fica embaixo, intacto, para quem não tem JS. */
(function () {
  "use strict";

  var NPROV = 36; /* quadros provisórios */

  function lerFrames(el) {
    var v = (el.getAttribute("data-frames") || "").trim();
    if (!v) return [];
    if (v.charAt(0) === "[") { try { return JSON.parse(v).filter(Boolean); } catch (e) { return []; } }
    return v.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function cor(nome, def) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(nome);
    return (v && v.trim()) || def;
  }

  /* ---------- quadro provisório: armação em 3D simples (traço), girando no eixo vertical ---------- */
  var MODELO = (function () {
    /* aro: retângulo arredondado de 52 x 40, lentes centradas em x = ±31; ponte; hastes indo para trás (z) */
    function aro(cx) {
      var pts = [], w = 26, h = 20, r = 9, n = 10, i, a;
      var cantos = [[cx + w - r, -h + r, -Math.PI / 2], [cx + w - r, h - r, 0], [cx - w + r, h - r, Math.PI / 2], [cx - w + r, -h + r, Math.PI]];
      cantos.forEach(function (c) {
        for (i = 0; i <= n; i++) { a = c[2] + (i / n) * (Math.PI / 2); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0]); }
      });
      pts.push(pts[0]);
      return pts;
    }
    var ponte = [], i;
    for (i = 0; i <= 8; i++) { var t = i / 8; ponte.push([-5 + t * 10, -8 - Math.sin(t * Math.PI) * 4, 1]); }
    return {
      linhas: [aro(-31), aro(31), ponte,
        [[-57, -12, 0], [-59, -12, -30], [-59, -10, -78], [-57, 2, -92]],
        [[57, -12, 0], [59, -12, -30], [59, -10, -78], [57, 2, -92]]],
      lentes: [aro(-31), aro(31)]
    };
  })();

  function desenharProvisorio(ctx, w, h, frac, rotulo) {
    var ang = frac * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
    var tinta = cor("--ink", "#111"), linha = cor("--line-2", "#cfcfcc"), mudo = cor("--mute", "#6b6b6b");
    /* fundo transparente: o palco já tem a cor do papel e a tabela da lente aparece atrás do óculos (FARLO-85) */
    ctx.clearRect(0, 0, w, h);
    var m = Math.min(w, h), esc = m / 190, ox = w / 2, oy = h * 0.46;
    function proj(p) {
      var x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c, k = 420 / (420 - z);
      return [ox + x * esc * k, oy + p[1] * esc * k, z];
    }
    /* lente: preenchimento leve, mais escuro quando vista de frente */
    ctx.fillStyle = "rgba(0,0,0," + (0.035 + 0.05 * Math.abs(c)) + ")";
    MODELO.lentes.forEach(function (l) {
      ctx.beginPath();
      l.forEach(function (p, i) { var q = proj(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.fill();
    });
    ctx.strokeStyle = tinta; ctx.lineWidth = Math.max(1.5, esc * 2.2); ctx.lineJoin = ctx.lineCap = "round";
    MODELO.linhas.forEach(function (l) {
      ctx.beginPath();
      l.forEach(function (p, i) { var q = proj(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.stroke();
    });
    /* indicador de ângulo */
    var gr = Math.round(frac * 360) % 360, rr = Math.max(14, m * 0.07), cx = ox, cy = h - rr - m * 0.16;
    ctx.lineWidth = 1.5; ctx.strokeStyle = linha;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = tinta; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + ang); ctx.stroke();
    ctx.fillStyle = tinta;
    ctx.beginPath(); ctx.arc(cx + Math.sin(ang) * rr, cy - Math.cos(ang) * rr, 3, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "500 " + Math.round(Math.max(10, m * 0.035)) + "px Outfit, system-ui, sans-serif";
    ctx.fillText(gr + "°", cx, cy);
    ctx.fillStyle = mudo;
    ctx.font = "500 " + Math.round(Math.max(10, m * 0.036)) + "px Outfit, system-ui, sans-serif";
    ctx.fillText("Espaço para imagem", ox, m * 0.09);
    ctx.font = "400 " + Math.round(Math.max(9, m * 0.031)) + "px Outfit, system-ui, sans-serif";
    ctx.fillText((rotulo || "Giro 360°") + " · quadro " + (Math.round(frac * NPROV) % NPROV + 1) + "/" + NPROV, ox, m * 0.09 + Math.max(14, m * 0.05));
  }

  function criar(el, o) {
    o = o || {};
    var frames = o.frames || lerFrames(el), prov = !frames.length;
    var n = prov ? NPROV : frames.length;
    var cv = document.createElement("canvas");
    cv.className = "fx-giro__tela";
    cv.setAttribute("aria-hidden", "true");
    el.classList.add("fx-giro");
    el.appendChild(cv);
    var ctx = cv.getContext("2d"), imgs = new Array(n), prontos = new Array(n), w = 0, h = 0, atual = -1, frac = 0, morto = false;

    function medir() {
      var r = el.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      var nw = Math.max(1, Math.round(r.width * d)), nh = Math.max(1, Math.round(r.height * d));
      if (nw === cv.width && nh === cv.height) return;
      cv.width = nw; cv.height = nh; w = nw; h = nh; atual = -1; pintar();
    }
    function maisPerto(i) {
      if (prontos[i]) return i;
      for (var k = 1; k < n; k++) {
        if (prontos[(i + k) % n]) return (i + k) % n;
        if (prontos[(i - k + n) % n]) return (i - k + n) % n;
      }
      return -1;
    }
    function capa(img) {
      /* object-fit: cover dentro do canvas */
      var iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    function pintar() {
      if (morto || !w) return;
      var i = Math.round(frac * n) % n;
      if (prov) {
        if (i === atual) return;
        atual = i; desenharProvisorio(ctx, w, h, i / n, o.rotulo);
        return;
      }
      var j = maisPerto(i);
      if (j < 0 || j === atual) return;
      atual = j; ctx.clearRect(0, 0, w, h); capa(imgs[j]);
    }
    /* carrega sob demanda */
    var fila = [], carregando = false;
    function proximo() {
      if (morto || carregando || !fila.length) return;
      carregando = true;
      var i = fila.shift(), img = new Image();
      img.decoding = "async";
      img.onload = function () { imgs[i] = img; prontos[i] = true; carregando = false; pintar(); agendar(); };
      img.onerror = function () { carregando = false; agendar(); };
      img.src = frames[i];
    }
    function agendar() {
      if (window.requestIdleCallback) requestIdleCallback(proximo, { timeout: 600 }); else setTimeout(proximo, 60);
    }
    function comecarCarga() {
      if (prov) return;
      fila = [];
      for (var i = 0; i < n; i++) fila.push(i);
      carregando = false; proximo();
    }

    medir();
    var ro = window.ResizeObserver ? new ResizeObserver(medir) : null;
    if (ro) ro.observe(el); else window.addEventListener("resize", medir);
    var io = null;
    if (!prov) {
      if (window.IntersectionObserver) {
        io = new IntersectionObserver(function (es) {
          if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); io = null; comecarCarga(); }
        }, { rootMargin: "300px" });
        io.observe(el);
      } else comecarCarga();
    }

    return {
      el: el, provisorio: prov, quadros: n,
      ir: function (f) { frac = ((f % 1) + 1) % 1; pintar(); },
      angulo: function () { return Math.round(frac * 360) % 360; },
      destruir: function () {
        morto = true; if (ro) ro.disconnect(); if (io) io.disconnect();
        if (cv.parentNode) cv.parentNode.removeChild(cv);
        el.classList.remove("fx-giro");
      }
    };
  }

  window.FXGiro = { criar: criar, lerFrames: lerFrames };
})();
