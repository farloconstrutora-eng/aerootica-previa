/* Aero Ótica — modelo R$ 800: vitrine com filtros, página de produto, carrinho em gaveta e checkout em etapas.
   PAGAMENTO SIMULADO: nada é cobrado nem enviado; o pedido vai ao WhatsApp da loja por link wa.me. */
(function () {
  "use strict";
  var A = window.AERO;
  var KEY = "aero800-carrinho";

  /* PROVISÓRIO: regra de frete grátis por faixa de CEP (Goiânia e região), até a cliente informar cidades/CEPs. */
  var FRETE_GRATIS = { de: 74000000, ate: 76799999 };

  /* ---------- carrinho ---------- */
  function load() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(c) ? c : []; }
    catch (e) { return []; }
  }
  var cart = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* sem armazenamento: carrinho vale só nesta página */ }
    paint();
  }
  function itens() {
    return cart.map(function (i) { return { p: A.produto(i.id), q: i.q }; }).filter(function (i) { return i.p; });
  }
  function count() { return itens().reduce(function (s, i) { return s + i.q; }, 0); }
  function subtotal() { return itens().reduce(function (s, i) { return s + i.q * i.p.preco; }, 0); }
  /* ---------- estoque (js/estoque.js) ---------- */
  function est(id) { return A.estoque ? A.estoque.get(id) : 99; }
  function noCarrinho(id) { for (var i = 0; i < cart.length; i++) if (cart[i].id === id) return cart[i].q; return 0; }
  function avisoEstoque(n) { return n ? "Só temos " + n + " em estoque." : "Esgotado."; }
  function waAviso(p) { return A.wa("Olá! Quero saber quando a peça " + p.nome + " voltar ao estoque da Aero Ótica."); }

  /* põe no carrinho sem passar do estoque; devolve quantas unidades entraram */
  function add(id, q) {
    q = q || 1;
    var max = est(id), atual = noCarrinho(id);
    if (atual >= max) { toast(avisoEstoque(max)); return 0; }
    var novo = Math.min(atual + q, max);
    if (atual) cart = cart.map(function (i) { return i.id === id ? { id: id, q: novo } : i; });
    else cart.push({ id: id, q: novo });
    save();
    toast(novo < atual + q ? "Adicionado. " + avisoEstoque(max) : "Adicionado ao carrinho.");
    return novo - atual;
  }
  function setQ(id, q) {
    var max = est(id);
    if (q > max) toast(avisoEstoque(max));
    cart = cart.map(function (i) { return i.id === id ? { id: id, q: Math.max(1, Math.min(q, max || 1)) } : i; });
    save();
  }
  function remove(id) { cart = cart.filter(function (i) { return i.id !== id; }); save(); }

  function paint() {
    var n = count();
    document.querySelectorAll(".cart-count").forEach(function (e) { e.textContent = n || ""; e.setAttribute("data-n", n); });
    document.querySelectorAll("[data-cart-open]").forEach(function (b) { b.setAttribute("aria-label", "Abrir carrinho, " + n + (n === 1 ? " item" : " itens")); });
    var body = document.querySelector("[data-cart-body]");
    if (body) {
      var l = itens();
      var foot = document.querySelector("[data-cart-foot]");
      if (!l.length) {
        body.innerHTML = '<div class="empty"><p>Seu carrinho está vazio. Que tal dar uma olhada na vitrine?</p><a class="btn btn--ghost btn--sm" href="index.html#vitrine" data-close>Ver a vitrine</a></div>';
        foot.hidden = true;
      } else {
        body.innerHTML = '<ul class="cart-list">' + l.map(function (i) {
          return '<li class="cart-item">' +
            '<a href="produto.html?id=' + i.p.id + '" class="cart-item__img">' + A.img(i.p, 0, "80px") + "</a>" +
            '<div class="cart-item__info">' +
              '<p class="cart-item__name"><a href="produto.html?id=' + i.p.id + '">' + A.esc(i.p.nome) + "</a></p>" +
              '<p class="small muted">' + A.fmt(i.p.preco) + (i.p.exemplo ? " · exemplo" : "") + "</p>" +
              '<div class="cart-item__row">' +
                '<div class="qty" role="group" aria-label="Quantidade de ' + A.esc(i.p.nome) + '">' +
                  '<button type="button" data-q="-1" data-id="' + i.p.id + '" aria-label="Diminuir quantidade"' + (i.q <= 1 ? " disabled" : "") + ">" + A.icons.minus + "</button>" +
                  '<span aria-live="polite">' + i.q + "</span>" +
                  '<button type="button" data-q="1" data-id="' + i.p.id + '" aria-label="Aumentar quantidade"' + (i.q >= est(i.p.id) ? ' aria-disabled="true" class="is-max"' : "") + ">" + A.icons.plus + "</button>" +
                "</div>" +
                '<button class="link link--quiet" type="button" data-remove="' + i.p.id + '">Remover</button>' +
              "</div>" +
              (i.q >= est(i.p.id) ? '<p class="stock-warn" role="status">' + (est(i.p.id) ? avisoEstoque(est(i.p.id)) : "Esgotou. Remova este item.") + "</p>" : "") +
            "</div>" +
            '<p class="cart-item__total">' + A.fmt(i.q * i.p.preco) + "</p>" +
          "</li>";
        }).join("") + "</ul>";
        foot.hidden = false;
        document.querySelector("[data-cart-subtotal]").textContent = A.fmt(subtotal());
      }
    }
    if (document.getElementById("co-form")) summary();
  }

  var toastT;
  function toast(msg) {
    var t = document.querySelector("[data-toast]");
    if (!t) return;
    t.innerHTML = '<span>' + msg + '</span><button class="link link--quiet" type="button" data-cart-open>Ver carrinho</button>';
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function openCart() {
    var d = document.getElementById("cart");
    if (!d) return;
    var t = document.querySelector("[data-toast]");
    if (t) t.hidden = true;
    A.openModal(d);
  }

  /* ---------- cartão de produto ---------- */
  function card(p) {
    var n = est(p.id), fora = n === 0;
    return '<li class="card' + (fora ? " card--out" : "") + '">' +
      '<div class="card__media"><a href="produto.html?id=' + p.id + '" tabindex="-1" aria-hidden="true">' + A.img(p, 0, "(min-width: 900px) 24vw, 50vw") + "</a>" +
        (p.exemplo ? '<span class="tag-demo">Exemplo</span>' : "") +
        (fora ? '<span class="stock-tag">Esgotado</span>' : "") +
      "</div>" +
      '<div class="card__body">' +
        '<p class="card__meta">' + A.cat(p) + " · " + A.linha(p) + "</p>" +
        '<h3 class="card__name"><a href="produto.html?id=' + p.id + '">' + A.esc(p.nome) + "</a></h3>" +
        '<p class="card__price">' + A.fmt(p.preco) + "</p>" +
        (!fora && n <= A.estoque.ACABANDO ? '<p class="stock-few">' + (n === 1 ? "Última unidade" : "Últimas " + n + " unidades") + "</p>" : "") +
      "</div>" +
      '<div class="card__actions">' +
        (fora
          ? '<button class="btn" type="button" disabled aria-disabled="true">Esgotado</button>' +
            '<a class="link link--quiet" href="' + waAviso(p) + '" target="_blank" rel="noopener">Avise-me pelo WhatsApp</a>'
          : '<button class="btn" type="button" data-add="' + p.id + '">Adicionar ao carrinho</button>' +
            '<a class="link link--quiet" href="produto.html?id=' + p.id + '">Ver detalhes</a>') +
      "</div>" +
    "</li>";
  }

  /* ---------- vitrine com filtros ---------- */
  var F = { categoria: "", linha: "", preco: "" };
  function renderShop() {
    var grid = document.querySelector("[data-grid]");
    if (!grid || !document.querySelector("[data-filters]")) return;
    var l = A.produtos().filter(function (p) {
      if (F.categoria && p.categoria !== F.categoria) return false;
      if (F.linha && p.linha !== F.linha) return false;
      if (F.preco) { var r = F.preco.split("-"); if (p.preco < +r[0] || p.preco > +r[1]) return false; }
      return true;
    });
    grid.innerHTML = l.map(card).join("");
    document.querySelector("[data-empty]").hidden = l.length > 0;
    document.querySelector("[data-count]").textContent = l.length + (l.length === 1 ? " peça" : " peças");
    document.querySelectorAll("[data-f]").forEach(function (b) {
      b.setAttribute("aria-pressed", F[b.getAttribute("data-f")] === b.getAttribute("data-v") ? "true" : "false");
    });
  }

  /* ---------- página de produto ---------- */
  function renderPdp() {
    var box = document.querySelector("[data-pdp]");
    if (!box) return;
    var id = new URLSearchParams(location.search).get("id");
    var p = A.produto(id) || A.produtos()[0];
    pdpP = p;
    var n = est(p.id), fora = n === 0;
    pdpQ = Math.max(1, Math.min(pdpQ || 1, n || 1));
    document.title = p.nome + " | Aero Ótica";
    var thumbs = p.fotos.map(function (f, i) {
      return '<button type="button" class="pdp__thumb" data-photo="' + i + '" aria-label="Foto ' + (i + 1) + " de " + p.fotos.length + '" aria-pressed="' + (i === 0) + '">' + A.img(p, i, "96px") + "</button>";
    }).join("");
    box.innerHTML =
      '<div class="pdp__gallery">' +
        '<div class="pdp__main">' + A.img(p, 0, "(min-width: 900px) 50vw, 100vw", 'fetchpriority="high"') +
          (p.exemplo ? '<span class="tag-demo">Foto de exemplo</span>' : "") +
          '<button class="icon-btn pdp__zoom" type="button" data-pdp-zoom aria-label="Ampliar foto">' + A.icons.zoom + "</button>" +
        "</div>" +
        '<div class="pdp__thumbs">' + thumbs + "</div>" +
      "</div>" +
      '<div class="pdp__info">' +
        '<p class="card__meta">' + A.cat(p) + " · " + A.linha(p) + "</p>" +
        '<h1 class="pdp__title">' + A.esc(p.nome) + "</h1>" +
        '<p class="pdp__price">' + A.fmt(p.preco) + (p.exemplo ? ' <span class="tag-demo">Preço de exemplo</span>' : "") + (fora ? ' <span class="stock-tag stock-tag--inline">Esgotado</span>' : "") + "</p>" +
        (fora
          ? '<div class="pdp__buy">' +
              '<p class="stock-out-msg">Esta peça esgotou. Fale com a gente e avisamos quando voltar.</p>' +
              '<button class="btn btn--block" type="button" disabled aria-disabled="true">Esgotado</button>' +
              '<a class="btn btn--ghost btn--block" href="' + waAviso(p) + '" target="_blank" rel="noopener">' + A.icons.wa + "Avise-me pelo WhatsApp</a>" +
            "</div>"
          : '<div class="pdp__buy">' +
              '<div class="field"><span class="small" id="q-lbl">Quantidade</span>' +
                '<div class="qty qty--lg" role="group" aria-labelledby="q-lbl">' +
                  '<button type="button" data-pq="-1" aria-label="Diminuir quantidade">' + A.icons.minus + "</button>" +
                  '<span data-pq-val aria-live="polite">' + pdpQ + "</span>" +
                  '<button type="button" data-pq="1" aria-label="Aumentar quantidade">' + A.icons.plus + "</button>" +
                "</div></div>" +
              (n <= A.estoque.ACABANDO ? '<p class="stock-few">' + (n === 1 ? "Última unidade em estoque." : "Últimas " + n + " unidades em estoque.") + "</p>" : "") +
              '<p class="stock-warn" data-pq-warn hidden></p>' +
              '<button class="btn btn--block" type="button" data-pdp-add="' + p.id + '">Adicionar ao carrinho</button>' +
              '<a class="btn btn--ghost btn--block" href="checkout.html" data-pdp-now="' + p.id + '">Comprar agora</a>' +
            "</div>") +
        '<div class="pdp__about">' +
          "<h2>Sobre a peça</h2>" +
          "<p>" + A.esc(p.desc) + "</p>" +
          /* A CONFIRMAR com a cliente: como a loja trabalha com receita e lentes */
          "<p>Para usar com lentes de grau, traga a sua receita.</p>" +
        "</div>" +
        '<ul class="pdp__perks">' +
          "<li>Entrega grátis em Goiânia e região.</li>" +
          '<li>Dúvidas sobre trocas? Veja a página de <a href="trocas.html">entregas e trocas</a>.</li>' +
        "</ul>" +
      "</div>";
    var more = A.produtos().filter(function (x) { return x.id !== p.id && x.categoria === p.categoria; }).slice(0, 4);
    document.querySelector("[data-more]").innerHTML = more.map(card).join("");
    document.querySelector("[data-more-wrap]").hidden = false;
    if (box.__bound) return;
    box.__bound = true;
    var cur = 0;
    box.addEventListener("click", function (e) {
      var p = pdpP, q = pdpQ;
      var b = e.target.closest("[data-pq]");
      if (b) {
        var max = est(p.id), want = q + +b.getAttribute("data-pq");
        pdpQ = Math.max(1, Math.min(want, max));
        box.querySelector("[data-pq-val]").textContent = pdpQ;
        var w = box.querySelector("[data-pq-warn]");
        w.hidden = want <= max; w.textContent = avisoEstoque(max);
        return;
      }
      var t = e.target.closest("[data-photo]");
      if (t) {
        cur = +t.getAttribute("data-photo");
        box.querySelector(".pdp__main img").outerHTML = A.img(p, cur, "(min-width: 900px) 50vw, 100vw", 'loading="eager"');
        box.querySelectorAll("[data-photo]").forEach(function (x) { x.setAttribute("aria-pressed", x === t ? "true" : "false"); });
        return;
      }
      if (e.target.closest("[data-pdp-zoom]")) { A.zoom(p, cur); return; }
      if (e.target.closest("[data-pdp-add]")) { add(p.id, q); return; }
      var now = e.target.closest("[data-pdp-now]");
      if (now) { if (!add(p.id, q) && !noCarrinho(p.id)) e.preventDefault(); }
    });
  }
  var pdpP = null, pdpQ = 1;

  /* ---------- checkout ---------- */
  var frete = { status: "sem", valor: null }; /* sem | gratis | calcular */
  function summary() {
    var l = itens();
    var ul = document.querySelector("[data-sum-items]");
    if (!ul) return;
    ul.innerHTML = l.map(function (i) {
      return '<li><span class="summary__img">' + A.img(i.p, 0, "56px") + '<span class="summary__q">' + i.q + "</span></span><span>" + A.esc(i.p.nome) + '</span><span>' + A.fmt(i.q * i.p.preco) + "</span></li>";
    }).join("");
    var s = subtotal();
    document.querySelector("[data-sum-subtotal]").textContent = A.fmt(s);
    var fr = frete.status === "gratis" ? "Grátis" : frete.status === "calcular" ? "A calcular" : "Informe o CEP";
    var pr = previsao(), prRow = document.querySelector("[data-sum-prazo-row]");
    if (prRow) { prRow.hidden = !pr; if (pr) document.querySelector("[data-sum-prazo]").textContent = ddmm(pr); }
    document.querySelector("[data-sum-frete]").textContent = fr;
    document.querySelector("[data-sum-total]").textContent = A.fmt(s) + (frete.status === "calcular" ? " + frete" : "");
    var views = document.querySelectorAll("[data-co-view]");
    if (views.length && !l.length && document.querySelector('[data-co-view="ok"]').hidden) {
      document.querySelector('[data-co-view="form"]').hidden = true;
      document.querySelector('[data-co-view="empty"]').hidden = false;
    }
  }

  /* PROVISÓRIO: previsão de entrega por dias úteis (seg. a sex., sem feriados).
     Goiânia e região = 2 dias úteis; fora = 7 dias úteis. A loja confirma a regra real. */
  var PRAZO_DIAS = { gratis: 2, calcular: 7 };
  function somaDiasUteis(base, n) {
    var d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    while (n > 0) { d.setDate(d.getDate() + 1); var w = d.getDay(); if (w !== 0 && w !== 6) n--; }
    return d;
  }
  function ddmm(d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); }
  function previsao() {
    var n = PRAZO_DIAS[frete.status];
    return n ? somaDiasUteis(new Date(), n) : null;
  }

  function setFrete(cepDigits) {
    var box = document.querySelector("[data-ship-box]");
    if (!cepDigits || cepDigits.length !== 8) {
      frete = { status: "sem" };
      box.textContent = "Informe o CEP para ver o frete.";
      box.className = "ship-box";
    } else if (+cepDigits >= FRETE_GRATIS.de && +cepDigits <= FRETE_GRATIS.ate) {
      frete = { status: "gratis", valor: 0 };
      box.innerHTML = "<strong>Frete grátis.</strong> Entrega em Goiânia e região.<br>Previsão de entrega: <strong>" + ddmm(previsao()) + "</strong>";
      box.className = "ship-box ship-box--ok";
    } else {
      frete = { status: "calcular" };
      box.innerHTML = "Frete calculado no fechamento do pedido, para envio pelo correio.<br>Previsão de entrega: <strong>" + ddmm(previsao()) + "</strong>";
      box.className = "ship-box";
    }
    summary();
  }

  /* ViaCEP por JSONP: funciona também por file:// */
  var cepReq = 0;
  function buscaCep(d) {
    var f = document.getElementById("co-form");
    var help = f.querySelector("[data-cep-help]");
    var err = f.querySelector("[data-cep-err]");
    var my = ++cepReq;
    help.textContent = "Buscando o endereço…";
    var cb = "__aeroCep" + my;
    var s = document.createElement("script");
    var done = false;
    var fim = function (data) {
      if (done || my !== cepReq) return;
      done = true;
      delete window[cb];
      if (s.parentNode) s.parentNode.removeChild(s);
      help.textContent = "Preenchemos o endereço para você.";
      if (!data || data.erro) {
        err.textContent = "Não achamos esse CEP. Confira os números ou preencha o endereço à mão.";
        A.mark(f.cep, true);
        return;
      }
      A.mark(f.cep, false);
      if (data.logradouro) { f.rua.value = data.logradouro; A.mark(f.rua, false); }
      if (data.bairro) { f.bairro.value = data.bairro; A.mark(f.bairro, false); }
      if (data.localidade) { f.cidade.value = data.localidade + " - " + data.uf; A.mark(f.cidade, false); }
      f.numero.focus();
    };
    window[cb] = fim;
    s.src = "https://viacep.com.br/ws/" + d + "/json/?callback=" + cb;
    s.onerror = function () { fim({ erro: true }); };
    document.head.appendChild(s);
    setTimeout(function () { if (!done) fim({ erro: true }); }, 7000);
  }

  function checkout() {
    var f = document.getElementById("co-form");
    if (!f) return;
    A.bindMasks(f);
    var step = 1;
    var alertBox = f.querySelector("[data-alert]");

    function go(n) {
      step = n;
      f.querySelectorAll("[data-step]").forEach(function (s) { s.hidden = +s.getAttribute("data-step") !== n; });
      document.querySelectorAll("[data-step-ind]").forEach(function (li) {
        var k = +li.getAttribute("data-step-ind");
        li.classList.toggle("is-done", k < n);
        if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      alertBox.hidden = true;
      var first = f.querySelector('[data-step="' + n + '"] input');
      if (first) first.focus();
      var top = document.querySelector(".co-head").getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo(0, top);
    }

    function valid(n) {
      var ok = true;
      if (n === 1) {
        ok = A.mark(f.nome, !f.nome.value.trim()) && ok;
        ok = A.mark(f.telefone, !A.validPhone(f.telefone.value)) && ok;
        ok = A.mark(f.nascimento, f.nascimento.value.trim() !== "" && !A.validDate(f.nascimento.value.trim())) && ok;
      } else if (n === 2) {
        var cepOk = A.digits(f.cep.value).length === 8;
        if (!cepOk) f.querySelector("[data-cep-err]").textContent = "Informe um CEP com 8 números.";
        ok = A.mark(f.cep, !cepOk) && ok;
        ok = A.mark(f.rua, !f.rua.value.trim()) && ok;
        ok = A.mark(f.numero, !f.numero.value.trim()) && ok;
        ok = A.mark(f.bairro, !f.bairro.value.trim()) && ok;
        ok = A.mark(f.cidade, !f.cidade.value.trim()) && ok;
      } else if (n === 3) {
        if (f.querySelector('[name="pagamento"]:checked').value === "Cartão de crédito") {
          var cn = document.getElementById("cc-n"), cnome = document.getElementById("cc-nome"), cv = document.getElementById("cc-v"), cc = document.getElementById("cc-c");
          ok = A.mark(cn, !A.validCard(cn.value)) && ok;
          ok = A.mark(cnome, !cnome.value.trim()) && ok;
          ok = A.mark(cv, !A.validExp(cv.value)) && ok;
          ok = A.mark(cc, !A.validCvv(cc.value)) && ok;
        }
        ok = A.mark(f.aceite, !f.aceite.checked) && ok;
      }
      alertBox.hidden = ok;
      if (!ok) { var bad = f.querySelector('[data-step="' + n + '"] [aria-invalid="true"]'); if (bad) bad.focus(); }
      return ok;
    }

    f.addEventListener("click", function (e) {
      var nx = e.target.closest("[data-next]");
      if (nx) { var to = +nx.getAttribute("data-next"); if (valid(to - 1)) go(to); return; }
      var pv = e.target.closest("[data-prev]");
      if (pv) go(+pv.getAttribute("data-prev"));
    });
    f.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true") A.mark(e.target, false);
      if (e.target === f.cep) {
        var d = A.digits(f.cep.value);
        setFrete(d);
        if (d.length === 8) buscaCep(d);
      }
    });
    f.addEventListener("change", function (e) {
      if (e.target.name === "pagamento") {
        var card = e.target.value === "Cartão de crédito";
        f.querySelector("[data-card-demo]").hidden = !card;
        f.querySelector("[data-pay-btn]").textContent = card ? "Pagar com cartão (demonstração)" : "Ir para o pagamento";
        if (card) renderInstallments();
      }
      if (e.target.type === "checkbox" && e.target.checked) A.mark(e.target, false);
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (step !== 3) { var nx = f.querySelector('[data-step="' + step + '"] [data-next]'); if (nx) nx.click(); return; }
      if (!valid(1)) { go(1); valid(1); return; }
      if (!valid(2)) { go(2); valid(2); return; }
      if (!valid(3)) return;
      confirmar(f);
    });
    summary();
  }

  /* Parcelas do cartão (1x a 6x). PROVISÓRIO [EXEMPLO]: juros e taxas a definir. */
  function parcela(n) { return Math.round(subtotal() / n * 100) / 100; }
  function renderInstallments() {
    var box = document.querySelector("[data-installments]");
    if (!box) return;
    var cur = box.querySelector("input:checked");
    var sel = cur ? +cur.value : 1;
    var h = "";
    for (var n = 1; n <= 6; n++) {
      h += '<label class="inst"><input type="radio" name="parcelas" value="' + n + '"' + (n === sel ? " checked" : "") + "><span>" + n + "x de " + A.fmt(parcela(n)) + "</span>" + (n === 1 ? "<small>à vista</small>" : "") + "</label>";
    }
    box.innerHTML = h;
  }

  function pagamentoTxt(f) {
    var pag = f.querySelector('[name="pagamento"]:checked').value;
    if (pag !== "Cartão de crédito") return pag;
    var p = f.querySelector('[name="parcelas"]:checked');
    var n = p ? +p.value : 1;
    return pag + " em " + n + "x de " + A.fmt(parcela(n));
  }

  /* Monta o pedido com os dados da tela */
  function montarPedido(f) {
    return {
      id: String(Date.now()).slice(-6), /* PROVISÓRIO [EXEMPLO]: número de pedido de demonstração */
      data: new Date().toISOString(),
      nome: f.nome.value.trim(),
      telefone: f.telefone.value.trim(),
      nascimento: f.nascimento.value.trim(),
      rua: f.rua.value.trim(), numero: f.numero.value.trim(), complemento: f.complemento.value.trim(),
      bairro: f.bairro.value.trim(), cidade: f.cidade.value.trim(), cep: A.maskCep(f.cep.value),
      itens: itens().map(function (i) { return { id: i.p.id, nome: i.p.nome, q: i.q, preco: i.p.preco }; }),
      subtotal: subtotal(),
      frete: frete.status === "gratis" ? "Grátis" : "A calcular (correio)",
      prazo: previsao() ? previsao().toISOString() : null,
      freteCalcular: frete.status === "calcular",
      pagamento: pagamentoTxt(f),
      metodo: f.querySelector('[name="pagamento"]:checked').value,
      status: "pago",
      demo: true
    };
  }

  function totalTxt(o) { return A.fmt(o.subtotal) + (o.freteCalcular ? " + frete" : ""); }

  function mensagem(o) {
    return "Olá, Aero Ótica! Fiz um pedido pelo site.\n\n" +
      "Pedido nº " + o.id + "\n\n" +
      "Itens:\n" + o.itens.map(function (i) { return "• " + i.q + "x " + i.nome + " — " + A.fmt(i.q * i.preco); }).join("\n") + "\n\n" +
      "Subtotal: " + A.fmt(o.subtotal) + "\n" +
      "Frete: " + o.frete + "\n" +
      (o.prazo ? "Previsão de entrega: " + ddmm(new Date(o.prazo)) + "\n" : "") +
      "Total: " + totalTxt(o) + "\n" +
      "Pagamento: " + o.pagamento + " (pago)\n\n" +
      "Entrega:\n" + o.rua + ", " + o.numero + (o.complemento ? " " + o.complemento : "") + "\n" +
      o.bairro + ", " + o.cidade + ", CEP " + o.cep + "\n\n" +
      "Meus dados:\n" +
      "• Nome: " + o.nome + "\n" +
      "• Telefone: " + o.telefone + "\n" +
      "• Nascimento: " + (o.nascimento || "não informado");
  }

  /* Guarda o pedido da demonstração para o painel (só neste navegador) */
  function guardarPedido(o) {
    try {
      var l = JSON.parse(localStorage.getItem("aero800-pedidos") || "[]");
      l.unshift(o);
      localStorage.setItem("aero800-pedidos", JSON.stringify(l.slice(0, 10)));
    } catch (e) { /* sem armazenamento: o painel mostra só os exemplos */ }
  }

  function showView(name) {
    document.querySelectorAll("[data-co-view]").forEach(function (v) { v.hidden = v.getAttribute("data-co-view") !== name; });
    window.scrollTo(0, 0);
  }

  /* Pix de demonstração: QR Code FALSO desenhado em SVG, com a faixa "EXEMPLO" */
  var pixTimer = null;
  function qrFalso(seed) {
    var n = 25, s = seed % 233280, cells = "";
    var rnd = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    var finder = function (x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#111"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#111"/>';
    };
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var inF = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
      if (!inF && rnd() > 0.52) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
    return '<svg viewBox="-2 -2 ' + (n + 4) + " " + (n + 4) + '" aria-hidden="true"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><g fill="#111">' + cells + "</g>" +
      finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7) +
      '<g transform="rotate(-24 ' + n / 2 + " " + n / 2 + ')"><rect x="-4" y="' + (n / 2 - 2.4) + '" width="' + (n + 8) + '" height="4.8" fill="#fff" opacity=".95"/>' +
      '<text x="' + n / 2 + '" y="' + (n / 2 + 1.1) + '" text-anchor="middle" font-family="Outfit, Arial, sans-serif" font-size="3" font-weight="600" letter-spacing=".6" fill="#111">EXEMPLO</text></g></svg>';
  }

  function showPix(o) {
    var v = document.querySelector('[data-co-view="pix"]');
    v.querySelector("[data-pix-num]").textContent = "Pedido nº " + o.id;
    v.querySelector("[data-pix-total]").textContent = totalTxt(o);
    v.querySelector("[data-pix-qr]").innerHTML = qrFalso(+o.id || 7);
    v.querySelector("[data-pix-code]").value = "PIX-EXEMPLO-AEROOTICA-" + o.id + "-NAO-E-UM-CODIGO-REAL";
    v.querySelector("[data-pix-copied]").textContent = "";
    var fim = Date.now() + 15 * 60 * 1000;
    var tick = function () {
      var r = Math.max(0, fim - Date.now());
      var m = Math.floor(r / 60000), sec = Math.floor(r % 60000 / 1000);
      v.querySelector("[data-pix-timer]").textContent = r ? "O código vale por mais " + m + ":" + (sec < 10 ? "0" : "") + sec + " minutos." : "O código expirou. Volte e gere outro.";
      if (!r) clearInterval(pixTimer);
    };
    clearInterval(pixTimer);
    tick();
    pixTimer = setInterval(tick, 1000);
    v.pedido = o;
    showView("pix");
    v.querySelector("[data-pix-title]").focus();
  }

  function concluir(o) {
    clearInterval(pixTimer);
    /* baixa o estoque de cada item: movimentação "venda online" */
    if (A.estoque) o.itens.forEach(function (i) { A.estoque.baixar(i.id, i.q, "venda online", o.id); });
    guardarPedido(o);
    var ok = document.querySelector('[data-co-view="ok"]');
    ok.querySelector("[data-ok-num]").textContent = "Pedido nº " + o.id;
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    ok.querySelector("[data-ok-list]").innerHTML =
      row("Itens", o.itens.map(function (i) { return i.q + "x " + A.esc(i.nome); }).join("<br>")) +
      row("Entrega para", A.esc(o.rua + ", " + o.numero + (o.complemento ? " " + o.complemento : "")) + "<br>" + A.esc(o.bairro + ", " + o.cidade) + ', <span style="white-space:nowrap">CEP ' + A.esc(o.cep) + "</span>") +
      row("Telefone", A.esc(o.telefone)) +
      row("Frete", o.frete) +
      (o.prazo ? row("Previsão de entrega", ddmm(new Date(o.prazo))) : "") +
      row("Total", totalTxt(o)) +
      row("Pagamento", A.esc(o.pagamento) + " · pago (demonstração)");
    ok.querySelector("[data-ok-wa]").href = A.wa(mensagem(o));
    cart = []; save();
    showView("ok");
    ok.querySelector("[data-ok-title]").focus();
  }

  /* Confere o carrinho com o estoque atual: tira o que esgotou e ajusta o que passou do limite.
     Devolve a lista de avisos (vazia = tudo certo). */
  function conferirEstoque() {
    if (A.estoque) A.estoque.recarregar();
    var avisos = [], novo = [];
    cart.forEach(function (i) {
      var p = A.produto(i.id), n = est(i.id);
      if (!p) return;
      if (n === 0) { avisos.push(p.nome + " esgotou e saiu do carrinho."); return; }
      if (i.q > n) { avisos.push(p.nome + ": só temos " + n + " em estoque. Ajustamos a quantidade."); novo.push({ id: i.id, q: n }); return; }
      novo.push(i);
    });
    if (avisos.length) { cart = novo; save(); }
    var box = document.querySelector("[data-stock-alert]");
    if (box) {
      box.hidden = !avisos.length;
      box.innerHTML = avisos.length ? "<strong>O estoque mudou enquanto você comprava.</strong><br>" + avisos.map(A.esc).join("<br>") + (cart.length ? "<br>Confira o resumo e continue." : "") : "";
    }
    return avisos;
  }

  function confirmar(f) {
    if (conferirEstoque().length) {
      var box = document.querySelector("[data-stock-alert]");
      if (box) { box.setAttribute("tabindex", "-1"); box.focus(); }
      return;
    }
    var o = montarPedido(f);
    if (o.metodo === "Pix") showPix(o); else concluir(o);
  }

  function pixEventos() {
    var v = document.querySelector('[data-co-view="pix"]');
    if (!v) return;
    v.addEventListener("click", function (e) {
      if (e.target.closest("[data-pix-paid]")) {
        /* o estoque pode ter mudado enquanto o Pix estava aberto */
        if (A.estoque) A.estoque.recarregar();
        var falta = v.pedido.itens.some(function (i) { return est(i.id) < i.q; });
        if (falta) { clearInterval(pixTimer); showView("form"); conferirEstoque(); var bx = document.querySelector("[data-stock-alert]"); if (bx) { bx.setAttribute("tabindex", "-1"); bx.focus(); } return; }
        concluir(v.pedido); return;
      }
      if (e.target.closest("[data-pix-back]")) { clearInterval(pixTimer); showView("form"); return; }
      if (e.target.closest("[data-pix-copy]")) {
        var i = v.querySelector("[data-pix-code]");
        var done = function () { v.querySelector("[data-pix-copied]").textContent = "Código copiado."; };
        i.select();
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(i.value).then(done, done);
        else { try { document.execCommand("copy"); } catch (err) { /* sem cópia */ } done(); }
      }
    });
  }

  /* ---------- eventos ---------- */
  A.ready(function () {
    paint();
    renderShop();
    renderPdp();
    checkout();
    renderInstallments();
    pixEventos();
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-cart-open]")) { openCart(); return; }
      var a = e.target.closest("[data-add]");
      if (a) { add(a.getAttribute("data-add"), 1); return; }
      var q = e.target.closest("[data-q]");
      if (q) { var it = cart.filter(function (i) { return i.id === q.getAttribute("data-id"); })[0]; if (it) setQ(it.id, it.q + +q.getAttribute("data-q")); var again = document.querySelector('[data-q="' + q.getAttribute("data-q") + '"][data-id="' + q.getAttribute("data-id") + '"]'); if (again && !again.disabled) again.focus(); return; }
      var r = e.target.closest("[data-remove]");
      if (r) { remove(r.getAttribute("data-remove")); var c = document.querySelector("#cart .icon-btn"); if (c) c.focus(); return; }
      var fb = e.target.closest("[data-f]");
      if (fb) { F[fb.getAttribute("data-f")] = fb.getAttribute("data-v"); renderShop(); return; }
      if (e.target.closest("[data-clear]")) { F = { categoria: "", linha: "", preco: "" }; renderShop(); return; }
      var c2 = e.target.closest("[data-filter-categoria], [data-filter-linha]");
      if (c2) {
        F = { categoria: "", linha: "", preco: "" };
        if (c2.hasAttribute("data-filter-categoria")) F.categoria = c2.getAttribute("data-filter-categoria");
        else F.linha = c2.getAttribute("data-filter-linha");
        renderShop();
      }
    });
    window.addEventListener("storage", function (e) {
      if (e.key === KEY) { cart = load(); paint(); }
      if (A.estoque && (e.key === A.estoque.KEY || e.key === null)) { A.estoque.recarregar(); renderShop(); renderPdp(); paint(); }
    });
    if (document.getElementById("co-form")) conferirEstoque();
  });
})();
