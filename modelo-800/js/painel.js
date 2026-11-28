/* Aero Ótica — painel da loja (DEMONSTRAÇÃO).
   Sem login real e sem servidor: os pedidos são de exemplo (nomes, telefones e endereços FICTÍCIOS)
   e o status muda só neste navegador (localStorage). O pedido feito na loja de demonstração entra com a etiqueta "Novo".
   Abas: Início (agrupado pelo PRAZO DE ENTREGA, mais próximo primeiro) e Histórico (pela DATA DA COMPRA, mais nova primeiro). */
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
  var SITUACOES = [
    { id: "aberto", nome: "A entregar" },
    { id: "atrasado", nome: "Atrasado" },
    { id: "noprazo", nome: "No prazo" },
    { id: "entregue", nome: "Entregue" },
    { id: "", nome: "Todos" }
  ];
  var aba = "inicio";
  var F = {
    inicio: { sit: "aberto", st: "", de: "", ate: "", q: "" },
    historico: { sit: "", st: "", de: "", ate: "", q: "" }
  };

  /* ---------- datas ---------- */
  function hoje0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function semFimDeSemana(d, frente) {
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + (frente ? 1 : -1));
    return d;
  }
  function diaRel(off, h, m) { var d = new Date(); d.setDate(d.getDate() + off); d.setHours(h, m, 0, 0); return d.toISOString(); }
  /* prazo em dias úteis a partir de hoje (negativo = dias úteis para trás) */
  function prazoRel(off) {
    var d = hoje0(), passo = off < 0 ? -1 : 1, n = Math.abs(off);
    if (!n) return semFimDeSemana(d, true).toISOString();
    while (n > 0) { d.setDate(d.getDate() + passo); if (d.getDay() !== 0 && d.getDay() !== 6) n--; }
    return d.toISOString();
  }
  function agoMin(m) { return new Date(Date.now() - m * 60000).toISOString(); }
  function dia0(iso) { var d = new Date(iso); d.setHours(0, 0, 0, 0); return d; }
  function ddmm(iso) { var d = new Date(iso); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); }
  function ymd(iso) { var d = new Date(iso); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function hora(iso) { var d = new Date(iso); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  var SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  function quando(iso) {
    var d = dia0(iso), h = hoje0(), dif = Math.round((d - h) / 86400000);
    if (dif === 0) return "hoje";
    if (dif === 1) return "amanhã";
    if (dif === -1) return "ontem";
    return SEMANA[d.getDay()];
  }
  function compraTxt(iso) {
    var d = dia0(iso), h = hoje0(), dif = Math.round((h - d) / 86400000);
    return (dif === 0 ? "Hoje, " : dif === 1 ? "Ontem, " : "") + ddmm(iso) + (dif > 1 ? "/" + new Date(iso).getFullYear() : "");
  }

  function item(id, q) {
    var p = A.produto(id);
    return { id: id, nome: p ? p.nome : id, q: q, preco: p ? p.preco : 0 };
  }

  /* PROVISÓRIO [EXEMPLO]: 12 pedidos fictícios. Datas relativas a hoje, para a demonstração sempre ter atrasados, em dia e entregues. */
  var EXEMPLOS = [
    { id: "100252", data: agoMin(35), prazo: prazoRel(2), nome: "Ana Exemplo", telefone: "(62) 90000-0001", nascimento: "12/04/1991", rua: "Rua Fictícia 1", numero: "120", complemento: "", bairro: "Setor Exemplo", cidade: "Goiânia - GO", cep: "74000-001", itens: [item("p05", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100251", data: agoMin(130), prazo: prazoRel(2), nome: "Gabriela Teste", telefone: "(62) 90000-0007", nascimento: "", rua: "Alameda Modelo", numero: "88", complemento: "Casa 2", bairro: "Jardim Demonstração", cidade: "Goiânia - GO", cep: "74000-007", itens: [item("p13", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100250", data: diaRel(-1, 19, 12), prazo: prazoRel(2), nome: "Iara Demonstração", telefone: "(62) 90000-0009", nascimento: "05/12/1993", rua: "Rua Exemplo E", numero: "41", complemento: "", bairro: "Setor Fictício", cidade: "Trindade - GO", cep: "75380-009", itens: [item("p02", 1), item("p11", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 4x", status: "separado" },
    { id: "100249", data: diaRel(-1, 18, 2), prazo: prazoRel(2), nome: "João Fictício", telefone: "(62) 90000-0010", nascimento: "", rua: "Avenida Teste", numero: "900", complemento: "Bloco B, Apto 12", bairro: "Parque Modelo", cidade: "Goiânia - GO", cep: "74000-010", itens: [item("p20", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100248", data: diaRel(-1, 17, 3), prazo: prazoRel(1), nome: "Bruno Teste", telefone: "(62) 90000-0002", nascimento: "03/09/1987", rua: "Avenida Demonstração", numero: "45", complemento: "Apto 302", bairro: "Bairro Modelo", cidade: "Aparecida de Goiânia - GO", cep: "74900-002", itens: [item("p01", 1), item("p16", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 3x", status: "separado" },
    { id: "100247", data: diaRel(-2, 11, 30), prazo: prazoRel(0), nome: "Hugo Fictício", telefone: "(62) 90000-0008", nascimento: "27/01/1995", rua: "Rua Exemplo C", numero: "s/n", complemento: "Quadra 4, Lote 9", bairro: "Setor Teste", cidade: "Goiânia - GO", cep: "74000-008", itens: [item("p17", 2)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "enviado" },
    { id: "100246", data: diaRel(-3, 15, 20), prazo: prazoRel(-1), nome: "Carla Fictícia", telefone: "(62) 90000-0003", nascimento: "", rua: "Rua Exemplo B", numero: "300", complemento: "", bairro: "Vila Demonstração", cidade: "Goiânia - GO", cep: "74000-003", itens: [item("p12", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "enviado" },
    { id: "100245", data: diaRel(-4, 10, 5), prazo: prazoRel(3), nome: "Fábio Exemplo", telefone: "(61) 90000-0006", nascimento: "19/11/1983", rua: "Rua de Teste", numero: "10", complemento: "", bairro: "Centro", cidade: "Brasília - DF", cep: "70000-006", itens: [item("p19", 1)], frete: "A calcular (correio)", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 2x", status: "enviado" },
    { id: "100244", data: diaRel(-6, 9, 48), prazo: prazoRel(-2), nome: "Laura Teste", telefone: "(62) 90000-0011", nascimento: "14/02/1989", rua: "Rua Modelo F", numero: "15", complemento: "", bairro: "Jardim Fictício", cidade: "Goiânia - GO", cep: "74000-011", itens: [item("p04", 1), item("p06", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "pago" },
    { id: "100243", data: diaRel(-5, 18, 47), prazo: prazoRel(-3), nome: "Diego Demonstração", telefone: "(62) 90000-0004", nascimento: "08/06/1990", rua: "Avenida Fictícia", numero: "1500", complemento: "Sala 5", bairro: "Setor Modelo", cidade: "Goiânia - GO", cep: "74000-004", itens: [item("p09", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 6x", status: "entregue" },
    { id: "100242", data: diaRel(-6, 13, 12), prazo: prazoRel(-4), nome: "Elisa Modelo", telefone: "(62) 90000-0005", nascimento: "30/03/1999", rua: "Rua Exemplo D", numero: "77", complemento: "", bairro: "Jardim Teste", cidade: "Senador Canedo - GO", cep: "75250-005", itens: [item("p07", 1), item("p03", 1)], frete: "Grátis", metodo: "Pix", pagamento: "Pix", status: "entregue" },
    { id: "100241", data: diaRel(-9, 16, 40), prazo: prazoRel(-7), nome: "Marcos Exemplo", telefone: "(62) 90000-0012", nascimento: "", rua: "Rua Teste G", numero: "230", complemento: "", bairro: "Vila Fictícia", cidade: "Goiânia - GO", cep: "74000-012", itens: [item("p14", 1)], frete: "Grátis", metodo: "Cartão de crédito", pagamento: "Cartão de crédito em 2x", status: "entregue" }
  ];

  function lerJSON(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? def : v; } catch (e) { return def; }
  }
  function statusSalvo() { return lerJSON(KEY_STATUS, {}); }
  function salvarStatus(id, st) {
    var m = statusSalvo(); m[id] = st;
    try { localStorage.setItem(KEY_STATUS, JSON.stringify(m)); } catch (e) { /* sem armazenamento */ }
  }

  function situacao(o) {
    if (o.status === "entregue") return "entregue";
    return dia0(o.prazo) < hoje0() ? "atrasado" : "noprazo";
  }

  function pedidos() {
    var m = statusSalvo();
    var novos = lerJSON(KEY_PEDIDOS, []).map(function (o) {
      o.novo = true;
      if (!o.prazo) o.prazo = prazoRel(2); /* pedido da v2, sem prazo: usa a regra de Goiânia */
      return o;
    });
    return novos.concat(EXEMPLOS).map(function (o) {
      var c = {};
      for (var k in o) c[k] = o[k];
      c.status = m[o.id] || o.status || "pago";
      c.total = c.subtotal != null ? c.subtotal : o.itens.reduce(function (s, i) { return s + i.q * i.preco; }, 0);
      c.sit = situacao(c);
      return c;
    });
  }
  function nomeStatus(id) { for (var i = 0; i < STATUS.length; i++) if (STATUS[i].id === id) return STATUS[i].nome; return id; }
  function totalTxt(o) { return A.fmt(o.total) + (o.freteCalcular || /calcular/i.test(o.frete || "") ? " + frete" : ""); }
  function itensTxt(o) { return o.itens.map(function (i) { return i.q + "x " + i.nome; }).join(", "); }
  function endereco(o) { return o.rua + ", " + o.numero + (o.complemento ? " " + o.complemento : "") + " · " + o.bairro + ", " + o.cidade + ", CEP " + o.cep; }
  function chip(st) { return '<span class="st st--' + st + '">' + nomeStatus(st) + "</span>"; }
  function selo(o) { return o.sit === "atrasado" ? '<span class="late">Atrasado</span>' : ""; }
  function novo(o) { return o.novo ? ' <span class="tag-demo">Novo</span>' : ""; }

  function waComprador(o) {
    var txt = "Olá, " + o.nome.split(" ")[0] + "! Aqui é da Aero Ótica, sobre o seu pedido nº " + o.id + ".";
    return "https://wa.me/55" + A.digits(o.telefone) + "?text=" + encodeURIComponent(txt);
  }

  /* ---------- filtros ---------- */
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function filtrar(all) {
    var f = F[aba];
    var campoData = aba === "inicio" ? "prazo" : "data";
    var q = sem(f.q.trim()), qd = A.digits(f.q);
    return all.filter(function (o) {
      if (f.sit === "aberto" && o.sit === "entregue") return false;
      if (f.sit && f.sit !== "aberto" && o.sit !== f.sit) return false;
      if (f.st && o.status !== f.st) return false;
      var d = ymd(o[campoData]);
      if (f.de && d < f.de) return false;
      if (f.ate && d > f.ate) return false;
      if (aba === "historico" && q) {
        var alvo = sem([o.nome, o.telefone, o.id, itensTxt(o), endereco(o)].join(" "));
        var tel = A.digits(o.telefone);
        if (alvo.indexOf(q) < 0 && !(qd.length >= 3 && (tel.indexOf(qd) >= 0 || o.id.indexOf(qd) >= 0))) return false;
      }
      return true;
    });
  }

  function chips(lista, atual, attr) {
    return lista.map(function (s) {
      return '<button class="chip" type="button" ' + attr + '="' + s.id + '" aria-pressed="' + (atual === s.id) + '">' + s.nome + "</button>";
    }).join("");
  }


  /* ---------- aba Estoque (dados em js/estoque.js) ---------- */
  var FE = { f: "", q: "" };
  var FILTROS_EST = [
    { id: "", nome: "Todos" },
    { id: "com", nome: "Em estoque" },
    { id: "acabando", nome: "Acabando" },
    { id: "esgotado", nome: "Esgotado" }
  ];
  var TIPO = { "venda online": "Venda online", "venda na loja": "Venda na loja", "ajuste": "Ajuste" };
  function soDigitos(v, max) { var d = A.digits(v).slice(0, 3).replace(/^0+(?=\d)/, ""); return max != null && d !== "" ? String(Math.min(+d, max)) : d; }
  function seloEst(n) {
    return n === 0 ? '<span class="stock-tag stock-tag--inline">Esgotado</span>' : n <= A.estoque.ACABANDO ? '<span class="stock-low">Acabando</span>' : "";
  }
  function movTxt(m) {
    return '<li><span>' + compraTxt(m.data) + ", " + hora(m.data) + '</span><span>' + (TIPO[m.tipo] || m.tipo) + (m.ref ? " · pedido nº " + A.esc(m.ref) : "") + '</span><span class="mv__q">' + (m.q > 0 ? "+" : "") + m.q + '</span><span class="mv__s">saldo ' + m.saldo + "</span></li>";
  }
  function linhaEst(p) {
    var n = A.estoque.get(p.id), mv = A.estoque.movs(p.id);
    return '<li class="srow' + (n === 0 ? " srow--out" : n <= A.estoque.ACABANDO ? " srow--low" : "") + '" data-srow="' + p.id + '">' +
      '<span class="srow__img">' + A.img(p, 0, "56px") + "</span>" +
      '<div class="srow__info"><p class="srow__name">' + A.esc(p.nome) + " " + seloEst(n) + '</p><p class="srow__meta">' + A.cat(p) + " · " + A.linha(p) + " · " + A.fmt(p.preco) + "</p></div>" +
      '<div class="srow__qty"><label class="srow__l" for="q-' + p.id + '">Em estoque</label>' +
        '<div class="qty qty--input">' +
          '<button type="button" data-st-step="-1" data-id="' + p.id + '" aria-label="Tirar 1 de ' + A.esc(p.nome) + '"' + (n === 0 ? " disabled" : "") + ">" + A.icons.minus + "</button>" +
          '<input id="q-' + p.id + '" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="' + n + '" data-st-qty="' + p.id + '" aria-describedby="m-' + p.id + '">' +
          '<button type="button" data-st-step="1" data-id="' + p.id + '" aria-label="Pôr mais 1 de ' + A.esc(p.nome) + '"' + (n >= A.estoque.MAX ? " disabled" : "") + ">" + A.icons.plus + "</button>" +
        "</div></div>" +
      '<div class="srow__sale"><label class="srow__l" for="v-' + p.id + '">Venda na loja</label>' +
        '<div class="srow__salebox"><input id="v-' + p.id + '" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="1" data-st-sale-q="' + p.id + '" aria-label="Quantas unidades vendidas na loja" aria-describedby="m-' + p.id + '"' + (n === 0 ? " disabled" : "") + ">" +
        '<button class="btn btn--sm" type="button" data-st-sale="' + p.id + '"' + (n === 0 ? " disabled" : "") + ">Registrar venda na loja física</button></div></div>" +
      '<p class="srow__msg" id="m-' + p.id + '" role="status"></p>' +
      '<details class="srow__mv"><summary>Movimentações (' + mv.length + ")</summary>" +
        (mv.length ? '<ul class="mv">' + mv.slice(0, 10).map(movTxt).join("") + "</ul>" : '<p class="muted small">Nenhuma movimentação ainda.</p>') +
      "</details>" +
    "</li>";
  }
  function renderEstoque() {
    A.estoque.recarregar();
    var ps = A.produtos();
    var conta = { com: 0, acabando: 0, esgotado: 0, unidades: 0 };
    ps.forEach(function (p) { var n = A.estoque.get(p.id); conta.unidades += n; if (n === 0) conta.esgotado++; else { conta.com++; if (n <= A.estoque.ACABANDO) conta.acabando++; } });
    document.querySelector("[data-stock-stats]").innerHTML =
      '<li class="stat"><span class="stat__n">' + ps.length + '</span><span class="stat__l">Produtos</span></li>' +
      '<li class="stat"><span class="stat__n">' + conta.com + '</span><span class="stat__l">Em estoque</span></li>' +
      '<li class="stat stat--late"><span class="stat__n">' + conta.acabando + '</span><span class="stat__l">Acabando (até 2)</span></li>' +
      '<li class="stat stat--late"><span class="stat__n">' + conta.esgotado + '</span><span class="stat__l">Esgotado</span></li>' +
      '<li class="stat"><span class="stat__n">' + conta.unidades + '</span><span class="stat__l">Unidades</span></li>';
    document.querySelector("[data-stock-filter]").innerHTML = FILTROS_EST.map(function (f) {
      return '<button class="chip" type="button" data-st-f="' + f.id + '" aria-pressed="' + (FE.f === f.id) + '">' + f.nome + "</button>";
    }).join("");
    var q = sem(FE.q.trim());
    var l = ps.filter(function (p) {
      var n = A.estoque.get(p.id);
      if (FE.f === "com" && n === 0) return false;
      if (FE.f === "acabando" && !(n > 0 && n <= A.estoque.ACABANDO)) return false;
      if (FE.f === "esgotado" && n !== 0) return false;
      if (q && sem(p.nome + " " + A.cat(p) + " " + A.linha(p)).indexOf(q) < 0) return false;
      return true;
    });
    document.querySelector("[data-stock-count]").textContent = l.length + (l.length === 1 ? " produto" : " produtos");
    document.querySelector("[data-stock-list]").innerHTML = l.length ? l.map(linhaEst).join("") : '<li class="empty">Nenhum produto com esses filtros.</li>';
  }
  /* atualiza uma linha só e devolve o foco ao mesmo controle */
  function atualizaLinha(id, foco, msg) {
    var li = document.querySelector('[data-srow="' + id + '"]');
    var aberto = li && li.querySelector("details").open;
    renderEstoque();
    li = document.querySelector('[data-srow="' + id + '"]');
    if (!li) return;
    if (aberto) li.querySelector("details").open = true;
    if (msg) li.querySelector(".srow__msg").textContent = msg;
    var el = foco && li.querySelector(foco);
    if (el && !el.disabled) el.focus();
    else { var i = li.querySelector("[data-st-qty]"); if (i) i.focus(); }
  }
  function ajustar(id, n, foco) {
    var antes = A.estoque.get(id);
    var novo = A.estoque.set(id, n, "ajuste");
    atualizaLinha(id, foco, novo === antes ? "" : "Estoque ajustado: " + antes + " → " + novo + ".");
  }
  function vendaLoja(id) {
    var li = document.querySelector('[data-srow="' + id + '"]');
    var inp = li.querySelector("[data-st-sale-q]");
    var q = +A.digits(inp.value) || 0, n = A.estoque.get(id);
    var msg = li.querySelector(".srow__msg");
    if (q < 1) { msg.textContent = "Informe quantas unidades foram vendidas (1 ou mais)."; inp.focus(); return; }
    if (q > n) { msg.textContent = "Só há " + n + " em estoque. Ajuste a quantidade."; inp.focus(); return; }
    A.estoque.baixar(id, q, "venda na loja");
    atualizaLinha(id, "[data-st-sale]", "Venda na loja registrada: −" + q + ". Agora: " + A.estoque.get(id) + ".");
  }
  function estoqueEventos() {
    var box = document.querySelector("[data-stock-wrap]");
    box.addEventListener("click", function (e) {
      var f = e.target.closest("[data-st-f]");
      if (f) { FE.f = f.getAttribute("data-st-f"); renderEstoque(); return; }
      var st = e.target.closest("[data-st-step]");
      if (st) { var id = st.getAttribute("data-id"); ajustar(id, A.estoque.get(id) + +st.getAttribute("data-st-step"), '[data-st-step="' + st.getAttribute("data-st-step") + '"]'); return; }
      var sv = e.target.closest("[data-st-sale]");
      if (sv) vendaLoja(sv.getAttribute("data-st-sale"));
    });
    /* máscara: só inteiros de 0 a 999 */
    box.addEventListener("input", function (e) {
      var t = e.target;
      if (t.matches("[data-st-qty]")) { var v = soDigitos(t.value, A.estoque.MAX); if (v !== t.value) t.value = v; }
      if (t.matches("[data-st-sale-q]")) { var w = soDigitos(t.value, A.estoque.MAX); if (w === "0") w = "1"; if (w !== t.value) t.value = w; }
      if (t.matches("[data-stock-search]")) { FE.q = t.value; renderEstoque(); document.querySelector("[data-stock-search]").focus(); }
    });
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      if (e.target.matches("[data-st-qty]")) { e.preventDefault(); e.target.blur(); }
      if (e.target.matches("[data-st-sale-q]")) { e.preventDefault(); vendaLoja(e.target.getAttribute("data-st-sale-q")); }
    });
    box.addEventListener("change", function (e) {
      var t = e.target;
      if (!t.matches("[data-st-qty]")) return;
      var id = t.getAttribute("data-st-qty");
      if (t.value === "") { t.value = A.estoque.get(id); return; }
      ajustar(id, +t.value, null);
    });
  }

  /* ---------- telas ---------- */
  function render() {
    var est = aba === "estoque";
    document.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === aba ? "true" : "false"); });
    document.querySelector("[data-orders-wrap]").hidden = est;
    document.querySelector("[data-stock-wrap]").hidden = !est;
    document.querySelector("[data-stats]").hidden = est;
    if (est) {
      document.querySelector("[data-tab-help]").textContent = "Quantas peças tem de cada produto. Quando chega a zero, a loja mostra \"Esgotado\" e não deixa comprar.";
      renderEstoque();
      return;
    }
    var all = pedidos();
    var stats = document.querySelector("[data-stats]");
    var atrasados = all.filter(function (o) { return o.sit === "atrasado"; }).length;
    stats.innerHTML = STATUS.map(function (s) {
      var n = all.filter(function (o) { return o.status === s.id; }).length;
      return '<li class="stat"><span class="stat__n">' + n + '</span><span class="stat__l">' + s.nome + "</span></li>";
    }).join("") +
      '<li class="stat stat--late"><span class="stat__n">' + atrasados + '</span><span class="stat__l">Atrasados</span></li>' +
      '<li class="stat"><span class="stat__n">' + A.fmt(all.reduce(function (s, o) { return s + o.total; }, 0)) + '</span><span class="stat__l">Vendido (exemplo)</span></li>';

    var f = F[aba];
    document.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === aba ? "true" : "false"); });
    document.getElementById("painel-lista").setAttribute("aria-labelledby", "tab-" + aba);
    document.querySelector("[data-tab-help]").textContent = aba === "inicio"
      ? "Pedidos agrupados pelo prazo de entrega, do mais próximo para o mais distante."
      : "Todos os pedidos, do mais novo para o mais antigo, pela data da compra.";
    document.querySelector("[data-sit-filter]").innerHTML = chips(SITUACOES, f.sit, "data-sit");
    document.querySelector("[data-status-filter]").innerHTML = chips([{ id: "", nome: "Todos" }].concat(STATUS), f.st, "data-st");
    document.querySelector("[data-date-label]").textContent = aba === "inicio" ? "Prazo de entrega" : "Data da compra";
    document.querySelector("[data-date-de]").value = f.de;
    document.querySelector("[data-date-ate]").value = f.ate;
    document.querySelector("[data-search-wrap]").hidden = aba !== "historico";
    var busca = document.querySelector("[data-search]");
    if (busca.value !== f.q) busca.value = f.q;

    var l = filtrar(all);
    document.querySelector("[data-count]").textContent = l.length + (l.length === 1 ? " pedido" : " pedidos");
    var box = document.querySelector("[data-orders]");
    if (!l.length) { box.innerHTML = '<p class="empty">Nenhum pedido com esses filtros.</p>'; return; }
    box.innerHTML = aba === "inicio" ? inicio(l) : historico(l);
    if (aba === "inicio") setas();
  }

  function inicio(l) {
    var grupos = {}, ordem = [];
    l.slice().sort(function (a, b) { return a.prazo < b.prazo ? -1 : a.prazo > b.prazo ? 1 : (a.data < b.data ? 1 : -1); })
      .forEach(function (o) { var k = ymd(o.prazo); if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(o); });
    return ordem.map(function (k, gi) {
      var g = grupos[k], p = g[0].prazo;
      var late = g.some(function (o) { return o.sit === "atrasado"; });
      return '<section class="dg' + (late ? " dg--late" : "") + '" aria-labelledby="dg-' + gi + '">' +
        '<div class="dg__head"><div>' +
          '<h2 class="dg__date" id="dg-' + gi + '"><span class="sr-only">Prazo de entrega: </span>' + ddmm(p) + "</h2>" +
          '<p class="dg__cap">Entrega até ' + ddmm(p) + " · " + quando(p) + " · " + g.length + (g.length === 1 ? " pedido" : " pedidos") + (late ? ' <span class="late">Prazo vencido</span>' : "") + "</p>" +
        "</div>" +
        '<div class="dg__nav"><button class="icon-btn dg__arrow" type="button" data-scroll="-1" aria-label="Pedidos anteriores deste prazo">' + seta(-1) + '</button><button class="icon-btn dg__arrow" type="button" data-scroll="1" aria-label="Próximos pedidos deste prazo">' + seta(1) + "</button></div></div>" +
        '<ul class="dg__track" tabindex="0" aria-label="Pedidos com entrega até ' + ddmm(p) + '">' + g.map(function (o) {
          return '<li><button class="dcard' + (o.sit === "atrasado" ? " dcard--late" : "") + (o.novo ? " dcard--new" : "") + '" type="button" data-open="' + o.id + '">' +
            '<span class="dcard__top"><span class="dcard__name">' + A.esc(o.nome) + "</span>" + selo(o) + novo(o) + "</span>" +
            '<span class="dcard__items">' + A.esc(itensTxt(o)) + "</span>" +
            '<span class="dcard__foot"><span class="dcard__meta">nº ' + o.id + " · " + totalTxt(o) + "</span>" + chip(o.status) + "</span>" +
          "</button></li>";
        }).join("") + "</ul></section>";
    }).join("");
  }
  function seta(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>'; }
  function setas() {
    document.querySelectorAll(".dg").forEach(function (g) {
      var t = g.querySelector(".dg__track");
      var cabe = t.scrollWidth <= t.clientWidth + 2;
      g.querySelector(".dg__nav").hidden = cabe;
      var upd = function () {
        g.querySelector('[data-scroll="-1"]').disabled = t.scrollLeft <= 2;
        g.querySelector('[data-scroll="1"]').disabled = t.scrollLeft + t.clientWidth >= t.scrollWidth - 2;
      };
      upd();
      if (!t.__s) { t.addEventListener("scroll", upd, { passive: true }); t.__s = 1; }
    });
  }

  function historico(l) {
    return '<ul class="ol">' + l.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; }).map(function (o) {
      return '<li><button class="orow' + (o.novo ? " orow--new" : "") + '" type="button" data-open="' + o.id + '">' +
        '<span class="orow__a"><span class="orow__name">' + A.esc(o.nome) + novo(o) + '</span><span class="orow__meta">nº ' + o.id + " · compra " + compraTxt(o.data) + ", " + hora(o.data) + " · " + A.esc(o.telefone) + "</span></span>" +
        '<span class="orow__items">' + A.esc(itensTxt(o)) + "</span>" +
        '<span class="orow__pay">Entrega até ' + ddmm(o.prazo) + " " + selo(o) + "</span>" +
        '<span class="orow__total">' + totalTxt(o) + "</span>" +
        '<span class="orow__st">' + chip(o.status) + "</span>" +
      "</button></li>";
    }).join("") + "</ul>";
  }

  function abrir(id) {
    var o = pedidos().filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var m = document.getElementById("order-modal");
    m.querySelector("#order-title").textContent = "Pedido nº " + o.id;
    var row = function (k, v) { return "<dt>" + k + "</dt><dd>" + v + "</dd>"; };
    var sitTxt = o.sit === "atrasado" ? '<span class="late">Atrasado</span>' : o.sit === "entregue" ? "Entregue" : "No prazo";
    m.querySelector("[data-order-body]").innerHTML =
      (o.novo ? '<p class="demo-note">Este é o pedido que você acabou de fazer na loja de demonstração.</p>' : '<p class="demo-note">Pedido de exemplo, com dados fictícios.</p>') +
      '<dl class="od">' +
        row("Compra", compraTxt(o.data) + ", " + hora(o.data)) +
        row("Prazo de entrega", "<strong>até " + ddmm(o.prazo) + "</strong> (" + quando(o.prazo) + ")") +
        row("Situação", sitTxt) +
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
    var linhas = [["Nome", "Telefone", "Nascimento", "Cidade", "Último pedido", "Data da compra", "Prazo de entrega", "Total"]];
    var vistos = {};
    pedidos().sort(function (a, b) { return a.data < b.data ? 1 : -1; }).forEach(function (o) {
      if (vistos[o.telefone]) return;
      vistos[o.telefone] = 1;
      var d = new Date(o.data);
      linhas.push([o.nome, o.telefone, o.nascimento || "", o.cidade, o.id, ddmm(o.data) + "/" + d.getFullYear(), ddmm(o.prazo) + "/" + new Date(o.prazo).getFullYear(), A.fmt(o.total)]);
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
      if (e.target.closest("[data-stock-reset]")) { A.estoque.restaurar(); render(); return; }
      if (e.target.closest("[data-reset]")) {
        try { localStorage.removeItem(KEY_PEDIDOS); localStorage.removeItem(KEY_STATUS); } catch (err) { /* ok */ }
        render(); return;
      }
      var tb = e.target.closest("[data-tab]");
      if (tb) { aba = tb.getAttribute("data-tab"); render(); tb.focus(); return; }
      var si = e.target.closest("[data-sit]");
      if (si) { F[aba].sit = si.getAttribute("data-sit"); render(); return; }
      var st = e.target.closest("[data-st]");
      if (st) { F[aba].st = st.getAttribute("data-st"); render(); return; }
      if (e.target.closest("[data-clear-filters]")) { F[aba] = { sit: aba === "inicio" ? "aberto" : "", st: "", de: "", ate: "", q: "" }; render(); return; }
      var sc = e.target.closest("[data-scroll]");
      if (sc) { var t = sc.closest(".dg").querySelector(".dg__track"); var suave = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); t.scrollBy({ left: +sc.getAttribute("data-scroll") * t.clientWidth * 0.85, behavior: suave ? "smooth" : "auto" }); return; }
      var op = e.target.closest("[data-open]");
      if (op) { abrir(op.getAttribute("data-open")); return; }
      var s = e.target.closest("[data-set]");
      if (s) {
        salvarStatus(s.getAttribute("data-id"), s.getAttribute("data-set"));
        s.parentNode.querySelectorAll("[data-set]").forEach(function (b) { b.setAttribute("aria-pressed", b === s ? "true" : "false"); });
        render();
      }
    });
    estoqueEventos();
    /* a loja (outra aba) vendeu ou mudou algo: atualiza, se ninguém estiver digitando aqui */
    window.addEventListener("storage", function (e) {
      if (document.querySelector('[data-view="dash"]').hidden) return;
      var a = document.activeElement;
      if (a && a.matches && a.matches("input")) return;
      if (e.key === null || e.key === A.estoque.KEY || e.key === A.estoque.KEY_MOVS || e.key === KEY_PEDIDOS || e.key === KEY_STATUS) { A.estoque.recarregar(); render(); }
    });
    document.querySelector("[data-date-de]").addEventListener("change", function (e) { F[aba].de = e.target.value; render(); });
    document.querySelector("[data-date-ate]").addEventListener("change", function (e) { F[aba].ate = e.target.value; render(); });
    document.querySelector("[data-search]").addEventListener("input", function (e) { F[aba].q = e.target.value; render(); });
    document.addEventListener("keydown", function (e) {
      var tb = e.target.closest && e.target.closest("[data-tab]");
      if (!tb || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      var ord = ["inicio", "historico", "estoque"], ix = ord.indexOf(aba);
      aba = ord[(ix + (e.key === "ArrowRight" ? 1 : 2)) % 3]; render();
      document.querySelector('[data-tab="' + aba + '"]').focus();
    });
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (aba === "inicio" && !document.querySelector('[data-view="dash"]').hidden) setas(); }, 150); });
  });
})();
