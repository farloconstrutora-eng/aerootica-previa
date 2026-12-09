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
  /* Entregas (FARLO-88): o dia já está nas colunas do quadro; o filtro só escolhe o que entra nele */
  var SITUACOES = [
    { id: "aberto", nome: "A enviar" },
    { id: "pago", nome: "Pago" },
    { id: "separado", nome: "Separado" },
    { id: "enviado", nome: "Enviados" },
    { id: "", nome: "Todos" }
  ];
  var VISTAS = [{ id: "quadro", nome: "Quadro" }, { id: "lista", nome: "Lista por dia" }];
  var SEM_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  var ST_ENTREGAS = ["pago", "separado", "enviado"];
  var ST_HISTORICO = ["aguardando_pagamento", "pago", "separado", "enviado", "cancelado", "pagamento_recusado", "expirado"];
  var ABAS = ["inicio", "historico", "produtos", "clientes", "notificacoes"];
  var POLL = 30000;
  /* Histórico (FARLO-88): período da compra em chips ("Personalizado" abre De/Até), ordem pelo cabeçalho, 50 por vez */
  var LIM = 50;
  var PERIODOS = [{ id: "", nome: "Tudo" }, { id: "hoje", nome: "Hoje" }, { id: "7", nome: "7 dias" }, { id: "30", nome: "30 dias" }, { id: "mes", nome: "Este mês" }, { id: "custom", nome: "Personalizado" }];
  var ORDENS = { data: "Data", cliente: "Cliente", total: "Total", status: "Status" };
  var ST_ORDEM = { aguardando_pagamento: 0, pago: 1, separado: 2, enviado: 3, pagamento_recusado: 4, expirado: 5, cancelado: 6 };

  var aba = "inicio";
  var vista = lerVista();
  var buscaTimer = null;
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
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function lerVista() { try { return localStorage.getItem("aero-painel-vista") === "lista" ? "lista" : "quadro"; } catch (e) { return "quadro"; } }

  /* ---------- busca (FARLO-88): nome do cliente, nº, telefone, produto e rastreio, sem acento e sem maiúscula ---------- */
  function buscaDe(txt) {
    var t = String(txt || "").trim();
    return { txt: t, q: sem(t), d: A.digits(t) };
  }
  function bate(o, b) {
    if (!b.q) return true;
    var alvo = sem([o.cliente.nome, o.numero, itensTxt(o), o.entrega && o.entrega.rastreio].join(" \u0001 "));
    if (alvo.indexOf(b.q) >= 0) return true;
    return b.d.length >= 3 && b.d.length === b.txt.replace(/[\s().+-]/g, "").length && A.digits(o.cliente.telefone).indexOf(b.d) >= 0;
  }
  /* destaca o trecho achado: compara sem acento, mas devolve o texto original */
  function hl(txt, b) {
    txt = String(txt == null ? "" : txt);
    if (!b || !b.q) return esc(txt);
    var norm = "", mapa = [];
    for (var i = 0; i < txt.length; i++) { var c = sem(txt[i]); for (var j = 0; j < c.length; j++) { norm += c[j]; mapa.push(i); } }
    var ini = norm.indexOf(b.q), fim;
    if (ini >= 0) fim = mapa[ini + b.q.length - 1] + 1;
    else if (b.d.length >= 3) {
      var dig = "", dm = [];
      for (var k = 0; k < txt.length; k++) if (/\d/.test(txt[k])) { dig += txt[k]; dm.push(k); }
      var di = dig.indexOf(b.d);
      if (di < 0) return esc(txt);
      ini = dm[di]; fim = dm[di + b.d.length - 1] + 1;
      return esc(txt.slice(0, ini)) + "<mark>" + esc(txt.slice(ini, fim)) + "</mark>" + esc(txt.slice(fim));
    } else return esc(txt);
    ini = mapa[ini];
    return esc(txt.slice(0, ini)) + "<mark>" + esc(txt.slice(ini, fim)) + "</mark>" + esc(txt.slice(fim));
  }
  /* o que achou a busca e não aparece no card (telefone, rastreio) vira uma linha extra */
  function extraBusca(o, b) {
    if (!b.q) return "";
    var vis = sem([o.cliente.nome, o.numero, itensTxt(o)].join(" "));
    if (vis.indexOf(b.q) >= 0) return "";
    if (o.entrega && o.entrega.rastreio && sem(o.entrega.rastreio).indexOf(b.q) >= 0) return "Rastreio " + hl(o.entrega.rastreio, b);
    if (b.d.length >= 3) return "Tel. " + hl(telTxt(o.cliente.telefone), b);
    return "";
  }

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
  /* Estorno automático ao cancelar pedido pago (contrato v1.5 §7): etiqueta ao lado do status.
     Cores do FARLO-71: grafite = estornado, âmbar = em andamento, vermelho = falhou (a loja faz pelo app do Asaas). */
  var ESTORNO = { estornado: ["ok", "Estornado"], estorno_pendente: ["pend", "Estorno em andamento"], estorno_falhou: ["falhou", "Estorno falhou"] };
  function estorno(o) { return (o && o.pagamento && ESTORNO[o.pagamento.status]) || null; }
  function estTag(o) { var e = estorno(o); return e ? '<span class="est est--' + e[0] + '">' + e[1] + "</span>" : ""; }
  function foiPago(o) { return ENTREGA.indexOf(o.status) >= 0 || (o.pagamento && o.pagamento.status === "confirmado"); }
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
  function filtroInicial(a) { return { sit: a === "inicio" ? "aberto" : "", st: "", per: "", de: "", ate: "", q: "", ord: "data", dir: -1, lim: LIM }; }
  function faixa(f) {
    function dia(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d.toISOString()); }
    var y = dia(0);
    if (f.per === "hoje") return [y, y];
    if (f.per === "7") return [dia(6), y];
    if (f.per === "30") return [dia(29), y];
    if (f.per === "mes") return [y.slice(0, 8) + "01", y];
    if (f.per === "custom") return [f.de, f.ate];
    return ["", ""];
  }
  function passaSit(o, sitF) {
    if (sitF === "aberto") return o.status === "pago" || o.status === "separado";
    return !sitF || o.status === sitF;
  }
  /* semBusca: aplica só os filtros (usado para contar o que a busca acharia em "Todos") */
  function filtrar(all, semSit) {
    var f = F[aba], ent = aba === "inicio", b = buscaDe(f.q);
    return all.filter(function (o) {
      if (ent && ENTREGA.indexOf(o.status) < 0) return false;
      if (ent && !semSit && !passaSit(o, f.sit)) return false;
      if (!ent && f.st && (f.st === "estornados" ? !estorno(o) : o.status !== f.st)) return false;
      if (!ent) {
        var d = ymd(o.criadoEm), fx = faixa(f);
        if (fx[0] && d < fx[0]) return false;
        if (fx[1] && d > fx[1]) return false;
      }
      return bate(o, b);
    });
  }
  function chips(lista, atual, attr, contar) {
    return lista.map(function (s) {
      var n = contar ? contar(s.id) : null;
      return '<button class="chip" type="button" ' + attr + '="' + esc(s.id) + '" aria-pressed="' + (atual === s.id) + '">' + esc(s.nome) +
        (n != null ? ' <span class="chip__n">' + n + "</span>" : "") + "</button>";
    }).join("");
  }

  /* ---------- telas ---------- */
  var TXT = {
    inicio: ["Entregas", "Uma coluna por dia de entrega. Os atrasados ficam na primeira coluna. Toque no pedido para abrir."],
    historico: ["Histórico", "Todos os pedidos, um por linha. Clique no título da coluna para ordenar e na linha para abrir o pedido."],
    produtos: ["Produtos", "Cadastre as peças da loja, ajuste o estoque e escolha o que aparece no site."],
    clientes: ["Clientes", "Quem criou conta na loja. Esses dados são pessoais: use só para atender pedidos e não compartilhe."],
    notificacoes: ["Notificações", "Avisos de pedido pago, de estorno e de estoque baixo. Esta lista se atualiza sozinha."]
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
    var ent = aba === "inicio", busca = $("[data-search]"), b = buscaDe(f.q);
    $("[data-sit-box]").hidden = !ent;
    $("[data-view-box]").hidden = !ent;
    $("[data-st-box]").hidden = ent;
    $("[data-sit-filter]").innerHTML = chips(SITUACOES, f.sit, "data-sit", ok ? function (id) {
      return ativos.filter(function (o) { return passaSit(o, id) && bate(o, b); }).length;
    } : null);
    $("[data-view-filter]").innerHTML = chips(VISTAS, vista, "data-vista");
    $("[data-status-filter]").innerHTML = chips([{ id: "", nome: "Todos" }].concat(ST_HISTORICO.map(function (s) { return { id: s, nome: STATUS_TXT[s] }; })).concat([{ id: "estornados", nome: "Estornados" }]), f.st, "data-st");
    $("[data-per-box]").hidden = ent;
    $("[data-per-filter]").innerHTML = chips(PERIODOS, f.per, "data-per");
    $("[data-dates-box]").hidden = ent || f.per !== "custom";
    $("[data-date-de]").value = f.de;
    $("[data-date-ate]").value = f.ate;
    if (busca.value !== f.q) busca.value = f.q;
    $("[data-search-clear]").hidden = !f.q;

    if (!ok) {
      conta.innerHTML = "&nbsp;";
      box.innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando…</p></div>';
      return;
    }
    var l = filtrar(all);
    conta.textContent = b.q ? plural(l.length, "pedido encontrado", "pedidos encontrados") + " para “" + b.txt + "”" : plural(l.length, "pedido", "pedidos");
    if (!l.length) {
      if (b.q) {
        var fora = ent && f.sit ? filtrar(all, true).length : 0;
        box.innerHTML = '<div class="empty empty--busca" role="status"><p>Nenhum pedido encontrado para “' + esc(b.txt) + "”" +
          (fora ? " em " + esc(SITUACOES.filter(function (s) { return s.id === f.sit; })[0].nome) : "") + ".</p>" +
          '<div class="empty__acts"><button class="btn btn--sm btn--light" type="button" data-search-clear>Limpar busca</button>' +
          (fora ? '<button class="btn btn--sm" type="button" data-sit="">Procurar em Todos (' + fora + ")</button>" : "") + "</div></div>";
        return;
      }
      box.innerHTML = '<p class="empty">' + (all.length ? "Nenhum pedido com esses filtros." : "Nenhum pedido ainda. Quando alguém comprar na loja, o pedido aparece aqui.") + "</p>";
      return;
    }
    /* lista refeita (ex.: consulta de avisos): o foco volta ao mesmo pedido */
    var fo = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute("data-open") : null;
    box.innerHTML = ent ? quadro(l, b) : historico(l, b, f);
    if (fo) { var nf = box.querySelector('[data-open="' + fo + '"]'); if (nf) nf.focus({ preventScroll: true }); }
    if (ent) kbNav();
  }

  /* ---------- Entregas: quadro por dia (FARLO-88) ----------
     Colunas: Atrasados (todos os vencidos) · Hoje · Amanhã · um dia por coluna · Enviados (quando o filtro mostra).
     Dia sem pedido não vira coluna. O dia vem do prazo: não dá para arrastar card entre colunas. */
  function colunas(l) {
    var hj = hoje0(), cols = {}, ordem = [];
    function col(k, t, cls, sort) { if (!cols[k]) { cols[k] = { k: k, t: t, cls: cls, sort: sort, l: [] }; ordem.push(k); } return cols[k]; }
    l.forEach(function (o) {
      if (o.status === "enviado") { col("~env", "Enviados", "env", "9").l.push(o); return; }
      var d = dia0(o.entrega.prazo), dif = Math.round((d - hj) / 86400000), p = ymd(o.entrega.prazo);
      if (dif < 0) col("!late", "Atrasados", "late", "0").l.push(o);
      else if (dif === 0) col(p, "Hoje", "hoje", "1" + p).l.push(o);
      else if (dif === 1) col(p, "Amanhã", "", "1" + p).l.push(o);
      else col(p, SEM_CURTA[D(p).getDay()] + ", " + ddmm(p), "", "1" + p).l.push(o);
    });
    return ordem.map(function (k) { return cols[k]; }).sort(function (a, b) { return a.sort < b.sort ? -1 : 1; }).map(function (c) {
      c.l.sort(function (a, b) {
        var pa = a.entrega.prazo, pb = b.entrega.prazo;
        if (c.cls === "env") return pa < pb ? 1 : pa > pb ? -1 : 0;   /* enviados: o mais recente em cima */
        return pa < pb ? -1 : pa > pb ? 1 : (a.criadoEm < b.criadoEm ? -1 : 1);
      });
      return c;
    });
  }
  function quadro(l, b) {
    var cs = colunas(l);
    var jump = cs.map(function (c, i) {
      return '<button class="kb-go' + (c.cls ? " kb-go--" + c.cls : "") + '" type="button" data-kb-go="' + i + '" aria-label="Ir para ' + esc(c.t) + ", " + plural(c.l.length, "pedido", "pedidos") + '">' +
        esc(c.t) + ' <span class="kb-go__n">' + c.l.length + "</span></button>";
    }).join("");
    return '<div class="kb-wrap kb-wrap--' + vista + '">' +
      '<div class="kb-bar"' + (vista === "lista" ? " hidden" : "") + '>' +
        '<div class="kb-jump" role="group" aria-label="Colunas do quadro">' + jump + "</div>" +
        '<p class="kb-pos" data-kb-pos aria-hidden="true">' + (cs.length > 1 ? "1 de " + cs.length : "") + "</p>" +
        '<div class="kb-arrows"><button class="icon-btn kb-arrow" type="button" data-kb-step="-1" aria-label="Coluna anterior">' + seta(-1) + '</button><button class="icon-btn kb-arrow" type="button" data-kb-step="1" aria-label="Próxima coluna">' + seta(1) + "</button></div>" +
      "</div>" +
      '<div class="kb" data-kb' + (vista === "quadro" ? ' tabindex="0" aria-label="Quadro de entregas, ' + plural(cs.length, "coluna", "colunas") + '. Role para o lado para ver os outros dias."' : "") + ">" +
      cs.map(function (c, i) {
        return '<section class="kb-col' + (c.cls ? " kb-col--" + c.cls : "") + '" data-kb-col="' + i + '" aria-labelledby="kc-' + i + '">' +
          '<header class="kb-col__head"><h3 class="kb-col__t" id="kc-' + i + '">' + esc(c.t) +
            (c.cls === "hoje" ? ' <span class="kb-col__d">' + ddmm(c.l[0].entrega.prazo) + "</span>" : c.t === "Amanhã" ? ' <span class="kb-col__d">' + ddmm(c.l[0].entrega.prazo) + "</span>" : "") + "</h3>" +
            '<span class="kb-col__n">' + plural(c.l.length, "pedido", "pedidos") + "</span></header>" +
          '<ul class="kb-col__list">' + c.l.map(function (o) { return "<li>" + kcard(o, c, b) + "</li>"; }).join("") + "</ul></section>";
      }).join("") + "</div></div>";
  }
  function kcard(o, c, b) {
    var x = extraBusca(o, b);
    var venc = c.cls === "late" ? '<span class="kcard__venc">Venceu ' + ddmm(o.entrega.prazo) + "</span>"
      : c.cls === "env" ? '<span class="kcard__d">Prazo ' + ddmm(o.entrega.prazo) + "</span>" : "";
    return '<button class="kcard' + (c.cls === "late" ? " kcard--late" : c.cls === "hoje" ? " kcard--hoje" : "") + '" type="button" data-open="' + esc(o.id) + '">' +
      '<span class="kcard__top"><span class="kcard__num">nº ' + hl(o.numero, b) + "</span>" + venc + "</span>" +
      '<span class="kcard__name">' + hl(o.cliente.nome, b) + "</span>" +
      '<span class="kcard__items" title="' + esc(itensTxt(o)) + '">' + hl(itensTxt(o), b) + "</span>" +
      (x ? '<span class="kcard__hit">' + x + "</span>" : "") +
      '<span class="kcard__foot"><span class="kcard__total">' + totalTxt(o) + "</span>" + chip(o.status) + "</span>" +
      '<span class="kcard__ent">' + (local(o) ? ICO_LOCAL + "Entrega local" : ICO_CORREIO + "Correios") + "</span>" +
    "</button>";
  }
  var ICO_LOCAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  var ICO_CORREIO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/></svg>';
  function seta(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>'; }
  /* posição no quadro: "2 de 5", coluna atual marcada na barra, setas desligadas nas pontas */
  function kbIdx(kb) {
    var cols = $$("[data-kb-col]", kb), x = kb.getBoundingClientRect().left, best = 0, dmin = Infinity;
    cols.forEach(function (c, i) { var d = Math.abs(c.getBoundingClientRect().left - x); if (d < dmin) { dmin = d; best = i; } });
    return { i: best, n: cols.length, cols: cols };
  }
  function kbNav() {
    var kb = $("[data-kb]"); if (!kb || vista !== "quadro") return;
    var bar = $(".kb-bar");
    var upd = function () {
      var r = kbIdx(kb), fim = kb.scrollLeft + kb.clientWidth >= kb.scrollWidth - 2;
      if (fim && kb.scrollLeft > 2) r.i = r.n - 1;
      var pos = $("[data-kb-pos]"); if (pos) pos.textContent = r.n > 1 ? (r.i + 1) + " de " + r.n : "";
      $$("[data-kb-go]").forEach(function (g, i) { if (i === r.i) g.setAttribute("aria-current", "true"); else g.removeAttribute("aria-current"); });
      bar.querySelector('[data-kb-step="-1"]').disabled = kb.scrollLeft <= 2;
      bar.querySelector('[data-kb-step="1"]').disabled = fim;
    };
    bar.classList.toggle("kb-bar--cabe", kb.scrollWidth <= kb.clientWidth + 2);
    upd();
    kb.addEventListener("scroll", function () { clearTimeout(kb.__t); kb.__t = setTimeout(upd, 60); }, { passive: true });
  }
  function kbIr(i) {
    var kb = $("[data-kb]"); if (!kb) return;
    var c = $$("[data-kb-col]", kb)[i]; if (!c) return;
    var suave = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (vista === "lista") { c.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" }); return; }
    kb.scrollTo({ left: kb.scrollLeft + c.getBoundingClientRect().left - kb.getBoundingClientRect().left, behavior: suave ? "smooth" : "auto" });
  }
  /* ---------- Histórico: lista, uma linha por pedido (FARLO-88) ----------
     Ordena pelo cabeçalho (data, cliente, total, status), mais recente primeiro. Mostra 50 e "Carregar mais".
     No celular cada linha vira um card de 2 linhas. */
  function ordenar(l, f) {
    var k = f.ord, d = f.dir;
    return l.slice().sort(function (a, b) {
      var va, vb;
      if (k === "cliente") { va = sem(a.cliente.nome); vb = sem(b.cliente.nome); }
      else if (k === "total") { va = a.total; vb = b.total; }
      else if (k === "status") { va = ST_ORDEM[a.status]; vb = ST_ORDEM[b.status]; }
      else { va = a.criadoEm; vb = b.criadoEm; }
      if (va === vb) return a.criadoEm < b.criadoEm ? 1 : -1;
      return (va < vb ? -1 : 1) * d;
    });
  }
  function cab(k, f) {
    var on = f.ord === k, sobe = f.dir > 0;
    var dirTxt = k === "data" ? (sobe ? "mais antiga primeiro" : "mais recente primeiro") : k === "cliente" ? (sobe ? "de A a Z" : "de Z a A") : (sobe ? "do menor para o maior" : "do maior para o menor");
    return '<button class="hsort' + (on ? " is-on" : "") + '" type="button" data-ord="' + k + '" aria-pressed="' + on + '">' + ORDENS[k] +
      '<span class="hsort__i" aria-hidden="true">' + (on ? (sobe ? "\u2191" : "\u2193") : "\u2195") + "</span>" +
      '<span class="sr-only">' + (on ? ", ordenado " + dirTxt + ". Clique para inverter" : ", clique para ordenar") + "</span></button>";
  }
  function entregaCurta(o) {
    var t = local(o) ? "Entrega local" : "Correios";
    return ENTREGA.indexOf(o.status) >= 0 && o.status !== "enviado" ? (local(o) ? "Local" : t) + " · até " + ddmm(o.entrega.prazo) : t;
  }
  function historico(l, b, f) {
    var lo = ordenar(l, f), mostra = lo.slice(0, f.lim), resta = lo.length - mostra.length;
    return '<div class="hlist">' +
      '<div class="hhead"><span>' + cab("data", f) + '</span><span class="hhead__k">Nº</span><span>' + cab("cliente", f) + '</span><span class="hhead__k">Itens</span><span class="hhead__r">' + cab("total", f) +
        '</span><span class="hhead__k">Pagamento</span><span>' + cab("status", f) + '</span><span class="hhead__k">Entrega</span></div>' +
      '<ul class="hrows">' + mostra.map(function (o) {
        var x = extraBusca(o, b), pg = o.pagamento && o.pagamento.metodo ? (o.pagamento.metodo === "pix" ? "Pix" : "Cartão") : "Não escolhido";
        return '<li><button class="hrow' + marcaCard(o, "hrow") + '" type="button" data-open="' + esc(o.id) + '">' +
          '<span class="hrow__data">' + ddmm(o.criadoEm) + '<span class="hrow__h">, ' + hora(o.criadoEm) + "</span></span>" +
          '<span class="hrow__num">nº ' + hl(o.numero, b) + "</span>" +
          '<span class="hrow__cli"><span class="hrow__nome">' + hl(o.cliente.nome, b) + "</span>" + (x ? '<span class="hrow__hit">' + x + "</span>" : "") + "</span>" +
          '<span class="hrow__itens" title="' + esc(itensTxt(o)) + '">' + hl(itensTxt(o), b) + "</span>" +
          '<span class="hrow__total">' + totalTxt(o) + "</span>" +
          '<span class="hrow__pag">' + pg + "</span>" +
          '<span class="hrow__st">' + chip(o.status) + estTag(o) + "</span>" +
          '<span class="hrow__ent">' + entregaCurta(o) + "</span>" +
        "</button></li>";
      }).join("") + "</ul>" +
      (resta > 0 ? '<div class="hmore"><p class="hmore__t">Mostrando ' + mostra.length + " de " + lo.length + '</p><button class="btn btn--sm btn--light" type="button" data-mais>Carregar mais ' + Math.min(LIM, resta) + "</button></div>" : "") +
      "</div>";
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
        row("Status", chip(o.status) + estTag(o) +
          (o.pagamento && o.pagamento.status === "estorno_falhou" ? '<p class="od__est">Faça o estorno pelo app do Asaas.</p>' : "")) +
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
    var pago = foiPago(o);
    confirmar({
      titulo: "Cancelar o pedido nº " + o.numero + "?",
      /* contrato v1.5 §7: pedido pago → o servidor pede o estorno ao Asaas no mesmo PATCH */
      texto: pago ? "O valor de " + money(o.total) + " volta automaticamente para o cliente pelo Asaas, e as peças voltam ao estoque."
        : "As peças voltam ao estoque.",
      sim: "Cancelar pedido",
      acao: function () { return chamar(API.admin.atualizarPedido(o.id, { status: "cancelado" })); },
      depois: function (n) {
        n.sit = sit(n); aberto = n; trocarPedido(n);
        if (aba === "inicio" || aba === "historico") renderPedidos();
        var est = n.pagamento && n.pagamento.status;
        desenharPedido(n, est === "estorno_pendente" ? "Pedido cancelado. O estorno foi pedido ao Asaas." : "Pedido cancelado.");
        $("#order-title").setAttribute("tabindex", "-1"); $("#order-title").focus();
        /* o Asaas confirma o estorno em segundos (webhook): confere de novo para trocar a etiqueta e trazer a notificação */
        if (est === "estorno_pendente") conferirEstorno(n.id, 0);
      },
      erro: function (e) {
        if (e && e.status === 409) { abrirPedido(o.id, "Este pedido já mudou de status. A tela foi atualizada. Confira e tente de novo."); carregarPedidos(); return "Este pedido já mudou de status. A tela foi atualizada."; }
        return null;
      }
    });
  }

  /* Estorno em andamento: confere o pedido a cada 6 s (até 5 vezes) e, quando mudar, atualiza lista, modal aberto e avisos */
  function conferirEstorno(id, n) {
    if (n >= 5) return;
    setTimeout(function () {
      if (fechado) return;
      chamar(API.admin.pedido(id)).then(function (o) {
        if (o.pagamento && o.pagamento.status === "estorno_pendente") { conferirEstorno(id, n + 1); return; }
        o.sit = sit(o); trocarPedido(o);
        if (aba === "inicio" || aba === "historico") renderPedidos();
        if (aberto && aberto.id === id && !$("#order-modal").hidden) {
          aberto = o; desenharPedido(o, o.pagamento.status === "estornado" ? "Estorno confirmado pelo Asaas." : "O estorno não foi feito. Faça pelo app do Asaas.");
        }
        resumo();
      }, function () { conferirEstorno(id, n + 1); });
    }, 6000);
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
          '<p class="nrow__t">' + (n.lida ? "" : '<span class="nbadge">Nova</span> ') +
            (n.tipo === "estorno_falhou" ? '<span class="est est--falhou">Estorno falhou</span>' : n.tipo === "pedido_estornado" ? '<span class="est est--ok">Estornado</span>' : "") + esc(n.titulo) + "</p>" +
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
      if (t.closest("[data-orders-retry]")) { P.estado = "inicio"; carregarPedidos(); return; }
      if ((b = t.closest("[data-sit]"))) { F[aba].sit = b.getAttribute("data-sit"); renderPedidos(); focar("[data-sit]", b); return; }
      if ((b = t.closest("[data-vista]"))) {
        vista = b.getAttribute("data-vista");
        try { localStorage.setItem("aero-painel-vista", vista); } catch (er) { /* sem armazenamento: vale só nesta visita */ }
        renderPedidos(); focar("[data-vista]", b); return;
      }
      if (t.closest("[data-search-clear]")) { F[aba].q = ""; renderPedidos(); $("[data-search]").focus(); return; }
      if ((b = t.closest("[data-kb-go]"))) { kbIr(+b.getAttribute("data-kb-go")); return; }
      if ((b = t.closest("[data-kb-step]"))) { var kb = $("[data-kb]"); if (kb) { var r = kbIdx(kb); kbIr(Math.max(0, Math.min(r.n - 1, r.i + +b.getAttribute("data-kb-step")))); } return; }
      if ((b = t.closest("[data-st]"))) { F[aba].st = b.getAttribute("data-st"); F[aba].lim = LIM; renderPedidos(); focar("[data-st]", b); return; }
      if ((b = t.closest("[data-per]"))) {
        F[aba].per = b.getAttribute("data-per"); F[aba].lim = LIM; renderPedidos(); focar("[data-per]", b);
        if (F[aba].per === "custom") $("[data-date-de]").focus();
        return;
      }
      if ((b = t.closest("[data-ord]"))) {
        var k = b.getAttribute("data-ord"), fh = F[aba];
        if (fh.ord === k) fh.dir = -fh.dir; else { fh.ord = k; fh.dir = k === "cliente" ? 1 : -1; }
        renderPedidos(); focar("[data-ord]", b); return;
      }
      if (t.closest("[data-mais]")) {
        var antes = $$(".hrow").length; F[aba].lim += LIM; renderPedidos();
        var nx = $$(".hrow")[antes]; if (nx) nx.focus(); return;
      }
      if (t.closest("[data-clear-filters]")) { F[aba] = filtroInicial(aba); renderPedidos(); return; }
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
    /* busca enquanto digita, com um pequeno atraso; o foco fica no campo */
    $("[data-search]").addEventListener("input", function (e) {
      var v = e.target.value;
      $("[data-search-clear]").hidden = !v;
      clearTimeout(buscaTimer);
      buscaTimer = setTimeout(function () { F[aba].q = v; F[aba].lim = LIM; renderPedidos(); }, 220);
    });
    $("[data-search]").addEventListener("keydown", function (e) { if (e.key === "Escape" && e.target.value) { e.preventDefault(); e.stopPropagation(); F[aba].q = ""; clearTimeout(buscaTimer); renderPedidos(); } });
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
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (aba === "inicio" && !fechado) kbNav(); }, 150); });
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
    estTag: estTag,
    telTxt: telTxt,
    waNumero: waNumero,
    dataBR: function (s) { var d = D(s); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); },
    msg: msg
  };
})();
