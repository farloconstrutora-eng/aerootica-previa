/* Aero Ótica — painel da loja (DEMONSTRAÇÃO).
   Sem login real e sem servidor: os pedidos são de exemplo (nomes, telefones e endereços FICTÍCIOS)
   e o status muda só neste navegador (localStorage). O pedido feito na loja de demonstração entra no topo. */
(function () {
  "use strict";
  var A = window.AERO;
  var KEY_STATUS = "aero800-status";
  var KEY_PEDIDOS = "aero800-pedidos";
  var STATUS = [
    { id: "pago", nome: "Pago" },
    { id: "separado", nome: "Separado" },
    { id: "enviado", nome: "Enviado" },
    { id: "entregue", nome: "Entregue" }
  ];
  var filtro = "";

  function dia(off, h, m) {
    var d = new Date();
    d.setDate(d.getDate() - off);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  }
  function agoMin(m) { return new Date(Date.now() - m * 60000).toISOString(); }
  function item(id, q) {
    var p = A.produto(id);
    return { id: id, nome: p ? p.nome : id, q: q, preco: p ? p.preco : 0 };
  }

  /* PROVISÓRIO [EXEMPLO]: 8 pedidos fictícios para a demonstração */
  var EXEMPLOS = [
    { id: "100248", data: agoMin(35), nome: "Ana Exemplo", telefone: "(62) 90000-0001", nascimento: "12/04/1991", rua: "Rua Fictícia 1", numero: "120", complemento: "", bairro: "Setor Exemplo", cidade: "Goiânia - GO", cep: "74000-001", itens: [item("p05", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100247", data: agoMin(130), nome: "Gabriela Teste", telefone: "(62) 90000-0007", nascimento: "", rua: "Alameda Modelo", numero: "88", complemento: "Casa 2", bairro: "Jardim Demonstração", cidade: "Goiânia - GO", cep: "74000-007", itens: [item("p13", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100246", data: dia(1, 17, 3), nome: "Bruno Teste", telefone: "(62) 90000-0002", nascimento: "03/09/1987", rua: "Avenida Demonstração", numero: "45", complemento: "Apto 302", bairro: "Bairro Modelo", cidade: "Aparecida de Goiânia - GO", cep: "74900-002", itens: [item("p01", 1), item("p16", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 3x", status: "separado" },
    { id: "100245", data: dia(1, 11, 30), nome: "Hugo Fictício", telefone: "(62) 90000-0008", nascimento: "27/01/1995", rua: "Rua Exemplo C", numero: "s/n", complemento: "Quadra 4, Lote 9", bairro: "Setor Teste", cidade: "Goiânia - GO", cep: "74000-008", itens: [item("p17", 2)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "separado" },
    { id: "100244", data: dia(2, 15, 20), nome: "Carla Fictícia", telefone: "(62) 90000-0003", nascimento: "", rua: "Rua Exemplo B", numero: "300", complemento: "", bairro: "Vila Demonstração", cidade: "Goiânia - GO", cep: "74000-003", itens: [item("p12", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "enviado" },
    { id: "100243", data: dia(3, 10, 5), nome: "Fábio Exemplo", telefone: "(61) 90000-0006", nascimento: "19/11/1983", rua: "Rua de Teste", numero: "10", complemento: "", bairro: "Centro", cidade: "Brasília - DF", cep: "70000-006", itens: [item("p19", 1)], frete: "A calcular (correio)", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 2x", status: "enviado" },
    { id: "100242", data: dia(4, 18, 47), nome: "Diego Demonstração", telefone: "(62) 90000-0004", nascimento: "08/06/1990", rua: "Avenida Fictícia", numero: "1500", complemento: "Sala 5", bairro: "Setor Modelo", cidade: "Goiânia - GO", cep: "74000-004", itens: [item("p09", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 6x", status: "entregue" },
    { id: "100241", data: dia(5, 13, 12), nome: "Elisa Modelo", telefone: "(62) 90000-0005", nascimento: "30/03/1999", rua: "Rua Exemplo D", numero: "77", complemento: "", bairro: "Jardim Teste", cidade: "Senador Canedo - GO", cep: "75250-005", itens: [item("p07", 1), item("p03", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "entregue" }
  ];

  function lerJSON(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? def : v; } catch (e) { return def; }
  }
  function statusSalvo() { return lerJSON(KEY_STATUS, {}); }
  function salvarStatus(id, st) {
    var m = statusSalvo(); m[id] = st;
    try { localStorage.setItem(KEY_STATUS, JSON.stringify(m)); } catch (e) { /* sem armazenamento */ }
  }

  function pedidos() {
    var m = statusSalvo();
    var novos = lerJSON(KEY_PEDIDOS, []).map(function (o) { o.novo = true; return o; });
    return novos.concat(EXEMPLOS).map(function (o) {
      var c = {};
      for (var k in o) c[k] = o[k];
      c.status = m[o.id] || o.status || "pago";
      c.total = c.subtotal != null ? c.subtotal : o.itens.reduce(function (s, i) { return s + i.q * i.preco; }, 0);
      return c;
    });
  }
  function nomeStatus(id) { for (var i = 0; i < STATUS.length; i++) if (STATUS[i].id === id) return STATUS[i].nome; return id; }

  function dataTxt(iso) {
    var d = new Date(iso), hoje = new Date(), ontem = new Date();
    ontem.setDate(hoje.getDate() - 1);
    var same = function (a, b) { return a.toDateString() === b.toDateString(); };
    var dd = ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2);
    return same(d, hoje) ? "Hoje, " + dd : same(d, ontem) ? "Ontem, " + dd : dd + "/" + d.getFullYear();
  }
  function hora(iso) { var d = new Date(iso); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function totalTxt(o) { return A.fmt(o.total) + (o.freteCalcular || /calcular/i.test(o.frete || "") ? " + frete" : ""); }
  function itensTxt(o) { return o.itens.map(function (i) { return i.q + "x " + i.nome; }).join(", "); }
  function endereco(o) { return o.rua + ", " + o.numero + (o.complemento ? " " + o.complemento : "") + " · " + o.bairro + ", " + o.cidade + ", CEP " + o.cep; }
  function chip(st) { return '<span class="st st--' + st + '">' + nomeStatus(st) + "</span>"; }

  function waComprador(o) {
    var d = A.digits(o.telefone);
    var txt = "Olá, " + o.nome.split(" ")[0] + "! Aqui é da Aero Ótica, sobre o seu pedido nº " + o.id + ".";
    return "https://wa.me/55" + d + "?text=" + encodeURIComponent(txt);
  }

  function render() {
    var all = pedidos();
    /* Resumo */
    var stats = document.querySelector("[data-stats]");
    stats.innerHTML = STATUS.map(function (s) {
      var n = all.filter(function (o) { return o.status === s.id; }).length;
      return '<li class="stat"><span class="stat__n">' + n + '</span><span class="stat__l">' + s.nome + "</span></li>";
    }).join("") + '<li class="stat"><span class="stat__n">' + A.fmt(all.reduce(function (s, o) { return s + o.total; }, 0)) + '</span><span class="stat__l">Vendido (exemplo)</span></li>';
    /* Filtro */
    var fl = document.querySelector("[data-status-filter]");
    fl.innerHTML = [{ id: "", nome: "Todos" }].concat(STATUS).map(function (s) {
      return '<button class="chip" type="button" data-st-filter="' + s.id + '" aria-pressed="' + (filtro === s.id) + '">' + s.nome + "</button>";
    }).join("");
    /* Lista por data */
    var l = all.filter(function (o) { return !filtro || o.status === filtro; });
    document.querySelector("[data-count]").textContent = l.length + (l.length === 1 ? " pedido" : " pedidos");
    var novos = l.filter(function (o) { return o.novo; });
    var resto = l.filter(function (o) { return !o.novo; }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var html = "";
    if (novos.length) html += grupo("Feito agora na loja de demonstração", novos);
    var grupos = {}, ordem = [];
    resto.forEach(function (o) { var k = dataTxt(o.data); if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(o); });
    ordem.forEach(function (k) { html += grupo(k, grupos[k]); });
    document.querySelector("[data-orders]").innerHTML = html || '<p class="empty">Nenhum pedido com esse status.</p>';
  }

  function grupo(titulo, l) {
    return '<section class="og"><h2 class="og__t">' + A.esc(titulo) + '</h2><ul class="ol">' + l.map(function (o) {
      return '<li><button class="orow' + (o.novo ? " orow--new" : "") + '" type="button" data-open="' + o.id + '">' +
        '<span class="orow__a"><span class="orow__name">' + A.esc(o.nome) + (o.novo ? ' <span class="tag-demo">Novo</span>' : "") + '</span><span class="orow__meta">nº ' + o.id + " · " + hora(o.data) + " · " + A.esc(o.telefone) + "</span></span>" +
        '<span class="orow__items">' + A.esc(itensTxt(o)) + "</span>" +
        '<span class="orow__pay">' + A.esc(o.metodo || o.pagamento) + "</span>" +
        '<span class="orow__total">' + totalTxt(o) + "</span>" +
        '<span class="orow__st">' + chip(o.status) + "</span>" +
      "</button></li>";
    }).join("") + "</ul></section>";
  }

  function abrir(id) {
    var o = pedidos().filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var m = document.getElementById("order-modal");
    m.querySelector("#order-title").textContent = "Pedido nº " + o.id;
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    m.querySelector("[data-order-body]").innerHTML =
      (o.novo ? '<p class="demo-note">Este é o pedido que você acabou de fazer na loja de demonstração.</p>' : '<p class="demo-note">Pedido de exemplo, com dados fictícios.</p>') +
      '<dl class="od">' +
        row("Data", dataTxt(o.data) + ", " + hora(o.data)) +
        row("Comprador", A.esc(o.nome)) +
        row("Telefone", A.esc(o.telefone)) +
        (o.nascimento ? row("Nascimento", A.esc(o.nascimento)) : "") +
        row("Entrega", A.esc(endereco(o))) +
        row("Itens", o.itens.map(function (i) { return i.q + "x " + A.esc(i.nome) + " · " + A.fmt(i.q * i.preco); }).join("<br>")) +
        row("Frete", A.esc(o.frete || "")) +
        row("Total", totalTxt(o)) +
        row("Pagamento", A.esc(o.pagamento)) +
      "</dl>" +
      '<fieldset class="od__status"><legend>Status do pedido</legend><div class="seg" role="group" aria-label="Mudar status">' +
        STATUS.map(function (s) { return '<button type="button" class="seg__b" data-set="' + s.id + '" data-id="' + o.id + '" aria-pressed="' + (o.status === s.id) + '">' + s.nome + "</button>"; }).join("") +
      '</div><p class="help">Na demonstração, o status fica guardado só neste navegador.</p></fieldset>' +
      '<a class="btn btn--block" href="' + waComprador(o) + '" target="_blank" rel="noopener">' + A.icons.wa + "Chamar no WhatsApp</a>";
    A.openModal(m);
  }

  function exportar() {
    var linhas = [["Nome", "Telefone", "Nascimento", "Cidade", "Último pedido", "Data", "Total"]];
    var vistos = {};
    pedidos().forEach(function (o) {
      if (vistos[o.telefone]) return;
      vistos[o.telefone] = 1;
      var d = new Date(o.data);
      linhas.push([o.nome, o.telefone, o.nascimento || "", o.cidade, o.id, ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(), A.fmt(o.total)]);
    });
    var csv = "﻿" + linhas.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n");
    var url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    var a = document.createElement("a");
    a.href = url; a.download = "clientes-exemplo-aero-otica.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function entrar(on) {
    document.querySelector('[data-view="login"]').hidden = on;
    document.querySelector('[data-view="dash"]').hidden = !on;
    document.querySelector("[data-logout]").hidden = !on;
    try { if (on) sessionStorage.setItem("aero800-adm", "1"); else sessionStorage.removeItem("aero800-adm"); } catch (e) { /* ok */ }
    if (on) { render(); var t = document.getElementById("dash-title"); t.setAttribute("tabindex", "-1"); t.focus(); }
  }

  A.ready(function () {
    var logado = false;
    try { logado = sessionStorage.getItem("aero800-adm") === "1"; } catch (e) { /* ok */ }
    entrar(logado);
    document.querySelector("[data-login-form]").addEventListener("submit", function (e) { e.preventDefault(); entrar(true); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-logout]")) { entrar(false); return; }
      if (e.target.closest("[data-export]")) { exportar(); return; }
      if (e.target.closest("[data-reset]")) {
        try { localStorage.removeItem(KEY_PEDIDOS); localStorage.removeItem(KEY_STATUS); } catch (err) { /* ok */ }
        render(); return;
      }
      var f = e.target.closest("[data-st-filter]");
      if (f) { filtro = f.getAttribute("data-st-filter"); render(); return; }
      var op = e.target.closest("[data-open]");
      if (op) { abrir(op.getAttribute("data-open")); return; }
      var s = e.target.closest("[data-set]");
      if (s) {
        var id = s.getAttribute("data-id");
        salvarStatus(id, s.getAttribute("data-set"));
        s.parentNode.querySelectorAll("[data-set]").forEach(function (b) { b.setAttribute("aria-pressed", b === s ? "true" : "false"); });
        render();
      }
    });
  });
})();
