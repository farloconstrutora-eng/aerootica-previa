/* Aero Ótica — conta do comprador (etapa 5, FARLO-54): entrar / criar conta, esqueci a senha, nova senha, minha conta e
   detalhe do pedido. Dados só pelo AeroAPI (assets/js/api.js; dinheiro em centavos). Textos: .site-build/copy/textos-entrega.md §1.
   401 em página da conta → entrar.html?volta=<página>; o "volta" só aceita caminho relativo do próprio site (spec §2). */
(function () {
  "use strict";
  var A = window.AERO, API = window.AeroAPI;
  if (!A || !API) return;

  var REDE = "Sem conexão com o servidor. Confira a internet e tente de novo.";
  var STATUS_TXT = { aguardando_pagamento: "Aguardando pagamento", pago: "Pago", separado: "Separado", enviado: "Enviado",
    cancelado: "Cancelado", pagamento_recusado: "Pagamento recusado", expirado: "Expirado" };
  var PASSOS = ["aguardando_pagamento", "pago", "separado", "enviado"];
  var SAIDAS = ["cancelado", "pagamento_recusado", "expirado"];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return A.esc(s == null ? "" : s); }
  function money(c) { return API.centavos(c || 0); }
  function msg(e) { return (e && e.mensagem) || REDE; }
  function param(n) { try { return new URLSearchParams(location.search).get(n); } catch (e) { return null; } }
  function emailOk(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || "").trim()); }
  function dataBR(iso) { var p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function dataISO(br) { var n = String(br || "").trim().split("/"); return n.length === 3 ? n[2] + "-" + n[1] + "-" + n[0] : null; }
  function selo(st) { return '<span class="st st--' + esc(st) + '">' + esc(STATUS_TXT[st] || st) + "</span>"; }
  /* Cancelado com estorno (contrato v1.5 §7): o comprador vê o que houve com o dinheiro.
     "Estorno falhou" é assunto da loja (ela refaz pelo app do Asaas): para o comprador continua "em andamento". */
  function estornoDe(o) {
    var st = o && o.status === "cancelado" && o.pagamento ? o.pagamento.status : "";
    return st === "estornado" ? "feito" : st === "estorno_pendente" || st === "estorno_falhou" ? "andamento" : "";
  }
  function seloPedido(o) {
    var e = estornoDe(o);
    if (!e) return selo(o.status);
    return '<span class="st st--cancelado st--longo">' + (e === "feito" ? "Cancelado · valor estornado" : "Cancelado · estorno em andamento") + "</span>";
  }
  function freteTxt(v) { return v === null || v === undefined ? "A combinar pelo WhatsApp" : v === 0 ? "Grátis" : money(v); }

  /* ---------- volta e 401 ---------- */
  /* Só "pagina.html" com ?/# opcionais: nada de "//", "http:", "/raiz" nem "../". As telas de entrar não servem de volta. */
  function voltaSegura(v) {
    v = String(v || "");
    if (!/^[a-z0-9][a-z0-9-]*\.html(?:[?#]\S*)?$/i.test(v)) return "";
    if (/^(entrar|esqueci-senha|redefinir-senha)\.html/i.test(v)) return "";
    return v;
  }
  function aqui() { return (location.pathname.split("/").pop() || "index.html") + location.search + location.hash; }
  function irParaLogin() { location.replace("entrar.html?volta=" + encodeURIComponent(aqui())); }

  /* ---------- confirmação de e-mail (contrato §3.1) ---------- */
  /* Recém-cadastrado: a tela seguinte mostra "Conta criada. Enviamos um link…" uma vez */
  var CRIADA = "aero-conta-criada";
  function marcarCriada() { try { sessionStorage.setItem(CRIADA, "1"); } catch (e) { /* sem armazenamento: a linha não aparece */ } }
  function lerCriada() { try { var v = sessionStorage.getItem(CRIADA); sessionStorage.removeItem(CRIADA); return !!v; } catch (e) { return false; } }
  /* "Reenviar e-mail": vira "E-mail reenviado" e fica desativado por 60 s; st = linha de status para o 429 e a rede */
  function reenviar(btn, st) {
    if (btn.disabled) return;
    var txt = btn.textContent;
    if (st) st.textContent = "";
    btn.disabled = true; btn.textContent = "Enviando…";
    API.auth.reenviarConfirmacao().then(function () {
      btn.textContent = "E-mail reenviado";
      setTimeout(function () { btn.disabled = false; btn.textContent = txt; }, 60000);
    }, function (e) {
      btn.disabled = false; btn.textContent = txt;
      if (e && e.status === 401) { irParaLogin(); return; }
      if (st) st.textContent = e && e.codigo === "muitas_tentativas" ? "Espere um minuto para pedir de novo." : msg(e);
    });
  }

  /* ---------- formulário ---------- */
  function espera(btn, on, txt) {
    if (!btn) return;
    if (on) { btn.setAttribute("data-txt", btn.textContent); btn.textContent = txt || "Enviando…"; btn.disabled = true; }
    else { btn.textContent = btn.getAttribute("data-txt") || btn.textContent; btn.disabled = false; }
  }
  /* Marca o campo; com "texto", troca a frase do erro (a frase padrão da Nami volta na próxima validação) */
  function marca(i, bad, texto) {
    var e = document.getElementById(i.id + "-e");
    if (e) {
      if (!e.hasAttribute("data-padrao")) e.setAttribute("data-padrao", e.textContent);
      e.textContent = texto || e.getAttribute("data-padrao");
    }
    return A.mark(i, bad);
  }
  /* erro.campos do servidor sob o campo certo (aria-invalid + aria-describedby já ligados no HTML) */
  function errosServidor(campos, mapa) {
    var primeiro = null;
    Object.keys(campos || {}).forEach(function (k) {
      var i = mapa[k] && document.getElementById(mapa[k]);
      if (!i) return;
      marca(i, true, campos[k]);
      if (!primeiro) primeiro = i;
    });
    if (primeiro) primeiro.focus();
    return !!primeiro;
  }
  function alerta(form, txt) {
    var el = $("[data-alert]", form);
    if (!el) return;
    el.textContent = txt || ""; el.hidden = !txt;
  }
  function focaInvalido(root) { var i = $('[aria-invalid="true"]', root); if (i) i.focus(); }
  function limparAoDigitar(form) {
    A.bindMasks(form);
    form.addEventListener("input", function (e) { if (e.target.getAttribute("aria-invalid") === "true") A.mark(e.target, false); });
    form.addEventListener("change", function (e) { if (e.target.type === "checkbox" && e.target.checked) A.mark(e.target, false); });
  }

  /* Mostrar / ocultar senha (qualquer página da conta) */
  document.addEventListener("click", function (e) {
    var vs = e.target.closest && e.target.closest("[data-ver-senha]");
    if (!vs || vs.closest("#co-form")) return; /* o checkout tem o seu */
    var i = document.getElementById(vs.getAttribute("data-ver-senha")), mostra = i.type === "password";
    i.type = mostra ? "text" : "password";
    vs.textContent = mostra ? "Ocultar senha" : "Mostrar senha";
    vs.setAttribute("aria-pressed", mostra ? "true" : "false");
  });

  /* ================= entrar.html ================= */
  function paginaEntrar() {
    var pg = $("[data-entrar-pg]");
    if (!pg) return;
    var fe = $("#f-entrar"), fc = $("#f-criar"), lead = $("[data-lead]"), status = $("[data-acc-status]");
    var voltaPedida = voltaSegura(param("volta"));
    var volta = voltaPedida || "conta.html";
    var origem = /^checkout\.html/i.test(volta) ? "checkout" : /^painel\.html/i.test(volta) ? "painel" : "";
    limparAoDigitar(fe); limparAoDigitar(fc);

    if (voltaPedida) $("[data-esqueci]").href = "esqueci-senha.html?volta=" + encodeURIComponent(voltaPedida);

    function aba(q, foco) {
      $$(".co-tab[data-tab]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-tab") === q ? "true" : "false"); });
      fe.hidden = q !== "entrar"; fc.hidden = q !== "criar";
      lead.textContent = origem === "checkout" ? "Entre ou crie a conta para finalizar a compra."
        : origem === "painel" ? "Entre com a conta da loja para abrir o painel."
        : q === "criar" ? "Com a conta, você acompanha seus pedidos e não digita o endereço de novo." : "Acompanhe seus pedidos e compre mais rápido.";
      if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + (q === "criar" ? "#criar" : ""));
      if (foco) $("input", q === "criar" ? $('[data-cad="' + cad + '"]', fc) : fe).focus();
    }
    /* Criar conta em dois passos (FARLO-88): 1 = Seus dados, 2 = Crie seu acesso. "Voltar" não apaga nada. */
    var cad = 1;
    function cadPasso(n, foco) {
      cad = n;
      $$("[data-cad]", fc).forEach(function (d) { d.hidden = +d.getAttribute("data-cad") !== n; });
      $("[data-cad-t]", fc).textContent = n === 1 ? "Seus dados" : "Crie seu acesso";
      $("[data-cad-prog]", fc).textContent = "Passo " + n + " de 2";
      $("[data-cad-prev]", fc).hidden = n === 1;
      $("[data-cad-ok]", fc).textContent = n === 1 ? "Continuar" : "Criar conta";
      $("[data-cad-ok]", fc).classList.toggle("btn--block", n === 1);
      alerta(fc, "");
      if (foco) $('[data-cad="' + n + '"] input', fc).focus();
    }
    function cad1Ok() {
      var nome = $("#r-nome"), tel = $("#r-tel"), nasc = $("#r-nasc");
      var ok = marca(nome, nome.value.trim().length < 2);
      ok = marca(tel, !A.validPhone(tel.value)) && ok;
      ok = marca(nasc, !A.validDate(nasc.value.trim())) && ok;
      return ok;
    }
    fc.addEventListener("click", function (e) { if (e.target.closest("[data-cad-prev]")) cadPasso(1, true); });
    /* "Repita a senha": avisa no campo assim que dá para comparar */
    fc.addEventListener("input", function (e) {
      if (e.target.id !== "r-senha" && e.target.id !== "r-senha2") return;
      var s1 = $("#r-senha"), s2 = $("#r-senha2");
      if (!s2.value) return;
      if (s2.value === s1.value) marca(s2, false); else if (s2.value.length >= s1.value.length) marca(s2, true);
    });
    pg.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tab]");
      if (t) aba(t.getAttribute("data-tab"), true);
    });
    aba(location.hash === "#criar" ? "criar" : "entrar");

    function avisar(txt) { status.textContent = txt; status.hidden = !txt; }
    if (param("saiu")) avisar("Você saiu da conta.");
    else if (param("expirou")) avisar("Sua sessão acabou. Entre de novo para continuar.");

    /* Já tem sessão: segue para onde ia. Exceção: conta de cliente voltando ao painel fica aqui para entrar com a conta da loja. */
    API.auth.me().then(function (u) {
      if (!u) return;
      if (origem === "painel" && u.papel !== "admin") { avisar("Você está na conta de " + u.nome + ", que não abre o painel. Entre com a conta da loja."); return; }
      location.replace(volta);
    }, function () { /* sem sessão: fica no formulário */ });

    fe.addEventListener("submit", function (e) {
      e.preventDefault();
      var em = $("#l-email"), se = $("#l-senha"), btn = $('[type="submit"]', fe);
      alerta(fe, "");
      var ok = marca(em, !emailOk(em.value));
      ok = marca(se, !se.value) && ok;
      if (!ok) { focaInvalido(fe); return; }
      espera(btn, true, "Entrando…");
      API.auth.login(em.value.trim(), se.value).then(function () {
        location.replace(volta);
      }, function (err) {
        espera(btn, false);
        if (errosServidor(err && err.campos, { email: "l-email", senha: "l-senha" })) { alerta(fe, "Confira os campos marcados."); return; }
        alerta(fe, err && err.codigo === "credenciais_invalidas" ? "E-mail ou senha incorretos. Confira e tente de novo." : msg(err));
        se.focus(); se.select();
      });
    });

    fc.addEventListener("submit", function (e) {
      e.preventDefault();
      var nome = $("#r-nome"), em = $("#r-email"), tel = $("#r-tel"), nasc = $("#r-nasc"), s1 = $("#r-senha"), s2 = $("#r-senha2"), lg = $("#r-lgpd");
      var btn = $('[type="submit"]', fc);
      alerta(fc, "");
      if (!cad1Ok()) { cadPasso(1); alerta(fc, "Confira os campos marcados."); focaInvalido(fc); return; }
      if (cad === 1) { cadPasso(2, true); return; }
      var ok = marca(em, !emailOk(em.value));
      ok = marca(s1, s1.value.length < 8) && ok;
      ok = marca(s2, !s2.value || s2.value !== s1.value) && ok;
      ok = marca(lg, !lg.checked) && ok;
      if (!ok) { alerta(fc, "Confira os campos marcados."); focaInvalido(fc); return; }
      espera(btn, true, "Criando conta…");
      API.auth.cadastro({ nome: nome.value.trim(), email: em.value.trim(), senha: s1.value, telefone: A.digits(tel.value),
        nascimento: nasc.value.trim() ? dataISO(nasc.value) : null, aceitaNovidades: $("#r-novidades").checked, aceiteLgpd: true
      }).then(function () {
        marcarCriada();
        location.replace(volta);
      }, function (err) {
        espera(btn, false);
        if (err && err.codigo === "email_em_uso") err.campos = { email: "Já existe uma conta com este e-mail. Tente entrar." };
        if (err && err.campos && (err.campos.nome || err.campos.telefone || err.campos.nascimento)) cadPasso(1);
        var marcou = errosServidor(err && err.campos, { nome: "r-nome", email: "r-email", telefone: "r-tel", nascimento: "r-nasc", senha: "r-senha", aceiteLgpd: "r-lgpd" });
        alerta(fc, err && err.codigo === "email_em_uso" ? "Este e-mail já tem conta." : err && err.status === 422 ? "Confira os campos marcados." : msg(err));
        if (!marcou) btn.focus();
      });
    });
  }

  /* ================= esqueci-senha.html ================= */
  function paginaEsqueci() {
    var f = $("#f-esqueci");
    if (!f) return;
    var volta = voltaSegura(param("volta"));
    if (volta) $("[data-voltar-entrar]").href = "entrar.html?volta=" + encodeURIComponent(volta);
    limparAoDigitar(f);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var em = $("#e-email"), btn = $('[type="submit"]', f);
      alerta(f, "");
      if (!marca(em, !emailOk(em.value))) { em.focus(); return; }
      espera(btn, true, "Enviando…");
      API.auth.esqueci(em.value.trim()).then(function () {
        /* Sempre a mesma resposta, exista a conta ou não */
        f.hidden = true;
        var ok = $("[data-ok]"); ok.hidden = false; ok.focus();
      }, function (err) {
        espera(btn, false);
        if (errosServidor(err && err.campos, { email: "e-email" })) return;
        alerta(f, msg(err));
      });
    });
  }

  /* ================= redefinir-senha.html?token= ================= */
  function paginaRedefinir() {
    var f = $("#f-redefinir");
    if (!f) return;
    var token = param("token");
    function estado(q, txt) {
      f.hidden = true;
      $$("[data-estado]").forEach(function (s) { s.hidden = s.getAttribute("data-estado") !== q; });
      if (txt) $("[data-invalido-txt]").textContent = txt;
      var h = $(".acc-title"); h.focus();
    }
    if (!token) { estado("invalido", "Este link está incompleto. Peça um novo."); return; }
    limparAoDigitar(f);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var s1 = $("#n-senha"), s2 = $("#n-senha2"), btn = $('[type="submit"]', f);
      alerta(f, "");
      var ok = marca(s1, s1.value.length < 8);
      ok = marca(s2, !s2.value || s2.value !== s1.value) && ok;
      if (!ok) { focaInvalido(f); return; }
      espera(btn, true, "Salvando…");
      API.auth.redefinir(token, s1.value).then(function () {
        estado("ok");
      }, function (err) {
        espera(btn, false);
        if (err && err.codigo === "token_invalido") { estado("invalido", "Este link expirou ou já foi usado. Peça um novo."); return; }
        if (errosServidor(err && err.campos, { senha: "n-senha" })) return;
        alerta(f, msg(err));
      });
    });
  }

  /* ================= confirmar-email.html?token= (contrato §3.1) ================= */
  function paginaConfirmar() {
    var pg = $("[data-confirmar-pg]");
    if (!pg) return;
    var t = $("[data-confirmar-t]"), token = param("token");
    function estado(q, titulo) {
      $$("[data-estado]", pg).forEach(function (s) { s.hidden = s.getAttribute("data-estado") !== q; });
      t.textContent = titulo; t.focus();
    }
    function invalido() {
      estado("invalido", "Este link expirou ou já foi usado");
      /* logado: pede outro link aqui mesmo; sem sessão: entra primeiro */
      API.auth.me().then(function (u) {
        if (u && u.emailConfirmado !== false) { estado("ok", "E-mail confirmado"); return; }
        $("[data-invalido-txt]").textContent = "Peça um link novo. Ele chega em " + (u && u.email ? u.email : "seu e-mail") + ".";
        $("[data-reenviar]", pg).hidden = false;
      }, function () {
        $("[data-invalido-txt]").textContent = "Entre na sua conta para pedir um link novo.";
        $("[data-entrar]", pg).hidden = false;
      });
    }
    $("[data-reenviar]", pg).addEventListener("click", function () { reenviar(this, $("[data-reenviar-st]", pg)); });
    if (!token) { invalido(); return; }
    API.auth.confirmarEmail(token).then(function () { estado("ok", "E-mail confirmado"); }, function (e) {
      if (e && e.codigo === "token_invalido") { invalido(); return; }
      estado("invalido", "Não deu para confirmar agora");
      $("[data-invalido-txt]").textContent = msg(e) + " Abra o link do e-mail de novo.";
    });
  }

  /* ================= conta.html ================= */
  function paginaConta() {
    var pg = $("[data-conta-pg]");
    if (!pg) return;
    var fd = $("#f-dados"), fa = $("#f-end"), lista = $("[data-pedidos]"), mais = $("[data-mais]");
    var usuario = null, pagina = 0, mostrados = 0;
    limparAoDigitar(fd); limparAoDigitar(fa);

    var aviso = $("[data-email-aviso]"), criada = lerCriada();
    function pintarEmail(u) {
      var pendente = u.emailConfirmado === false;
      aviso.hidden = !pendente;
      if (pendente) $("[data-email-para]", aviso).textContent = u.email;
      $("[data-conta-criada]").hidden = !criada;
    }
    $("[data-reenviar]", aviso).addEventListener("click", function () { reenviar(this, $("[data-reenviar-st]", aviso)); });
    /* Conta admin (papel "admin"): data de nascimento opcional (pedido do Pedro, 08/12) */
    function nascOpcional(u) { return !!u && u.papel === "admin"; }
    function pintarNasc(u) {
      var opc = nascOpcional(u), i = fd.nascimento;
      $("[data-nasc-ast]").hidden = opc; $("[data-nasc-opc]").hidden = !opc;
      i.required = !opc;
      if (opc) i.removeAttribute("aria-required"); else i.setAttribute("aria-required", "true");
    }
    function ola(u) { $("[data-ola]").textContent = "Olá, " + String(u.nome || "").trim().split(/\s+/)[0] + "."; }
    function preencher(u) {
      usuario = u; ola(u); pintarEmail(u); pintarNasc(u);
      fd.nome.value = u.nome || ""; fd.email.value = u.email || "";
      fd.telefone.value = A.maskPhone(u.telefone || ""); fd.nascimento.value = dataBR(u.nascimento); fd.cpf.value = A.maskCpf(u.cpf || "");
      var e = u.endereco;
      $("[data-sem-end]").hidden = !!e;
      fa.cep.value = e ? A.maskCep(e.cep) : ""; fa.rua.value = e ? e.rua : ""; fa.numero.value = e ? e.numero : "";
      fa.complemento.value = e ? e.complemento || "" : ""; fa.bairro.value = e ? e.bairro : ""; fa.cidade.value = e ? e.cidade : ""; fa.uf.value = e ? e.uf : "";
    }
    function carregar() {
      $("[data-wait]").hidden = false; $("[data-erro]").hidden = true;
      API.conta.get().then(function (u) {
        preencher(u);
        $("[data-wait]").hidden = true; $("[data-on]").hidden = false;
        /* a página abriu escondida: leva à seção do endereço (#pedidos etc.) depois de mostrar */
        var alvo = location.hash && document.getElementById(location.hash.slice(1));
        if (alvo) alvo.scrollIntoView();
        pagina = 0; mostrados = 0; lista.innerHTML = ""; pedidos();
      }, function (e) {
        if (e && e.status === 401) { irParaLogin(); return; }
        $("[data-wait]").hidden = true;
        $("[data-erro-txt]").textContent = msg(e);
        $("[data-erro]").hidden = false;
      });
    }
    $("[data-recarregar]").addEventListener("click", carregar);

    function okMsg(form, txt) {
      var o = $("[data-ok]", form);
      o.textContent = txt;
      clearTimeout(o._t); o._t = setTimeout(function () { o.textContent = ""; }, 5000);
    }

    /* Meus dados */
    fd.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $('[type="submit"]', fd);
      alerta(fd, ""); okMsg(fd, "");
      var ok = marca(fd.nome, fd.nome.value.trim().length < 2);
      ok = marca(fd.telefone, !A.validPhone(fd.telefone.value)) && ok;
      var nv = fd.nascimento.value.trim();
      ok = marca(fd.nascimento, nascOpcional(usuario) ? nv !== "" && !A.validDate(nv) : !A.validDate(nv)) && ok;
      ok = marca(fd.cpf, fd.cpf.value.trim() !== "" && !A.validCpf(fd.cpf.value)) && ok;
      if (!ok) { alerta(fd, "Confira os campos marcados."); focaInvalido(fd); return; }
      espera(btn, true, "Salvando…");
      API.conta.salvar({ nome: fd.nome.value.trim(), telefone: A.digits(fd.telefone.value),
        nascimento: fd.nascimento.value.trim() ? dataISO(fd.nascimento.value) : null, cpf: A.digits(fd.cpf.value) || null
      }).then(function (u) {
        espera(btn, false); preencher(u); okMsg(fd, "Dados salvos.");
      }, function (err) {
        espera(btn, false);
        if (err && err.status === 401) { irParaLogin(); return; }
        if (errosServidor(err && err.campos, { nome: "d-nome", telefone: "d-tel", nascimento: "d-nasc", cpf: "d-cpf" })) { alerta(fd, "Confira os campos marcados."); return; }
        alerta(fd, err && err.status ? msg(err) : "Não deu para salvar agora. Seus dados continuam na tela, tente de novo.");
      });
    });

    /* Endereço (ViaCEP só preenche a tela, como no checkout) */
    var cepReq = 0;
    function buscaCep(d) {
      var help = $("[data-cep-help]", fa), my = ++cepReq, cb = "__aeroCepConta" + my, s = document.createElement("script"), feito = false;
      help.textContent = "Buscando o endereço…";
      function fim(data) {
        if (feito || my !== cepReq) return;
        feito = true; delete window[cb];
        if (s.parentNode) s.parentNode.removeChild(s);
        help.textContent = "Preenchemos o endereço para você.";
        if (!data || data.erro) { marca(fa.cep, true, "Não achamos esse CEP. Confira os números ou preencha o endereço à mão."); return; }
        marca(fa.cep, false);
        if (data.logradouro) { fa.rua.value = data.logradouro; A.mark(fa.rua, false); }
        if (data.bairro) { fa.bairro.value = data.bairro; A.mark(fa.bairro, false); }
        if (data.localidade) { fa.cidade.value = data.localidade; A.mark(fa.cidade, false); }
        if (data.uf) { fa.uf.value = data.uf; A.mark(fa.uf, false); }
        fa.numero.focus();
      }
      window[cb] = fim;
      s.src = "https://viacep.com.br/ws/" + d + "/json/?callback=" + cb;
      s.onerror = function () { fim({ erro: true }); };
      document.head.appendChild(s);
      setTimeout(function () { if (!feito) fim({ erro: true }); }, 7000);
    }
    fa.cep.addEventListener("input", function () {
      var d = A.digits(fa.cep.value);
      if (d.length === 8 && d !== fa.cep.getAttribute("data-buscado")) { fa.cep.setAttribute("data-buscado", d); buscaCep(d); }
    });
    fa.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $('[type="submit"]', fa);
      alerta(fa, ""); okMsg(fa, "");
      var ok = marca(fa.cep, A.digits(fa.cep.value).length !== 8);
      ok = marca(fa.rua, !fa.rua.value.trim()) && ok;
      ok = marca(fa.numero, !fa.numero.value.trim()) && ok;
      ok = marca(fa.bairro, !fa.bairro.value.trim()) && ok;
      ok = marca(fa.cidade, !fa.cidade.value.trim()) && ok;
      ok = marca(fa.uf, !fa.uf.value) && ok;
      if (!ok) { alerta(fa, "Confira os campos marcados."); focaInvalido(fa); return; }
      espera(btn, true, "Salvando…");
      API.conta.salvar({ endereco: { cep: A.digits(fa.cep.value), rua: fa.rua.value.trim(), numero: fa.numero.value.trim(),
        complemento: fa.complemento.value.trim(), bairro: fa.bairro.value.trim(), cidade: fa.cidade.value.trim(), uf: fa.uf.value }
      }).then(function (u) {
        espera(btn, false); preencher(u); okMsg(fa, "Endereço salvo.");
      }, function (err) {
        espera(btn, false);
        if (err && err.status === 401) { irParaLogin(); return; }
        var c = {}; Object.keys((err && err.campos) || {}).forEach(function (k) { c[k.replace(/^endereco\./, "")] = err.campos[k]; });
        if (errosServidor(c, { cep: "a-cep", rua: "a-rua", numero: "a-num", bairro: "a-bairro", cidade: "a-cidade", uf: "a-uf" })) { alerta(fa, "Confira os campos marcados."); return; }
        alerta(fa, err && err.status ? msg(err) : "Não deu para salvar agora. Seus dados continuam na tela, tente de novo.");
      });
    });

    /* Meus pedidos: 5 por vez, do mais novo ao mais antigo */
    var POR = 5;
    function linha(o) {
      return '<li class="acc-order">' +
        '<div class="acc-order__info"><p class="acc-order__n">Pedido nº ' + esc(o.numero) + '</p><p class="small muted">' + esc(dataBR(o.criadoEm)) + " · " + money(o.total) + "</p></div>" +
        seloPedido(o) +
        '<a class="link acc-order__ver" href="pedido.html?id=' + encodeURIComponent(o.id) + '">Ver pedido<span class="sr-only"> nº ' + esc(o.numero) + "</span></a></li>";
    }
    function pedidos() {
      var prox = pagina + 1;
      mais.hidden = true;
      var wait = document.createElement("p");
      wait.className = "muted"; wait.setAttribute("data-ped-wait", ""); wait.textContent = "Carregando seus pedidos…";
      var velho = $("[data-ped-erro]", lista); if (velho) velho.parentNode.removeChild(velho);
      lista.appendChild(wait);
      API.conta.pedidos({ pagina: prox, porPagina: POR }).then(function (r) {
        wait.parentNode.removeChild(wait);
        var itens = (r && r.itens) || [];
        if (prox === 1 && !itens.length) {
          lista.innerHTML = '<div class="acc-vazio"><p>Você ainda não comprou. Quando comprar, o pedido aparece aqui.</p><a class="btn" href="index.html#vitrine">Ver a vitrine</a></div>';
          return;
        }
        var ul = $("ul.acc-orders", lista);
        if (!ul) { ul = document.createElement("ul"); ul.className = "acc-orders"; lista.appendChild(ul); }
        ul.insertAdjacentHTML("beforeend", itens.map(linha).join(""));
        pagina = prox; mostrados += itens.length;
        mais.hidden = !(r.total > mostrados && itens.length);
        if (prox > 1 && itens.length) { var novo = ul.children[mostrados - itens.length]; if (novo) $("a", novo).focus(); }
      }, function (e) {
        wait.parentNode.removeChild(wait);
        if (e && e.status === 401) { irParaLogin(); return; }
        lista.insertAdjacentHTML("beforeend", '<div class="acc-vazio" data-ped-erro><p>Não deu para carregar seus pedidos.</p><button class="btn btn--sm" type="button" data-ped-retry>Tentar de novo</button></div>');
      });
    }
    mais.addEventListener("click", pedidos);
    lista.addEventListener("click", function (e) { if (e.target.closest("[data-ped-retry]")) pedidos(); });

    /* Sair */
    $("[data-sair]").addEventListener("click", function () {
      var b = this;
      espera(b, true, "Saindo…");
      API.auth.logout().then(null, function () {}).then(function () { location.replace("entrar.html?saiu=1"); });
    });

    carregar();
  }

  /* ================= pedido.html?id= ================= */
  function frase(st, tipo) {
    return {
      aguardando_pagamento: "Pedido feito. Falta o pagamento.",
      pago: "Pagamento confirmado. Estamos preparando o seu pedido.",
      /* PROVISÓRIO: confirmar com a cliente se "embalado" é o passo real da loja */
      separado: "Seu pedido está separado e embalado.",
      enviado: tipo === "correio" ? "Seu pedido foi enviado pelo correio. Use o código para acompanhar." : "Seu pedido saiu para entrega.",
      cancelado: "Pedido cancelado. Se foi um engano, fale com a gente no WhatsApp.",
      pagamento_recusado: "O pagamento não foi aprovado. Você pode tentar de novo com outro cartão ou pelo Pix.",
      expirado: "O tempo para pagar acabou e o pedido foi encerrado. Você pode fazer um novo."
    }[st] || "";
  }
  function copiar(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise(function (ok, nok) {
      var t = document.createElement("textarea");
      t.value = txt; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var deu = false; try { deu = document.execCommand("copy"); } catch (e) { deu = false; }
      document.body.removeChild(t);
      if (deu) ok(); else nok();
    });
  }
  function paginaPedido() {
    var pg = $("[data-pedido-pg]");
    if (!pg) return;
    var id = param("id");

    function erro(titulo, texto, acts) {
      $("[data-wait]").hidden = true; $("[data-on]").hidden = true; $("[data-asaas]").hidden = true;
      $("[data-erro-tit]").textContent = titulo;
      $("[data-erro-txt]").textContent = texto;
      $("[data-erro-acts]").innerHTML = acts;
      $("[data-erro]").hidden = false;
    }
    function naoAchou() { erro("Pedido não encontrado", "Não achamos este pedido na sua conta.", '<a class="btn" href="conta.html#pedidos">Ver meus pedidos</a>'); }

    function render(o) {
      var ent = o.entrega || {}, pag = o.pagamento || {}, saida = SAIDAS.indexOf(o.status) >= 0;
      document.title = "Pedido " + o.numero + " | Aero Ótica";
      $("[data-feito]").textContent = "Feito em " + dataBR(o.criadoEm);
      $("[data-titulo]").textContent = "Pedido nº " + o.numero;
      $("[data-selo]").innerHTML = seloPedido(o);

      /* Pagar agora (o checkout abre direto no pagamento deste pedido) */
      var pagar = $("[data-pagar]");
      pagar.hidden = o.status !== "aguardando_pagamento";
      /* PROVISÓRIO: o prazo da reserva do estoque é do back-end */
      if (!pagar.hidden) pagar.innerHTML = "<p>Este pedido ainda não foi pago. O estoque fica reservado por pouco tempo.</p>" +
        '<a class="btn" href="checkout.html?pedido=' + encodeURIComponent(o.id) + '">Pagar agora</a>';

      /* Linha do tempo: aguardando → pago → separado → enviado; datas do historico */
      var quando = {};
      (o.historico || []).forEach(function (h) { quando[h.status] = h.em; });
      var atual = saida ? -1 : PASSOS.indexOf(o.status);
      $("[data-tl]").innerHTML = PASSOS.map(function (p, i) {
        var feito = saida ? !!quando[p] : i < atual, eAtual = i === atual;
        var cls = eAtual ? "is-atual" : feito ? "is-feito" : "";
        var data = (feito || eAtual) && quando[p] ? '<span class="tl__data">' + esc(dataBR(quando[p])) + "</span>" : "";
        return '<li class="tl__p ' + cls + '"' + (eAtual ? ' aria-current="step"' : "") + '><span class="tl__dot" aria-hidden="true"></span>' +
          '<div><p class="tl__t">' + esc(STATUS_TXT[p]) + (eAtual ? '<span class="sr-only"> (Etapa atual)</span>' : "") + "</p>" + data +
          (eAtual ? '<p class="tl__f">' + esc(frase(p, ent.tipo)) + "</p>" : "") + "</div></li>";
      }).join("");
      var s = $("[data-saida]");
      s.hidden = !saida;
      var est = estornoDe(o);
      if (saida) s.innerHTML = "<strong>" + esc(STATUS_TXT[o.status]) + (quando[o.status] ? " em " + esc(dataBR(quando[o.status])) : "") + ".</strong> " +
        esc(est === "feito" ? "O valor foi estornado para a forma de pagamento que você usou." : est === "andamento" ? "O estorno do valor está em andamento, pela mesma forma de pagamento." : frase(o.status));

      /* Rastreio: só correio, depois de pago */
      var ras = $("[data-rastreio]"), rc = $("[data-rastreio-c]");
      var mostraRas = ent.tipo === "correio" && ["pago", "separado", "enviado"].indexOf(o.status) >= 0;
      ras.hidden = !mostraRas;
      if (mostraRas) {
        if (ent.rastreio) {
          /* PROVISÓRIO: link de rastreio dos Correios com o código; confirmar se a página abre já com o objeto */
          rc.innerHTML = '<p>Código: <strong class="acc-code">' + esc(ent.rastreio) + "</strong></p>" +
            '<div class="co-alert__acts"><a class="btn btn--sm" href="https://rastreamento.correios.com.br/app/index.php?objetos=' + encodeURIComponent(ent.rastreio) + '" target="_blank" rel="noopener">Rastrear nos Correios</a>' +
            '<button class="btn btn--sm btn--light" type="button" data-copiar="' + esc(ent.rastreio) + '">Copiar código</button></div>' +
            '<p class="sr-only" role="status" data-copiado></p>';
        } else {
          rc.innerHTML = '<p class="muted">O código de rastreio aparece aqui quando o pedido for enviado.</p>';
        }
      }

      /* Itens e total */
      $("[data-itens]").innerHTML = (o.itens || []).map(function (i) {
        return "<li><span>" + esc(i.quantidade) + "x " + esc(i.nome) + "</span><span>" + money(i.quantidade * i.precoUnit) + "</span></li>";
      }).join("");
      $("[data-tot]").innerHTML = "<div><dt>Subtotal</dt><dd>" + money(o.subtotal) + "</dd></div>" +
        "<div><dt>Frete</dt><dd>" + esc(freteTxt(o.frete)) + "</dd></div>" +
        '<div class="acc-tot__total"><dt>Total</dt><dd>' + money(o.total) + (o.frete === null ? " + frete" : "") + "</dd></div>";

      /* Entrega */
      var end = esc(ent.rua) + ", " + esc(ent.numero) + (ent.complemento ? " " + esc(ent.complemento) : "") + ", " + esc(ent.bairro) + ", " + esc(ent.cidade) + " - " + esc(ent.uf);
      /* PROVISÓRIO: prazos da loja (2 dias úteis em Goiânia e região, 7 fora) */
      $("[data-entrega]").innerHTML = "<p>Entrega para " + end + "</p>" + (ent.cep ? '<p class="small muted">CEP ' + esc(A.maskCep(ent.cep)) + "</p>" : "") +
        (!saida && o.status !== "enviado" && ent.prazo ? '<p class="acc-prazo">Previsão de entrega: ' + esc(dataBR(ent.prazo)) + "</p>" : "");

      /* Pagamento */
      $("[data-pagamento]").textContent = (pag.metodo === "cartao" ? "Cartão de crédito em " + (pag.parcelas || 1) + "x" : "Pix") +
        (est === "feito" ? ". Valor estornado" + (pag.estornadoEm ? " em " + dataBR(pag.estornadoEm) : "") + "." : est === "andamento" ? ". Estorno em andamento." : "");

      /* WhatsApp da loja */
      $("[data-wa]").href = A.wa(o.status === "aguardando_pagamento"
        ? "Olá, Aero Ótica! Preciso de ajuda com o pagamento do pedido nº " + o.numero + "."
        : "Olá, Aero Ótica! Tenho uma dúvida sobre o pedido nº " + o.numero + ".");

      $("[data-wait]").hidden = true; $("[data-erro]").hidden = true; $("[data-asaas]").hidden = true; $("[data-on]").hidden = false;
    }

    /* ---------- volta da página de pagamento do Asaas (contrato v1.5 §6) ----------
       Confirmando → aprovado (a confirmação do checkout, com o selo da Toga e o WhatsApp) · não aprovado · tempo esgotado.
       Consulta AeroAPI.pedidos.get a cada 5 s, por até 2 min. Quem confirma é o webhook no servidor, nunca a volta. */
    var ASAAS_A_CADA = 5000, ASAAS_LIMITE = 120000, asaasPedido = null, asaasTimer = null;
    function semRetorno() { try { history.replaceState(null, "", "pedido.html?id=" + encodeURIComponent(id)); } catch (e) { /* file:// em alguns navegadores */ } }
    function asaasEstado(q, o) {
      var box = $("[data-asaas]"), atual = $('[data-asaas-st="' + q + '"]', box);
      $("[data-wait]").hidden = true; $("[data-on]").hidden = true; $("[data-erro]").hidden = true;
      if (q === "aprovado") {
        A.pedidoOk(atual, o);
        if (A.esvaziarCarrinhoDe) A.esvaziarCarrinhoDe(o.id);   /* m800.js: só se este pedido saiu do carrinho atual */
        document.title = "Pedido confirmado | Aero Ótica";
      } else if (q === "recusado") {
        /* pedido ainda aberto: Pix e nova cobrança no mesmo pedido; pedido encerrado: volta ao checkout com o carrinho */
        $("[data-asaas-pix]", box).href = o.status === "aguardando_pagamento" ? "checkout.html?pedido=" + encodeURIComponent(o.id) : "checkout.html";
        $("[data-asaas-erro]", box).hidden = true;
        document.title = "Pagamento não aprovado | Aero Ótica";
      } else if (q === "tempo") document.title = (o ? "Pedido " + o.numero : "Pedido") + " | Aero Ótica";
      $$("[data-asaas-st]", box).forEach(function (d) { d.hidden = d !== atual; });
      box.hidden = false;
      if (q !== "confirmando") {
        semRetorno();
        var h = $("h1", atual); if (h) h.focus();
      }
    }
    function confirmarAsaas() {
      var ini = Date.now();
      clearTimeout(asaasTimer);
      asaasEstado("confirmando");
      document.title = "Confirmando pagamento | Aero Ótica";
      function seguir() {
        if (Date.now() - ini >= ASAAS_LIMITE) { asaasEstado("tempo", asaasPedido); return; }
        asaasTimer = setTimeout(checar, ASAAS_A_CADA);
      }
      function checar() {
        API.pedidos.get(id).then(function (o) {
          asaasPedido = o;
          $("[data-asaas-num]").textContent = "Pedido nº " + o.numero + ". Estamos esperando a resposta do Asaas.";
          var pg2 = o.pagamento || {};
          if (["pago", "separado", "enviado"].indexOf(o.status) >= 0) { asaasEstado("aprovado", o); return; }
          if (o.status === "pagamento_recusado" || (o.status === "aguardando_pagamento" && pg2.status === "recusado")) { asaasEstado("recusado", o); return; }
          if (o.status !== "aguardando_pagamento") { semRetorno(); render(o); return; }   /* expirado ou cancelado: o pedido explica */
          seguir();
        }, function (e) {
          if (e && e.status === 401) { irParaLogin(); return; }
          if (e && (e.status === 404 || e.codigo === "nao_encontrado")) { naoAchou(); return; }
          seguir();   /* sem conexão: tenta de novo até o limite */
        });
      }
      checar();
    }
    function tentarDeNovo(btn) {
      var o = asaasPedido, err = $("[data-asaas-erro]");
      if (!o || o.status !== "aguardando_pagamento") { location.href = "checkout.html"; return; }
      err.hidden = true;
      espera(btn, true, "Abrindo o pagamento…");
      /* nova cobrança no mesmo pedido (contrato v1.5 §6, passo 3) */
      API.pedidos.pagar(o.id, { metodo: "cartao", parcelas: (o.pagamento && o.pagamento.parcelas) || 1 }).then(function (r) {
        if (r && r.redirecionarPara) { location.assign(r.redirecionarPara); return; }
        espera(btn, false); semRetorno(); carregar();
      }, function (e) {
        espera(btn, false);
        if (e && e.status === 401) { irParaLogin(); return; }
        if (e && e.status === 409) { semRetorno(); carregar(); return; }
        err.textContent = msg(e); err.hidden = false;
      });
    }

    function carregar() {
      if (!id) { naoAchou(); return; }
      if (param("retorno") === "asaas" && !asaasPedido) { confirmarAsaas(); return; }
      $("[data-wait]").hidden = false; $("[data-erro]").hidden = true;
      API.conta.pedido(id).then(render, function (e) {
        if (e && e.status === 401) { irParaLogin(); return; }
        if (e && (e.status === 404 || e.codigo === "nao_encontrado")) { naoAchou(); return; }
        erro("Pedido", "Não deu para carregar este pedido.", '<button class="btn" type="button" data-ped-retry>Tentar de novo</button>');
      });
    }
    pg.addEventListener("click", function (e) {
      if (e.target.closest("[data-ped-retry]")) { carregar(); return; }
      var tn = e.target.closest("[data-asaas-tentar]");
      if (tn) { if (!tn.disabled) tentarDeNovo(tn); return; }
      var c = e.target.closest("[data-copiar]");
      if (c) {
        copiar(c.getAttribute("data-copiar")).then(function () {
          c.textContent = "Código copiado."; $("[data-copiado]").textContent = "Código copiado.";
          setTimeout(function () { c.textContent = "Copiar código"; }, 2500);
        }, function () { /* sem área de transferência: o código está na tela para copiar à mão */ });
      }
    });
    carregar();
  }

  A.ready(function () {
    paginaEntrar();
    paginaEsqueci();
    paginaRedefinir();
    paginaConfirmar();
    paginaConta();
    paginaPedido();
  });
})();
