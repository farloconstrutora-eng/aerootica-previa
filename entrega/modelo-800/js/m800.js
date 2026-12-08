/* Aero Ótica — loja: vitrine com filtros, página de produto, carrinho em gaveta e checkout em etapas.
   Produtos, preço e estoque vêm só do AeroAPI.loja (assets/js/api.js; valores em centavos). O carrinho fica no navegador
   (só id e quantidade) até o pedido ser pago. Checkout ligado ao AeroAPI (conta, frete, pedido, Pix e cartão), spec §3. */
(function () {
  "use strict";
  var A = window.AERO;
  var API = window.AeroAPI;
  var KEY = "aero800-carrinho";
  var ACABANDO = A.ACABANDO; /* aero.js */
  function money(c) { return API.centavos(c); }

  /* ---------- catálogo (AeroAPI.loja.produtos) ---------- */
  var catalogo = null, catErro = null, catReq = null;
  function carregar(forcar) {
    if (catReq && !forcar) return catReq;
    catErro = null;
    var req = API.loja.produtos().then(function (r) {
      if (req === catReq) catalogo = (r && r.itens) || [];
      return catalogo;
    }, function (e) {
      if (req === catReq) { catErro = e; catReq = null; }
      throw e;
    });
    catReq = req;
    return req;
  }
  function prod(id) {
    var l = catalogo || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return pdpP && pdpP.id === id ? pdpP : null;
  }
  function msgErro(e) { return A.esc((e && e.mensagem) || "Sem conexão com o servidor. Confira a internet e tente de novo."); }
  function caixaErro(e, extra) {
    return '<div class="empty" role="alert"><p>' + msgErro(e) + (extra ? " " + extra : "") + '</p><button class="btn btn--ghost btn--sm" type="button" data-cat-retry>Tentar de novo</button></div>';
  }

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
    return cart.map(function (i) { return { p: prod(i.id), q: i.q }; }).filter(function (i) { return i.p; });
  }
  function count() { return itens().reduce(function (s, i) { return s + i.q; }, 0); }
  /* preço que vale agora (promoção dentro da data, aero.js A.precoAtual); o servidor recalcula no pedido */
  function subtotal() { return itens().reduce(function (s, i) { return s + i.q * A.precoAtual(i.p); }, 0); }
  /* ---------- estoque (o número que veio do servidor) ---------- */
  function est(id) { var p = prod(id); return p ? Math.max(0, p.estoque | 0) : 0; }
  function noCarrinho(id) { for (var i = 0; i < cart.length; i++) if (cart[i].id === id) return cart[i].q; return 0; }
  function avisoEstoque(n) { return n ? "Só temos " + n + " em estoque." : "Esgotado."; }
  function waAviso(p) { return A.wa("Olá! Quero saber quando a peça " + p.nome + " voltar ao estoque da Aero Ótica."); }

  /* põe no carrinho sem passar do estoque; devolve quantas unidades entraram */
  function add(id, q) {
    q = q || 1;
    if (!prod(id)) { toast("Carregando…"); return 0; }
    var max = est(id), atual = noCarrinho(id);
    if (atual >= max) { toast(avisoEstoque(max)); return 0; }
    var novo = Math.min(atual + q, max);
    if (atual) cart = cart.map(function (i) { return i.id === id ? { id: id, q: novo } : i; });
    else cart.push({ id: id, q: novo });
    save();
    /* entrou tudo: o próprio botão avisa ("Item adicionado"); o aviso de baixo fica só para o limite de estoque */
    if (novo < atual + q) toast("Adicionado. " + avisoEstoque(max));
    return novo - atual;
  }

  /* ---------- botão "Adicionar ao carrinho" (FARLO-89) ----------
     Clique: o item entra, o texto vira "Item adicionado" e a linha ganha a ponta de seta (desenho no css/fx.css).
     Clicar em "Item adicionado" abre a gaveta; adicionar não abre a gaveta sozinho.
     Volta a "Adicionar ao carrinho" ao recarregar ou 6 s depois do clique (adiado enquanto o mouse está em cima).
     Se o carrinho já tem todo o estoque da peça, continua "Item adicionado" (não há outra unidade para pôr).
     Se o item sai do carrinho, volta na hora. */
  var ADD_MS = 6000, ADD_OK = "Item adicionado";
  var mouseFino = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
  function avisar(msg) {
    var r = document.querySelector("[data-add-sr]");
    if (!r) {
      r = document.createElement("p");
      r.className = "sr-only"; r.setAttribute("role", "status"); r.setAttribute("aria-live", "polite"); r.setAttribute("data-add-sr", "");
      document.body.appendChild(r);
    }
    r.textContent = "";
    setTimeout(function () { r.textContent = msg; }, 60);
  }
  function rotular(b, txt) {
    var t = b.querySelector(".fx-add__txt");
    if (t && t.firstChild && t.firstChild.nodeType === 3) t.firstChild.nodeValue = txt; else b.textContent = txt;
  }
  function addOk(b, id) {
    if (!b) return;
    b.classList.add("is-added");
    b.setAttribute("data-added", id);
    b.setAttribute("aria-label", ADD_OK + ". Abrir o carrinho");
    rotular(b, ADD_OK);
    avisar("Item adicionado ao carrinho.");
    addAgendar(b);
  }
  function addAgendar(b) {
    clearTimeout(b.__addT);
    b.__addT = setTimeout(function () { addVolta(b, false); }, ADD_MS);
  }
  function addVolta(b, ja) {
    clearTimeout(b.__addT);
    if (!b.isConnected || !b.classList.contains("is-added")) return;
    var id = b.getAttribute("data-added"), tem = noCarrinho(id);
    if (!ja && tem) {
      if (mouseFino && mouseFino.matches && b.matches(":hover")) { addAgendar(b); return; }
      if (tem >= est(id)) return; /* sem outra unidade: segue levando ao carrinho */
    }
    b.classList.remove("is-added");
    b.removeAttribute("data-added");
    b.removeAttribute("aria-label");
    rotular(b, A.ROTULO_ADD);
  }
  /* clique num botão de adicionar: devolve true se tratou */
  function cliqueAdd(b, id, q) {
    if (b.classList.contains("is-added")) { openCart(); return true; }
    if (add(id, q) > 0) addOk(b, id);
    return true;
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
      if (!catalogo && cart.length) {
        body.innerHTML = catErro ? caixaErro(catErro, "Seu carrinho continua guardado.") : '<div class="empty" role="status"><p>Carregando…</p></div>';
        foot.hidden = true;
      } else if (!l.length) {
        body.innerHTML = '<div class="empty"><p>Seu carrinho está vazio. Que tal dar uma olhada na vitrine?</p><a class="btn btn--ghost btn--sm" href="index.html#vitrine" data-close>Ver a vitrine</a></div>';
        foot.hidden = true;
      } else {
        body.innerHTML = '<ul class="cart-list">' + l.map(function (i) {
          return '<li class="cart-item">' +
            '<a href="produto.html?id=' + i.p.id + '" class="cart-item__img">' + A.img(i.p, 0, "80px") + "</a>" +
            '<div class="cart-item__info">' +
              '<p class="cart-item__name"><a href="produto.html?id=' + i.p.id + '">' + A.esc(i.p.nome) + "</a></p>" +
              A.preco(i.p, "cart") +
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
            '<p class="cart-item__total">' + money(i.q * A.precoAtual(i.p)) + "</p>" +
          "</li>";
        }).join("") + "</ul>";
        foot.hidden = false;
        document.querySelector("[data-cart-subtotal]").textContent = money(subtotal());
      }
    }
    if (document.getElementById("co-form")) summary();
    document.querySelectorAll(".fx-add.is-added").forEach(function (b) { if (!noCarrinho(b.getAttribute("data-added"))) addVolta(b, true); });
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
  function card(p) { return A.card(p, { estoque: est(p.id), wa: waAviso(p) }); }

  /* Cartões vazios do tamanho dos de verdade, enquanto a vitrine carrega (sem salto de layout) */
  function esqueleto(n) {
    var h = "";
    for (var i = 0; i < n; i++) h += '<li class="card card--sk" aria-hidden="true"><div class="card__media"></div><div class="card__body"><span class="sk sk--s"></span><span class="sk"></span><span class="sk sk--s"></span></div></li>';
    return h;
  }

  /* ---------- vitrine com filtros ---------- */
  var F = { categoria: "", linha: "", preco: "" };
  function renderShop() {
    var grid = document.querySelector("[data-grid]");
    if (!grid || !document.querySelector("[data-filters]")) return;
    var vazio = document.querySelector("[data-empty]"), cont = document.querySelector("[data-count]");
    var estado = document.querySelector("[data-shop-state]");
    if (!estado) { estado = document.createElement("div"); estado.setAttribute("data-shop-state", ""); grid.parentNode.insertBefore(estado, grid.nextSibling); }
    if (!catalogo) {
      vazio.hidden = true;
      if (catErro) { grid.innerHTML = ""; grid.removeAttribute("aria-busy"); estado.innerHTML = caixaErro(catErro); cont.textContent = ""; }
      else { grid.innerHTML = esqueleto(8); grid.setAttribute("aria-busy", "true"); estado.innerHTML = ""; cont.textContent = "Carregando…"; }
      return;
    }
    grid.removeAttribute("aria-busy");
    if (!catalogo.length) {
      grid.innerHTML = ""; vazio.hidden = true; cont.textContent = "";
      /* A CONFIRMAR com a Nami: texto da vitrine vazia */
      estado.innerHTML = '<div class="empty"><p>Nenhuma peça na vitrine agora. Fale com a gente pelo WhatsApp.</p><a class="btn btn--ghost btn--sm" href="' + A.wa("Olá! Vim pelo site da Aero Ótica e gostaria de ver os modelos.") + '" target="_blank" rel="noopener">' + A.icons.wa + "Falar no WhatsApp</a></div>";
      return;
    }
    estado.innerHTML = "";
    var l = catalogo.filter(function (p) {
      if (F.categoria && p.categoria !== F.categoria) return false;
      if (F.linha && p.linha !== F.linha) return false;
      /* faixas do filtro em reais (data-v="0-200"); o preço vem em centavos */
      if (F.preco) { var r = F.preco.split("-"); var pa = A.precoAtual(p); if (pa < +r[0] * 100 || pa > +r[1] * 100) return false; }
      return true;
    });
    grid.innerHTML = l.map(card).join("");
    vazio.hidden = l.length > 0;
    cont.textContent = l.length + (l.length === 1 ? " peça" : " peças");
    document.querySelectorAll("[data-f]").forEach(function (b) {
      b.setAttribute("aria-pressed", F[b.getAttribute("data-f")] === b.getAttribute("data-v") ? "true" : "false");
    });
  }

  /* ---------- página de produto (AeroAPI.loja.produto) ---------- */
  var pdpEstado = "carregando", pdpErro = null; /* carregando | ok | nao | erro */
  function carregarPdp() {
    var id = new URLSearchParams(location.search).get("id");
    pdpEstado = "carregando"; pdpErro = null; renderPdp();
    if (!id) { pdpEstado = "nao"; renderPdp(); return; }
    API.loja.produto(id).then(function (p) { pdpP = p; pdpEstado = "ok"; renderPdp(); paint(); }, function (e) {
      pdpErro = e; pdpEstado = e && e.status === 404 ? "nao" : "erro"; renderPdp();
    });
  }
  function renderPdp() {
    var box = document.querySelector("[data-pdp]");
    if (!box) return;
    if (pdpEstado !== "ok") {
      box.setAttribute("aria-busy", pdpEstado === "carregando" ? "true" : "false");
      document.querySelector("[data-more-wrap]").hidden = true;
      if (pdpEstado === "carregando") {
        box.innerHTML = '<div class="pdp__gallery pdp__gallery--uma pdp__sk"><div class="pdp__main"></div></div><div class="pdp__info pdp__sk"><p role="status">Carregando…</p><span class="sk sk--s"></span><span class="sk sk--l"></span><span class="sk sk--s"></span></div>';
      } else if (pdpEstado === "nao") {
        document.title = "Peça não encontrada | Aero Ótica";
        box.innerHTML = '<div class="empty pdp__none"><p>Esta peça não está mais na vitrine.</p><a class="btn btn--ghost btn--sm" href="index.html#vitrine">Ver a vitrine</a></div>';
      } else {
        box.innerHTML = '<div class="empty pdp__none" role="alert"><p>' + msgErro(pdpErro) + '</p><button class="btn btn--ghost btn--sm" type="button" data-pdp-retry>Tentar de novo</button></div>';
      }
      return;
    }
    box.removeAttribute("aria-busy");
    var p = pdpP = prod(pdpP.id) || pdpP;
    var n = est(p.id), fora = n === 0;
    pdpQ = Math.max(1, Math.min(pdpQ || 1, n || 1));
    pdpCur = 0;
    document.title = p.nome + " | Aero Ótica";
    box.innerHTML =
      A.galeria(p, 0) +
      '<div class="pdp__info">' +
        A.pdpCabeca(p, fora) +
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
              (n <= ACABANDO ? '<p class="stock-few">' + (n === 1 ? "Última unidade em estoque." : "Últimas " + n + " unidades em estoque.") + "</p>" : "") +
              '<p class="stock-warn" data-pq-warn hidden></p>' +
              A.botaoAdd("btn btn--block", ' data-pdp-add="' + p.id + '"') +
              '<a class="btn btn--ghost btn--block" href="checkout.html" data-pdp-now="' + p.id + '">Comprar agora</a>' +
            "</div>") +
        '<div class="pdp__about">' +
          "<h2>Sobre a peça</h2>" +
          "<p>" + A.esc(p.descricao || "") + "</p>" +
          /* A CONFIRMAR com a cliente: como a loja trabalha com receita e lentes */
          "<p>Para usar com lentes de grau, traga a sua receita.</p>" +
        "</div>" +
        '<ul class="pdp__perks">' +
          "<li>Entrega grátis em Goiânia e região.</li>" +
          '<li>Dúvidas sobre trocas? Veja a página de <a href="trocas.html">entregas e trocas</a>.</li>' +
        "</ul>" +
      "</div>";
    var more = (catalogo || []).filter(function (x) { return x.id !== p.id && x.categoria === p.categoria; }).slice(0, 4);
    document.querySelector("[data-more]").innerHTML = more.map(card).join("");
    document.querySelector("[data-more-wrap]").hidden = !more.length;
  }
  function pdpEventos() {
    var box = document.querySelector("[data-pdp]");
    if (!box) return;
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-pdp-retry]")) { carregarPdp(); return; }
      var p = pdpP, q = pdpQ;
      if (!p || pdpEstado !== "ok") return;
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
      if (t) { pdpCur = A.galeriaVer(box, p, +t.getAttribute("data-photo")); return; }
      var st = e.target.closest("[data-photo-step]");
      if (st) { pdpCur = A.galeriaVer(box, p, pdpCur + +st.getAttribute("data-photo-step")); return; }
      if (e.target.closest("[data-pdp-zoom]")) { A.zoom(p, pdpCur); return; }
      var pa = e.target.closest("[data-pdp-add]");
      if (pa) { cliqueAdd(pa, p.id, q); return; }
      var now = e.target.closest("[data-pdp-now]");
      if (now) { if (!add(p.id, q) && !noCarrinho(p.id)) e.preventDefault(); }
    });
  }
  var pdpP = null, pdpQ = 1, pdpCur = 0;

  /* ---------- checkout (spec §3, Loja): Conta → Entrega → Pagamento → Pix → Concluído ---------- */
  /* Tudo pelo AeroAPI: auth.me / login / cadastro, conta.get / salvar, loja.frete, pedidos.criar / pagar / get.
     O servidor recalcula preço, frete e total; a tela só mostra. Textos: .site-build/copy/textos-entrega.md §2. */
  var co = {
    passo: 1,
    usuario: null,      /* Usuario da sessão (null = sem sessão; undefined = verificando) */
    frete: null,        /* resposta de loja.frete { tipo, valor, prazoDias } para o CEP digitado */
    freteCep: "",
    freteEstado: "sem", /* sem | calculando | ok | erro */
    pedido: null,       /* Pedido criado e ainda aguardando pagamento */
    chaveCarrinho: "",  /* carrinho que gerou o pedido: se mudar, o próximo pagamento cria outro pedido */
    retomada: false,    /* checkout.html?pedido=<id>: pagar um pedido que já existe ("Pagar agora") */
    cad: 1,             /* FARLO-88: passo do cadastro (1 = Seus dados, 2 = Crie seu acesso) */
    fluxoCad: false     /* etapas do topo com "Seus dados" e "Acesso" (quem chegou sem conta e está criando uma) */
  };
  var STATUS_TXT = { aguardando_pagamento: "Aguardando pagamento", pago: "Pago", separado: "Separado", enviado: "Enviado",
    cancelado: "Cancelado", pagamento_recusado: "Pagamento recusado", expirado: "Expirado" };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function chave() { return cart.map(function (i) { return i.id + ":" + i.q; }).sort().join(","); }
  function dataBR(iso) { var p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function hora(iso) { var d = new Date(iso); return isNaN(d) ? "" : ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function fone(t) { return A.maskPhone(t || ""); }
  function cepFmt(c) { return A.maskCep(c || ""); }
  function freteTxt(valor) { return valor === null || valor === undefined ? "A combinar" : valor === 0 ? "Grátis" : money(valor); }

  /* Botão em espera: texto trocado e desabilitado (regra geral dos textos) */
  function espera(btn, on, txt) {
    if (!btn) return;
    if (on) { btn.setAttribute("data-txt", btn.textContent); btn.textContent = txt || "Enviando…"; btn.disabled = true; }
    else { btn.textContent = btn.getAttribute("data-txt") || btn.textContent; btn.disabled = false; }
  }

  /* Caixa de aviso do formulário (estoque, recusa, rede, sessão) */
  function aviso(html, neutro) {
    var b = $("[data-co-alert]");
    if (!b) return;
    b.classList.toggle("co-alert--info", !!neutro);
    if (!html) { b.hidden = true; b.innerHTML = ""; return; }
    b.innerHTML = html; b.hidden = false;
    b.focus();
  }
  function msgRede() { return "Não deu para concluir agora. Antes de tentar de novo, confira em \"Meus pedidos\" se o pagamento entrou."; }
  function sessaoAcabou() {
    co.usuario = null; co.pedido = null;
    pintarConta(); go(1);
    aviso("<p>Sua sessão acabou. Entre de novo para continuar. Seu carrinho continua guardado.</p>");
    topo();
  }

  /* ---------- resumo lateral ---------- */
  function linhasResumo() {
    if (co.retomada && co.pedido) return co.pedido.itens.map(function (i) { return { nome: i.nome, q: i.quantidade, total: i.quantidade * i.precoUnit, p: prod(i.produtoId) || { fotos: [] } }; });
    return itens().map(function (i) { return { nome: i.p.nome, q: i.q, total: i.q * A.precoAtual(i.p), p: i.p }; });
  }
  function totais() {
    if (co.pedido && (co.retomada || co.chaveCarrinho === chave())) return { sub: co.pedido.subtotal, frete: co.pedido.frete, total: co.pedido.total, freteSabido: true, prazo: co.pedido.entrega && co.pedido.entrega.prazo };
    var sub = subtotal(), ok = co.freteEstado === "ok";
    return { sub: sub, frete: ok ? co.frete.valor : undefined, total: sub + (ok && co.frete.valor ? co.frete.valor : 0), freteSabido: ok, prazoDias: ok ? co.frete.prazoDias : null };
  }
  function summary() {
    var ul = $("[data-sum-items]");
    if (!ul) return;
    var l = linhasResumo();
    /* catálogo ainda chegando: uma linha reservada por peça do carrinho (sem salto de layout) */
    if (!catalogo && !catErro && !co.retomada && cart.length) {
      ul.innerHTML = cart.map(function (i) {
        return '<li aria-hidden="true"><span class="summary__img">' + A.img({ fotos: [] }, 0, "56px") + '<span class="summary__q">' + i.q + '</span></span><span class="muted">Carregando…</span><span class="muted">–</span></li>';
      }).join("");
    } else ul.innerHTML = l.map(function (i) {
      return '<li><span class="summary__img">' + A.img(i.p, 0, "56px") + '<span class="summary__q">' + i.q + "</span></span><span>" + A.esc(i.nome) + "</span><span>" + money(i.total) + "</span></li>";
    }).join("");
    var t = totais();
    $("[data-sum-subtotal]").textContent = money(t.sub);
    $("[data-sum-frete]").textContent = t.freteSabido ? freteTxt(t.frete) : co.freteEstado === "calculando" ? "Calculando…" : "Informe o CEP";
    var prRow = $("[data-sum-prazo-row]");
    /* PROVISÓRIO: prazo da loja (2 dias úteis em Goiânia e região, 7 fora) */
    var pr = t.prazo ? dataBR(t.prazo) : t.prazoDias ? t.prazoDias + " dias úteis" : "";
    prRow.hidden = !pr;
    $("[data-sum-prazo]").textContent = pr;
    $("[data-sum-total]").textContent = money(t.total) + (t.freteSabido && t.frete === null ? " + frete" : "");
    if (co.passo === 3) { renderInstallments(); textoBotaoPagar(); }
    /* carrinho esvaziou no meio do checkout (na gaveta ou em outra aba) */
    if (!co.retomada && catalogo && !l.length && !$('[data-co-view="form"]').hidden) mostrar("empty");
  }

  /* ---------- telas e passos ---------- */
  function mostrar(nome) {
    $$("[data-co-view]").forEach(function (v) { v.hidden = v.getAttribute("data-co-view") !== nome; });
    var head = $("[data-co-head]");
    head.hidden = nome === "empty" || nome === "loading";
    var t = $("[data-co-title]"), num = $("[data-co-num]");
    var titulos = { form: "Finalizar compra", pix: "Pague com Pix", ok: "Pedido confirmado" };
    t.textContent = titulos[nome] || "Finalizar compra";
    document.title = (nome === "ok" ? "Pedido confirmado" : "Finalizar compra") + " | Aero Ótica";
    num.hidden = !(co.pedido && (nome === "pix" || nome === "ok"));
    if (!num.hidden) num.textContent = "Pedido nº " + co.pedido.numero;
    $("[data-co-back]").hidden = nome === "ok";
    if (nome === "pix") indicador(4); else if (nome === "ok") indicador(5); else if (nome === "form") indicador(co.passo);
    if (nome !== "form") { window.scrollTo(0, 0); t.focus(); }
  }
  /* Etapas do topo. Sem conta: Seus dados · Acesso · Entrega · Pagamento · Concluído (FARLO-88). Com conta: Conta · Entrega · ... */
  function indicador(n) {
    if (n === 1 && co.fluxoCad && co.cad === 2) n = 1.5;
    var pix = $('[data-step-ind="4"]'), comPix = n === 4 || (n >= 3 && metodo() === "pix");
    pix.hidden = !comPix;
    var l1 = $('[data-step-ind="1"]');
    l1.lastChild.nodeValue = co.fluxoCad ? "Seus dados" : "Conta";
    $('[data-step-ind="1.5"]').hidden = !co.fluxoCad;
    var vis = $$("[data-step-ind]").filter(function (li) { return !li.hidden; }), pos = 1;
    vis.forEach(function (li, i) {
      var k = +li.getAttribute("data-step-ind");
      li.firstChild.textContent = i + 1;
      li.classList.toggle("is-done", k < n);
      if (k === n) { li.setAttribute("aria-current", "step"); pos = i + 1; } else li.removeAttribute("aria-current");
    });
    $("[data-step-sr]").textContent = "Passo " + pos + " de " + vis.length + ": " + vis[pos - 1].lastChild.nodeValue;
  }
  function go(n, semFoco) {
    var f = $("#co-form");
    co.passo = n;
    $$("[data-step]", f).forEach(function (s) { s.hidden = +s.getAttribute("data-step") !== n; });
    $("[data-alert]").hidden = true;
    if (n !== 3) aviso("");
    indicador(n);
    if (n === 2) prepararEntrega();
    if (n === 3) prepararPagamento();
    if (semFoco) return;
    var leg = $('[data-step="' + n + '"] .co-legend', f);
    if (leg) { leg.setAttribute("tabindex", "-1"); leg.focus(); }
    var top = $(".co-head").getBoundingClientRect().top + window.scrollY - 90;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  /* ---------- passo 1: conta ---------- */
  function pintarConta() {
    var u = co.usuario, w = u === undefined;
    $("[data-conta-wait]").hidden = !w;
    $("[data-conta-box]").hidden = u === null;
    /* verificando: o bloco de quem está logado ocupa o lugar, invisível, para nada pular quando a resposta chega */
    $$("[data-conta-on]").forEach(function (e) { e.hidden = !u && !w; e.classList.toggle("co-res", w); });
    $("[data-conta-off]").hidden = u !== null;
    if (u) { $("[data-conta-nome]").textContent = u.nome; $("[data-conta-email]").textContent = u.email; }
    else if (w) { $("[data-conta-nome]").textContent = "Nome Sobrenome"; $("[data-conta-email]").textContent = "nome@exemplo.com.br"; }
    if (u === null) co.fluxoCad = abaAtual() === "criar";
    legenda();
    if (co.passo === 1 && !$('[data-co-view="form"]').hidden) indicador(1);
  }
  function abaAtual() { var p = $("[data-auth]:not([hidden])"); return p ? p.getAttribute("data-auth") : "criar"; }
  /* o título do passo 1 diz o que está na tela */
  function legenda() {
    var leg = $('[data-step="1"] .co-legend'); if (!leg) return;
    leg.textContent = co.usuario !== null ? "Sua conta" : abaAtual() === "entrar" ? "Entrar" : co.cad === 1 ? "Seus dados" : "Crie seu acesso";
  }
  function cadPasso(n, foco) {
    co.cad = n;
    $$("[data-cad]").forEach(function (d) { d.hidden = +d.getAttribute("data-cad") !== n; });
    $("[data-cad-acts]").hidden = n !== 2;
    var al = $('[data-auth="criar"] [data-auth-alert]'); if (al) al.hidden = true;
    legenda(); indicador(1);
    if (foco) { var i = $('[data-cad="' + n + '"] input'); if (i) i.focus(); }
  }
  function validarCad1() {
    var nome = $("#r-nome"), tel = $("#r-tel"), nasc = $("#r-nasc");
    var ok = A.mark(nome, nome.value.trim().length < 2);
    ok = A.mark(tel, !A.validPhone(tel.value)) && ok;
    ok = A.mark(nasc, !A.validDate(nasc.value.trim())) && ok;
    return ok;
  }
  function validarCad2() {
    var em = $("#r-email"), s1 = $("#r-senha"), s2 = $("#r-senha2"), lg = $("#r-lgpd");
    $("#r-email-e").textContent = "Informe um e-mail válido, como nome@exemplo.com.";
    var ok = A.mark(em, !emailOk(em.value));
    ok = A.mark(s1, s1.value.length < 8) && ok;
    ok = A.mark(s2, s2.value !== s1.value || !s2.value) && ok;
    ok = A.mark(lg, !lg.checked) && ok;
    return ok;
  }
  function cadAvancar() {
    var box = $('[data-auth="criar"]'), al = $("[data-auth-alert]", box);
    if (!validarCad1()) { al.textContent = "Confira os campos marcados."; al.hidden = false; $('[data-cad="1"] [aria-invalid="true"]', box).focus(); return; }
    cadPasso(2, true);
  }
  /* "Repita a senha": avisa no campo assim que dá para comparar */
  function conferirSenhas() {
    var s1 = $("#r-senha"), s2 = $("#r-senha2");
    if (!s2.value) return;
    if (s2.value === s1.value) A.mark(s2, false);
    else if (s2.value.length >= s1.value.length) A.mark(s2, true);
  }
  function verificarConta() {
    co.usuario = undefined; pintarConta();
    return API.auth.me().then(function (u) { co.usuario = u; pintarConta(); return u; },
      function () { co.usuario = null; pintarConta(); return null; });
  }
  function aba(qual, foco) {
    $$("[data-auth]").forEach(function (p) { p.hidden = p.getAttribute("data-auth") !== qual; });
    if (co.usuario === null) co.fluxoCad = qual === "criar";
    legenda();
    if (co.passo === 1) indicador(1);
    if (foco) { var i = qual === "criar" ? $('[data-cad="' + co.cad + '"] input') : $("#l-email"); if (i) i.focus(); }
  }
  function emailOk(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || "").trim()); }
  /* Erros por campo do servidor (erro.campos) sob o campo certo */
  function errosCampos(campos, mapa) {
    var primeiro = null;
    Object.keys(campos || {}).forEach(function (k) {
      var id = mapa[k]; if (!id) return;
      var i = document.getElementById(id); if (!i) return;
      var e = document.getElementById(id + "-e"); if (e) e.textContent = campos[k];
      A.mark(i, true); if (!primeiro) primeiro = i;
    });
    if (primeiro) primeiro.focus();
    return !!primeiro;
  }
  function depoisDeEntrar(u, criou) {
    co.usuario = u; pintarConta(); topo(); aviso("");
    $("[data-conta-criada]").hidden = !criou;
    go(2);
  }
  function entrar(btn) {
    var box = $('[data-auth="entrar"]'), em = $("#l-email"), se = $("#l-senha"), al = $("[data-auth-alert]", box);
    al.hidden = true;
    var ok = A.mark(em, !emailOk(em.value));
    ok = A.mark(se, !se.value) && ok;
    if (!ok) { $('[aria-invalid="true"]', box).focus(); return; }
    espera(btn, true, "Entrando…");
    API.auth.login(em.value.trim(), se.value).then(function (u) { espera(btn, false); se.value = ""; depoisDeEntrar(u); }, function (e) {
      espera(btn, false);
      al.textContent = e && e.codigo === "credenciais_invalidas" ? "E-mail ou senha incorretos. Confira e tente de novo." : (e && e.mensagem) || "Sem conexão com o servidor. Confira a internet e tente de novo.";
      al.hidden = false; se.focus();
    });
  }
  function criarConta(btn) {
    var box = $('[data-auth="criar"]'), al = $("[data-auth-alert]", box);
    var nome = $("#r-nome"), em = $("#r-email"), tel = $("#r-tel"), nasc = $("#r-nasc"), s1 = $("#r-senha"), s2 = $("#r-senha2"), lg = $("#r-lgpd");
    al.hidden = true;
    if (!validarCad1()) { cadPasso(1); al.textContent = "Confira os campos marcados."; al.hidden = false; $('[data-cad="1"] [aria-invalid="true"]', box).focus(); return; }
    if (!validarCad2()) { al.textContent = "Confira os campos marcados."; al.hidden = false; $('[data-cad="2"] [aria-invalid="true"]', box).focus(); return; }
    var n = nasc.value.trim().split("/");
    espera(btn, true, "Criando conta…");
    API.auth.cadastro({ nome: nome.value.trim(), email: em.value.trim(), senha: s1.value, telefone: A.digits(tel.value),
      nascimento: n.length === 3 ? n[2] + "-" + n[1] + "-" + n[0] : null, aceitaNovidades: $("#r-novidades").checked, aceiteLgpd: true
    }).then(function (u) { espera(btn, false); s1.value = s2.value = ""; depoisDeEntrar(u, true); }, function (e) {
      espera(btn, false);
      if (e && e.codigo === "email_em_uso") { e.campos = { email: "Já existe uma conta com este e-mail. Tente entrar." }; }
      var c1 = e && e.campos && (e.campos.nome || e.campos.telefone || e.campos.nascimento);
      if (c1) cadPasso(1);
      var marcou = errosCampos(e && e.campos, { nome: "r-nome", email: "r-email", telefone: "r-tel", nascimento: "r-nasc", senha: "r-senha", aceiteLgpd: "r-lgpd" });
      al.textContent = e && e.codigo === "email_em_uso" ? "Este e-mail já tem conta." : e && e.status === 422 ? "Confira os campos marcados." : (e && e.mensagem) || "Sem conexão com o servidor. Confira a internet e tente de novo.";
      al.hidden = false;
      if (!marcou) btn.focus();
    });
  }

  /* ---------- passo 2: entrega ---------- */
  var endPreparado = false;
  function prepararEntrega() {
    var f = $("#co-form"), u = co.usuario || {}, e = u.endereco;
    var escolha = $("[data-end-escolha]");
    escolha.hidden = !e;
    if (e) $("[data-end-salvo]").textContent = e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "") + ", " + e.bairro + ", " + e.cidade + " - " + e.uf;
    if (!endPreparado) {
      endPreparado = true;
      if (e) {
        f.endereco.value = "salvo";
      }
      $("[data-end-salvar]").checked = !e; /* sem endereço salvo: já vem marcado */
    }
    usarEndereco();
  }
  function usandoSalvo() { var f = $("#co-form"); return !!(co.usuario && co.usuario.endereco) && f.endereco.value === "salvo"; }
  function usarEndereco() {
    var salvo = usandoSalvo();
    $("[data-end-campos]").hidden = salvo;
    $("[data-end-salvar-wrap]").hidden = salvo;
    calcularFrete(salvo ? co.usuario.endereco.cep : A.digits($("#c-cep").value));
  }
  function enderecoAtual() {
    if (usandoSalvo()) { var e = co.usuario.endereco; return { cep: A.digits(e.cep), rua: e.rua, numero: e.numero, complemento: e.complemento || "", bairro: e.bairro, cidade: e.cidade, uf: e.uf }; }
    var f = $("#co-form");
    return { cep: A.digits(f.cep.value), rua: f.rua.value.trim(), numero: f.numero.value.trim(), complemento: f.complemento.value.trim(),
      bairro: f.bairro.value.trim(), cidade: f.cidade.value.trim(), uf: f.uf.value };
  }
  var freteReq = 0;
  function calcularFrete(cep) {
    var box = $("[data-ship-box]");
    cep = A.digits(cep);
    if (cep.length !== 8) {
      co.freteEstado = "sem"; co.frete = null; co.freteCep = "";
      box.className = "ship-box"; box.textContent = "Informe o CEP para ver o frete.";
      summary(); return;
    }
    if (cep === co.freteCep && co.freteEstado === "ok") { pintarFrete(); summary(); return; }
    var my = ++freteReq;
    co.freteEstado = "calculando"; co.freteCep = cep; co.freteProm = null;
    box.className = "ship-box"; box.textContent = "Calculando o frete…";
    summary();
    co.freteProm = API.loja.frete(cep).then(function (r) {
      if (my !== freteReq) return;
      co.frete = r; co.freteEstado = "ok"; pintarFrete(); summary();
    }, function (e) {
      if (my !== freteReq) return;
      co.frete = null; co.freteEstado = "erro";
      if (e && e.campos && e.campos.cep && !usandoSalvo()) { $("#c-cep-e").textContent = e.campos.cep; A.mark($("#c-cep"), true); }
      box.className = "ship-box";
      box.innerHTML = "Não deu para calcular o frete agora. Tente de novo. " + '<button class="link" type="button" data-frete-retry>Tentar de novo</button>';
      summary();
    });
  }
  function pintarFrete() {
    var box = $("[data-ship-box]"), r = co.frete;
    /* PROVISÓRIO: prazos da loja; "a combinar" depende da decisão do frete fora da região (contrato §2) */
    if (r.tipo === "local") {
      box.className = "ship-box ship-box--ok";
      box.innerHTML = "<strong>Frete grátis.</strong> Entregamos em Goiânia e região.<br>Previsão: " + r.prazoDias + " dias úteis.";
    } else if (r.valor === null || r.valor === undefined) {
      box.className = "ship-box";
      box.innerHTML = "<strong>Frete a combinar.</strong> Você paga as peças agora e a gente combina o envio com você pelo WhatsApp.<br>Previsão: " + r.prazoDias + " dias úteis depois do envio.";
    } else {
      box.className = "ship-box";
      box.innerHTML = "<strong>Frete: " + money(r.valor) + ".</strong> Envio pelo correio.<br>Previsão: " + r.prazoDias + " dias úteis depois do envio.";
    }
  }
  /* ViaCEP por JSONP: funciona também por file:// (só preenche a tela; o frete vem do AeroAPI) */
  var cepReq = 0;
  function buscaCep(d) {
    var f = $("#co-form"), help = $("[data-cep-help]", f), err = $("[data-cep-err]", f);
    var my = ++cepReq, cb = "__aeroCep" + my, s = document.createElement("script"), done = false;
    help.textContent = "Buscando o endereço…";
    var fim = function (data) {
      if (done || my !== cepReq) return;
      done = true; delete window[cb];
      if (s.parentNode) s.parentNode.removeChild(s);
      help.textContent = "Preenchemos o endereço para você.";
      if (!data || data.erro) { err.textContent = "Não achamos esse CEP. Confira os números ou preencha o endereço à mão."; A.mark(f.cep, true); return; }
      A.mark(f.cep, false);
      if (data.logradouro) { f.rua.value = data.logradouro; A.mark(f.rua, false); }
      if (data.bairro) { f.bairro.value = data.bairro; A.mark(f.bairro, false); }
      if (data.localidade) { f.cidade.value = data.localidade; A.mark(f.cidade, false); }
      if (data.uf) { f.uf.value = data.uf; A.mark(f.uf, false); }
      f.numero.focus();
    };
    window[cb] = fim;
    s.src = "https://viacep.com.br/ws/" + d + "/json/?callback=" + cb;
    s.onerror = function () { fim({ erro: true }); };
    document.head.appendChild(s);
    setTimeout(function () { if (!done) fim({ erro: true }); }, 7000);
  }

  /* ---------- passo 3: pagamento ---------- */
  function metodo() { var r = $('#co-form [name="pagamento"]:checked'); return r ? r.value : "pix"; }
  function precisaCpf() { return !(co.pedido && co.chaveCarrinho === chave()) && !co.retomada && !(co.usuario && co.usuario.cpf); }
  function prepararPagamento() {
    $("[data-cpf-box]").hidden = !precisaCpf();
    $("[data-card-box]").hidden = metodo() !== "cartao";
    renderInstallments(); textoBotaoPagar();
  }
  function textoBotaoPagar() {
    var b = $("[data-pay-btn]");
    if (!b || b.disabled) return;
    b.textContent = metodo() === "cartao" ? "Pagar " + money(totais().total) : "Gerar código Pix";
  }
  /* Parcelas: PROVISÓRIO até 6x sem juros (a cliente confirma) */
  function renderInstallments() {
    var box = $("[data-installments]");
    if (!box || !$("#co-form")) return;
    var total = totais().total, cur = box.querySelector("input:checked"), sel = cur ? +cur.value : 1, h = "";
    for (var n = 1; n <= 6; n++) {
      h += '<label class="inst"><input type="radio" name="parcelas" value="' + n + '"' + (n === sel ? " checked" : "") + "><span>" +
        (n === 1 ? "1x de " + money(total) : n + "x de " + money(Math.round(total / n)) + " sem juros") + "</span></label>";
    }
    box.innerHTML = h;
  }
  function parcelas() { var p = $('#co-form [name="parcelas"]:checked'); return p ? +p.value : 1; }

  function validar(n) {
    var f = $("#co-form"), ok = true;
    if (n === 1) ok = !!co.usuario;
    if (n === 2 && !usandoSalvo()) {
      var cepOk = A.digits(f.cep.value).length === 8;
      if (!cepOk) $("[data-cep-err]", f).textContent = "Informe um CEP com 8 números.";
      ok = A.mark(f.cep, !cepOk) && ok;
      ok = A.mark(f.rua, !f.rua.value.trim()) && ok;
      ok = A.mark(f.numero, !f.numero.value.trim()) && ok;
      ok = A.mark(f.bairro, !f.bairro.value.trim()) && ok;
      ok = A.mark(f.cidade, !f.cidade.value.trim()) && ok;
      ok = A.mark(f.uf, !f.uf.value) && ok;
    }
    if (n === 3) {
      if (precisaCpf()) ok = A.mark(f.cpf, !A.validCpf(f.cpf.value)) && ok;
      if (metodo() === "cartao") {
        var cn = $("#cc-n"), cnome = $("#cc-nome"), cv = $("#cc-v"), cc = $("#cc-c");
        ok = A.mark(cn, !A.validCard(cn.value)) && ok;
        ok = A.mark(cnome, !cnome.value.trim()) && ok;
        ok = A.mark(cv, !A.validExp(cv.value)) && ok;
        ok = A.mark(cc, !A.validCvv(cc.value)) && ok;
      }
    }
    $("[data-alert]").hidden = ok || n === 1;
    if (!ok) { var bad = $('[data-step="' + n + '"] [aria-invalid="true"]', f); if (bad) bad.focus(); }
    return ok;
  }
  function avancar(para) {
    if (para === 2 && !co.usuario) return;
    if (para === 3) {
      if (!validar(2)) return;
      if (co.freteEstado !== "ok") {
        var b = $("[data-next=\"3\"]");
        if (co.freteEstado !== "calculando") calcularFrete(enderecoAtual().cep);
        if (!co.freteProm) return;
        espera(b, true, "Calculando o frete…");
        co.freteProm.then(function () { espera(b, false); if (co.freteEstado === "ok" && co.passo === 2) go(3); });
        return;
      }
    }
    go(para);
  }

  /* 409: lista as peças em falta e oferece ajustar o carrinho */
  var faltando = [];
  function avisoEstoque409(e) {
    faltando = (e && e.itens) || [];
    var linhas = faltando.map(function (i) {
      var p = prod(i.produtoId), nome = p ? p.nome : "Peça";
      return "<li>" + A.esc(nome) + ": " + (i.disponivel > 0 ? "restam " + i.disponivel : "Esgotado") + "</li>";
    }).join("");
    aviso("<p><strong>Algumas peças acabaram</strong></p><p>Estas peças não têm mais estoque na quantidade pedida. Ajuste o carrinho para continuar. Seu pagamento não foi feito.</p>" +
      (linhas ? "<ul>" + linhas + "</ul>" : "") + '<button class="btn btn--sm btn--ghost" type="button" data-ajustar>Ajustar carrinho</button>');
    carregar(true).then(function () { paint(); }, function () {});
  }
  function ajustarCarrinho() {
    var novo = [];
    cart.forEach(function (i) {
      var f = faltando.filter(function (x) { return x.produtoId === i.id; })[0];
      if (!f) novo.push(i); else if (f.disponivel > 0) novo.push({ id: i.id, q: Math.min(i.q, f.disponivel) });
    });
    cart = novo; faltando = []; co.pedido = null; save();
    aviso(""); go(3);
    if (cart.length) openCart();
  }
  /* 402: volta ao pagamento com a mensagem do servidor */
  function avisoRecusa(e) {
    co.pedido = null; /* o pedido recusado devolve o estoque; o próximo pagamento cria outro */
    aviso("<p><strong>Pagamento recusado</strong></p><p>" + A.esc((e && e.mensagem) || "O cartão foi recusado. Confira os dados ou escolha outro cartão ou o Pix.") + "</p>" +
      '<div class="co-alert__acts"><button class="btn btn--sm btn--ghost" type="button" data-recusa-cartao>Tentar de novo</button>' +
      '<button class="btn btn--sm btn--light" type="button" data-recusa-pix>Pagar com Pix</button></div>');
  }

  /* 403 email_nao_confirmado (contrato §3.1): a partir da segunda compra; carrinho e dados ficam na tela */
  function avisoEmail(repetiu) {
    var em = co.usuario && co.usuario.email;
    aviso("<p><strong>Confirme seu e-mail para continuar.</strong></p><p>Enviamos o link para " + (em ? A.esc(em) : "o seu e-mail") + ".</p>" +
      '<div class="co-alert__acts"><button class="btn btn--sm btn--ghost" type="button" data-email-reenviar>Reenviar e-mail</button>' +
      '<button class="btn btn--sm btn--light" type="button" data-email-ja>Já confirmei</button></div>' +
      '<p class="small" role="status" data-email-st>' + (repetiu ? "Ainda não chegou a confirmação. Abra o link do e-mail e tente de novo." : "") + "</p>", true);
  }
  function reenviarEmail(btn) {
    if (btn.disabled) return;
    var st = $("[data-email-st]");
    st.textContent = ""; espera(btn, true, "Enviando…");
    API.auth.reenviarConfirmacao().then(function () {
      btn.textContent = "E-mail reenviado";
      setTimeout(function () { if (btn.isConnected) espera(btn, false); }, 60000);
    }, function (e) {
      espera(btn, false);
      if (e && e.status === 401) { sessaoAcabou(); return; }
      st.textContent = e && e.codigo === "muitas_tentativas" ? "Espere um minuto para pedir de novo." : (e && e.mensagem) || "Sem conexão com o servidor. Confira a internet e tente de novo.";
    });
  }
  var emailTentou = false;

  function criarPedido() {
    if (co.pedido && (co.retomada || co.chaveCarrinho === chave()) && co.pedido.status === "aguardando_pagamento") return Promise.resolve(co.pedido);
    var f = $("#co-form"), corpo = { itens: cart.map(function (i) { return { produtoId: i.id, quantidade: i.q }; }), entrega: enderecoAtual() };
    if (precisaCpf()) corpo.cpf = A.digits(f.cpf.value);
    var salvarEnd = !usandoSalvo() && $("[data-end-salvar]").checked, salvarCpf = corpo.cpf && f.salvarCpf.checked;
    return API.pedidos.criar(corpo).then(function (o) {
      co.pedido = o; co.chaveCarrinho = chave();
      var d = {};
      if (salvarEnd) d.endereco = corpo.entrega;
      if (salvarCpf) d.cpf = corpo.cpf;
      if (d.endereco || d.cpf) API.conta.salvar(d).then(function (u) { co.usuario = u; }, function () { /* o pedido já saiu; salvar na conta fica para depois */ });
      return o;
    });
  }
  function pagar() {
    var btn = $("[data-pay-btn]"), wait = $("[data-pay-wait]"), m = metodo();
    aviso("");
    espera(btn, true, "Processando…"); wait.hidden = false;
    var fim = function () { espera(btn, false); wait.hidden = true; textoBotaoPagar(); };
    var conferir = co.retomada ? Promise.resolve() : carregar(true).then(function () {
      if (conferirEstoque().length) { var e = new API.Erro(409, "estoque_local", ""); throw e; }
    });
    conferir.then(criarPedido).then(function (o) {
      var d = m === "pix" ? { metodo: "pix" } : { metodo: "cartao", parcelas: parcelas(),
        cartao: { nome: $("#cc-nome").value.trim(), numero: A.digits($("#cc-n").value), validade: $("#cc-v").value, cvv: A.digits($("#cc-c").value) } };
      return API.pedidos.pagar(o.id, d);
    }).then(function (r) {
      fim();
      co.pedido = r.pedido;
      if (r.redirecionarPara) { location.href = r.redirecionarPara; return; } /* link hospedado do Asaas, se o back-end escolher (contrato §6) */
      limparCartao();
      if (m === "pix") mostrarPix(r.pix); else concluir(r.pedido);
    }, function (e) {
      fim();
      if (!e) { aviso("<p>" + msgRede() + "</p>"); return; }
      if (e.codigo === "estoque_local") { focaAlerta(); return; }
      if (e.status === 401) { sessaoAcabou(); return; }
      if (e.status === 409 && e.codigo === "estoque_insuficiente") { avisoEstoque409(e); return; }
      if (e.status === 402) { avisoRecusa(e); return; }
      if (e.status === 403 && e.codigo === "email_nao_confirmado") { avisoEmail(emailTentou); emailTentou = false; return; }
      if (e.status === 409 && e.codigo === "transicao_invalida" && co.pedido) { conferirPedido(); return; }
      if (e.status === 422) {
        var marcou = errosCampos(e.campos, { cpf: "c-cpf", "entrega.cep": "c-cep", "entrega.rua": "c-rua", "entrega.numero": "c-num", "entrega.bairro": "c-bairro", "entrega.cidade": "c-cidade", "entrega.uf": "c-uf" });
        if (marcou && Object.keys(e.campos).some(function (k) { return k.indexOf("entrega.") === 0; })) { go(2); errosCampos(e.campos, { "entrega.cep": "c-cep", "entrega.rua": "c-rua", "entrega.numero": "c-num", "entrega.bairro": "c-bairro", "entrega.cidade": "c-cidade", "entrega.uf": "c-uf" }); }
        aviso("<p>" + A.esc(e.mensagem || "Confira os campos marcados.") + "</p>");
        return;
      }
      aviso("<p>" + (e.status === 0 || e.status >= 500 ? msgRede() : A.esc(e.mensagem || msgRede())) + "</p>");
    });
  }
  function limparCartao() { ["cc-n", "cc-nome", "cc-v", "cc-c"].forEach(function (id) { var i = document.getElementById(id); if (i) i.value = ""; }); }
  /* O pedido mudou de status por fora (ex.: o Pix caiu enquanto a pessoa voltava): lê de novo e segue */
  function conferirPedido() {
    API.pedidos.get(co.pedido.id).then(function (o) {
      co.pedido = o;
      if (o.status === "pago" || o.status === "separado" || o.status === "enviado") concluir(o);
      else { co.pedido = null; aviso("<p>" + A.esc(STATUS_TXT[o.status] || "") + ". Escolha a forma de pagamento de novo.</p>"); }
    }, function () { aviso("<p>" + msgRede() + "</p>"); });
  }

  /* ---------- Pix ---------- */
  var pixPoll = null, pixRelogio = null;
  function pararPix() { clearInterval(pixPoll); clearInterval(pixRelogio); pixPoll = pixRelogio = null; }
  function mostrarPix(px) {
    var v = $('[data-co-view="pix"]');
    $("[data-pix-ativo]", v).hidden = false;
    $("[data-pix-venceu]", v).hidden = true;
    var qr = $("[data-pix-qr]", v);
    if (px.qrCodeImagem) {
      var src = /^data:/.test(px.qrCodeImagem) ? px.qrCodeImagem : "data:image/png;base64," + px.qrCodeImagem;
      qr.innerHTML = '<img class="pix__qr-img" src="' + A.esc(src) + '" width="280" height="280" alt="Código QR do Pix para o pedido nº ' + A.esc(co.pedido.numero) + '">';
    } else {
      /* modo demo: o api.js não gera imagem; o copia e cola basta */
      qr.innerHTML = '<div class="pix__qr-img pix__qr-vazio"><span>Modo de demonstração: sem código QR. Use o Pix copia e cola.</span></div>';
    }
    $("[data-pix-total]", v).textContent = money(co.pedido.total) + (co.pedido.frete === null ? " + frete a combinar" : "");
    $("[data-pix-code]", v).value = px.copiaECola || "";
    $("[data-pix-copied]", v).textContent = "";
    $("[data-pix-status]", v).textContent = "Aguardando o pagamento. Esta tela confirma sozinha quando o Pix cair.";
    $("[data-pix-validade]", v).textContent = px.expiraEm ? "O código vale até " + hora(px.expiraEm) + "." : "";
    mostrar("pix");
    pararPix();
    var expira = Date.parse(px.expiraEm) || 0;
    pixRelogio = setInterval(function () { if (expira && Date.now() >= expira) pixVenceu(); }, 1000);
    pixPoll = setInterval(consultarPix, 5000);
  }
  function consultarPix() {
    var v = $('[data-co-view="pix"]');
    API.pedidos.get(co.pedido.id).then(function (o) {
      co.pedido = o;
      if (o.status === "aguardando_pagamento") { $("[data-pix-status]", v).textContent = "Aguardando o pagamento. Esta tela confirma sozinha quando o Pix cair."; return; }
      pararPix();
      if (o.status === "pago" || o.status === "separado" || o.status === "enviado") {
        $("[data-pix-status]", v).textContent = "Pagamento confirmado.";
        concluir(o);
      } else pixVenceu(o.status);
    }, function (e) {
      if (e && e.status === 401) { pararPix(); sessaoAcabou(); mostrar("form"); return; }
      $("[data-pix-status]", v).textContent = "Não deu para conferir o pagamento agora. Vamos tentar de novo.";
    });
  }
  function pixVenceu(status) {
    pararPix();
    var v = $('[data-co-view="pix"]');
    $("[data-pix-ativo]", v).hidden = true;
    $("[data-pix-venceu]", v).hidden = false;
    $("[data-pix-erro]", v).hidden = true;
    /* pedido encerrado no servidor (expirado ou cancelado): o novo código precisa de outro pedido */
    if (status && status !== "aguardando_pagamento") co.pedido = Object.assign({}, co.pedido, { status: status });
    var h = $("[data-pix-venceu] h2", v); h.setAttribute("tabindex", "-1"); h.focus();
  }
  function novoPix(btn) {
    var v = $('[data-co-view="pix"]'), err = $("[data-pix-erro]", v);
    err.hidden = true;
    espera(btn, true, "Enviando…");
    var passo = co.pedido.status === "aguardando_pagamento" ? Promise.resolve(co.pedido) : (co.pedido = null, criarPedido());
    passo.then(function (o) { return API.pedidos.pagar(o.id, { metodo: "pix" }); }).then(function (r) {
      espera(btn, false); co.pedido = r.pedido; mostrarPix(r.pix);
    }, function (e) {
      espera(btn, false);
      if (e && e.status === 401) { sessaoAcabou(); mostrar("form"); return; }
      if (e && e.status === 409 && e.codigo === "estoque_insuficiente") { mostrar("form"); go(3); avisoEstoque409(e); return; }
      err.textContent = "Não deu para gerar o código agora. Tente de novo."; err.hidden = false;
    });
  }

  /* ---------- concluído ---------- */
  /* Mensagem para o WhatsApp da Daniella (textos-entrega 2.5): sem CPF, e-mail, senha nem cartão; linha sem dado sai */
  function mensagem(o) {
    var e = o.entrega || {}, pg = o.pagamento || {};
    return "Olá, Aero Ótica! Acabei de pagar um pedido pelo site.\n\n" +
      "Pedido nº " + o.numero + "\n\n" +
      "Itens:\n" + o.itens.map(function (i) { return "• " + i.quantidade + "x " + i.nome + " — " + money(i.quantidade * i.precoUnit); }).join("\n") + "\n\n" +
      "Subtotal: " + money(o.subtotal) + "\n" +
      "Frete: " + (o.frete === null ? "a combinar" : o.frete === 0 ? "Grátis" : money(o.frete)) + "\n" +
      "Total: " + money(o.total) + "\n" +
      "Pagamento: " + (pg.metodo === "cartao" ? "Cartão em " + (pg.parcelas || 1) + "x" : "Pix") + "\n\n" +
      "Entrega:\n" + e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "") + "\n" +
      e.bairro + ", " + e.cidade + " - " + e.uf + ", CEP " + cepFmt(e.cep) + "\n\n" +
      "Meus dados:\n" +
      "• Nome: " + o.cliente.nome + "\n" +
      "• Telefone: " + fone(o.cliente.telefone);
  }
  function concluir(o) {
    pararPix();
    co.pedido = o;
    var ok = $('[data-co-view="ok"]'), e = o.entrega || {}, pg = o.pagamento || {};
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    $("[data-ok-sub]", ok).textContent = "Recebemos o pagamento do pedido nº " + o.numero + ". Para a gente combinar os detalhes, envie o pedido para o WhatsApp da loja.";
    var cartao = $("[data-ok-cartao]", ok);
    cartao.hidden = pg.metodo !== "cartao";
    cartao.textContent = "Pagamento aprovado no cartão em " + (pg.parcelas || 1) + "x.";
    $("[data-ok-list]", ok).innerHTML =
      row("Itens", o.itens.map(function (i) { return i.quantidade + "x " + A.esc(i.nome); }).join("<br>")) +
      row("Entrega para", A.esc(e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "")) + "<br>" + A.esc(e.bairro + ", " + e.cidade + " - " + e.uf) + ', <span style="white-space:nowrap">CEP ' + A.esc(cepFmt(e.cep)) + "</span>") +
      row("Telefone", A.esc(fone(o.cliente.telefone))) +
      row("Frete", o.frete === null ? "Frete a combinar pelo WhatsApp" : freteTxt(o.frete)) +
      /* PROVISÓRIO: previsão pelo prazo da loja */
      (e.prazo ? row("Previsão de entrega", dataBR(e.prazo)) : "") +
      row("Forma de pagamento", pg.metodo === "cartao" ? "Cartão de crédito em " + (pg.parcelas || 1) + "x" : "Pix") +
      row("Total", money(o.total) + (o.frete === null ? " + frete" : ""));
    $("[data-ok-wa]", ok).href = A.wa(mensagem(o));
    if (!co.retomada) { cart = []; save(); }
    mostrar("ok");
  }

  /* ---------- montagem ---------- */
  function checkout() {
    var f = $("#co-form");
    if (!f) return;
    A.bindMasks(f);
    if (API.modoDemo) $$("[data-demo-only]").forEach(function (e) { e.hidden = false; });
    f.addEventListener("click", function (e) {
      var t = e.target;
      var nx = t.closest("[data-next]"); if (nx) { avancar(+nx.getAttribute("data-next")); return; }
      var pv = t.closest("[data-prev]"); if (pv) { go(+pv.getAttribute("data-prev")); return; }
      var tb = t.closest("[data-co-tab]"); if (tb) { aba(tb.getAttribute("data-co-tab"), true); return; }
      if (t.closest("[data-cad-next]")) { cadAvancar(); return; }
      if (t.closest("[data-cad-prev]")) { cadPasso(1, true); return; }
      if (t.closest("[data-entrar]")) { entrar(t.closest("[data-entrar]")); return; }
      if (t.closest("[data-criar]")) { criarConta(t.closest("[data-criar]")); return; }
      var vs = t.closest("[data-ver-senha]");
      if (vs) { var i = document.getElementById(vs.getAttribute("data-ver-senha")), mostra = i.type === "password"; i.type = mostra ? "text" : "password"; vs.textContent = mostra ? "Ocultar senha" : "Mostrar senha"; vs.setAttribute("aria-pressed", mostra ? "true" : "false"); return; }
      var sair = t.closest("[data-conta-sair]");
      if (sair) {
        espera(sair, true, "Saindo…");
        API.auth.logout().then(null, function () {}).then(function () { espera(sair, false); co.usuario = null; co.pedido = null; endPreparado = false; pintarConta(); topo(); aba("entrar"); $("#l-email").focus(); });
        return;
      }
      if (t.closest("[data-frete-retry]")) { co.freteCep = ""; calcularFrete(enderecoAtual().cep); return; }
      if (t.closest("[data-ajustar]")) { ajustarCarrinho(); return; }
      if (t.closest("[data-email-reenviar]")) { reenviarEmail(t.closest("[data-email-reenviar]")); return; }
      if (t.closest("[data-email-ja]")) { emailTentou = true; pagar(); return; }
      if (t.closest("[data-recusa-cartao]")) { aviso(""); var n = $("#cc-n"); n.focus(); n.select(); return; }
      if (t.closest("[data-recusa-pix]")) { aviso(""); f.pagamento.value = "pix"; prepararPagamento(); indicador(3); $('[name="pagamento"][value="pix"]', f).focus(); return; }
    });
    f.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true") A.mark(e.target, false);
      if (e.target.id === "r-senha" || e.target.id === "r-senha2") conferirSenhas();
      if (e.target === f.cep) {
        var d = A.digits(f.cep.value);
        calcularFrete(d);
        if (d.length === 8) buscaCep(d);
      }
    });
    f.addEventListener("change", function (e) {
      if (e.target.name === "pagamento") { prepararPagamento(); indicador(3); }
      if (e.target.name === "endereco") usarEndereco();
      if (e.target.name === "parcelas") textoBotaoPagar();
      if (e.target.name === "uf" && e.target.value) A.mark(e.target, false);
      if (e.target.type === "checkbox" && e.target.checked) A.mark(e.target, false);
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (co.passo === 1) {
        if (co.usuario) { avancar(2); return; }
        var ativa = $("[data-auth]:not([hidden])");
        if (ativa && ativa.getAttribute("data-auth") === "criar") { if (co.cad === 1) cadAvancar(); else criarConta($("[data-criar]")); }
        else entrar($("[data-entrar]"));
        return;
      }
      if (co.passo === 2) { avancar(3); return; }
      if (!validar(3)) return;
      pagar();
    });

    var v = $('[data-co-view="pix"]');
    v.addEventListener("click", function (e) {
      if (e.target.closest("[data-pix-back]")) { pararPix(); mostrar("form"); go(3); return; }
      if (e.target.closest("[data-pix-novo]")) { novoPix(e.target.closest("[data-pix-novo]")); return; }
      if (e.target.closest("[data-pix-copy]")) {
        var i = $("[data-pix-code]", v), msg = $("[data-pix-copied]", v);
        var ok = function () { msg.textContent = "Código copiado."; };
        var nok = function () { msg.textContent = "Não deu para copiar. Selecione o código e copie à mão."; i.select(); };
        i.select();
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(i.value).then(ok, nok);
        else { var feito = false; try { feito = document.execCommand("copy"); } catch (err) { feito = false; } if (feito) ok(); else nok(); }
      }
    });

    /* "Pagar agora" de um pedido que já existe: checkout.html?pedido=<id> */
    var idPedido = new URLSearchParams(location.search).get("pedido");
    if (idPedido) {
      co.retomada = true;
      mostrar("loading");
      verificarConta().then(function (u) {
        if (!u) { location.href = "entrar.html?volta=" + encodeURIComponent("checkout.html?pedido=" + idPedido); return; }
        return API.pedidos.get(idPedido).then(function (o) {
          co.pedido = o; co.chaveCarrinho = chave();
          if (o.status !== "aguardando_pagamento") {
            if (o.status === "pago" || o.status === "separado" || o.status === "enviado") { concluir(o); return; }
            location.href = "pedido.html?id=" + encodeURIComponent(o.id); return;
          }
          mostrar("form");
          $$('[data-step-ind="1"], [data-step-ind="2"]').forEach(function (li) { li.classList.add("is-done"); });
          $$("[data-prev]", $('[data-step="3"]')).forEach(function (b) { b.hidden = true; });
          go(3); summary();
        });
      }).then(null, function (e) {
        mostrar("form");
        aviso("<p>" + A.esc(e && e.status === 404 ? "Não achamos este pedido na sua conta." : msgErro(e)) + "</p>");
      });
      return;
    }
    verificarConta();
    go(1, true);
    summary();
  }

  /* Confere o carrinho com o estoque atual: tira o que esgotou e ajusta o que passou do limite.
     Devolve a lista de avisos (vazia = tudo certo). */
  function conferirEstoque() {
    var avisos = [], novo = [];
    cart.forEach(function (i) {
      var p = prod(i.id), n = est(i.id);
      if (!p) { avisos.push("Uma peça saiu da vitrine e saiu do carrinho."); return; }
      if (n === 0) { avisos.push(p.nome + " esgotou e saiu do carrinho."); return; }
      if (i.q > n) { avisos.push(p.nome + ": só temos " + n + " em estoque. Ajustamos a quantidade."); novo.push({ id: i.id, q: n }); return; }
      novo.push(i);
    });
    if (avisos.length) { cart = novo; co.pedido = null; save(); }
    var box = document.querySelector("[data-co-alert]");
    if (box && avisos.length) {
      box.hidden = false;
      box.innerHTML = "<p><strong>O estoque mudou enquanto você comprava.</strong></p><p>" + avisos.map(A.esc).join("<br>") + "</p>" + (cart.length ? "<p>Confira o resumo e continue.</p>" : "");
    }
    return avisos;
  }
  function focaAlerta() { var box = document.querySelector("[data-co-alert]"); if (box && !box.hidden) box.focus(); }

  /* ---------- topo: "Entrar" ou "Minha conta", e Painel só para admin (spec §2) ---------- */
  /* Nada aparece até o AeroAPI.auth.me() responder (sem piscar): "Entrar" guarda o lugar invisível (is-wait) e o Painel começa hidden. */
  function topo() {
    var conta = document.querySelector("[data-conta]"), painel = document.querySelector(".header-panel");
    if (!conta && !painel) return;
    function mostrar(u) {
      if (conta) {
        var aqui = (location.pathname.split("/").pop() || "index.html") + location.search;
        conta.href = u ? "conta.html" : "entrar.html?volta=" + encodeURIComponent(aqui);
        conta.querySelector("span").textContent = u ? "Minha conta" : "Entrar";
        conta.classList.remove("is-wait");
      }
      if (painel) painel.hidden = !(u && u.papel === "admin");
    }
    API.auth.me().then(mostrar, function () { mostrar(null); });
  }

  /* ---------- eventos ---------- */
  function tudo() { renderShop(); renderPdp(); paint(); renderInstallments(); }
  function iniciarCatalogo() {
    carregar(true).then(function () {
      tudo();
      if (document.getElementById("co-form")) conferirEstoque();
    }, tudo);
    tudo();
  }

  A.ready(function () {
    if (!API) return; /* sem assets/js/api.js a loja não tem de onde ler os produtos */
    topo();
    checkout();
    pdpEventos();
    iniciarCatalogo();
    if (document.querySelector("[data-pdp]")) carregarPdp();
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-cat-retry]")) { iniciarCatalogo(); return; }
      if (e.target.closest("[data-cart-open]")) { openCart(); return; }
      var a = e.target.closest("[data-add]");
      if (a) { cliqueAdd(a, a.getAttribute("data-add"), 1); return; }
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
    });
  });
})();
