/* Aero Ótica — aba Clientes do painel (FARLO-50, trazida para a front/entrega na etapa 6, FARLO-55).
   Dados só pelo AeroAPI.admin: clientes (filtros e ordem no servidor), resumoClientes, cliente, salvarCliente, etiquetasClientes (contrato §7).
   Fora do escopo por decisão do Pedro (04/12): aniversariantes e qualquer filtro ou contagem por data de nascimento;
   o nascimento aparece só como dado na ficha. LGPD: sem exportar planilha, sem CPF e sem dados de cartão.
   Textos: .site-build/copy/textos-entrega.md §3.5. Usa A.painel (js/painel.js) para 401/403 e para abrir o pedido. */
(function () {
  "use strict";
  var A = window.AERO, API = window.AeroAPI;
  if (!A || !API) return;
  var MAX_TAGS = 8, MAX_TAG = 24, MAX_OBS = 1000;
  var REGIOES = [{ id: "", nome: "Todos" }, { id: "local", nome: "Goiânia e região" }, { id: "fora", nome: "Fora da região" }];
  var COMPRAS = [{ id: "", nome: "Todos" }, { id: "30", nome: "Compraram nos últimos 30 dias" }, { id: "90", nome: "Compraram nos últimos 90 dias" }, { id: "parado", nome: "Sem comprar há mais de 6 meses" }];
  var ORDENS = [{ id: "ultimo", nome: "Último pedido" }, { id: "gasto", nome: "Maior total gasto" }, { id: "nome", nome: "Nome" }];

  var S = { estado: "inicio", lista: [], resumo: null, tags: [], q: "", reg: "", comp: "", tag: "", ord: "ultimo", aberto: null, ficha: null, pedido: 0 };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return A.esc(s == null ? "" : s); }
  function money(c) { return API.centavos(c || 0); }
  function P() { return A.painel; }
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function data(iso) { return P().dataBR(iso); }
  function filtrando() { return !!(S.q.trim() || S.reg || S.comp || S.tag); }
  function filtros() {
    return { busca: S.q.trim(), regiao: S.reg, comprouEmDias: /^\d+$/.test(S.comp) ? S.comp : "", semComprarDias: S.comp === "parado" ? 180 : "", etiqueta: S.tag, ordem: S.ord };
  }

  /* ---------- pedaços de HTML ---------- */
  function etiquetas(c) { return (c.etiquetas || []).map(function (t) { return '<span class="ctag">' + esc(t) + "</span>"; }).join(""); }
  function seloMsg(c) {
    return c.aceitaNovidades ? '<span class="cbadge cbadge--sim">Aceita novidades</span>' : '<span class="cbadge cbadge--nao">Não recebe mensagens</span>';
  }
  function chips(lista, atual, attr) {
    return lista.map(function (s) {
      return '<button class="chip" type="button" ' + attr + '="' + esc(s.id) + '" aria-pressed="' + (atual === s.id) + '">' + esc(s.nome) + "</button>";
    }).join("");
  }
  function linha(c) {
    return '<li><button class="crow" type="button" data-cli-open="' + esc(c.id) + '">' +
      '<span class="crow__who"><span class="crow__name">' + esc(c.nome) + "</span>" + etiquetas(c) + "</span>" +
      '<span class="crow__c crow__tel"><span class="crow__k">Telefone </span>' + esc(P().telTxt(c.telefone)) + "</span>" +
      '<span class="crow__c crow__city"><span class="crow__k">Cidade </span>' + esc(c.cidade || "—") + "</span>" +
      '<span class="crow__c crow__n"><span class="crow__k">Pedidos </span>' + (c.pedidos || 0) + "</span>" +
      '<span class="crow__c crow__total"><span class="crow__k">Total gasto </span>' + money(c.totalGasto) + "</span>" +
      '<span class="crow__c crow__last"><span class="crow__k">Último pedido </span>' + (c.ultimoPedidoEm ? data(c.ultimoPedidoEm) : "Ainda não comprou") + "</span>" +
    "</button></li>";
  }
  function estado(tipo) {
    if (tipo === "carregando") {
      return '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando clientes…</p></div>' +
        '<ul class="clist clist--sk" aria-hidden="true">' + [1, 2, 3, 4].map(function () { return '<li><span class="crow crow--sk"><span></span><span></span><span></span></span></li>'; }).join("") + "</ul>";
    }
    if (tipo === "vazio") return '<div class="cstate"><p class="cstate__t">Nenhum cliente ainda.</p><p class="cstate__p">Quando alguém criar uma conta no site, ela aparece aqui.</p></div>';
    if (tipo === "nada") {
      return '<div class="cstate"><p class="cstate__t">Nenhum cliente encontrado.</p><p class="cstate__p">Tente outro nome, e-mail ou telefone.</p>' +
        '<button class="btn btn--sm btn--ghost" type="button" data-cli-clear>Limpar busca e filtros</button></div>';
    }
    return '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">Não deu para carregar os clientes.</p><p class="cstate__p">' + esc(S.erro) + "</p>" +
      '<button class="btn btn--sm" type="button" data-cli-retry>Tentar de novo</button></div>';
  }

  /* ---------- tela ---------- */
  function render() {
    var box = $("[data-cli-wrap]");
    if (!box) return;
    var r = S.resumo, n = function (k) { return r ? r[k] : "–"; };
    $("[data-cli-stats]").innerHTML =
      '<li class="stat"><span class="stat__n">' + n("total") + '</span><span class="stat__l">Clientes</span></li>' +
      '<li class="stat"><span class="stat__n">' + n("novosNoMes") + '</span><span class="stat__l">Novos no mês</span></li>' +
      '<li class="stat"><span class="stat__n">' + n("recorrentes") + '</span><span class="stat__l">Compraram mais de uma vez</span></li>';

    var temDados = S.estado === "ok" && (S.lista.length > 0 || filtrando());
    $("[data-cli-filters]").hidden = !temDados;
    $("[data-cli-head]").hidden = !(S.estado === "ok" && S.lista.length);
    if (temDados) {
      $("[data-cli-reg]").innerHTML = chips(REGIOES, S.reg, "data-cli-reg-v");
      $("[data-cli-comp]").innerHTML = chips(COMPRAS, S.comp, "data-cli-comp-v");
      $("[data-cli-tagbox]").hidden = !S.tags.length;
      $("[data-cli-tag]").innerHTML = chips([{ id: "", nome: "Todas as etiquetas" }].concat(S.tags.map(function (t) { return { id: t, nome: "Etiqueta: " + t }; })), S.tag, "data-cli-tag-v");
      var sel = $("[data-cli-ord]");
      if (sel.value !== S.ord) sel.value = S.ord;
      var busca = $("[data-cli-search]");
      if (busca.value !== S.q) busca.value = S.q;
    }
    var lista = $("[data-cli-list]"), conta = $("[data-cli-count]");
    if (S.estado === "carregando" || S.estado === "inicio") { conta.textContent = ""; lista.innerHTML = estado("carregando"); return; }
    if (S.estado === "erro") { conta.textContent = ""; lista.innerHTML = estado("erro"); return; }
    if (!S.lista.length) { conta.textContent = ""; lista.innerHTML = estado(filtrando() ? "nada" : "vazio"); return; }
    conta.textContent = filtrando() && r ? S.lista.length + " de " + plural(r.total, "cliente", "clientes") : plural(S.lista.length, "cliente", "clientes");
    lista.innerHTML = '<ul class="clist">' + S.lista.map(linha).join("") + "</ul>";
  }

  /* lista (com os filtros, no servidor), resumo e etiquetas; "tudo" = também resumo e etiquetas */
  function carregar(tudo) {
    var n = ++S.pedido;
    if (S.estado !== "ok") { S.estado = "carregando"; render(); }
    if (tudo) {
      P().chamar(API.admin.resumoClientes()).then(function (r) { S.resumo = r; render(); }, function () { /* o número fica "–" */ });
      P().chamar(API.admin.etiquetasClientes()).then(function (r) {
        S.tags = (r.itens || []).slice().sort(function (a, b) { return a.localeCompare(b, "pt-BR"); });
        if (S.tag && S.tags.indexOf(S.tag) < 0) S.tag = "";
        render();
      }, function () { /* sem filtro de etiqueta */ });
    }
    return P().todas(API.admin.clientes, filtros()).then(function (l) {
      if (n !== S.pedido) return;   /* chegou a resposta de uma busca mais antiga */
      S.lista = l; S.estado = "ok"; render();
    }, function (e) {
      if (n !== S.pedido || (e && (e.status === 401 || e.status === 403))) return;
      S.estado = "erro"; S.erro = P().msg(e); render();
    });
  }
  var espera;
  function buscarDepois() { clearTimeout(espera); espera = setTimeout(function () { carregar(false); }, 300); }

  /* ---------- ficha do cliente ---------- */
  function linhaPedido(o) {
    var st = P().status[o.status] || o.status;
    return '<li class="cped">' +
      '<div class="cped__a"><span class="cped__n">Pedido nº ' + esc(o.numero) + '</span><span class="cped__d">' + data(o.criadoEm) + "</span></div>" +
      '<p class="cped__i">' + esc(o.itens.map(function (i) { return i.quantidade + "x " + i.nome; }).join(", ")) + "</p>" +
      '<div class="cped__b"><span class="cped__t">' + money(o.total) + (o.frete === null ? " + frete" : "") + '</span><span class="st st--' + esc(o.status) + '">' + esc(st) + "</span>" + (P().estTag ? P().estTag(o) : "") +
        '<button class="btn btn--sm btn--light cped__go" type="button" data-cli-pedido="' + esc(o.id) + '">Ver pedido<span class="sr-only"> nº ' + esc(o.numero) + "</span></button>" +
      "</div></li>";
  }
  function endTxt(e) {
    return esc(e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "")) + "<br>" +
      esc(e.bairro + ", " + e.cidade + " - " + e.uf + ", CEP " + String(e.cep || "").replace(/^(\d{5})(\d{3})$/, "$1-$2"));
  }
  function blocoTags(c) {
    return '<ul class="cf__tags" aria-label="Etiquetas de ' + esc(c.nome) + '">' +
      (c.etiquetas.length ? c.etiquetas.map(function (t, i) {
        return '<li class="ctag ctag--edit">' + esc(t) + '<button type="button" class="ctag__x" data-cli-tag-rm="' + i + '" aria-label="Remover etiqueta ' + esc(t) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>';
      }).join("") : '<li class="cf__none">Sem etiquetas.</li>') + "</ul>";
  }
  function desenharFicha(r) {
    var c = r.cliente, peds = r.pedidos || [];
    S.ficha = r;
    $("#client-title").textContent = c.nome;
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    var pagos = peds.filter(function (o) { return ["pago", "separado", "enviado"].indexOf(o.status) >= 0; });
    var tot = pagos.reduce(function (s, o) { return s + o.total; }, 0);
    $("[data-client-body]").innerHTML =
      '<div class="cf__top">' + seloMsg(c) + (c.criadoEm ? '<span class="cf__since">Cliente desde ' + data(c.criadoEm) + "</span>" : "") + "</div>" +
      (c.aceitaNovidades ? "" : '<p class="cf__hint">Pode falar sobre os pedidos. Não mande novidades nem promoções.</p>') +

      '<section class="cf__sec" aria-labelledby="cf-contato"><h3 class="cf__h" id="cf-contato">Contato</h3><dl class="od cf__dl">' +
        row("Telefone", '<span class="cf__tel">' + esc(P().telTxt(c.telefone)) + '</span> <a class="btn btn--sm btn--light cf__wa" href="https://wa.me/' + P().waNumero(c.telefone) + '" target="_blank" rel="noopener">' + A.icons.wa + 'Abrir WhatsApp<span class="sr-only"> de ' + esc(c.nome) + " (abre em nova aba)</span></a>") +
        (c.email ? row("E-mail", esc(c.email)) : "") +
        (c.nascimento ? row("Nascimento", data(c.nascimento)) : "") +
      "</dl></section>" +

      '<section class="cf__sec" aria-labelledby="cf-end"><h3 class="cf__h" id="cf-end">Endereço</h3>' +
        (c.endereco ? '<p class="cf__end">' + endTxt(c.endereco) + "</p>" : '<p class="cf__none">Ainda não salvou um endereço.</p>') +
      "</section>" +

      '<section class="cf__sec" aria-labelledby="cf-ped"><h3 class="cf__h" id="cf-ped">Pedidos</h3>' +
        (peds.length ? '<p class="cf__sum">' + plural(peds.length, "pedido", "pedidos") + (pagos.length ? " · " + money(tot) + " pagos" : "") + "</p>" +
          '<ul class="cf__peds">' + peds.map(linhaPedido).join("") + "</ul>" : '<p class="cf__none">Este cliente ainda não fez pedidos.</p>') +
      "</section>" +

      '<section class="cf__sec" aria-labelledby="cf-obs"><h3 class="cf__h" id="cf-obs">Observações internas <span class="opc">(opcional)</span></h3>' +
        '<p class="cf__note" id="cf-obs-h">Só a loja vê. O cliente não tem acesso a este campo.</p>' +
        '<p class="cf__warn" id="cf-obs-warn">Não anote dados de saúde, como receita de grau.</p>' +
        '<label class="sr-only" for="cf-obs-in">Observações internas (opcional)</label>' +
        '<textarea id="cf-obs-in" class="cf__ta" rows="4" maxlength="' + MAX_OBS + '" data-cli-obs aria-describedby="cf-obs-warn cf-obs-h cf-obs-cnt">' + esc(c.observacoes || "") + "</textarea>" +
        '<div class="cf__obsb"><span class="cf__cnt" id="cf-obs-cnt" data-cli-obs-cnt>' + (c.observacoes || "").length + " de " + MAX_OBS + " caracteres</span>" +
          '<button class="btn btn--sm" type="button" data-cli-obs-save>Salvar observações</button></div>' +
        '<p class="cf__msg" role="status" data-cli-obs-msg></p>' +
      "</section>" +

      '<section class="cf__sec" aria-labelledby="cf-tags"><h3 class="cf__h" id="cf-tags">Etiquetas <span class="opc">(opcional)</span></h3>' +
        '<p class="cf__note" id="cf-tag-h">Marque o cliente como VIP, atacado, influenciadora ou o que fizer sentido.</p>' +
        "<div data-cli-tags>" + blocoTags(c) + "</div>" +
        '<div class="cf__add"><label class="sr-only" for="cf-tag-in">Nova etiqueta (opcional)</label>' +
          '<input id="cf-tag-in" type="text" maxlength="' + MAX_TAG + '" autocomplete="off" list="cf-tag-sug" placeholder="Nova etiqueta" data-cli-tag-in aria-describedby="cf-tag-h cf-tag-msg">' +
          '<datalist id="cf-tag-sug">' + S.tags.map(function (t) { return '<option value="' + esc(t) + '">'; }).join("") + "</datalist>" +
          '<button class="btn btn--sm" type="button" data-cli-tag-add>Adicionar</button></div>' +
        '<p class="cf__msg" id="cf-tag-msg" role="status"></p>' +
      "</section>";
  }
  function ficha(id) {
    S.aberto = id;
    var m = $("#client-modal");
    $("#client-title").textContent = "Cliente";
    $("[data-client-body]").innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando…</p></div>';
    if (m.hidden) A.openModal(m);
    P().chamar(API.admin.cliente(id)).then(function (r) {
      if (S.aberto !== id) return;
      desenharFicha(r);
      var f = $("[data-client-body] a[href], [data-client-body] button, [data-client-body] textarea"); if (f) f.focus();
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      $("[data-client-body]").innerHTML = '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">' + esc(P().msg(e)) + '</p><button class="btn btn--sm" type="button" data-cli-ficha-retry>Tentar de novo</button></div>';
    });
  }
  function atualizaLinha(c) {
    S.lista = S.lista.map(function (x) { if (x.id !== c.id) return x; x.etiquetas = c.etiquetas; return x; });
  }

  function msgTag(t) { var el = $("#cf-tag-msg"); if (el) el.textContent = t; }
  function salvarTags(novas, txt) {
    var c = S.ficha && S.ficha.cliente; if (!c) return;
    var btn = $("[data-cli-tag-add]"); btn.disabled = true;
    P().chamar(API.admin.salvarCliente(c.id, { etiquetas: novas })).then(function (r) {
      S.ficha = r; atualizaLinha(r.cliente);
      $("[data-cli-tags]").innerHTML = blocoTags(r.cliente);
      btn.disabled = false; msgTag(txt);
      var inp = $("[data-cli-tag-in]"); inp.value = ""; inp.focus();
      /* etiquetas em uso mudaram: atualiza o filtro e a lista */
      P().chamar(API.admin.etiquetasClientes()).then(function (x) { S.tags = (x.itens || []).slice().sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }); if (S.tag && S.tags.indexOf(S.tag) < 0) S.tag = ""; render(); }, function () {});
      render();
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      btn.disabled = false; msgTag(P().msg(e));
    });
  }
  function addTag() {
    var c = S.ficha && S.ficha.cliente; if (!c) return;
    var inp = $("[data-cli-tag-in]");
    var t = inp.value.replace(/\s+/g, " ").trim();
    if (!t) { msgTag("Informe o nome da etiqueta."); inp.focus(); return; }
    if (c.etiquetas.some(function (x) { return sem(x) === sem(t); })) { msgTag("“" + t + "” já está nesta ficha."); inp.focus(); return; }
    if (c.etiquetas.length >= MAX_TAGS) { msgTag("Até " + MAX_TAGS + " etiquetas por cliente. Remova uma para pôr outra."); inp.focus(); return; }
    /* usa a grafia de uma etiqueta que já existe (VIP e vip viram uma só) */
    var igual = S.tags.filter(function (x) { return sem(x) === sem(t); })[0];
    t = igual || t.charAt(0).toUpperCase() + t.slice(1);
    salvarTags(c.etiquetas.concat([t]), "Etiqueta “" + t + "” adicionada.");
  }
  function rmTag(i) {
    var c = S.ficha && S.ficha.cliente; if (!c) return;
    var t = c.etiquetas[i];
    salvarTags(c.etiquetas.filter(function (_, k) { return k !== i; }), "Etiqueta “" + t + "” removida.");
  }
  function salvarObs() {
    var c = S.ficha && S.ficha.cliente; if (!c) return;
    var ta = $("[data-cli-obs]"), btn = $("[data-cli-obs-save]"), m = $("[data-cli-obs-msg]");
    btn.disabled = true; btn.textContent = "Salvando…"; m.textContent = "";
    P().chamar(API.admin.salvarCliente(c.id, { observacoes: ta.value })).then(function (r) {
      S.ficha = r;
      btn.disabled = false; btn.textContent = "Salvar observações";
      m.textContent = "Observações salvas.";
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      btn.disabled = false; btn.textContent = "Salvar observações";
      m.textContent = P().msg(e);
    });
  }

  function limpar() { S.q = ""; S.reg = ""; S.comp = ""; S.tag = ""; carregar(false); }

  function eventos() {
    var box = $("[data-cli-wrap]");
    box.addEventListener("click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-cli-reg-v]"))) { S.reg = b.getAttribute("data-cli-reg-v"); render(); foco("data-cli-reg-v", S.reg); carregar(false); return; }
      if ((b = t.closest("[data-cli-comp-v]"))) { S.comp = b.getAttribute("data-cli-comp-v"); render(); foco("data-cli-comp-v", S.comp); carregar(false); return; }
      if ((b = t.closest("[data-cli-tag-v]"))) { S.tag = b.getAttribute("data-cli-tag-v"); render(); foco("data-cli-tag-v", S.tag); carregar(false); return; }
      if (t.closest("[data-cli-clear]")) { limpar(); var s = $("[data-cli-search]"); if (s) s.focus(); return; }
      if (t.closest("[data-cli-retry]")) { carregar(true); return; }
      if ((b = t.closest("[data-cli-open]"))) ficha(b.getAttribute("data-cli-open"));
    });
    function foco(attr, v) { var n = $("[" + attr + '="' + v.replace(/"/g, '\\"') + '"]'); if (n) n.focus(); }
    $("[data-cli-search]").addEventListener("input", function (e) { S.q = e.target.value; buscarDepois(); });
    $("[data-cli-ord]").addEventListener("change", function (e) { S.ord = e.target.value; carregar(false); });

    var m = $("#client-modal");
    m.addEventListener("click", function (e) {
      var t = e.target, b;
      if (t.closest("[data-cli-tag-add]")) { addTag(); return; }
      if ((b = t.closest("[data-cli-tag-rm]"))) { rmTag(+b.getAttribute("data-cli-tag-rm")); return; }
      if (t.closest("[data-cli-obs-save]")) { salvarObs(); return; }
      if (t.closest("[data-cli-ficha-retry]")) { ficha(S.aberto); return; }
      if ((b = t.closest("[data-cli-pedido]"))) {
        /* fecha a ficha e abre o pedido no modal do painel */
        m.hidden = true;
        if (!document.querySelector(".modal:not([hidden]), .drawer:not([hidden])")) document.body.classList.remove("is-locked");
        P().abrirPedido(b.getAttribute("data-cli-pedido"));
      }
    });
    m.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-cli-tag-in]")) { e.preventDefault(); addTag(); }
    });
    m.addEventListener("input", function (e) {
      if (e.target.matches("[data-cli-obs]")) {
        $("[data-cli-obs-cnt]").textContent = e.target.value.length + " de " + MAX_OBS + " caracteres";
        $("[data-cli-obs-msg]").textContent = "";
      }
      if (e.target.matches("[data-cli-tag-in]")) msgTag("");
    });
  }

  A.clientesUI = {
    /* chamada pelo painel toda vez que a aba Clientes abre */
    mostrar: function () { carregar(true); },
    iniciar: function () {
      if (!$("[data-cli-wrap]")) return;
      $("[data-cli-ord]").innerHTML = ORDENS.map(function (o) { return '<option value="' + o.id + '">' + o.nome + "</option>"; }).join("");
      eventos();
    }
  };
  A.ready(function () { A.clientesUI.iniciar(); });
})();
