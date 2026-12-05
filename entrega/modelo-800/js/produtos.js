/* Aero Ótica — aba Produtos do painel (etapa 6, FARLO-55). Substitui a aba Estoque da demo v5.
   Dados só pelo AeroAPI.admin: produtos, criarProduto, salvarProduto, apagarProduto, enviarFoto, apagarFoto, ajustarEstoque.
   Preço em centavos (contrato §1). Textos: .site-build/copy/textos-entrega.md §3.4. Usa A.painel (js/painel.js) para 401/403 e confirmação. */
(function () {
  "use strict";
  var A = window.AERO, API = window.AeroAPI;
  if (!A || !API) return;

  var ACABANDO = 2;   /* provisório (Nami §3.4): "Acabando" = 1 ou 2 no estoque */
  var CATS = { armacoes: "Armações", sol: "Óculos de sol" };
  var LINHAS = { propria: "Marca própria", grife: "Grife" };
  var FILTROS = [{ id: "", nome: "Todos" }, { id: "ativos", nome: "Ativos" }, { id: "inativos", nome: "Inativos" }, { id: "esgotados", nome: "Esgotados" }, { id: "acabando", nome: "Acabando" }];
  var S = { estado: "inicio", lista: [], q: "", f: "", erro: "", edit: null, entrada: null };

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return A.esc(s == null ? "" : s); }
  function money(c) { return API.centavos(c || 0); }
  function P() { return A.painel; }
  function sem(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function acha(id) { return S.lista.filter(function (p) { return p.id === id; })[0]; }
  function trocar(p) {
    var achou = false;
    S.lista = S.lista.map(function (x) { if (x.id === p.id) { achou = true; return p; } return x; });
    if (!achou) S.lista.unshift(p);
  }
  function situacao(p) { return !p.ativo ? "inativo" : p.estoque === 0 ? "esgotado" : p.estoque <= ACABANDO ? "acabando" : "ativo"; }
  var SIT_TXT = { ativo: "Ativo", inativo: "Inativo", esgotado: "Esgotado", acabando: "Acabando" };
  function seloSit(p) { var s = situacao(p); return '<span class="psit psit--' + s + '">' + SIT_TXT[s] + "</span>"; }
  /* espaço de imagem do painel (Nami §5): "Sem foto ainda · 4:5" */
  function semFoto() {
    return '<span class="ph-img" style="--ph-ratio: 4 / 5" role="img" aria-label="Espaço para imagem: este produto ainda não tem foto, 4:5"><span class="ph-img__txt">Espaço para imagem<br><small>Sem foto ainda · 4:5</small></span></span>';
  }
  function miniatura(p) {
    var f = p.fotos && p.fotos[0];
    return f && f.url ? '<img src="' + esc(f.url) + '" width="56" height="70" alt="" loading="lazy" decoding="async">' : semFoto();
  }

  /* ---------- lista ---------- */
  function filtrar() {
    var q = sem(S.q.trim());
    return S.lista.filter(function (p) {
      if (S.f === "ativos" && !p.ativo) return false;
      if (S.f === "inativos" && p.ativo) return false;
      if (S.f === "esgotados" && p.estoque !== 0) return false;
      if (S.f === "acabando" && !(p.estoque > 0 && p.estoque <= ACABANDO)) return false;
      if (q && sem(p.nome + " " + (p.marca || "")).indexOf(q) < 0) return false;
      return true;
    });
  }
  function linha(p) {
    var s = situacao(p), aberta = S.entrada === p.id;
    return '<li class="prow prow--' + s + '" data-prow="' + esc(p.id) + '">' +
      '<span class="prow__img">' + miniatura(p) + "</span>" +
      '<div class="prow__info"><p class="prow__name">' + esc(p.nome) + " " + seloSit(p) + "</p>" +
        '<p class="prow__meta">' + esc(CATS[p.categoria] || p.categoria) + " · " + esc(LINHAS[p.linha] || p.linha) + (p.marca ? " · " + esc(p.marca) : "") + "</p></div>" +
      '<p class="prow__price"><span class="prow__k">Preço </span>' + money(p.preco) + "</p>" +
      '<p class="prow__qty"><span class="prow__k">Estoque </span><strong>' + p.estoque + "</strong></p>" +
      '<div class="prow__acts">' +
        '<button class="btn btn--sm" type="button" data-p-vendi="' + esc(p.id) + '" aria-describedby="pv-h-' + esc(p.id) + '"' + (p.estoque === 0 ? ' aria-disabled="true"' : "") + ">Vendi na loja</button>" +
        '<button class="btn btn--sm btn--light" type="button" data-p-entrada="' + esc(p.id) + '" aria-expanded="' + aberta + '" aria-controls="pe-' + esc(p.id) + '">Entrada de estoque</button>' +
        '<button class="btn btn--sm btn--light" type="button" data-p-edit="' + esc(p.id) + '">Editar<span class="sr-only"> ' + esc(p.nome) + "</span></button>" +
      "</div>" +
      '<p class="sr-only" id="pv-h-' + esc(p.id) + '">Tira 1 do estoque. Use quando vender uma peça no balcão.</p>' +
      '<div class="prow__in" id="pe-' + esc(p.id) + '"' + (aberta ? "" : " hidden") + ">" +
        '<div class="field"><label for="pe-q-' + esc(p.id) + '">Quantas peças chegaram?</label>' +
          '<div class="prow__inbox"><input id="pe-q-' + esc(p.id) + '" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" data-p-entrada-q="' + esc(p.id) + '" aria-describedby="pe-e-' + esc(p.id) + '">' +
          '<button class="btn btn--sm" type="button" data-p-entrada-ok="' + esc(p.id) + '">Registrar entrada</button></div>' +
          '<span class="err" id="pe-e-' + esc(p.id) + '">Informe um número inteiro maior que zero.</span></div>' +
      "</div>" +
      '<p class="prow__msg" role="status" data-p-msg="' + esc(p.id) + '"></p>' +
    "</li>";
  }
  function render() {
    var box = $("[data-prod-wrap]");
    if (!box) return;
    var ok = S.estado === "ok", tem = ok && S.lista.length > 0;
    var n = function (v) { return ok ? v : "–"; };
    var c = { ativos: 0, acabando: 0, esgotados: 0 };
    S.lista.forEach(function (p) { if (p.ativo) c.ativos++; if (p.estoque === 0) c.esgotados++; else if (p.estoque <= ACABANDO) c.acabando++; });
    $("[data-prod-stats]").innerHTML =
      '<li class="stat"><span class="stat__n">' + n(S.lista.length) + '</span><span class="stat__l">Produtos</span></li>' +
      '<li class="stat"><span class="stat__n">' + n(c.ativos) + '</span><span class="stat__l">Ativos</span></li>' +
      '<li class="stat stat--late"><span class="stat__n">' + n(c.acabando) + '</span><span class="stat__l">Acabando</span></li>' +
      '<li class="stat stat--late"><span class="stat__n">' + n(c.esgotados) + '</span><span class="stat__l">Esgotados</span></li>';
    $("[data-prod-filters]").hidden = !tem;
    $("[data-prod-filter]").innerHTML = FILTROS.map(function (f) {
      return '<button class="chip" type="button" data-p-f="' + f.id + '" aria-pressed="' + (S.f === f.id) + '">' + f.nome + "</button>";
    }).join("");
    var busca = $("[data-prod-search]");
    if (busca.value !== S.q) busca.value = S.q;
    var lista = $("[data-prod-list]"), conta = $("[data-prod-count]");
    if (S.estado === "erro") { conta.textContent = ""; lista.innerHTML = '<div class="cstate cstate--erro" role="alert"><p class="cstate__t">Não deu para carregar os produtos.</p><p class="cstate__p">' + esc(S.erro) + '</p><button class="btn btn--sm" type="button" data-p-retry>Tentar de novo</button></div>'; return; }
    if (!ok) { conta.textContent = ""; lista.innerHTML = '<div class="cstate" role="status"><span class="cspin" aria-hidden="true"></span><p class="cstate__t">Carregando produtos…</p></div>'; return; }
    if (!S.lista.length) { conta.textContent = ""; lista.innerHTML = '<div class="cstate"><p class="cstate__t">Nenhum produto ainda. Clique em "Novo produto" para cadastrar o primeiro.</p></div>'; return; }
    var l = filtrar();
    conta.textContent = l.length === S.lista.length ? plural(l.length, "produto", "produtos") : l.length + " de " + plural(S.lista.length, "produto", "produtos");
    lista.innerHTML = l.length ? '<ul class="plist">' + l.map(linha).join("") + "</ul>" : '<div class="cstate"><p class="cstate__t">Nenhum produto com esses filtros. Tente outra busca.</p></div>';
  }
  function carregar() {
    if (S.estado !== "ok") { S.estado = "carregando"; render(); }
    return P().chamar(API.admin.produtos({})).then(function (r) {
      S.lista = r.itens || []; S.estado = "ok"; render();
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      S.estado = "erro"; S.erro = P().msg(e); render();
    });
  }
  /* redesenha uma linha só, mantendo o foco e a mensagem */
  function linhaNova(id, foco, txt) {
    render();
    var li = $('[data-prow="' + id + '"]');
    if (!li) return;
    if (txt) li.querySelector("[data-p-msg]").textContent = txt;
    var el = foco && li.querySelector(foco);
    if (el) el.focus();
  }

  function vendi(id) {
    var p = acha(id); if (!p) return;
    if (p.estoque === 0) { linhaNova(id, "[data-p-vendi]", "Este produto já está sem estoque."); return; }
    var b = $('[data-p-vendi="' + id + '"]'); b.disabled = true;
    P().chamar(API.admin.ajustarEstoque(id, -1, "venda na loja")).then(function (np) {
      trocar(np); linhaNova(id, "[data-p-vendi]", "Estoque de " + np.nome + ": " + np.estoque + ".");
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      b.disabled = false; $('[data-p-msg="' + id + '"]').textContent = P().msg(e);
    });
  }
  function entrada(id) {
    var inp = $('[data-p-entrada-q="' + id + '"]'), q = +A.digits(inp.value);
    if (!(q > 0)) { A.mark(inp, true); inp.focus(); return; }
    var b = $('[data-p-entrada-ok="' + id + '"]'); b.disabled = true; b.textContent = "Salvando…";
    P().chamar(API.admin.ajustarEstoque(id, q, "entrada")).then(function (np) {
      trocar(np); S.entrada = null;
      linhaNova(id, "[data-p-entrada]", "Entrada registrada. Estoque de " + np.nome + ": " + np.estoque + ".");
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      b.disabled = false; b.textContent = "Registrar entrada"; $('[data-p-msg="' + id + '"]').textContent = P().msg(e);
    });
  }

  /* ---------- formulário criar / editar ---------- */
  function reais(c) { return c ? (c / 100).toFixed(2).replace(".", ",") : ""; }
  function centavos(v) {
    var s = String(v || "").replace(/\s|R\$/g, "");
    if (/,/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * 100);
  }
  function campo(id, rotulo, ajuda, erro, input) {
    return '<div class="field"><label for="' + id + '">' + rotulo + "</label>" + input +
      (ajuda ? '<span class="help" id="' + id + '-h">' + ajuda + "</span>" : "") +
      (erro ? '<span class="err" id="' + id + '-e">' + erro + "</span>" : "") + "</div>";
  }
  function desc(id, ajuda, erro) { return ' aria-describedby="' + [ajuda ? id + "-h" : "", erro ? id + "-e" : ""].join(" ").trim() + '"'; }
  function form(p) {
    var novo = !p;
    p = p || { nome: "", categoria: "", linha: "", marca: "", preco: 0, descricao: "", estoque: 0, ativo: true, fotos: [] };
    var opt = function (m, v) { return '<option value="">Escolha</option>' + Object.keys(m).map(function (k) { return '<option value="' + k + '"' + (v === k ? " selected" : "") + ">" + m[k] + "</option>"; }).join(""); };
    return '<p class="od__msg" role="status" data-pf-msg></p>' +
      '<form class="form pform" data-pform novalidate>' +
        '<p class="alert" role="alert" data-pf-alert hidden></p>' +
        campo("pf-nome", "Nome", "Como aparece no site.", "Informe o nome do produto.", '<input id="pf-nome" name="nome" type="text" maxlength="120" autocomplete="off" required value="' + esc(p.nome) + '"' + desc("pf-nome", 1, 1) + ">") +
        '<div class="pform__2">' +
          campo("pf-cat", "Categoria", "Armações ou Óculos de sol.", "Escolha a categoria.", '<select id="pf-cat" name="categoria" required' + desc("pf-cat", 1, 1) + ">" + opt(CATS, p.categoria) + "</select>") +
          campo("pf-linha", "Linha", "Marca própria ou Grife.", "Escolha a linha.", '<select id="pf-linha" name="linha" required' + desc("pf-linha", 1, 1) + ">" + opt(LINHAS, p.linha) + "</select>") +
        "</div>" +
        '<div data-pf-marca' + (p.linha === "grife" ? "" : " hidden") + ">" +
          campo("pf-marca", "Marca", "Só para a linha Grife.", "Informe a marca da grife.", '<input id="pf-marca" name="marca" type="text" maxlength="60" autocomplete="off" value="' + esc(p.marca || "") + '"' + desc("pf-marca", 1, 1) + ">") +
        "</div>" +
        '<div class="pform__2">' +
          campo("pf-preco", "Preço (R$)", "Valor de venda, em reais.", "Informe um preço maior que zero.", '<input id="pf-preco" name="preco" type="text" inputmode="decimal" autocomplete="off" placeholder="189,90" required value="' + reais(p.preco) + '"' + desc("pf-preco", 1, 1) + ">") +
          campo("pf-est", "Estoque", "Quantas peças tem agora.", "Informe um número inteiro, de 0 para cima.", '<input id="pf-est" name="estoque" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="' + (p.estoque || 0) + '"' + desc("pf-est", 1, 1) + ">") +
        "</div>" +
        campo("pf-desc", "Descrição", "Texto curto sobre a peça.", "", '<textarea id="pf-desc" name="descricao" rows="3" maxlength="600"' + desc("pf-desc", 1, 0) + ">" + esc(p.descricao || "") + "</textarea>") +
        '<div class="check-wrap"><label class="check"><input type="checkbox" name="ativo"' + (p.ativo ? " checked" : "") + ' aria-describedby="pf-ativo-h"><span>Mostrar no site</span></label>' +
          '<p class="help pform__h" id="pf-ativo-h">Desmarque para esconder a peça sem apagar.</p></div>' +
        '<div class="pform__b"><button class="btn" type="submit">Salvar produto</button><button class="btn btn--light" type="button" data-pf-cancel>Cancelar</button></div>' +
      "</form>" +
      (novo ? "" : fotos(p) + '<section class="pform__sec pform__del" aria-labelledby="pf-del-t"><h3 class="cf__h" id="pf-del-t">Apagar</h3><button class="btn btn--danger btn--sm" type="button" data-pf-del>Apagar produto</button></section>');
  }
  function fotos(p) {
    var l = p.fotos || [];
    return '<section class="pform__sec" aria-labelledby="pf-fotos-t" data-pf-fotos><h3 class="cf__h" id="pf-fotos-t">Fotos</h3>' +
      '<p class="help">JPG, PNG ou WebP, até 5 MB. A primeira é a foto principal.</p>' +
      (l.length ? '<ul class="pfotos">' + l.map(function (f, i) {
        return '<li><img src="' + esc(f.url) + '" width="120" height="150" alt="' + esc(f.alt || p.nome) + (i ? "" : ", foto principal") + '">' +
          '<button class="btn btn--sm btn--light" type="button" data-pf-foto-rm="' + i + '">Remover foto<span class="sr-only"> ' + (i + 1) + "</span></button></li>";
      }).join("") + "</ul>"
        : '<div class="pfotos__ph">' + semFoto() + '<p class="help">O site mostra este espaço até você enviar uma foto.</p></div>') +
      '<label class="btn btn--sm btn--ghost pfotos__up"><input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" data-pf-foto>Enviar foto</label>' +
      '<p class="cf__msg" role="status" data-pf-foto-msg></p></section>';
  }
  function abrirForm(id) {
    var p = id ? acha(id) : null;
    S.edit = p ? p.id : null;
    $("#product-title").textContent = p ? "Editar produto" : "Novo produto";
    $("[data-product-body]").innerHTML = form(p);
    var m = $("#product-modal");
    if (m.hidden) A.openModal(m);
    setTimeout(function () { var i = $("#pf-nome"); if (i) i.focus(); }, 40);
  }
  function redesenharForm(txt) {
    var p = acha(S.edit);
    $("#product-title").textContent = "Editar produto";
    $("[data-product-body]").innerHTML = form(p);
    if (txt) $("[data-pf-msg]").textContent = txt;
  }
  function marca(id, bad, texto) {
    var i = document.getElementById(id), e = document.getElementById(id + "-e");
    if (e) { if (!e.hasAttribute("data-padrao")) e.setAttribute("data-padrao", e.textContent); e.textContent = texto || e.getAttribute("data-padrao"); }
    return A.mark(i, bad);
  }
  function salvar(f) {
    var al = $("[data-pf-alert]"); al.hidden = true;
    var d = {
      nome: f.nome.value.trim(), categoria: f.categoria.value, linha: f.linha.value,
      marca: f.linha.value === "grife" ? f.marca.value.trim() : null,
      preco: centavos(f.preco.value), descricao: f.descricao.value.trim(),
      estoque: f.estoque.value.trim() === "" ? NaN : +A.digits(f.estoque.value), ativo: f.ativo.checked
    };
    var ok = true;
    ok = marca("pf-nome", !d.nome) && ok;
    ok = marca("pf-cat", !d.categoria) && ok;
    ok = marca("pf-linha", !d.linha) && ok;
    if (d.linha === "grife") ok = marca("pf-marca", !d.marca) && ok;
    ok = marca("pf-preco", !(d.preco > 0)) && ok;
    ok = marca("pf-est", !(d.estoque >= 0) || !/^\d+$/.test(f.estoque.value.trim())) && ok;
    if (!ok) { var inv = $('.pform [aria-invalid="true"]'); if (inv) inv.focus(); return; }
    var btn = f.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "Salvando…";
    var novo = !S.edit;
    P().chamar(novo ? API.admin.criarProduto(d) : API.admin.salvarProduto(S.edit, d)).then(function (p) {
      trocar(p); S.edit = p.id; render();
      redesenharForm(novo ? "Produto criado." : "Produto salvo.");
      $("#product-title").setAttribute("tabindex", "-1"); $("#product-title").focus();
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      btn.disabled = false; btn.textContent = "Salvar produto";
      var mapa = { nome: "pf-nome", categoria: "pf-cat", linha: "pf-linha", marca: "pf-marca", preco: "pf-preco", estoque: "pf-est" }, primeiro = null;
      Object.keys((e && e.campos) || {}).forEach(function (k) { if (mapa[k]) { marca(mapa[k], true, e.campos[k]); if (!primeiro) primeiro = document.getElementById(mapa[k]); } });
      if (primeiro) { primeiro.focus(); return; }
      al.textContent = P().msg(e); al.hidden = false;
    });
  }
  function enviarFoto(inp) {
    var arq = inp.files && inp.files[0], m = $("[data-pf-foto-msg]");
    if (!arq) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arq.type)) { m.textContent = "Use JPG, PNG ou WebP."; inp.value = ""; return; }
    if (arq.size > 5 * 1024 * 1024) { m.textContent = "A foto passa de 5 MB."; inp.value = ""; return; }
    m.textContent = "Enviando…";
    P().chamar(API.admin.enviarFoto(S.edit, arq)).then(function (p) {
      trocar(p); render(); redesenharForm();
      $("[data-pf-foto-msg]").textContent = "Foto enviada.";
      var up = $("[data-pf-foto]"); if (up) up.focus();
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      inp.value = "";
      m.textContent = e && e.codigo === "sem_espaco" ? "Sem espaço no navegador para guardar a foto." : P().msg(e);
    });
  }
  function removerFoto(i) {
    var id = S.edit;
    P().confirmar({
      titulo: "Remover esta foto?", texto: "Ela sai do site.", sim: "Remover",
      acao: function () { return P().chamar(API.admin.apagarFoto(id, i)); },
      depois: function (p) {
        trocar(p); render(); redesenharForm();
        $("[data-pf-foto-msg]").textContent = "Foto removida.";
        var up = $("[data-pf-foto]"); if (up) up.focus();
      }
    });
  }
  function apagar() {
    var p = acha(S.edit); if (!p) return;
    P().confirmar({
      titulo: "Apagar “" + p.nome + "”?",
      texto: "O produto some do painel e do site e não dá para desfazer. Se você só quer esconder, desmarque “Mostrar no site”.",
      sim: "Apagar produto",
      acao: function () { return P().chamar(API.admin.apagarProduto(p.id)); },
      depois: function () {
        S.lista = S.lista.filter(function (x) { return x.id !== p.id; });
        S.edit = null;
        var m = $("#product-modal"); m.hidden = true;
        A.closeModal(m);
        render();
        $("[data-tab-msg]").textContent = "Produto apagado.";
        $("[data-prod-new]").focus();
        carregar(); /* o servidor pode ter só desativado (contrato §7) */
      }
    });
  }

  function eventos() {
    var box = $("[data-prod-wrap]");
    box.addEventListener("click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-p-f]"))) { S.f = b.getAttribute("data-p-f"); render(); $('[data-p-f="' + S.f + '"]').focus(); return; }
      if (t.closest("[data-p-retry]")) { carregar(); return; }
      if ((b = t.closest("[data-p-vendi]"))) { vendi(b.getAttribute("data-p-vendi")); return; }
      if ((b = t.closest("[data-p-entrada-ok]"))) { entrada(b.getAttribute("data-p-entrada-ok")); return; }
      if ((b = t.closest("[data-p-entrada]"))) {
        var id = b.getAttribute("data-p-entrada");
        S.entrada = S.entrada === id ? null : id;
        render();
        var li = $('[data-prow="' + id + '"]');
        var f = S.entrada ? li.querySelector("[data-p-entrada-q]") : li.querySelector("[data-p-entrada]");
        if (f) f.focus();
        return;
      }
      if ((b = t.closest("[data-p-edit]"))) { abrirForm(b.getAttribute("data-p-edit")); }
    });
    box.addEventListener("input", function (e) {
      var t = e.target;
      if (t.matches("[data-prod-search]")) { S.q = t.value; render(); $("[data-prod-search]").focus(); }
      if (t.matches("[data-p-entrada-q]")) { var v = A.digits(t.value).slice(0, 3); if (v !== t.value) t.value = v; A.mark(t, false); }
    });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-p-entrada-q]")) { e.preventDefault(); entrada(e.target.getAttribute("data-p-entrada-q")); }
    });
    $("[data-prod-new]").addEventListener("click", function () { abrirForm(null); });

    var m = $("#product-modal");
    m.addEventListener("submit", function (e) { if (e.target.matches("[data-pform]")) { e.preventDefault(); salvar(e.target); } });
    m.addEventListener("click", function (e) {
      var t = e.target, b;
      if (t.closest("[data-pf-cancel]")) { A.closeModal(m); return; }
      if ((b = t.closest("[data-pf-foto-rm]"))) { removerFoto(+b.getAttribute("data-pf-foto-rm")); return; }
      if (t.closest("[data-pf-del]")) { apagar(); }
    });
    m.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches("[data-pf-foto]")) { enviarFoto(t); return; }
      if (t.name === "linha") { var mb = $("[data-pf-marca]"); mb.hidden = t.value !== "grife"; }
    });
    m.addEventListener("input", function (e) {
      var t = e.target;
      if (t.getAttribute("aria-invalid") === "true") A.mark(t, false);
      if (t.name === "estoque") { var v = A.digits(t.value).slice(0, 3); if (v !== t.value) t.value = v; }
      if (t.name === "preco") { var w = t.value.replace(/[^\d.,]/g, ""); if (w !== t.value) t.value = w; }
    });
  }

  A.produtosUI = {
    mostrar: function () { carregar(); },
    iniciar: function () { if ($("[data-prod-wrap]")) eventos(); }
  };
  A.ready(function () { A.produtosUI.iniciar(); });
})();
