/* Aero Ótica — painel da loja (etapa 6, FARLO-55). Spec: .site-build/spec-entrega.md §3 (Painel). Contrato: docs/contrato-api.md §7.
   Tudo pelo AeroAPI.admin (assets/js/api.js); nenhum dado de negócio fora dele. Textos: .site-build/copy/textos-entrega.md §3.
   - Porta de entrada: verificando → sem login (401) / sem permissão (403) / erro de rede. Sessão que cai no meio do uso → "Sua sessão acabou".
   - Abas: Entregas e Histórico (demo v5, agrupados por prazo e por dia da compra), Produtos (js/produtos.js), Clientes (js/clientes.js)
     e Notificações (número de não lidas na aba e no título, consulta a cada 30 s).
   - Ciclo do pedido: pago → separado → enviado (o servidor só deixa avançar). Cancelar antes de enviado. Rastreio obrigatório para enviar
     pelo correio. Não existe "entregue". */
(function () {
  "use strict";
  var A = window.AERO, API = window.AeroAPI;
  if (!A || !API) return;

  var TITULO = "Painel | Aero Ótica";
  var REDE = "Sem conexão com o servidor. Confira a internet e tente de novo.";
  var URL_RASTREIO = "https://rastreamento.correios.com.br/app/index.php?objeto=";
  var STATUS_TXT = { aguardando_pagamento: "Aguardando pagamento", pago: "Pago", separado: "Separado", enviado: "Enviado",
    cancelado: "Cancelado", pagamento_recusado: "Pagamento recusado", expirado: "Expirado" };
  var ENTREGA = ["pago", "separado", "enviado"];   /* o que entra na aba Entregas e nos números do topo */
  var SITUACOES = [
    { id: "aberto", nome: "A enviar" },
    { id: "atrasado", nome: "Atrasado" },
    { id: "noprazo", nome: "No prazo" },
    { id: "enviado", nome: "Enviado" },
    { id: "", nome: "Todos" }
  ];
  var ST_ENTREGAS = ["pago", "separado", "enviado"];
  var ST_HISTORICO = ["aguardando_pagamento", "pago", "separado", "enviado", "cancelado", "pagamento_recusado", "expirado"];
  var ABAS = ["inicio", "historico", "produtos", "clientes", "notificacoes"];
  var POLL = 30000;

  var aba = "inicio";
  var ordemInvertida = false;
  var F = { inicio: filtroInicial("inicio"), historico: filtroInicial("historico") };
  var P = { estado: "inicio", lista: [] };            /* pedidos */
  var N = { estado: "inicio", lista: [], soNaoLidas: false, naoLidas: 0 };   /* notificações */
  var aberto = null;                                  /* pedido aberto no modal */
  var usuario = null, timer = null, fechado = true;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return A.esc(s == null ? "" : s); }
  function money(c) { return API.centavos(c || 0); }
  function msg(e) { return (e && e.mensagem) || REDE; }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* ---------- porta de entrada ---------- */
  function gate(tipo, extra) {
    fechado = true;
    pararPoll();
    $$(".drawer, .modal").forEach(function (m) { m.hidden = true; });
    document.body.classList.remove("is-locked");
    $("[data-dash]").hidden = true;
    $("[data-logout]").hidden = true;
    $("[data-gate]").hidden = false;
    document.title = TITULO;
    var t = $("[data-gate-title]"), x = $("[data-gate-txt]"), b = $("[data-gate-acts]");
    var entrar = '<a class="btn btn--block" href="entrar.html?volta=painel.html">';
    var C = {
      verificando: ["", "Verificando o seu acesso…", ""],
      semlogin: ["Entre para abrir o painel", "Entre com a conta da loja para ver pedidos, produtos e clientes.", entrar + "Entrar</a>"],
      semacesso: ["Esta conta não tem acesso ao painel", "O painel é só para a conta da loja. Você está logado com " + esc(extra || "outra conta") + ".",
        '<a class="btn btn--block" href="index.html">Voltar para a loja</a><button class="btn btn--block btn--light" type="button" data-gate-sair>Sair desta conta</button>'],
      expirou: ["Sua sessão acabou", "Por segurança, o painel fecha depois de um tempo sem uso. Entre de novo para continuar. O que você estava fazendo não foi enviado.", entrar + "Entrar de novo</a>"],
      erro: ["Não deu para abrir o painel", "Confira a conexão e tente de novo.", '<button class="btn btn--block" type="button" data-gate-retry>Tentar de novo</button>'],
      saiu: ["", "Você saiu do painel.", ""]
    }[tipo];
    t.textContent = C[0]; t.hidden = !C[0];
    x.innerHTML = C[1];
    b.innerHTML = C[2];
    if (C[0]) t.focus();
  }
  /* Toda chamada ao painel passa aqui: 401 = sessão acabou, 403 = conta sem permissão. O erro segue para quem chamou. */
  function chamar(p) {
    return p.catch(function (e) {
      if (!fechado && e && e.status === 401) gate("expirou");
      else if (!fechado && e && e.status === 403) gate("semacesso", usuario && usuario.email);
      throw e;
    });
  }
  function verificar() {
    gate("verificando");
    API.auth.me().then(function (u) {
      usuario = u;
      if (u.papel !== "admin") { gate("semacesso", u.email); return; }
      abrirPainel();
    }, function (e) {
      if (e && e.status === 401) gate("semlogin");
      else gate("erro");
    });
  }
  function sair(depois) {
    var b = $("[data-logout]"); if (b) b.disabled = true;
    API.auth.logout().then(null, function () { /* mesmo sem resposta, sai da tela */ }).then(function () {
      if (b) b.disabled = false;
      depois();
    });
  }

  function abrirPainel() {
    fechado = false;
    $("[data-gate]").hidden = true;
    $("[data-dash]").hidden = false;
    $("[data-logout]").hidden = false;
    $("[data-demo-note]").hidden = !API.modoDemo;
    var h = location.hash.replace("#", "");
    if (ABAS.indexOf(h) >= 0) aba = h;
    render();
    carregarPedidos();
    if (aba === "produtos") A.produtosUI.mostrar();
    if (aba === "clientes") A.clientesUI.mostrar();
    if (aba === "notificacoes") carregarNotificacoes();
    resumo();
    iniciarPoll();
    $("#dash-title").focus();
  }

  /* ---------- datas ---------- */
  function hoje0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  /* "2026-12-08" (prazo do contrato) vira data local; ISO com hora fica como está */
  function D(s) { s = String(s || ""); return new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T12:00:00" : s); }
  function dia0(s) { var d = D(s); d.setHours(0, 0, 0, 0); return d; }
  function ddmm(s) { var d = D(s); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); }
  function ymd(s) { var d = D(s); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function hora(s) { var d = D(s); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  var SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  function quando(s) {
    var dif = Math.round((dia0(s) - hoje0()) / 86400000);
    if (dif === 0) return "hoje";
    if (dif === 1) return "amanhã";
    if (dif === -1) return "ontem";
    return SEMANA[D(s).getDay()];
  }
  function compraTxt(s) {
    var dif = Math.round((hoje0() - dia0(s)) / 86400000);
    return (dif === 0 ? "Hoje, " : dif === 1 ? "Ontem, " : "") + ddmm(s) + (dif > 1 ? "/" + D(s).getFullYear() : "");
  }

  /* ---------- pedido do contrato → o que a tela usa ---------- */
  function sit(o) {
    if (o.status === "enviado") return "enviado";
    if (ENTREGA.indexOf(o.status) < 0) return "fora";
    return dia0(o.entrega.prazo) < hoje0() ? "atrasado" : "noprazo";
  }
  function local(o) { return o.entrega && o.entrega.tipo === "local"; }
  function totalTxt(o) { return money(o.total) + (o.frete === null ? " + frete" : ""); }
  function freteTxt(o) { return o.frete === null ? "A combinar (correio)" : o.frete === 0 ? "Grátis" : money(o.frete); }
  function itensTxt(o) { return o.itens.map(function (i) { return i.quantidade + "x " + i.nome; }).join(", "); }
  function endereco(o) {
    var e = o.entrega || {};
    return e.rua + ", " + e.numero + (e.complemento ? " " + e.complemento : "") + " · " + e.bairro + ", " + e.cidade + " - " + e.uf + ", CEP " + String(e.cep || "").replace(/^(\d{5})(\d{3})$/, "$1-$2");
  }
  function telTxt(t) {
    var d = A.digits(t);
    if (/^55\d{10,11}$/.test(d)) d = d.slice(2);
    return d.length === 11 ? "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7) : d.length === 10 ? "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6) : t || "";
  }
  /* WhatsApp: só põe o 55 quando o número não vem com ele (FARLO-50) */
  function waNumero(t) {
    var d = A.digits(t);
    return /^55\d{10,11}$/.test(d) ? d : "55" + d;
  }
  function pagTxt(o) {
    var p = o.pagamento || {};
    if (!p.metodo) return "Ainda não escolhido";
    return p.metodo === "pix" ? "Pix" : "Cartão de crédito" + (p.parcelas > 1 ? " em " + p.parcelas + "x" : " à vista");
  }
  function chip(st) { return '<span class="st st--' + esc(st) + '">' + esc(STATUS_TXT[st] || st) + "</span>"; }
  /* Cores do painel (FARLO-71): vermelho = atrasado, âmbar = vence hoje. O selo sempre leva o texto. */
  function venceHoje(o) { return o.sit === "noprazo" && ymd(o.entrega.prazo) === ymd(new Date().toISOString()); }
  function selo(o) { return o.sit === "atrasado" ? '<span class="late">Atrasado</span>' : venceHoje(o) ? '<span class="soon">Vence hoje</span>' : ""; }
  function marcaCard(o, base) { return o.sit === "atrasado" ? " " + base + "--late" : venceHoje(o) ? " " + base + "--hoje" : ""; }
  function primeiroNome(n) { return String(n || "").trim().split(/\s+/)[0] || ""; }

  /* ---------- carregar ---------- */
  /* Busca todas as páginas de uma lista do contrato ({ itens, total, pagina, porPagina }) */
  function todas(fn, f) {
    var acc = [];
    function pg(n) {
      var q = {}; for (var k in f) q[k] = f[k];
      q.pagina = n; q.porPagina = 100;
      return chamar(fn(q)).then(function (r) {
        acc = acc.concat(r.itens || []);
        if (r.total != null && acc.length < r.total && (r.itens || []).length) return pg(n + 1);
        return acc;
      });
    }
    return pg(1);
  }
  function carregarPedidos() {
    if (P.estado !== "ok") { P.estado = "carregando"; if (aba === "inicio" || aba === "historico") render(); }
    return todas(API.admin.pedidos, {}).then(function (l) {
      P.lista = l.map(function (o) { o.sit = sit(o); return o; });
      P.estado = "ok";
      if (aba === "inicio" || aba === "historico") render();
    }, function (e) {
      if (fechado) return;
      P.estado = "erro"; P.erro = msg(e);
      if (aba === "inicio" || aba === "historico") render();
    });
  }

  /* ---------- filtros ---------- */
  function filtroInicial(a) { return { sit: a === "inicio" ? "aberto" : "", st: "", de: "", ate: "", q: "" }; }
  function filtrar(all) {
    var f = F[aba], ent = aba === "inicio";
    var q = sem(f.q.trim()), qd = A.digits(f.q);
    return all.filter(function (o) {
      if (ent && ENTREGA.indexOf(o.status) < 0) return false;
      if (ent) {
        if (f.sit === "aberto" && o.sit === "enviado") return false;
        if (f.sit && f.sit !== "aberto" && o.sit !== f.sit) return false;
      }
      if (f.st && o.status !== f.st) return false;
      var d = ymd(ent ? o.entrega.prazo : o.criadoEm);
      if (f.de && d < f.de) return false;
      if (f.ate && d > f.ate) return false;
      if (!ent && q) {
        var alvo = sem([o.cliente.nome, telTxt(o.cliente.telefone), o.numero, itensTxt(o), endereco(o)].join(" "));
        var tel = A.digits(o.cliente.telefone);
        if (alvo.indexOf(q) < 0 && !(qd.length >= 3 && (tel.indexOf(qd) >= 0 || o.numero.indexOf(qd) >= 0))) return false;
      }
      return true;
    });
  }
  function chips(lista, atual, attr) {
    return lista.map(function (s) {
      return '<button class="chip" type="button" ' + attr + '="' + esc(s.id) + '" aria-pressed="' + (atual === s.id) + '">' + esc(s.nome) + "</button>";
    }).join("");
  }

  /* ---------- telas ---------- */
  var TXT = {
    inicio: ["Entregas", "Pedidos que você precisa entregar, organizados pela data limite de entrega."],
    historico: ["Histórico", "Todos os pedidos, agrupados pelo dia da compra, do mais novo para o mais antigo."],
    produtos: ["Produtos", "Cadastre as peças da loja, ajuste o estoque e escolha o que aparece no site."],
    clientes: ["Clientes", "Quem criou conta na loja. Esses dados são pessoais: use só para atender pedidos e não compartilhe."],
    notificacoes: ["Notificações", "Avisos de pedido pago e de estoque baixo. Esta lista se atualiza sozinha."]
  };
  function render() {
    var ped = aba === "inicio" || aba === "historico";
    $$("[data-tab]").forEach(function (b) {
      var on = b.getAttribute("data-tab") === aba;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    $("[data-orders-wrap]").hidden = !ped;
    $("[data-prod-wrap]").hidden = aba !== "produtos";
    $("[data-cli-wrap]").hidden = aba !== "clientes";
    $("[data-not-wrap]").hidden = aba !== "notificacoes";
    $("[data-order]").hidden = aba !== "inicio";
    $("[data-prod-new]").hidden = aba !== "produtos";
    $("[data-not-all]").hidden = aba !== "notificacoes" || !N.naoLidas;
    $("[data-tab-title]").textContent = TXT[aba][0];
    $("[data-tab-help]").textContent = TXT[aba][1];
    $("[data-tab-sum]").textContent = "";
    if (ped) { $("#painel-lista").setAttribute("aria-labelledby", "tab-" + aba); renderPedidos(); }
  }
  function irPara(a, foco) {
    if (a === aba) { if (foco) $('[data-tab="' + a + '"]').focus(); return; }
    if (a === "historico") F.historico = filtroInicial("historico");
    aba = a;
    $("[data-tab-msg]").textContent = "";
    try { history.replaceState(null, "", a === "inicio" ? location.pathname + location.search : "#" + a); } catch (e) { /* file:// antigo */ }
    render();
    if (a === "produtos") A.produtosUI.mostrar();
    if (a === "clientes") A.clientesUI.mostrar();
    if (a === "notificacoes") carregarNotificacoes();
    if (a === "inicio" || a === "historico") carregarPedidos();
    if (foco) $('[data-tab="' + a + '"]').focus();
  }

  function renderPedidos() {
    var stats = $("[data-stats]"), box = $("[data-orders]"), conta = $("[data-count]");
    var filtros = $("[data-orders-filters]");
    if (P.estado === "erro") {
      stats.innerHTML = ""; conta.textContent = ""; filtros.hidden = true;
      box.innerHTML = '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">Não deu para carregar os pedidos.</p><p class="cstate__p">' + esc(P.erro) + '</p><button class="btn btn--sm" type="button" data-orders-retry>Tentar de novo</button></div>';
      return;
    }
    /* carregando: números, filtros e linhas de resumo já ocupam o lugar final (sem salto de layout) */
    var ok = P.estado === "ok";
    filtros.hidden = false;
    var all = ok ? P.lista : [], ativos = all.filter(function (o) { return ENTREGA.indexOf(o.status) >= 0; });
    var atrasados = ativos.filter(function (o) { return o.sit === "atrasado"; }).length;
    function nTxt(n) { return ok ? n : '<span aria-hidden="true">–</span><span class="sr-only">carregando</span>'; }
    stats.innerHTML = ST_ENTREGAS.map(function (s) {
      var n = ativos.filter(function (o) { return o.status === s; }).length;
      return '<li class="stat stat--' + s + '"><span class="stat__n">' + nTxt(n) + '</span><span class="stat__l">' + STATUS_TXT[s] + "</span></li>";
    }).join("") +
      '<li class="stat' + (atrasados ? " stat--alert" : "") + '"><span class="stat__n">' + nTxt(atrasados) + '</span><span class="stat__l">Atrasados</span></li>' +
      '<li class="stat"><span class="stat__n">' + nTxt(money(ativos.reduce(function (s, o) { return s + o.total; }, 0))) + '</span><span class="stat__l">Vendido</span></li>';

    var f = F[aba], sumEl = $("[data-tab-sum]");
    if (!ok) {
      if (aba === "inicio") sumEl.innerHTML = "&nbsp;";
    } else if (aba === "inicio") {
      var abertos = ativos.filter(function (o) { return o.sit !== "enviado"; });
      var hj = ymd(new Date().toISOString());
      var nAtr = abertos.filter(function (o) { return o.sit === "atrasado"; }).length;
      var nHoje = abertos.filter(function (o) { return o.sit !== "atrasado" && ymd(o.entrega.prazo) === hj; }).length;
      sumEl.innerHTML = (nAtr ? '<span class="late">' + plural(nAtr, "atrasado", "atrasados") + "</span>" : "0 atrasados") +
        " · " + (nHoje ? '<span class="soon">' + nHoje + " para hoje</span>" : "0 para hoje") + " · " + (abertos.length - nAtr - nHoje) + " nos próximos dias";
    }
    var ob = $("[data-order]");
    ob.setAttribute("aria-pressed", ordemInvertida ? "true" : "false");
    $("[data-order-label]").textContent = ordemInvertida ? "Ordem: mais distante primeiro" : "Ordem: mais próximo primeiro";
    $("[data-sit-filter]").closest(".pfilter").hidden = aba !== "inicio";
    $("[data-sit-filter]").innerHTML = chips(SITUACOES, f.sit, "data-sit");
    var sts = aba === "inicio" ? ST_ENTREGAS : ST_HISTORICO;
    $("[data-status-filter]").innerHTML = chips([{ id: "", nome: "Todos" }].concat(sts.map(function (s) { return { id: s, nome: STATUS_TXT[s] }; })), f.st, "data-st");
    $("[data-date-label]").textContent = aba === "inicio" ? "Prazo de entrega" : "Data da compra";
    $("[data-date-de]").value = f.de;
    $("[data-date-ate]").value = f.ate;
    $("[data-search-wrap]").hidden = aba !== "historico";
    var busca = $("[data-search]");
    if (busca.value !== f.q) busca.value = f.q;

    if (!ok) {
      conta.innerHTML = "&nbsp;";
      box.innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando…</p></div>';
      return;
    }
    var l = filtrar(all);
    conta.textContent = plural(l.length, "pedido", "pedidos");
    if (!l.length) {
      box.innerHTML = '<p class="empty">' + (all.length ? "Nenhum pedido com esses filtros." : "Nenhum pedido ainda. Quando alguém comprar na loja, o pedido aparece aqui.") + "</p>";
      return;
    }
    box.innerHTML = aba === "inicio" ? inicio(l) : historico(l);
    if (aba === "inicio") setas();
  }

  function inicio(l) {
    var grupos = {}, ordem = [], dir = ordemInvertida ? -1 : 1;
    l.slice().sort(function (a, b) {
      var pa = a.entrega.prazo, pb = b.entrega.prazo;
      return pa < pb ? -dir : pa > pb ? dir : (a.criadoEm < b.criadoEm ? 1 : -1);
    }).forEach(function (o) { var k = ymd(o.entrega.prazo); if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(o); });
    return ordem.map(function (k, gi) {
      var g = grupos[k], p = g[0].entrega.prazo;
      var late = g.some(function (o) { return o.sit === "atrasado"; });
      return '<section class="dg' + (late ? " dg--late" : "") + '" aria-labelledby="dg-' + gi + '">' +
        '<div class="dg__head"><div>' +
          '<h2 class="dg__date" id="dg-' + gi + '"><span class="sr-only">Prazo de entrega: </span>' + ddmm(p) + "</h2>" +
          '<p class="dg__cap">Entrega até ' + ddmm(p) + " · " + quando(p) + " · " + plural(g.length, "pedido", "pedidos") + (late ? ' <span class="late">Prazo vencido</span>' : "") + "</p>" +
        "</div>" +
        '<div class="dg__nav"><button class="icon-btn dg__arrow" type="button" data-scroll="-1" aria-label="Pedidos anteriores deste prazo">' + seta(-1) + '</button><button class="icon-btn dg__arrow" type="button" data-scroll="1" aria-label="Próximos pedidos deste prazo">' + seta(1) + "</button></div></div>" +
        '<ul class="dg__track" tabindex="0" aria-label="Pedidos com entrega até ' + ddmm(p) + '">' + g.map(function (o) {
          return '<li><button class="dcard' + marcaCard(o, "dcard") + '" type="button" data-open="' + esc(o.id) + '">' +
            '<span class="dcard__top"><span class="dcard__name">' + esc(o.cliente.nome) + "</span>" + selo(o) + "</span>" +
            '<span class="dcard__items">' + esc(itensTxt(o)) + "</span>" +
            '<span class="dcard__foot"><span class="dcard__meta">nº ' + esc(o.numero) + " · " + totalTxt(o) + "</span>" + chip(o.status) + "</span>" +
          "</button></li>";
        }).join("") + "</ul></section>";
    }).join("");
  }
  function seta(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>'; }
  function setas() {
    $$(".dg").forEach(function (g) {
      var t = g.querySelector(".dg__track");
      if (!t) return;
      g.querySelector(".dg__nav").hidden = t.scrollWidth <= t.clientWidth + 2;
      var upd = function () {
        g.querySelector('[data-scroll="-1"]').disabled = t.scrollLeft <= 2;
        g.querySelector('[data-scroll="1"]').disabled = t.scrollLeft + t.clientWidth >= t.scrollWidth - 2;
      };
      upd();
      if (!t.__s) { t.addEventListener("scroll", upd, { passive: true }); t.__s = 1; }
    });
  }
  function historico(l) {
    var grupos = {}, ordem = [];
    l.slice().sort(function (a, b) { return a.criadoEm < b.criadoEm ? 1 : -1; })
      .forEach(function (o) { var k = ymd(o.criadoEm); if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(o); });
    return ordem.map(function (k, gi) {
      var g = grupos[k], d = g[0].criadoEm, rel = quando(d), dia = SEMANA[D(d).getDay()];
      var rot = rel === "hoje" ? "hoje, " + dia : rel === "ontem" ? "ontem, " + dia : dia;
      return '<section class="dg hg" aria-labelledby="hg-' + gi + '">' +
        '<div class="dg__head"><div>' +
          '<h2 class="dg__date" id="hg-' + gi + '"><span class="sr-only">Compras do dia </span>' + ddmm(d) + "</h2>" +
          '<p class="dg__cap">Compras de ' + rot + ", " + ddmm(d) + " · " + plural(g.length, "pedido", "pedidos") + "</p>" +
        "</div></div>" +
        '<ul class="ol">' + g.map(function (o) {
          var ent = ENTREGA.indexOf(o.status) >= 0;
          return '<li><button class="orow' + marcaCard(o, "orow") + '" type="button" data-open="' + esc(o.id) + '">' +
            '<span class="orow__a"><span class="orow__name">' + esc(o.cliente.nome) + "</span>" +
              '<span class="orow__buy">Comprado em ' + ddmm(o.criadoEm) + ", " + hora(o.criadoEm) + "</span>" +
              '<span class="orow__meta">nº ' + esc(o.numero) + " · " + esc(telTxt(o.cliente.telefone)) + "</span></span>" +
            '<span class="orow__items">' + esc(itensTxt(o)) + "</span>" +
            '<span class="orow__pay">' + (ent ? "Entrega até " + ddmm(o.entrega.prazo) + " " + selo(o) : esc(pagTxt(o))) + "</span>" +
            '<span class="orow__total">' + totalTxt(o) + "</span>" +
            '<span class="orow__st">' + chip(o.status) + "</span>" +
          "</button></li>";
        }).join("") + "</ul></section>";
    }).join("");
  }

  /* ---------- modal do pedido ---------- */
  function abrirPedido(id, aviso) {
    var m = $("#order-modal"), body = $("[data-order-body]");
    var ja = !m.hidden;
    $("#order-title").textContent = "Pedido";
    body.innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando…</p></div>';
    if (!ja) A.openModal(m);
    return chamar(API.admin.pedido(id)).then(function (o) {
      o.sit = sit(o); aberto = o;
      trocarPedido(o);
      desenharPedido(o, aviso);
    }, function (e) {
      if (fechado) return;
      body.innerHTML = '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">' + esc(e && e.status === 404 ? "Não encontramos este pedido." : msg(e)) +
        '</p><button class="btn btn--sm" type="button" data-order-retry="' + esc(id) + '">Tentar de novo</button></div>';
    });
  }
  function trocarPedido(o) {
    var achou = false;
    P.lista = P.lista.map(function (x) { if (x.id === o.id) { achou = true; return o; } return x; });
    if (!achou && P.estado === "ok") P.lista.unshift(o);
  }
  function row(k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; }
  function desenharPedido(o, aviso) {
    var m = $("#order-modal");
    $("#order-title").textContent = "Pedido nº " + o.numero;
    var ent = ENTREGA.indexOf(o.status) >= 0;
    var sitTxt = o.sit === "atrasado" ? '<span class="late">Atrasado</span>' : venceHoje(o) ? '<span class="soon">Vence hoje</span>' : o.sit === "enviado" ? "Enviado" : o.sit === "noprazo" ? "No prazo" : chip(o.status);
    var acoes = "";
    if (o.status === "pago") acoes = '<button class="btn btn--block" type="button" data-avancar="separado">Marcar como separado</button>';
    if (o.status === "separado") acoes = local(o)
      ? '<p class="help od__local">Entrega em Goiânia e região: não precisa de código.</p><button class="btn btn--block" type="button" data-avancar="enviado">Marcar como enviado</button>'
      : formRastreio(o, "enviar");
    var podeCancelar = ["aguardando_pagamento", "pago", "separado"].indexOf(o.status) >= 0;
    $("[data-order-body]").innerHTML =
      '<p class="od__msg" role="status" data-od-msg>' + esc(aviso || "") + "</p>" +
      '<dl class="od">' +
        row("Status", chip(o.status)) +
        row("Compra", compraTxt(o.criadoEm) + ", " + hora(o.criadoEm)) +
        (ent ? row("Prazo de entrega", "<strong>até " + ddmm(o.entrega.prazo) + "</strong> (" + quando(o.entrega.prazo) + ")") + row("Situação", sitTxt) : "") +
        row("Comprador", esc(o.cliente.nome)) +
        row("Telefone", esc(telTxt(o.cliente.telefone))) +
        (o.cliente.email ? row("E-mail", esc(o.cliente.email)) : "") +
        row("Entrega", esc(endereco(o)) + "<br><span class=\"muted\">" + (local(o) ? "Entrega local, feita pela loja" : "Correio") + "</span>") +
        row("Itens", o.itens.map(function (i) { return i.quantidade + "x " + esc(i.nome) + " · " + money(i.quantidade * i.precoUnit); }).join("<br>")) +
        row("Frete", esc(freteTxt(o))) +
        row("Total", totalTxt(o)) +
        row("Pagamento", esc(pagTxt(o))) +
        (o.status === "enviado" && !local(o) ? row("Rastreio", envioTxt(o)) : "") +
      "</dl>" +
      (acoes ? '<div class="od__acts">' + acoes + "</div>" : "") +
      '<div class="od__envio" data-envio-form hidden></div>' +
      '<a class="btn btn--block btn--light od__wa" href="https://wa.me/' + waNumero(o.cliente.telefone) + "?text=" + encodeURIComponent("Olá, " + primeiroNome(o.cliente.nome) + "! Aqui é da Aero Ótica, sobre o seu pedido nº " + o.numero + ".") +
        '" target="_blank" rel="noopener">' + A.icons.wa + "Falar com " + esc(primeiroNome(o.cliente.nome)) + ' no WhatsApp<span class="sr-only"> (abre em nova aba)</span></a>' +
      (podeCancelar ? '<button class="link link--quiet od__cancel" type="button" data-cancelar>Cancelar pedido</button>'
        : o.status === "enviado" ? '<p class="help od__nocancel">Pedido enviado não pode ser cancelado por aqui.</p>' : "");
    var r = $("#rastreio-cod", m);
    if (r) ligarRastreio(r);
  }
  function envioTxt(o) {
    if (!o.entrega.rastreio) return 'Sem código <button class="link link--quiet" type="button" data-rastreio-edit>Informar código</button>';
    return '<span class="mono">' + esc(o.entrega.rastreio) + "</span><br>" +
      '<a class="btn btn--sm btn--ghost od__track" href="' + URL_RASTREIO + encodeURIComponent(o.entrega.rastreio) + '" target="_blank" rel="noopener">Rastrear nos Correios<span class="sr-only"> (abre em nova aba)</span></a>' +
      ' <button class="link link--quiet" type="button" data-rastreio-edit>Trocar código</button>';
  }
  function formRastreio(o, modo) {
    var enviar = modo === "enviar";
    return '<div class="od__envio">' +
      '<p class="form-req">Campos com <span class="ast">*</span> são obrigatórios.</p>' +
      '<div class="field"><label for="rastreio-cod">Código de rastreio <span class="ast" aria-hidden="true">*</span></label>' +
        '<input id="rastreio-cod" type="text" required aria-required="true" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="13" placeholder="AA123456789BR" value="' + esc(o.entrega.rastreio || "") + '" aria-describedby="rastreio-h rastreio-e">' +
        '<span class="help" id="rastreio-h">Obrigatório para marcar como enviado. Formato: AA123456789BR.</span>' +
        '<span class="err" id="rastreio-e">Informe o código de rastreio, como AA123456789BR.</span></div>' +
      '<div class="od__envio-b"><button class="btn btn--sm" type="button" data-envio-ok="' + modo + '">' + (enviar ? "Marcar como enviado" : "Salvar código") + "</button>" +
      (enviar ? "" : '<button class="btn btn--sm btn--light" type="button" data-envio-cancel>Voltar</button>') + "</div></div>";
  }
  /* Código dos Correios: 2 letras + 9 números + 2 letras */
  function mascaraRastreio(v) {
    var c = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), out = "";
    for (var i = 0; i < c.length && out.length < 13; i++) {
      var ch = c[i], pos = out.length, letra = /[A-Z]/.test(ch);
      if ((pos < 2 || pos > 10) ? letra : !letra) out += ch;
    }
    return out;
  }
  function ligarRastreio(inp) {
    inp.addEventListener("input", function () { var v = mascaraRastreio(inp.value); if (v !== inp.value) inp.value = v; A.mark(inp, false); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var b = $("[data-envio-ok]"); if (b) b.click(); } });
  }
  function odMsg(t) { var el = $("[data-od-msg]"); if (el) el.textContent = t; }
  function atualizar(dados, btn, ok) {
    var o = aberto; if (!o) return;
    var txt = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "Salvando…"; }
    chamar(API.admin.atualizarPedido(o.id, dados)).then(function (n) {
      n.sit = sit(n); aberto = n; trocarPedido(n);
      if (aba === "inicio" || aba === "historico") renderPedidos();
      desenharPedido(n, ok || "Pedido atualizado.");
      var f = $("[data-order-body] button:not([disabled]), [data-order-body] a[href]");
      $("#order-title").setAttribute("tabindex", "-1");
      (f && f.closest(".od__acts") ? f : $("#order-title")).focus();
    }, function (e) {
      if (fechado) return;
      if (btn) { btn.disabled = false; btn.textContent = txt; }
      if (e && e.status === 409) {
        abrirPedido(o.id, "Este pedido já mudou de status. A tela foi atualizada. Confira e tente de novo.");
        carregarPedidos();
        return;
      }
      if (e && e.campos && e.campos.rastreio) {
        var r = $("#rastreio-cod");
        if (r) { $("#rastreio-e").textContent = e.campos.rastreio; A.mark(r, true); r.focus(); return; }
      }
      odMsg(msg(e));
    });
  }
  function confirmarEnvio(btn) {
    var inp = $("#rastreio-cod"), v = mascaraRastreio(inp.value);
    $("#rastreio-e").textContent = "Informe o código de rastreio, como AA123456789BR.";
    if (!/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(v)) { A.mark(inp, true); inp.focus(); return; }
    if (btn.getAttribute("data-envio-ok") === "enviar") atualizar({ status: "enviado", rastreio: v }, btn);
    else atualizar({ rastreio: v }, btn);
  }

  /* ---------- confirmação (usada também por produtos.js) ---------- */
  var confirmAcao = null;
  function confirmar(o) {
    var m = $("#confirm-modal");
    $("[data-confirm-title]").textContent = o.titulo;
    $("[data-confirm-txt]").textContent = o.texto;
    $("[data-confirm-err]").textContent = "";
    var y = $("[data-confirm-yes]");
    y.textContent = o.sim; y.disabled = false;
    confirmAcao = o;
    A.openModal(m);
    setTimeout(function () { $("[data-confirm-no].btn").focus(); }, 40);
  }
  function fecharConfirm() {
    confirmAcao = null;
    A.closeModal($("#confirm-modal"));
  }
  function simConfirm() {
    if (!confirmAcao) return;
    var y = $("[data-confirm-yes]"), o = confirmAcao, txt = y.textContent;
    y.disabled = true; y.textContent = "Enviando…";
    o.acao().then(function (r) {
      y.textContent = txt;
      if (fechado) return;
      fecharConfirm();
      if (o.depois) o.depois(r);
    }, function (e) {
      y.disabled = false; y.textContent = txt;
      if (fechado) return;
      $("[data-confirm-err]").textContent = (o.erro && o.erro(e)) || msg(e);
    });
  }
  function cancelarPedido() {
    var o = aberto; if (!o) return;
    confirmar({
      titulo: "Cancelar o pedido nº " + o.numero + "?",
      texto: "O pedido sai da fila de entregas. Se já foi pago, o estorno é feito à parte, no Asaas.",
      sim: "Cancelar pedido",
      acao: function () { return chamar(API.admin.atualizarPedido(o.id, { status: "cancelado" })); },
      depois: function (n) {
        n.sit = sit(n); aberto = n; trocarPedido(n);
        if (aba === "inicio" || aba === "historico") renderPedidos();
        desenharPedido(n, "Pedido cancelado.");
        $("#order-title").setAttribute("tabindex", "-1"); $("#order-title").focus();
      },
      erro: function (e) {
        if (e && e.status === 409) { abrirPedido(o.id, "Este pedido já mudou de status. A tela foi atualizada. Confira e tente de novo."); carregarPedidos(); return "Este pedido já mudou de status. A tela foi atualizada."; }
        return null;
      }
    });
  }

  /* ---------- notificações ---------- */
  function resumo() {
    return chamar(API.admin.resumoNotificacoes()).then(function (r) {
      var n = +r.naoLidas || 0, mudou = n > N.naoLidas;
      N.naoLidas = n;
      $("[data-not-tab]").innerHTML = n ? 'Notificações <span class="ncount">' + n + "</span>" : "Notificações";
      $("[data-not-tab-sr]").textContent = n ? "Notificações, " + plural(n, "notificação não lida", "notificações não lidas") : "Notificações";
      document.title = n ? "(" + n + ") " + TITULO : TITULO;
      $("[data-not-all]").hidden = aba !== "notificacoes" || !n;
      /* chegou aviso novo (ex.: Pix pago na loja): atualiza a lista aberta e os pedidos */
      if (mudou) {
        if (aba === "notificacoes") carregarNotificacoes();
        if (P.estado === "ok") carregarPedidos();
      }
    }, function () { /* sem conexão: tenta de novo na próxima consulta */ });
  }
  function iniciarPoll() { pararPoll(); timer = setInterval(function () { if (!fechado) resumo(); }, POLL); }
  function pararPoll() { if (timer) clearInterval(timer); timer = null; }

  function carregarNotificacoes() {
    if (N.estado !== "ok") { N.estado = "carregando"; renderNotificacoes(); }
    return todas(API.admin.notificacoes, N.soNaoLidas ? { naoLidas: true } : {}).then(function (l) {
      N.lista = l; N.estado = "ok"; renderNotificacoes();
    }, function (e) {
      if (fechado) return;
      N.estado = "erro"; N.erro = msg(e); renderNotificacoes();
    });
  }
  function quandoNot(s) { return compraTxt(s) + ", " + hora(s); }
  function renderNotificacoes() {
    $("[data-not-filter]").innerHTML = chips([{ id: "todas", nome: "Todas" }, { id: "nao", nome: "Não lidas" }], N.soNaoLidas ? "nao" : "todas", "data-not-f");
    var box = $("[data-not-list]");
    if (N.estado === "carregando" || N.estado === "inicio") { box.innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando notificações…</p></div>'; return; }
    if (N.estado === "erro") { box.innerHTML = '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">Não deu para carregar as notificações.</p><p class="cstate__p">' + esc(N.erro) + '</p><button class="btn btn--sm" type="button" data-not-retry>Tentar de novo</button></div>'; return; }
    if (!N.lista.length) {
      box.innerHTML = '<div class="cstate"><p class="cstate__t">' + (N.soNaoLidas ? "Tudo lido. Nenhuma notificação nova." : "Nenhuma notificação por enquanto. Quando um pedido for pago, o aviso aparece aqui.") + "</p></div>";
      return;
    }
    box.innerHTML = '<ul class="nlist">' + N.lista.map(function (n) {
      return '<li class="nrow' + (n.lida ? "" : " nrow--new") + '" data-nrow="' + esc(n.id) + '">' +
        '<div class="nrow__a">' +
          '<p class="nrow__t">' + (n.lida ? "" : '<span class="nbadge">Nova</span> ') + esc(n.titulo) + "</p>" +
          '<p class="nrow__x">' + esc(n.texto) + "</p>" +
          '<p class="nrow__d"><time datetime="' + esc(n.criadaEm) + '">' + quandoNot(n.criadaEm) + "</time></p>" +
        "</div>" +
        '<div class="nrow__b">' +
          (n.pedidoId ? '<button class="btn btn--sm" type="button" data-not-open="' + esc(n.id) + '">Abrir pedido<span class="sr-only">: ' + esc(n.titulo) + "</span></button>" : "") +
          (n.lida ? "" : '<button class="btn btn--sm btn--light" type="button" data-not-read="' + esc(n.id) + '">Marcar como lida<span class="sr-only">: ' + esc(n.titulo) + "</span></button>") +
        "</div></li>";
    }).join("") + "</ul>";
  }
  function marcarLida(id, depois) {
    return chamar(API.admin.marcarLida(id)).then(function () {
      N.lista.forEach(function (n) { if (n.id === id) n.lida = true; });
      if (N.soNaoLidas) N.lista = N.lista.filter(function (n) { return !n.lida; });
      renderNotificacoes();
      resumo();
      if (depois) depois();
    }, function (e) { if (!fechado) $("[data-tab-msg]").textContent = msg(e); });
  }
  function marcarTodas(btn) {
    btn.disabled = true;
    chamar(API.admin.marcarTodasLidas()).then(function () {
      btn.disabled = false;
      $("[data-tab-msg]").textContent = "Todas as notificações foram marcadas como lidas.";
      N.lista.forEach(function (n) { n.lida = true; });
      if (N.soNaoLidas) N.lista = [];
      renderNotificacoes();
      resumo().then(function () { $("[data-tab-title]").setAttribute("tabindex", "-1"); $("[data-tab-title]").focus(); });
    }, function (e) { btn.disabled = false; if (!fechado) $("[data-tab-msg]").textContent = msg(e); });
  }

  /* ---------- eventos ---------- */
  A.ready(function () {
    if (!$("[data-gate]")) return;
    verificar();
    document.addEventListener("click", function (e) {
      var t = e.target, b;
      if (t.closest("[data-gate-retry]")) { verificar(); return; }
      if (t.closest("[data-gate-sair]")) { sair(function () { usuario = null; gate("semlogin"); }); return; }
      if (t.closest("[data-logout]")) { sair(function () { gate("saiu"); setTimeout(function () { location.href = "index.html"; }, 900); }); return; }
      if (t.closest("[data-confirm-yes]")) { simConfirm(); return; }
      if (t.closest("[data-confirm-no]")) { fecharConfirm(); return; }
      if (fechado) return;
      if ((b = t.closest("[data-tab]"))) { irPara(b.getAttribute("data-tab"), true); return; }
      if (t.closest("[data-order]")) { ordemInvertida = !ordemInvertida; renderPedidos(); $("[data-order]").focus(); return; }
      if (t.closest("[data-orders-retry]")) { P.estado = "inicio"; carregarPedidos(); return; }
      if ((b = t.closest("[data-sit]"))) { F[aba].sit = b.getAttribute("data-sit"); renderPedidos(); focar("[data-sit]", b); return; }
      if ((b = t.closest("[data-st]"))) { F[aba].st = b.getAttribute("data-st"); renderPedidos(); focar("[data-st]", b); return; }
      if (t.closest("[data-clear-filters]")) { F[aba] = filtroInicial(aba); renderPedidos(); return; }
      if ((b = t.closest("[data-scroll]"))) {
        var tr = b.closest(".dg").querySelector(".dg__track");
        var suave = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
        tr.scrollBy({ left: +b.getAttribute("data-scroll") * tr.clientWidth * 0.85, behavior: suave ? "smooth" : "auto" });
        return;
      }
      if ((b = t.closest("[data-open]"))) { abrirPedido(b.getAttribute("data-open")); return; }
      if ((b = t.closest("[data-order-retry]"))) { abrirPedido(b.getAttribute("data-order-retry")); return; }
      if ((b = t.closest("[data-avancar]"))) { var st = b.getAttribute("data-avancar"); atualizar({ status: st }, b, st === "enviado" ? "Pedido atualizado." : null); return; }
      if (t.closest("[data-rastreio-edit]")) {
        var bx = $("[data-envio-form]"); bx.hidden = false; bx.outerHTML = formRastreio(aberto, "trocar");
        var r = $("#rastreio-cod"); ligarRastreio(r); r.focus(); return;
      }
      if ((b = t.closest("[data-envio-ok]"))) { confirmarEnvio(b); return; }
      if (t.closest("[data-envio-cancel]")) { desenharPedido(aberto); return; }
      if (t.closest("[data-cancelar]")) { cancelarPedido(); return; }
      if ((b = t.closest("[data-not-f]"))) { N.soNaoLidas = b.getAttribute("data-not-f") === "nao"; N.estado = "inicio"; carregarNotificacoes(); focar("[data-not-f]", b); return; }
      if (t.closest("[data-not-retry]")) { carregarNotificacoes(); return; }
      if ((b = t.closest("[data-not-read]"))) { b.disabled = true; marcarLida(b.getAttribute("data-not-read"), function () { var f = $("[data-not-read], [data-not-open]"); if (f) f.focus(); }); return; }
      if ((b = t.closest("[data-not-open]"))) {
        var nid = b.getAttribute("data-not-open");
        var n = N.lista.filter(function (x) { return x.id === nid; })[0];
        if (!n) return;
        abrirPedido(n.pedidoId);
        if (!n.lida) marcarLida(n.id);
        return;
      }
      if ((b = t.closest("[data-not-all]"))) { marcarTodas(b); return; }
    });
    /* confirmação aberta por cima de um painel lateral: Esc e Tab ficam nela (o aero.js pegaria o painel de baixo) */
    document.addEventListener("keydown", function (e) {
      var m = $("#confirm-modal");
      if (m.hidden || (e.key !== "Escape" && e.key !== "Tab")) return;
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); fecharConfirm(); return; }
      var it = Array.prototype.slice.call(m.querySelectorAll("button:not([disabled])"));
      if (!it.length) return;
      var i = it.indexOf(document.activeElement);
      e.preventDefault();
      it[(i + (e.shiftKey ? it.length - 1 : 1) + (i < 0 ? 1 : 0)) % it.length].focus();
    }, true);
    /* chips refeitos no render: devolve o foco ao chip escolhido */
    function focar(sel, b) { var v = b.getAttribute(sel.slice(1, -1)); var n = $(sel.slice(0, -1) + '="' + v + '"]'); if (n) n.focus(); }
    $("[data-date-de]").addEventListener("change", function (e) { F[aba].de = e.target.value; renderPedidos(); });
    $("[data-date-ate]").addEventListener("change", function (e) { F[aba].ate = e.target.value; renderPedidos(); });
    $("[data-search]").addEventListener("input", function (e) { F[aba].q = e.target.value; renderPedidos(); });
    /* abas: setas e Home/End (padrão de tablist) */
    $(".ptabs").addEventListener("keydown", function (e) {
      var tb = e.target.closest("[data-tab]"); if (!tb) return;
      var ix = ABAS.indexOf(tb.getAttribute("data-tab")), nx = -1;
      if (e.key === "ArrowRight") nx = (ix + 1) % ABAS.length;
      else if (e.key === "ArrowLeft") nx = (ix + ABAS.length - 1) % ABAS.length;
      else if (e.key === "Home") nx = 0;
      else if (e.key === "End") nx = ABAS.length - 1;
      if (nx < 0) return;
      e.preventDefault();
      irPara(ABAS[nx], true);
    });
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (aba === "inicio" && !fechado) setas(); }, 150); });
    /* voltou para a aba do navegador: confere os avisos na hora */
    document.addEventListener("visibilitychange", function () { if (!document.hidden && !fechado) resumo(); });
  });

  /* usado por clientes.js e produtos.js */
  A.painel = {
    chamar: chamar,
    todas: todas,
    confirmar: confirmar,
    abrirPedido: function (id) { abrirPedido(id); },
    status: STATUS_TXT,
    telTxt: telTxt,
    waNumero: waNumero,
    dataBR: function (s) { var d = D(s); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); },
    msg: msg
  };
})();
