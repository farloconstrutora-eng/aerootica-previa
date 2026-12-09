/* Aero Ótica — única porta do front para o servidor. Contrato: docs/contrato-api.md.
 * Com window.AERO_API_BASE definido (ex.: "https://api.dominio.com.br"), fala com o servidor de verdade.
 * Sem ele, roda o MODO DEMO: dados fictícios no localStorage deste navegador, para as telas funcionarem sem back-end
 * (inclusive por file://). Toda função devolve uma Promise. Erro = AeroAPI.Erro { status, codigo, mensagem, campos }.
 * Dinheiro em centavos. PROVISÓRIO [EXEMPLO]: produtos, contas e pedidos do modo demo são fictícios. */
(function () {
  "use strict";

  function Erro(status, codigo, mensagem, campos) {
    this.name = "AeroAPIErro";
    this.status = status; this.codigo = codigo; this.mensagem = mensagem; this.campos = campos || null;
    this.message = mensagem;
  }
  Erro.prototype = Object.create(Error.prototype);

  /* ---------- Servidor de verdade ---------- */
  function http(metodo, rota, corpo) {
    var base = String(window.AERO_API_BASE).replace(/\/$/, "");
    var op = { method: metodo, credentials: "include", headers: { Accept: "application/json" } };
    if (corpo instanceof FormData) op.body = corpo;
    else if (corpo !== undefined) { op.headers["Content-Type"] = "application/json"; op.body = JSON.stringify(corpo); }
    return fetch(base + rota, op).then(function (r) {
      if (r.status === 204) return null;
      return r.json().catch(function () { return null; }).then(function (j) {
        if (r.ok) return j;
        var e = (j && j.erro) || {};
        throw new Erro(r.status, e.codigo || "erro_interno", e.mensagem || "Não deu certo. Tente de novo.", e.campos);
      });
    }, function () {
      throw new Erro(0, "sem_conexao", "Sem conexão com o servidor. Confira a internet e tente de novo.");
    });
  }

  function qs(o) {
    var p = [];
    for (var k in o) if (o[k] !== undefined && o[k] !== null && o[k] !== "") p.push(encodeURIComponent(k) + "=" + encodeURIComponent(o[k]));
    return p.length ? "?" + p.join("&") : "";
  }

  var real = {
    auth: {
      cadastro: function (d) { return http("POST", "/auth/cadastro", d); },
      login: function (email, senha) { return http("POST", "/auth/login", { email: email, senha: senha }); },
      logout: function () { return http("POST", "/auth/logout"); },
      me: function () { return http("GET", "/auth/me"); },
      esqueci: function (email) { return http("POST", "/auth/senha/esqueci", { email: email }); },
      redefinir: function (token, senha) { return http("POST", "/auth/senha/redefinir", { token: token, senha: senha }); },
      confirmarEmail: function (token) { return http("POST", "/auth/email/confirmar", { token: token }); },
      reenviarConfirmacao: function () { return http("POST", "/auth/email/reenviar"); }
    },
    conta: {
      get: function () { return http("GET", "/conta"); },
      salvar: function (d) { return http("PATCH", "/conta", d); },
      pedidos: function (f) { return http("GET", "/conta/pedidos" + qs(f || {})); },
      pedido: function (id) { return http("GET", "/conta/pedidos/" + encodeURIComponent(id)); }
    },
    loja: {
      produtos: function (f) { return http("GET", "/produtos" + qs(f || {})); },
      produto: function (id) { return http("GET", "/produtos/" + encodeURIComponent(id)); },
      frete: function (cep) { return http("GET", "/frete" + qs({ cep: cep })); }
    },
    pedidos: {
      criar: function (d) { return http("POST", "/pedidos", d); },
      pagar: function (id, d) { return http("POST", "/pedidos/" + encodeURIComponent(id) + "/pagamento", d); },
      get: function (id) { return http("GET", "/pedidos/" + encodeURIComponent(id)); }
    },
    admin: {
      pedidos: function (f) { return http("GET", "/admin/pedidos" + qs(f || {})); },
      pedido: function (id) { return http("GET", "/admin/pedidos/" + encodeURIComponent(id)); },
      atualizarPedido: function (id, d) { return http("PATCH", "/admin/pedidos/" + encodeURIComponent(id), d); },
      produtos: function (f) { return http("GET", "/admin/produtos" + qs(f || {})); },
      criarProduto: function (d) { return http("POST", "/admin/produtos", d); },
      salvarProduto: function (id, d) { return http("PATCH", "/admin/produtos/" + encodeURIComponent(id), d); },
      apagarProduto: function (id) { return http("DELETE", "/admin/produtos/" + encodeURIComponent(id)); },
      enviarFoto: function (id, arquivo) { var f = new FormData(); f.append("foto", arquivo); return http("POST", "/admin/produtos/" + encodeURIComponent(id) + "/fotos", f); },
      apagarFoto: function (id, i) { return http("DELETE", "/admin/produtos/" + encodeURIComponent(id) + "/fotos/" + i); },
      ordenarFotos: function (id, ordem) { return http("PUT", "/admin/produtos/" + encodeURIComponent(id) + "/fotos/ordem", { ordem: ordem }); },
      ajustarEstoque: function (id, ajuste, motivo) { return http("POST", "/admin/produtos/" + encodeURIComponent(id) + "/estoque", { ajuste: ajuste, motivo: motivo }); },
      clientes: function (f) { return http("GET", "/admin/clientes" + qs(f || {})); },
      resumoClientes: function () { return http("GET", "/admin/clientes/resumo"); },
      cliente: function (id) { return http("GET", "/admin/clientes/" + encodeURIComponent(id)); },
      salvarCliente: function (id, d) { return http("PATCH", "/admin/clientes/" + encodeURIComponent(id), d); },
      etiquetasClientes: function () { return http("GET", "/admin/clientes/etiquetas"); },
      notificacoes: function (f) { return http("GET", "/admin/notificacoes" + qs(f || {})); },
      resumoNotificacoes: function () { return http("GET", "/admin/notificacoes/resumo"); },
      marcarLida: function (id) { return http("POST", "/admin/notificacoes/" + encodeURIComponent(id) + "/lida"); },
      marcarTodasLidas: function () { return http("POST", "/admin/notificacoes/lidas"); }
    }
  };

  /* ---------- Modo demo (dados fictícios no navegador) ---------- */
  var P = "aero-api-";
  var mem = {};
  function ler(k, def) {
    try { var v = localStorage.getItem(P + k); return v == null ? def : JSON.parse(v); }
    catch (e) { return mem[k] !== undefined ? mem[k] : def; }
  }
  function gravar(k, v) {
    mem[k] = v;
    try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: vale só nesta página */ }
  }
  function copia(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function agora() { return new Date().toISOString(); }
  function idNovo(pre) { return pre + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function digitos(s) { return String(s || "").replace(/\D/g, ""); }
  function falha(status, codigo, mensagem, campos) { return new Erro(status, codigo, mensagem, campos); }
  function resposta(fn) {
    return new Promise(function (ok, nok) {
      setTimeout(function () { try { ok(copia(fn())); } catch (e) { nok(e instanceof Erro ? e : falha(500, "erro_interno", String(e && e.message || e))); } }, 300);
    });
  }
  function pagina(lista, f) {
    var pg = Math.max(1, +(f && f.pagina) || 1), pp = Math.max(1, +(f && f.porPagina) || 20);
    return { itens: lista.slice((pg - 1) * pp, pg * pp), total: lista.length, pagina: pg, porPagina: pp };
  }
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function diasUteis(n) {
    var d = new Date(); d.setHours(12, 0, 0, 0);
    while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n--; }
    return d.toISOString().slice(0, 10);
  }
  function diasAtras(n) { var d = new Date(Date.now() - n * 864e5); return d.toISOString(); }
  function hojeLocal() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* Preço que vale agora (contrato §2): promocional se preenchido, menor que o normal e dentro de promocaoAte (inclusive) */
  function precoVigente(p) {
    var pp = +p.precoPromocional;
    if (pp > 0 && pp < p.preco && (!p.promocaoAte || String(p.promocaoAte).slice(0, 10) >= hojeLocal())) return pp;
    return p.preco;
  }
  /* Campos novos de produto (precoPromocional em centavos, promocaoAte "AAAA-MM-DD"), validados como o servidor deve validar */
  function promoDe(d, preco, c) {
    var out = {};
    if (d.precoPromocional !== undefined) {
      var pp = d.precoPromocional === null || d.precoPromocional === "" ? null : Math.round(+d.precoPromocional);
      if (pp !== null && !(pp > 0 && pp < preco)) c.precoPromocional = "O preço promocional precisa ser maior que zero e menor que o preço normal.";
      out.precoPromocional = pp;
    }
    if (d.promocaoAte !== undefined) {
      var dt = d.promocaoAte ? String(d.promocaoAte).slice(0, 10) : null;
      if (dt && !/^\d{4}-\d{2}-\d{2}$/.test(dt)) c.promocaoAte = "Data inválida.";
      out.promocaoAte = dt;
    }
    return out;
  }
  /* Demo: reduz a foto para 800 px em WebP, como o servidor faz (contrato §7), para caber no localStorage */
  function reduzirFoto(dataUrl) {
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        try {
          var k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          var u = c.toDataURL("image/webp", 0.82);
          ok(/^data:image\/webp/.test(u) ? u : c.toDataURL("image/jpeg", 0.82));
        } catch (e) { ok(dataUrl); }
      };
      img.onerror = function () { ok(dataUrl); };
      img.src = dataUrl;
    });
  }

  function semear() {
    if (ler("versao", 0) === 5) return;
    var base = (window.AERO_PRODUTOS || []);
    /* PROVISÓRIO [EXEMPLO]: estoque inicial da demo (p03, p08 e p14 esgotados; alguns com 1 ou 2) */
    var est = window.AERO_ESTOQUE_INICIAL || { p01: 6, p02: 4, p03: 0, p04: 8, p05: 2, p06: 5, p07: 1, p08: 0, p09: 3, p10: 2,
      p11: 7, p12: 1, p13: 4, p14: 0, p15: 5, p16: 3, p17: 6, p18: 2, p19: 1, p20: 4 };
    var produtos = base.map(function (p) {
      return { id: p.id, nome: p.nome, categoria: p.categoria, linha: p.linha, marca: null, preco: Math.round(p.preco * 100),
        descricao: p.desc || "", fotos: [], precoPromocional: null, promocaoAte: null, estoque: est[p.id] != null ? est[p.id] : 5, ativo: true, criadoEm: diasAtras(30), atualizadoEm: diasAtras(30) };
    });
    var end = { cep: "74000000", rua: "Rua Exemplo", numero: "100", complemento: "", bairro: "Setor Exemplo", cidade: "Goiânia", uf: "GO" };
    var usuarios = [
      { id: "u_admin", nome: "Admin (exemplo)", email: "admin@exemplo.com", senha: "demo1234", telefone: "62900000000", nascimento: null, cpf: null, papel: "admin", emailConfirmado: true, endereco: null, aceiteLgpdEm: diasAtras(30), criadoEm: diasAtras(30) },
      { id: "u_1", nome: "Cliente Exemplo", email: "cliente@exemplo.com", senha: "demo1234", telefone: "62911111111", nascimento: "1990-05-14", cpf: "12345678909", papel: "cliente", emailConfirmado: true, endereco: end, aceitaNovidades: true, etiquetas: ["VIP"], observacoes: "Prefere receber à tarde. [EXEMPLO]", aceiteLgpdEm: diasAtras(20), criadoEm: diasAtras(20) },
      { id: "u_2", nome: "Ana Exemplo", email: "ana@exemplo.com", senha: "demo1234", telefone: "62922222222", nascimento: null, cpf: null, papel: "cliente", emailConfirmado: false, endereco: { cep: "01000000", rua: "Av. Exemplo", numero: "50", complemento: "ap 3", bairro: "Centro", cidade: "São Paulo", uf: "SP" }, aceiteLgpdEm: diasAtras(10), criadoEm: diasAtras(10) }
    ];
    /* prazo: dias corridos a partir de hoje (negativo = prazo já vencido); sem prazo, 2 dias úteis (local) ou 7 (correio) */
    function diaRel(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function ped(num, u, dias, status, itens, tipo, rastreio, prazo) {
      var sub = itens.reduce(function (s, i) { return s + i.quantidade * i.precoUnit; }, 0);
      var pago = ["pago", "separado", "enviado"].indexOf(status) >= 0;
      var hist = [{ status: "aguardando_pagamento", em: diasAtras(dias) }];
      if (pago) hist.push({ status: "pago", em: diasAtras(dias) });
      else if (status !== "aguardando_pagamento") hist.push({ status: status, em: diasAtras(Math.max(0, dias - 1)) });
      if (status === "separado" || status === "enviado") hist.push({ status: "separado", em: diasAtras(Math.max(0, dias - 1)) });
      if (status === "enviado") hist.push({ status: "enviado", em: diasAtras(Math.max(0, dias - 2)) });
      var pgSt = pago ? "confirmado" : status === "pagamento_recusado" ? "recusado" : status === "expirado" ? "expirado" : "pendente";
      return { id: "o_" + num, numero: String(num), criadoEm: diasAtras(dias), status: status,
        cliente: { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, nascimento: u.nascimento },
        entrega: Object.assign({}, u.endereco, { tipo: tipo, prazo: prazo != null ? diaRel(prazo) : diasUteis(tipo === "local" ? 2 : 7), rastreio: rastreio || null }),
        itens: itens, subtotal: sub, frete: tipo === "local" ? 0 : null, total: sub,
        pagamento: { metodo: num % 2 ? "pix" : "cartao", parcelas: num % 2 ? 1 : 3, status: pgSt, pagoEm: pago ? diasAtras(dias) : null },
        historico: hist };
    }
    function it(id, q) { var p = produtos.filter(function (x) { return x.id === id; })[0]; return { produtoId: id, nome: p ? p.nome : id, quantidade: q, precoUnit: p ? p.preco : 0 }; }
    /* PROVISÓRIO [EXEMPLO] (FARLO-71): pedidos que mostram todos os estados e cores do painel:
       2 atrasados, 1 que vence hoje, pagos, separados e enviados, 1 pagamento recusado e 1 Pix expirado */
    var pedidos = produtos.length ? [
      ped(100112, usuarios[1], 0, "pago", [it("p01", 1)], "local", null, 2),
      ped(100111, usuarios[2], 0, "pago", [it("p06", 1)], "correio", null, 6),
      ped(100110, usuarios[1], 1, "pago", [it("p04", 1)], "local", null, 0),
      ped(100109, usuarios[2], 2, "separado", [it("p13", 1)], "correio", null, 4),
      ped(100108, usuarios[1], 4, "pago", [it("p15", 1), it("p16", 1)], "local", null, -2),
      ped(100107, usuarios[2], 8, "separado", [it("p05", 1), it("p09", 1)], "correio", null, -1),
      ped(100106, usuarios[2], 1, "pagamento_recusado", [it("p17", 1)], "correio"),
      ped(100105, usuarios[1], 2, "expirado", [it("p20", 1)], "local"),
      ped(100104, usuarios[1], 5, "enviado", [it("p11", 1)], "local", null, -3),
      ped(100103, usuarios[2], 9, "enviado", [it("p02", 2)], "correio", "AA123456789BR", -2),
      jaPago(ped(100102, usuarios[1], 6, "cancelado", [it("p10", 1)], "local"), "estornado"),
      jaPago(ped(100101, usuarios[2], 7, "cancelado", [it("p18", 1)], "correio"), "estorno_falhou")
    ] : [];
    /* PROVISÓRIO [EXEMPLO] (FARLO-108): um pedido cancelado já estornado e outro com estorno que falhou, para ver as etiquetas */
    function jaPago(o, est) {
      o.pagamento.pagoEm = diasAtras(+o.numero === 100102 ? 6 : 7);
      o.pagamento.status = est;
      if (est === "estornado") o.pagamento.estornadoEm = diasAtras(5);
      o.historico.splice(1, 0, { status: "pago", em: o.pagamento.pagoEm });
      return o;
    }
    var notificacoes = pedidos.filter(function (o) { return o.status === "pago"; }).map(function (o) {
      var n = notif(o); if (o.numero === "100108") n.lida = true; return n;   /* uma já lida, para ver as duas formas */
    });
    pedidos.forEach(function (o) {
      if (o.pagamento.status === "estornado") { var n = notifEstorno(o, "pedido_estornado"); n.lida = true; n.criadaEm = o.pagamento.estornadoEm; notificacoes.push(n); }
      if (o.pagamento.status === "estorno_falhou") notificacoes.unshift(notifEstorno(o, "estorno_falhou"));
    });
    gravar("produtos", produtos); gravar("usuarios", usuarios); gravar("pedidos", pedidos);
    gravar("notificacoes", notificacoes); gravar("sessao", null); gravar("versao", 5);
  }
  function fmt(c) { return "R$ " + (c / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function notif(o) {
    return { id: idNovo("n_"), tipo: "pedido_pago", titulo: "Pedido nº " + o.numero + " pago",
      texto: o.cliente.nome + " · " + fmt(o.total) + (o.frete === null ? " + frete" : "") + " · " + (o.pagamento.metodo === "pix" ? "Pix" : "Cartão"),
      pedidoId: o.id, criadaEm: agora(), lida: false };
  }
  function metodoTxt(o) { return o.pagamento.metodo === "pix" ? "Pix" : "Cartão"; }
  /* contrato §7: estorno confirmado (pedido_estornado) ou recusado pelo Asaas (estorno_falhou) */
  function notifEstorno(o, tipo) {
    var quem = o.cliente.nome + " · " + fmt(o.total) + " · " + metodoTxt(o);
    return tipo === "pedido_estornado"
      ? { id: idNovo("n_"), tipo: tipo, titulo: "Pedido nº " + o.numero + " estornado", texto: quem, pedidoId: o.id, criadaEm: agora(), lida: false }
      : { id: idNovo("n_"), tipo: tipo, titulo: "Estorno do pedido nº " + o.numero + " não foi feito", texto: quem + ". Faça o estorno pelo app do Asaas.", pedidoId: o.id, criadaEm: agora(), lida: false };
  }
  function publico(u) { if (!u) return u; var c = copia(u); delete c.senha; return c; }
  function sessao() {
    var id = ler("sessao", null); if (!id) return null;
    return ler("usuarios", []).filter(function (u) { return u.id === id; })[0] || null;
  }
  function exigeLogin() { var u = sessao(); if (!u) throw falha(401, "nao_autenticado", "Entre na sua conta para continuar."); return u; }
  function exigeAdmin() { var u = exigeLogin(); if (u.papel !== "admin") throw falha(403, "sem_permissao", "Esta conta não tem acesso ao painel."); return u; }
  function salvarLista(k, lista, obj) {
    for (var i = 0; i < lista.length; i++) if (lista[i].id === obj.id) { lista[i] = obj; gravar(k, lista); return obj; }
    lista.unshift(obj); gravar(k, lista); return obj;
  }
  function acha(k, id, msg) {
    var o = ler(k, []).filter(function (x) { return x.id === id; })[0];
    if (!o) throw falha(404, "nao_encontrado", msg || "Não encontrado.");
    return o;
  }
  function regiaoLocal(cep) {
    /* PROVISÓRIO [EXEMPLO]: "Goiânia e região" = CEP 74000-000 a 76799-999 (GO). A região real vem da cliente. */
    var n = +digitos(cep).slice(0, 5); return n >= 74000 && n <= 76799;
  }
  function fretePara(cep) {
    var d = digitos(cep);
    if (d.length !== 8) throw falha(422, "validacao", "CEP inválido.", { cep: "Informe os 8 números do CEP." });
    var local = regiaoLocal(d);
    return { tipo: local ? "local" : "correio", valor: local ? 0 : null, prazoDias: local ? 2 : 7, cidade: local ? "Goiânia" : null, uf: local ? "GO" : null };
  }
  function validarCadastro(d) {
    var c = {};
    if (!d.nome || String(d.nome).trim().length < 3) c.nome = "Informe seu nome.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || "")) c.email = "E-mail inválido.";
    if (!d.senha || String(d.senha).length < 8) c.senha = "Use pelo menos 8 caracteres.";
    var t = digitos(d.telefone); if (t.length < 10 || t.length > 11) c.telefone = "Telefone com DDD.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.nascimento || "")) c.nascimento = "Informe sua data de nascimento.";
    if (!d.aceiteLgpd) c.aceiteLgpd = "É preciso aceitar a política de privacidade.";
    if (Object.keys(c).length) throw falha(422, "validacao", "Confira os campos marcados.", c);
  }
  var ORDEM = ["pago", "separado", "enviado"];
  function devolveEstoque(o) {
    var ps = ler("produtos", []);
    o.itens.forEach(function (i) { ps.forEach(function (p) { if (p.id === i.produtoId) p.estoque += i.quantidade; }); });
    gravar("produtos", ps);
  }
  function confirmarPagamento(id) {
    var lista = ler("pedidos", []);
    var o = lista.filter(function (x) { return x.id === id; })[0];
    if (!o || o.status !== "aguardando_pagamento") return;
    o.status = "pago"; o.pagamento.status = "confirmado"; o.pagamento.pagoEm = agora();
    o.historico.push({ status: "pago", em: agora() });
    salvarLista("pedidos", lista, o);
    var ns = ler("notificacoes", []); ns.unshift(notif(o)); gravar("notificacoes", ns);
  }
  function pixPendentes() {
    /* Confirma Pix fictícios cujo prazo de 8 s passou (vale mesmo se a página recarregou). */
    var pend = ler("pix", {}), mudou = false, id;
    for (id in pend) if (Date.now() >= pend[id]) { confirmarPagamento(id); delete pend[id]; mudou = true; }
    if (mudou) gravar("pix", pend);
    /* Cartão: o resultado escolhido na asaas-demo.html chega uns segundos depois, como o webhook do Asaas (contrato §6) */
    var cc = ler("cartao", {}); mudou = false;
    for (id in cc) if (Date.now() >= cc[id].em) {
      if (cc[id].r === "aprovado") confirmarPagamento(id);
      else recusarCartao(id);
      delete cc[id]; mudou = true;
    }
    if (mudou) gravar("cartao", cc);
    /* Estorno: confirma uns 5 s depois do cancelamento (webhook PAYMENT_REFUNDED, contrato §7) */
    var es = ler("estornos", {}); mudou = false;
    for (id in es) if (Date.now() >= es[id]) { concluirEstorno(id); delete es[id]; mudou = true; }
    if (mudou) gravar("estornos", es);
  }
  /* Cartão recusado na página do Asaas: o pedido continua aguardando pagamento, para dar para tentar de novo no mesmo pedido */
  function recusarCartao(id) {
    var lista = ler("pedidos", []), o = lista.filter(function (x) { return x.id === id; })[0];
    if (!o || o.status !== "aguardando_pagamento") return;
    o.pagamento.status = "recusado"; salvarLista("pedidos", lista, o);
  }
  function concluirEstorno(id) {
    var lista = ler("pedidos", []), o = lista.filter(function (x) { return x.id === id; })[0];
    if (!o || o.pagamento.status !== "estorno_pendente") return;
    o.pagamento.status = "estornado"; o.pagamento.estornadoEm = agora();
    salvarLista("pedidos", lista, o);
    var ns = ler("notificacoes", []); ns.unshift(notifEstorno(o, "pedido_estornado")); gravar("notificacoes", ns);
  }

  function linhasClientes() {
    var ps = ler("pedidos", []).filter(function (o) { return ["pago", "separado", "enviado"].indexOf(o.status) >= 0; });
    return ler("usuarios", []).filter(function (u) { return u.papel === "cliente"; }).map(function (u) {
      var meus = ps.filter(function (o) { return o.cliente.id === u.id; });
      return { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, cidade: u.endereco ? u.endereco.cidade : null,
        regiao: u.endereco ? (regiaoLocal(u.endereco.cep) ? "local" : "fora") : null,
        pedidos: meus.length, totalGasto: meus.reduce(function (s, o) { return s + o.total; }, 0),
        ultimoPedidoEm: meus.length ? meus[0].criadoEm : null, etiquetas: u.etiquetas || [], aceitaNovidades: !!u.aceitaNovidades, criadoEm: u.criadoEm };
    });
  }
  function fichaCliente(id) {
    var c = publico(acha("usuarios", id, "Cliente não encontrado."));
    delete c.cpf; c.observacoes = c.observacoes || ""; c.etiquetas = c.etiquetas || []; c.aceitaNovidades = !!c.aceitaNovidades;
    return { cliente: c, pedidos: ler("pedidos", []).filter(function (o) { return o.cliente.id === id; }) };
  }

  var demo = {
    auth: {
      cadastro: function (d) { return resposta(function () {
        d = d || {}; validarCadastro(d);
        var us = ler("usuarios", []);
        var email = String(d.email).trim().toLowerCase();
        if (us.some(function (u) { return u.email === email; })) throw falha(422, "email_em_uso", "Este e-mail já tem conta.", { email: "Já existe uma conta com este e-mail." });
        var u = { id: idNovo("u_"), nome: String(d.nome).trim(), email: email, senha: d.senha, telefone: digitos(d.telefone), nascimento: d.nascimento || null,
          cpf: d.cpf ? digitos(d.cpf) : null, papel: "cliente", emailConfirmado: false, endereco: null, aceitaNovidades: !!d.aceitaNovidades, observacoes: "", etiquetas: [], aceiteLgpdEm: agora(), criadoEm: agora() };
        us.push(u); gravar("usuarios", us); gravar("sessao", u.id);
        return publico(u);
      }); },
      login: function (email, senha) { return resposta(function () {
        var e = String(email || "").trim().toLowerCase();
        var u = ler("usuarios", []).filter(function (x) { return x.email === e && x.senha === senha; })[0];
        if (!u) throw falha(401, "credenciais_invalidas", "E-mail ou senha incorretos.");
        gravar("sessao", u.id); return publico(u);
      }); },
      logout: function () { return resposta(function () { gravar("sessao", null); return null; }); },
      me: function () { return resposta(function () { return publico(exigeLogin()); }); },
      esqueci: function () { return resposta(function () { return null; }); },
      redefinir: function (token, senha) { return resposta(function () {
        if (!token) throw falha(400, "token_invalido", "Este link expirou. Peça um novo.");
        if (!senha || senha.length < 8) throw falha(422, "validacao", "Use pelo menos 8 caracteres.", { senha: "Use pelo menos 8 caracteres." });
        return null;
      }); },
      /* Demo (contrato §3.1): o token "demo" confirma a conta logada; qualquer outro é link expirado ou já usado */
      confirmarEmail: function (token) { return resposta(function () {
        if (token !== "demo") throw falha(400, "token_invalido", "Este link expirou ou já foi usado.");
        var u = sessao();
        if (!u) return { emailConfirmado: true };
        u.emailConfirmado = true; salvarLista("usuarios", ler("usuarios", []), u);
        return publico(u);
      }); },
      reenviarConfirmacao: function () { return resposta(function () {
        var u = exigeLogin(), ult = ler("reenvio", {});
        if (ult[u.id] && Date.now() - ult[u.id] < 60000) throw falha(429, "muitas_tentativas", "Espere um minuto para pedir de novo.");
        ult[u.id] = Date.now(); gravar("reenvio", ult); return null;
      }); }
    },
    conta: {
      get: function () { return resposta(function () { return publico(exigeLogin()); }); },
      salvar: function (d) { return resposta(function () {
        var u = exigeLogin(); d = d || {};
        ["nome", "telefone", "nascimento", "cpf", "endereco"].forEach(function (k) {
          if (d[k] !== undefined) u[k] = (k === "telefone" || k === "cpf") && d[k] ? digitos(d[k]) : d[k];
        });
        salvarLista("usuarios", ler("usuarios", []), u); return publico(u);
      }); },
      pedidos: function (f) { return resposta(function () {
        var u = exigeLogin(); pixPendentes();
        return pagina(ler("pedidos", []).filter(function (o) { return o.cliente.id === u.id; }), f);
      }); },
      pedido: function (id) { return resposta(function () {
        var u = exigeLogin(); pixPendentes();
        var o = acha("pedidos", id, "Pedido não encontrado.");
        if (o.cliente.id !== u.id) throw falha(404, "nao_encontrado", "Pedido não encontrado.");
        return o;
      }); }
    },
    loja: {
      produtos: function (f) { return resposta(function () {
        f = f || {};
        return { itens: ler("produtos", []).filter(function (p) {
          return p.ativo && (!f.categoria || p.categoria === f.categoria) && (!f.linha || p.linha === f.linha);
        }) };
      }); },
      produto: function (id) { return resposta(function () {
        var p = acha("produtos", id, "Produto não encontrado.");
        if (!p.ativo) throw falha(404, "nao_encontrado", "Produto não encontrado.");
        return p;
      }); },
      frete: function (cep) { return resposta(function () { return fretePara(cep); }); }
    },
    pedidos: {
      criar: function (d) { return resposta(function () {
        var u = exigeLogin(); d = d || {};
        if (!d.itens || !d.itens.length) throw falha(422, "validacao", "O carrinho está vazio.");
        /* contrato §3.1: a primeira compra passa sem confirmar o e-mail; a partir da segunda, não */
        if (u.emailConfirmado === false && ler("pedidos", []).some(function (o) { return o.cliente.id === u.id && ORDEM.indexOf(o.status) >= 0; }))
          throw falha(403, "email_nao_confirmado", "Confirme seu e-mail para continuar.");
        var e = d.entrega || {}, c = {};
        ["cep", "rua", "numero", "bairro", "cidade", "uf"].forEach(function (k) { if (!e[k]) c["entrega." + k] = "Campo obrigatório."; });
        if (Object.keys(c).length) throw falha(422, "validacao", "Confira o endereço.", c);
        var ps = ler("produtos", []), falta = [], itens = [];
        d.itens.forEach(function (i) {
          var p = ps.filter(function (x) { return x.id === i.produtoId && x.ativo; })[0];
          var q = Math.max(1, Math.floor(+i.quantidade || 1));
          if (!p || p.estoque < q) falta.push({ produtoId: i.produtoId, disponivel: p ? p.estoque : 0 });
          else itens.push({ produtoId: p.id, nome: p.nome, quantidade: q, precoUnit: precoVigente(p) });
        });
        if (falta.length) { var er = falha(409, "estoque_insuficiente", "Alguns itens não têm estoque suficiente."); er.itens = falta; throw er; }
        itens.forEach(function (i) { ps.forEach(function (p) { if (p.id === i.produtoId) p.estoque -= i.quantidade; }); });
        gravar("produtos", ps);
        if (d.cpf) { u.cpf = digitos(d.cpf); salvarLista("usuarios", ler("usuarios", []), u); }
        var fr = fretePara(e.cep), sub = itens.reduce(function (s, i) { return s + i.quantidade * i.precoUnit; }, 0);
        var num = String(100100 + ler("pedidos", []).length + 5);
        var o = { id: idNovo("o_"), numero: num, criadoEm: agora(), status: "aguardando_pagamento",
          cliente: { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, nascimento: u.nascimento },
          entrega: { cep: digitos(e.cep), rua: e.rua, numero: e.numero, complemento: e.complemento || "", bairro: e.bairro, cidade: e.cidade, uf: e.uf,
            tipo: fr.tipo, prazo: diasUteis(fr.prazoDias), rastreio: null },
          itens: itens, subtotal: sub, frete: fr.valor, total: sub + (fr.valor || 0),
          pagamento: { metodo: null, parcelas: 1, status: "pendente", pagoEm: null },
          historico: [{ status: "aguardando_pagamento", em: agora() }] };
        salvarLista("pedidos", ler("pedidos", []), o);
        return o;
      }); },
      pagar: function (id, d) { return resposta(function () {
        var u = exigeLogin(); d = d || {};
        var lista = ler("pedidos", []);
        var o = lista.filter(function (x) { return x.id === id && x.cliente.id === u.id; })[0];
        if (!o) throw falha(404, "nao_encontrado", "Pedido não encontrado.");
        if (o.status !== "aguardando_pagamento") throw falha(409, "transicao_invalida", "Este pedido não está aguardando pagamento.");
        if (d.metodo === "pix") {
          o.pagamento.metodo = "pix"; o.pagamento.parcelas = 1; o.pagamento.status = "pendente"; salvarLista("pedidos", lista, o);
          var pend = ler("pix", {}); pend[o.id] = Date.now() + 8000; gravar("pix", pend);
          var cob0 = ler("cartao", {}); if (cob0[o.id]) { delete cob0[o.id]; gravar("cartao", cob0); }
          return { pedido: o, pix: { qrCodeImagem: null, copiaECola: "00020126DEMO-AERO-OTICA-PIX-FICTICIO-" + o.numero + "5204000053039865802BR6304DEMO",
            expiraEm: new Date(Date.now() + 30 * 60000).toISOString() } };
        }
        if (d.metodo === "cartao") {
          /* contrato §6 (v1.5): o cartão é digitado na página do Asaas; aqui só nasce a cobrança e o link.
             No demo o link é a asaas-demo.html, que simula aprovar, recusar ou voltar sem pagar. */
          o.pagamento.metodo = "cartao"; o.pagamento.parcelas = Math.min(6, Math.max(1, +d.parcelas || 1)); o.pagamento.status = "pendente";
          salvarLista("pedidos", lista, o);
          var cob = ler("cartao", {}); delete cob[o.id]; gravar("cartao", cob);
          return { pedido: o, redirecionarPara: "asaas-demo.html?pedido=" + encodeURIComponent(o.id) };
        }
        throw falha(422, "validacao", "Escolha Pix ou cartão.");
      }); },
      get: function (id) { return resposta(function () {
        var u = exigeLogin(); pixPendentes();
        var o = acha("pedidos", id, "Pedido não encontrado.");
        if (o.cliente.id !== u.id && u.papel !== "admin") throw falha(404, "nao_encontrado", "Pedido não encontrado.");
        return o;
      }); }
    },
    admin: {
      pedidos: function (f) { return resposta(function () {
        exigeAdmin(); pixPendentes(); f = f || {};
        var b = sem(f.busca);
        return pagina(ler("pedidos", []).filter(function (o) {
          if (f.status && o.status !== f.status) return false;
          if (f.de && o.criadoEm.slice(0, 10) < f.de) return false;
          if (f.ate && o.criadoEm.slice(0, 10) > f.ate) return false;
          return !b || sem(o.cliente.nome).indexOf(b) >= 0 || o.cliente.telefone.indexOf(digitos(f.busca) || "§") >= 0 || o.numero.indexOf(b) >= 0;
        }), f);
      }); },
      pedido: function (id) { return resposta(function () { exigeAdmin(); pixPendentes(); return acha("pedidos", id, "Pedido não encontrado."); }); },
      atualizarPedido: function (id, d) { return resposta(function () {
        exigeAdmin(); d = d || {};
        var lista = ler("pedidos", []);
        var o = lista.filter(function (x) { return x.id === id; })[0];
        if (!o) throw falha(404, "nao_encontrado", "Pedido não encontrado.");
        if (d.rastreio !== undefined) {
          var r = String(d.rastreio || "").toUpperCase().replace(/\s/g, "");
          if (r && !/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(r)) throw falha(422, "validacao", "Código de rastreio inválido.", { rastreio: "Formato: AA123456789BR." });
          o.entrega.rastreio = r || null;
        }
        if (d.status && d.status !== o.status) {
          var de = ORDEM.indexOf(o.status), para = ORDEM.indexOf(d.status);
          var ok = (para >= 0 && de >= 0 && para === de + 1) || (d.status === "cancelado" && o.status !== "enviado" && o.status !== "cancelado");
          if (!ok) throw falha(409, "transicao_invalida", "Não dá para mudar de \"" + o.status + "\" para \"" + d.status + "\".");
          if (d.status === "cancelado") {
            devolveEstoque(o);
            /* contrato §7 (v1.5): pedido pago → estorno automático no Asaas; confirma uns 5 s depois */
            if (o.pagamento.status === "confirmado") {
              o.pagamento.status = "estorno_pendente";
              var es = ler("estornos", {}); es[o.id] = Date.now() + 5000; gravar("estornos", es);
            }
          }
          o.status = d.status; o.historico.push({ status: d.status, em: agora() });
        }
        return salvarLista("pedidos", lista, o);
      }); },
      produtos: function (f) { return resposta(function () {
        exigeAdmin(); f = f || {}; var b = sem(f.busca);
        return { itens: ler("produtos", []).filter(function (p) {
          if (f.ativo === true || f.ativo === "true") { if (!p.ativo) return false; }
          if (f.ativo === false || f.ativo === "false") { if (p.ativo) return false; }
          return !b || sem(p.nome).indexOf(b) >= 0 || sem(p.marca).indexOf(b) >= 0;
        }) };
      }); },
      criarProduto: function (d) { return resposta(function () {
        exigeAdmin(); d = d || {};
        var c = {};
        if (!d.nome) c.nome = "Informe o nome.";
        if (["armacoes", "sol"].indexOf(d.categoria) < 0) c.categoria = "Escolha a categoria.";
        if (["propria", "grife"].indexOf(d.linha) < 0) c.linha = "Escolha a linha.";
        if (!(+d.preco > 0)) c.preco = "Informe o preço.";
        var pr = promoDe(d, Math.round(+d.preco), c);
        /* foto obrigatória: produto novo nasce escondido e só fica ativo depois de ter foto (contrato §7) */
        if (d.ativo !== false) c.fotos = "Adicione pelo menos uma foto.";
        if (Object.keys(c).length) throw falha(422, "validacao", "Confira os campos marcados.", c);
        var p = { id: idNovo("p_"), nome: d.nome, categoria: d.categoria, linha: d.linha, marca: d.marca || null, preco: Math.round(+d.preco),
          precoPromocional: pr.precoPromocional || null, promocaoAte: pr.promocaoAte || null,
          descricao: d.descricao || "", fotos: [], estoque: Math.max(0, Math.floor(+d.estoque || 0)), ativo: false, criadoEm: agora(), atualizadoEm: agora() };
        return salvarLista("produtos", ler("produtos", []), p);
      }); },
      salvarProduto: function (id, d) { return resposta(function () {
        exigeAdmin(); d = d || {};
        var p = acha("produtos", id, "Produto não encontrado.");
        var c = {}, preco = d.preco !== undefined ? Math.round(+d.preco) : p.preco;
        if (!(preco > 0)) c.preco = "Informe o preço.";
        var pr = promoDe(d, preco, c);
        if (d.precoPromocional === undefined && p.precoPromocional && p.precoPromocional >= preco) c.precoPromocional = "O preço promocional precisa ser maior que zero e menor que o preço normal.";
        if (d.ativo === true && !p.fotos.length) c.fotos = "Adicione pelo menos uma foto.";
        if (Object.keys(c).length) throw falha(422, "validacao", "Confira os campos marcados.", c);
        ["nome", "categoria", "linha", "marca", "descricao", "ativo"].forEach(function (k) { if (d[k] !== undefined) p[k] = d[k]; });
        if (pr.precoPromocional !== undefined) p.precoPromocional = pr.precoPromocional;
        if (pr.promocaoAte !== undefined) p.promocaoAte = pr.promocaoAte;
        p.preco = preco;
        if (d.estoque !== undefined) p.estoque = Math.max(0, Math.floor(+d.estoque));
        p.atualizadoEm = agora();
        return salvarLista("produtos", ler("produtos", []), p);
      }); },
      apagarProduto: function (id) { return resposta(function () {
        exigeAdmin(); acha("produtos", id, "Produto não encontrado.");
        gravar("produtos", ler("produtos", []).filter(function (p) { return p.id !== id; })); return null;
      }); },
      enviarFoto: function (id, arquivo) {
        /* Demo: guarda a foto como data URL (só neste navegador; limite do localStorage ~5 MB no total). */
        return new Promise(function (ok, nok) {
          try { exigeAdmin(); } catch (e) { return nok(e); }
          if (!arquivo || !/^image\/(jpeg|png|webp)$/.test(arquivo.type)) return nok(falha(422, "validacao", "Use JPG, PNG ou WebP."));
          if (arquivo.size > 5 * 1024 * 1024) return nok(falha(422, "validacao", "A foto passa de 5 MB."));
          var r = new FileReader();
          r.onload = function () {
            reduzirFoto(r.result).then(function (url) {
              try {
                var p = acha("produtos", id, "Produto não encontrado.");
                p.fotos.push({ url: url, alt: p.nome }); p.atualizadoEm = agora();
                /* gravar() engole erro de cota; aqui a gravação direta avisa quando a foto não cabe */
                localStorage.setItem(P + "produtos", JSON.stringify(ler("produtos", []).map(function (x) { return x.id === p.id ? p : x; })));
                salvarLista("produtos", ler("produtos", []), p); ok(copia(p));
              } catch (e) { nok(e instanceof Erro ? e : falha(507, "sem_espaco", "Sem espaço no navegador para a foto de demonstração.")); }
            });
          };
          r.onerror = function () { nok(falha(422, "validacao", "Não deu para ler o arquivo.")); };
          r.readAsDataURL(arquivo);
        });
      },
      apagarFoto: function (id, i) { return resposta(function () {
        exigeAdmin(); var p = acha("produtos", id, "Produto não encontrado.");
        p.fotos.splice(+i, 1);
        if (!p.fotos.length) p.ativo = false; /* sem foto não fica na loja (contrato §7) */
        return salvarLista("produtos", ler("produtos", []), p);
      }); },
      ordenarFotos: function (id, ordem) { return resposta(function () {
        exigeAdmin(); var p = acha("produtos", id, "Produto não encontrado.");
        var ok = Array.isArray(ordem) && ordem.length === p.fotos.length && ordem.slice().sort(function (a, b) { return a - b; }).every(function (v, i) { return +v === i; });
        if (!ok) throw falha(422, "validacao", "Ordem das fotos inválida.", { ordem: "Mande todos os índices atuais, sem repetir." });
        p.fotos = ordem.map(function (i) { return p.fotos[+i]; }); p.atualizadoEm = agora();
        return salvarLista("produtos", ler("produtos", []), p);
      }); },
      ajustarEstoque: function (id, ajuste) { return resposta(function () {
        exigeAdmin(); var p = acha("produtos", id, "Produto não encontrado.");
        p.estoque = Math.max(0, p.estoque + Math.round(+ajuste || 0)); p.atualizadoEm = agora();
        return salvarLista("produtos", ler("produtos", []), p);
      }); },
      clientes: function (f) { return resposta(function () {
        exigeAdmin(); f = f || {}; var b = sem(f.busca), hoje = Date.now();
        var l = linhasClientes().filter(function (c) {
          if (b && !(sem(c.nome).indexOf(b) >= 0 || sem(c.email).indexOf(b) >= 0 || c.telefone.indexOf(digitos(f.busca) || "§") >= 0)) return false;
          if (f.regiao && c.regiao !== f.regiao) return false;
          if (f.etiqueta && c.etiquetas.indexOf(f.etiqueta) < 0) return false;
          if (f.comprouEmDias && !(c.ultimoPedidoEm && hoje - Date.parse(c.ultimoPedidoEm) <= f.comprouEmDias * 864e5)) return false;
          if (f.semComprarDias && c.ultimoPedidoEm && hoje - Date.parse(c.ultimoPedidoEm) <= f.semComprarDias * 864e5) return false;
          return true;
        });
        var ord = f.ordem || "ultimo";
        l.sort(function (x, y) {
          if (ord === "nome") return x.nome.localeCompare(y.nome, "pt-BR");
          if (ord === "gasto") return y.totalGasto - x.totalGasto;
          return String(y.ultimoPedidoEm || "").localeCompare(String(x.ultimoPedidoEm || ""));
        });
        return pagina(l, f);
      }); },
      resumoClientes: function () { return resposta(function () {
        exigeAdmin(); var l = linhasClientes(), mes = new Date().toISOString().slice(0, 7);
        return { total: l.length, novosNoMes: l.filter(function (c) { return String(c.criadoEm).slice(0, 7) === mes; }).length,
          recorrentes: l.filter(function (c) { return c.pedidos > 1; }).length };
      }); },
      cliente: function (id) { return resposta(function () { exigeAdmin(); return fichaCliente(id); }); },
      salvarCliente: function (id, d) { return resposta(function () {
        exigeAdmin(); d = d || {}; var u = acha("usuarios", id, "Cliente não encontrado.");
        if (d.observacoes !== undefined) u.observacoes = String(d.observacoes || "");
        if (d.etiquetas !== undefined) u.etiquetas = (d.etiquetas || []).map(function (e) { return String(e).trim(); }).filter(function (e, i, a) { return e && a.indexOf(e) === i; });
        salvarLista("usuarios", ler("usuarios", []), u); return fichaCliente(id);
      }); },
      etiquetasClientes: function () { return resposta(function () {
        exigeAdmin(); var t = [];
        ler("usuarios", []).forEach(function (u) { (u.etiquetas || []).forEach(function (e) { if (t.indexOf(e) < 0) t.push(e); }); });
        return { itens: t.sort() };
      }); },
      notificacoes: function (f) { return resposta(function () {
        exigeAdmin(); pixPendentes(); f = f || {};
        return pagina(ler("notificacoes", []).filter(function (n) { return !(f.naoLidas === true || f.naoLidas === "true") || !n.lida; }), f);
      }); },
      resumoNotificacoes: function () { return resposta(function () {
        exigeAdmin(); pixPendentes();
        return { naoLidas: ler("notificacoes", []).filter(function (n) { return !n.lida; }).length };
      }); },
      marcarLida: function (id) { return resposta(function () {
        exigeAdmin(); var ns = ler("notificacoes", []);
        ns.forEach(function (n) { if (n.id === id) n.lida = true; }); gravar("notificacoes", ns); return null;
      }); },
      marcarTodasLidas: function () { return resposta(function () {
        exigeAdmin(); var ns = ler("notificacoes", []);
        ns.forEach(function (n) { n.lida = true; }); gravar("notificacoes", ns); return null;
      }); }
    }
  };

  var modoDemo = !window.AERO_API_BASE;
  if (modoDemo) semear();
  var api = modoDemo ? demo : real;
  api.Erro = Erro;
  api.modoDemo = modoDemo;
  api.centavos = fmt;
  api.demo = modoDemo ? {
    reset: function () {
      ["versao", "produtos", "usuarios", "pedidos", "notificacoes", "sessao", "pix", "reenvio", "cartao", "estornos"].forEach(function (k) {
        try { localStorage.removeItem(P + k); } catch (e) { /* sem armazenamento */ }
      });
      mem = {}; semear();
    },
    confirmarPix: function (id) { var pend = ler("pix", {}); delete pend[id]; gravar("pix", pend); confirmarPagamento(id); },
    /* asaas-demo.html: grava o que a pessoa escolheu na página de pagamento simulada.
       "aprovado" e "recusado" chegam uns 3 s depois (como o webhook); "voltar" não grava nada (o pedido segue aguardando). */
    resultadoCartao: function (id, r) { return resposta(function () {
      var u = exigeLogin(), o = acha("pedidos", id, "Pedido não encontrado.");
      if (o.cliente.id !== u.id) throw falha(404, "nao_encontrado", "Pedido não encontrado.");
      var cc = ler("cartao", {});
      if (r === "aprovado" || r === "recusado") cc[id] = { r: r, em: Date.now() + 3000 }; else delete cc[id];
      gravar("cartao", cc); return null;
    }); }
  } : null;
  window.AeroAPI = api;
})();
