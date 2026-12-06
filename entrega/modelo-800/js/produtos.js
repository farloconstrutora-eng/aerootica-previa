/* Aero Ótica — aba Produtos do painel (etapa 6, FARLO-55). Substitui a aba Estoque da demo v5.
   FARLO-70: foto obrigatória (capa e ordem), preço promocional e tela própria Criar/Editar produto com prévia da loja.
   Dados só pelo AeroAPI.admin: produtos, criarProduto, salvarProduto, apagarProduto, enviarFoto, apagarFoto, ordenarFotos, ajustarEstoque.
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
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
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
  /* lista: com promoção valendo, selo "Promoção" e o preço promocional embaixo do normal riscado */
  function seloPromo(p) { return A.promo(p) ? ' <span class="psit psit--promo">Promoção</span>' : ""; }
  function precoLinha(p) {
    var o = A.promo(p);
    return o ? '<s class="prow__old"><span class="sr-only">De </span>' + money(o.de) + '</s> <span class="prow__promo"><span class="sr-only">por </span>' + money(o.por) + "</span>" : money(p.preco);
  }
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
      '<div class="prow__info"><p class="prow__name">' + esc(p.nome) + " " + seloSit(p) + seloPromo(p) + "</p>" +
        '<p class="prow__meta">' + esc(CATS[p.categoria] || p.categoria) + " · " + esc(LINHAS[p.linha] || p.linha) + (p.marca ? " · " + esc(p.marca) : "") + "</p></div>" +
      '<p class="prow__price"><span class="prow__k">Preço </span>' + precoLinha(p) + "</p>" +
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
      '<li class="stat' + (ok && c.acabando ? " stat--warn" : "") + '"><span class="stat__n">' + n(c.acabando) + '</span><span class="stat__l">Acabando</span></li>' +
      '<li class="stat' + (ok && c.esgotados ? " stat--alert" : "") + '"><span class="stat__n">' + n(c.esgotados) + '</span><span class="stat__l">Esgotados</span></li>';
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

  /* ---------- tela Criar produto / Editar produto, com prévia ao vivo (FARLO-70) ----------
     A tela troca a lista dentro do painel. Fotos, campos e promoção ficam só na tela até "Salvar produto";
     a prévia usa as mesmas peças da loja (aero.js: A.card, A.galeria, A.pdpCabeca, A.preco) e o mesmo CSS. */
  var MAX_FOTOS = 8;
  var T = { /* textos novos: .site-build/copy/textos-entrega.md §3.4 (tela do produto) */
    fotoFalta: "Adicione pelo menos uma foto.",
    promoErro: "O preço promocional precisa ser maior que zero e menor que o preço normal.",
    dataSemPromo: "Preencha o preço promocional ou apague a data.",
    dataPassou: "Escolha hoje ou uma data depois de hoje.",
    salvoNaLoja: "Produto salvo. Já está na loja.",
    salvoEscondido: "Produto salvo e escondido da loja."
  };
  var E = { aberta: false, fotos: [], servidor: [], seq: 0, base: "", aba: "vitrine", previaAberta: false, voltarPop: false, raf: 0 };

  function reais(c) { return c ? (c / 100).toFixed(2).replace(".", ",") : ""; }
  function centavos(v) {
    var s = String(v || "").replace(/\s|R\$/g, "");
    if (/,/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * 100);
  }
  function dataBR(d) { var p = String(d || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  /* * vermelho = obrigatório (o campo leva required/aria-required); "(opcional)" em cinza = opcional (FARLO-71) */
  var AST = ' <span class="ast" aria-hidden="true">*</span>', OPC = ' <span class="opc">(opcional)</span>';
  function campo(id, rotulo, ajuda, erro, input) {
    return '<div class="field"><label for="' + id + '">' + rotulo + "</label>" + input +
      (ajuda ? '<span class="help" id="' + id + '-h">' + ajuda + "</span>" : "") +
      (erro ? '<span class="err" id="' + id + '-e">' + erro + "</span>" : "") + "</div>";
  }
  function desc(id, ajuda, erro) { return ' aria-describedby="' + [ajuda ? id + "-h" : "", erro ? id + "-e" : ""].join(" ").trim() + '"'; }

  function tela(p) {
    var novo = !p;
    p = p || { nome: "", categoria: "", linha: "", marca: "", preco: 0, precoPromocional: null, promocaoAte: null, descricao: "", estoque: 0, ativo: true, fotos: [] };
    var opt = function (m, v) { return '<option value="">Escolha</option>' + Object.keys(m).map(function (k) { return '<option value="' + k + '"' + (v === k ? " selected" : "") + ">" + m[k] + "</option>"; }).join(""); };
    var venceu = p.promocaoAte && p.promocaoAte < A.hoje();
    return '<div class="ped__top">' +
        '<button class="link link--quiet ped__back" type="button" data-ped-back><span aria-hidden="true">← </span>Voltar para Produtos</button>' +
        '<h1 class="title ped__title" id="ped-title" tabindex="-1">' + (novo ? "Criar produto" : "Editar produto") + "</h1>" +
        '<p class="ped__sub">' + (novo ? "Preencha os dados da peça. A prévia mostra como ela vai aparecer na loja." : "Mude o que precisar. A prévia mostra como a peça aparece na loja.") + "</p>" +
      "</div>" +
      '<div class="ped__grid">' +
        '<form class="form pform ped__form" data-pform novalidate>' +
          '<p class="form-req">Campos com <span class="ast">*</span> são obrigatórios.</p>' +
          '<p class="alert" role="alert" data-pf-alert hidden></p>' +
          '<section class="ped__sec" aria-labelledby="pf-fotos-t">' +
            '<h2 class="ped__h" id="pf-fotos-t">Fotos' + AST + '</h2>' +
            '<div class="field pfotos-field" data-pf-fotos-field>' +
              '<p class="help" id="pf-fotos-h">Pelo menos 1 foto, até ' + MAX_FOTOS + '. JPG, PNG ou WebP, até 5 MB cada. A primeira é a capa, a que aparece na vitrine.</p>' +
              '<div data-pf-fotos></div>' +
              '<label class="btn btn--sm btn--ghost pfotos__up"><input class="sr-only" id="pf-fotos" type="file" multiple accept="image/jpeg,image/png,image/webp" data-pf-foto aria-required="true" aria-describedby="pf-fotos-h pf-fotos-e"><span data-pf-up-txt>Adicionar fotos</span></label>' +
              '<span class="err" id="pf-fotos-e">' + T.fotoFalta + "</span>" +
              '<p class="cf__msg" role="status" data-pf-foto-msg></p>' +
            "</div>" +
          "</section>" +
          '<section class="ped__sec" aria-labelledby="pf-dados-t">' +
            '<h2 class="ped__h" id="pf-dados-t">Sobre a peça</h2>' +
            campo("pf-nome", "Nome" + AST, "Como aparece no site.", "Informe o nome do produto.", '<input id="pf-nome" name="nome" type="text" maxlength="120" autocomplete="off" required aria-required="true" value="' + esc(p.nome) + '"' + desc("pf-nome", 1, 1) + ">") +
            '<div class="pform__2">' +
              campo("pf-cat", "Categoria" + AST, "Armações ou Óculos de sol.", "Escolha a categoria.", '<select id="pf-cat" name="categoria" required aria-required="true"' + desc("pf-cat", 1, 1) + ">" + opt(CATS, p.categoria) + "</select>") +
              campo("pf-linha", "Linha" + AST, "Marca própria ou Grife.", "Escolha a linha.", '<select id="pf-linha" name="linha" required aria-required="true"' + desc("pf-linha", 1, 1) + ">" + opt(LINHAS, p.linha) + "</select>") +
            "</div>" +
            '<div data-pf-marca' + (p.linha === "grife" ? "" : " hidden") + ">" +
              campo("pf-marca", "Marca" + AST, "Só para a linha Grife.", "Informe a marca da grife.", '<input id="pf-marca" name="marca" type="text" maxlength="60" autocomplete="off" required aria-required="true" value="' + esc(p.marca || "") + '"' + desc("pf-marca", 1, 1) + ">") +
            "</div>" +
            campo("pf-desc", "Descrição" + OPC, "Texto curto sobre a peça.", "", '<textarea id="pf-desc" name="descricao" rows="3" maxlength="600"' + desc("pf-desc", 1, 0) + ">" + esc(p.descricao || "") + "</textarea>") +
          "</section>" +
          '<section class="ped__sec" aria-labelledby="pf-preco-t">' +
            '<h2 class="ped__h" id="pf-preco-t">Preço</h2>' +
            campo("pf-preco", "Preço (R$)" + AST, "Valor de venda, em reais.", "Informe um preço maior que zero.", '<input id="pf-preco" name="preco" type="text" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="189,90" required aria-required="true" value="' + reais(p.preco) + '"' + desc("pf-preco", 1, 1) + ">") +
            '<div class="pform__2">' +
              campo("pf-promo", "Preço promocional (R$)" + OPC, "Na loja, o preço normal aparece riscado.", T.promoErro, '<input id="pf-promo" name="precoPromocional" type="text" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="149,90" value="' + reais(p.precoPromocional) + '"' + desc("pf-promo", 1, 1) + ">") +
              campo("pf-ate", "Promoção até" + OPC, venceu ? "A promoção venceu em " + dataBR(p.promocaoAte) + ". Troque ou apague a data." : "No dia seguinte volta o preço normal.", T.dataPassou, '<input id="pf-ate" name="promocaoAte" type="date" min="' + A.hoje() + '" value="' + esc(p.promocaoAte || "") + '"' + desc("pf-ate", 1, 1) + ">") +
            "</div>" +
          "</section>" +
          '<section class="ped__sec" aria-labelledby="pf-site-t">' +
            '<h2 class="ped__h" id="pf-site-t">Estoque e loja</h2>' +
            campo("pf-est", "Estoque" + AST, "Quantas peças tem agora.", "Informe um número inteiro, de 0 para cima.", '<input id="pf-est" name="estoque" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" required aria-required="true" value="' + (p.estoque || 0) + '"' + desc("pf-est", 1, 1) + ">") +
            '<div class="check-wrap"><label class="check"><input type="checkbox" name="ativo"' + (p.ativo ? " checked" : "") + ' aria-describedby="pf-ativo-h"><span>Mostrar no site</span></label>' +
              '<p class="help pform__h" id="pf-ativo-h">Desmarque para esconder a peça sem apagar.</p></div>' +
          "</section>" +
          '<div class="pform__b ped__b"><button class="btn" type="submit">Salvar produto</button><button class="btn btn--light" type="button" data-pf-cancel>Cancelar</button></div>' +
          (novo ? "" : '<section class="pform__sec pform__del" aria-labelledby="pf-del-t"><h2 class="ped__h" id="pf-del-t">Apagar</h2><button class="btn btn--danger btn--sm" type="button" data-pf-del>Apagar produto</button></section>') +
        "</form>" +
        '<aside class="pprev" data-pprev aria-labelledby="pprev-t">' +
          '<div class="pprev__head">' +
            '<h2 class="ped__h pprev__t" id="pprev-t">Prévia na loja</h2>' +
            '<button class="btn btn--sm btn--light pprev__close" type="button" data-pprev-close>Voltar ao formulário</button>' +
          "</div>" +
          '<div class="tabs pprev__tabs" role="tablist" aria-label="Onde ver a prévia">' +
            '<button class="chip" type="button" role="tab" id="pprev-tab-vitrine" aria-controls="pprev-stage" data-pprev-aba="vitrine">Na vitrine</button>' +
            '<button class="chip" type="button" role="tab" id="pprev-tab-pdp" aria-controls="pprev-stage" data-pprev-aba="pdp">Na página do produto</button>' +
          "</div>" +
          '<p class="pprev__hid" data-pprev-hid hidden>Escondido da loja</p>' +
          '<div class="pprev__stage" id="pprev-stage" role="tabpanel" data-pprev-stage inert></div>' +
          '<p class="pprev__note">A prévia se atualiza enquanto você digita. Nada vai para a loja antes de salvar.</p>' +
        "</aside>" +
      "</div>" +
      '<div class="ped__bar"><button class="btn btn--block" type="button" data-pprev-open aria-controls="pprev-stage">Ver prévia</button></div>';
  }

  /* ----- fotos da tela: { k, url, alt, file? }. E.servidor espelha a lista de fotos que o servidor tem (chaves k) ----- */
  function chave() { return "f" + (++E.seq); }
  function fotosHTML() {
    var l = E.fotos;
    if (!l.length) return '<div class="pfotos__ph">' + semFoto() + '<p class="help">A loja mostra o espaço para imagem até a peça ter foto. Para salvar, adicione pelo menos uma.</p></div>';
    return '<ul class="pfotos pfotos--ed">' + l.map(function (f, i) {
      var n = i + 1;
      return '<li class="pfoto' + (i ? "" : " pfoto--capa") + '">' +
        '<span class="pfoto__img"><img src="' + esc(f.url) + '" width="120" height="150" alt="Foto ' + n + (i ? "" : ", capa") + '">' +
          (i ? "" : '<span class="pfoto__capa" aria-hidden="true">Capa</span>') + "</span>" +
        '<span class="pfoto__b">' +
          '<button class="icon-btn pfoto__mv" type="button" data-pf-mv="-1" data-i="' + i + '" aria-label="Mover foto ' + n + ' para a esquerda"' + (i ? "" : " disabled") + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>' +
          '<button class="icon-btn pfoto__mv" type="button" data-pf-mv="1" data-i="' + i + '" aria-label="Mover foto ' + n + ' para a direita"' + (i < l.length - 1 ? "" : " disabled") + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>' +
        "</span>" +
        (i ? '<button class="link link--quiet pfoto__l" type="button" data-pf-capa="' + i + '">Usar como capa<span class="sr-only"> (foto ' + n + ")</span></button>" : '<span class="pfoto__l pfoto__l--on">Capa da vitrine</span>') +
        '<button class="link link--quiet pfoto__l" type="button" data-pf-rm="' + i + '">Remover<span class="sr-only"> foto ' + n + "</span></button>" +
      "</li>";
    }).join("") + "</ul>";
  }
  function pintarFotos(foco) {
    $("[data-pf-fotos]").innerHTML = fotosHTML();
    var up = $("[data-pf-foto]");
    up.disabled = E.fotos.length >= MAX_FOTOS;
    $("[data-pf-up-txt]").textContent = E.fotos.length >= MAX_FOTOS ? "Limite de " + MAX_FOTOS + " fotos" : E.fotos.length ? "Adicionar mais fotos" : "Adicionar fotos";
    if (E.fotos.length) marca("pf-fotos", false);
    if (foco) { var el = $(foco); if (el && !el.disabled) el.focus(); else up.focus(); }
    previa();
  }
  function addFotos(inp) {
    var m = $("[data-pf-foto-msg]"), arqs = Array.prototype.slice.call(inp.files || []), erros = [], n = 0;
    arqs.forEach(function (a) {
      if (E.fotos.length >= MAX_FOTOS) { erros.push("Limite de " + MAX_FOTOS + " fotos."); return; }
      if (!/^image\/(jpeg|png|webp)$/.test(a.type)) { erros.push(a.name + ": use JPG, PNG ou WebP."); return; }
      if (a.size > 5 * 1024 * 1024) { erros.push(a.name + ": a foto passa de 5 MB."); return; }
      E.fotos.push({ k: chave(), url: URL.createObjectURL(a), alt: "", file: a }); n++;
    });
    inp.value = "";
    m.textContent = (n ? (n === 1 ? "Foto adicionada." : n + " fotos adicionadas.") + " Elas vão para a loja quando você salvar. " : "") + erros.filter(function (e, i, l) { return l.indexOf(e) === i; }).join(" ");
    pintarFotos("[data-pf-foto]");
  }
  function moverFoto(de, para) {
    if (para < 0 || para >= E.fotos.length) return;
    var f = E.fotos.splice(de, 1)[0];
    E.fotos.splice(para, 0, f);
  }

  /* ----- leitura do formulário (também alimenta a prévia) ----- */
  function ler() {
    var f = $("[data-pform]");
    var promoTxt = f.precoPromocional.value.trim();
    return {
      nome: f.nome.value.trim(), categoria: f.categoria.value, linha: f.linha.value,
      marca: f.linha.value === "grife" ? f.marca.value.trim() : null,
      preco: centavos(f.preco.value), descricao: f.descricao.value.trim(),
      precoPromocional: promoTxt === "" ? null : centavos(promoTxt), promocaoAte: f.promocaoAte.value || null,
      estoque: f.estoque.value.trim() === "" ? NaN : +A.digits(f.estoque.value), ativo: f.ativo.checked
    };
  }
  function retrato() { var d = ler(); d.fotos = E.fotos.map(function (f) { return f.k; }); return JSON.stringify(d); }
  function mudou() { return E.aberta && retrato() !== E.base; }

  /* ----- prévia ----- */
  function previa() {
    if (!E.aberta) return;
    cancelAnimationFrame(E.raf);
    E.raf = requestAnimationFrame(pintarPrevia);
  }
  function pintarPrevia() {
    var st = $("[data-pprev-stage]"); if (!st) return;
    var d = ler(), n = d.estoque >= 0 ? d.estoque : 0, fora = n === 0;
    var p = { id: "previa", nome: d.nome || "Nome do produto", categoria: d.categoria, linha: d.linha, marca: d.marca,
      preco: d.preco > 0 ? d.preco : 0, precoPromocional: d.precoPromocional > 0 ? d.precoPromocional : null, promocaoAte: d.promocaoAte,
      fotos: E.fotos.map(function (f) { return { url: f.url, alt: d.nome || "Foto do produto" }; }) };
    $$("[data-pprev-aba]").forEach(function (b) {
      var on = b.getAttribute("data-pprev-aba") === E.aba;
      b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1;
    });
    st.setAttribute("aria-labelledby", "pprev-tab-" + E.aba);
    $("[data-pprev-hid]").hidden = d.ativo;
    $("[data-pprev]").classList.toggle("pprev--hid", !d.ativo);
    if (E.aba === "vitrine") {
      st.innerHTML = '<ul class="grid pprev__grid">' + A.card(p, { estoque: n, previa: true }) + "</ul>";
    } else {
      st.innerHTML = '<div class="pdp pprev__pdp">' + A.galeria(p, 0, 'loading="eager"') +
        '<div class="pdp__info">' + A.pdpCabeca(p, fora, "h3") +
          (fora ? '<div class="pdp__buy"><p class="stock-out-msg">Esta peça esgotou. Fale com a gente e avisamos quando voltar.</p><button class="btn btn--block" type="button" disabled aria-disabled="true">Esgotado</button></div>'
            : '<div class="pdp__buy">' + (n <= A.ACABANDO ? '<p class="stock-few">' + (n === 1 ? "Última unidade em estoque." : "Últimas " + n + " unidades em estoque.") + "</p>" : '<p class="stock-ok">' + plural(n, "peça", "peças") + " em estoque</p>") +
              '<button class="btn btn--block" type="button" tabindex="-1">Adicionar ao carrinho</button></div>') +
        "</div></div>";
    }
  }
  function abrirPrevia() {
    E.previaAberta = true;
    var pv = $("[data-pprev]");
    pv.classList.add("is-open"); pv.setAttribute("role", "dialog"); pv.setAttribute("aria-modal", "true");
    $("[data-pform]").inert = true; $(".ped__top").inert = true; $(".ped__bar").inert = true;
    document.body.classList.add("is-locked");
    pintarPrevia();
    $("[data-pprev-close]").focus();
  }
  function fecharPrevia(semFoco) {
    if (!E.previaAberta) return;
    E.previaAberta = false;
    var pv = $("[data-pprev]");
    pv.classList.remove("is-open"); pv.removeAttribute("role"); pv.removeAttribute("aria-modal");
    $("[data-pform]").inert = false; $(".ped__top").inert = false; $(".ped__bar").inert = false;
    if (!document.querySelector(".modal:not([hidden]), .drawer:not([hidden])")) document.body.classList.remove("is-locked");
    if (!semFoco) $("[data-pprev-open]").focus();
  }

  /* ----- abrir e fechar a tela ----- */
  function abrirTela(id) {
    var p = id ? acha(id) : null;
    S.edit = p ? p.id : null;
    E.fotos = ((p && p.fotos) || []).filter(function (f) { return f && f.url; }).map(function (f) { return { k: chave(), url: f.url, alt: f.alt || "" }; });
    E.servidor = E.fotos.map(function (f) { return f.k; });
    E.aba = "vitrine"; E.criado = false;
    var box = $("[data-ped]");
    box.innerHTML = tela(p);
    E.aberta = true;
    $("[data-dash]").classList.add("is-ped");
    box.hidden = false;
    pintarFotos();
    pintarPrevia();
    E.base = retrato();
    document.title = (p ? "Editar produto" : "Criar produto") + " | Painel | Aero Ótica";
    try { history.pushState({ aeroPed: true }, ""); } catch (e) { /* file:// antigo */ }
    window.scrollTo(0, 0);
    $("#ped-title").focus();
  }
  function fecharTela(msg, focoId) {
    if (!E.aberta) return;
    fecharPrevia(true);
    E.aberta = false;
    E.fotos.forEach(function (f) { if (f.file) URL.revokeObjectURL(f.url); });
    E.fotos = []; E.servidor = []; S.edit = null;
    var box = $("[data-ped]");
    box.hidden = true; box.innerHTML = "";
    $("[data-dash]").classList.remove("is-ped");
    document.title = "Painel | Aero Ótica";
    if (history.state && history.state.aeroPed) { E.voltarPop = true; try { history.back(); } catch (e) { E.voltarPop = false; } }
    render();
    $("[data-tab-msg]").textContent = msg || "";
    var alvo = focoId && $('[data-p-edit="' + focoId + '"]');
    (alvo || $("[data-prod-new]")).focus();
  }
  /* Sair (Voltar, Cancelar ou o voltar do navegador): com mudança não salva, pergunta antes */
  function sair(doNavegador) {
    if (!mudou()) { fecharTela(); return; }
    if (doNavegador) { try { history.pushState({ aeroPed: true }, ""); } catch (e) { /* segue */ } }
    P().confirmar({
      titulo: "Sair sem salvar?", texto: "As mudanças deste produto vão se perder.", sim: "Sair sem salvar",
      acao: function () { return Promise.resolve(); },
      depois: function () { fecharTela(); }
    });
  }

  function marca(id, bad, texto) {
    var i = document.getElementById(id), e = document.getElementById(id + "-e");
    if (!i) return !bad;
    if (e) { if (!e.hasAttribute("data-padrao")) e.setAttribute("data-padrao", e.textContent); e.textContent = texto || e.getAttribute("data-padrao"); }
    return A.mark(i, bad);
  }
  function validar(f, d) {
    var ok = true;
    ok = marca("pf-fotos", !E.fotos.length) && ok;
    ok = marca("pf-nome", !d.nome) && ok;
    ok = marca("pf-cat", !d.categoria) && ok;
    ok = marca("pf-linha", !d.linha) && ok;
    if (d.linha === "grife") ok = marca("pf-marca", !d.marca) && ok;
    ok = marca("pf-preco", !(d.preco > 0)) && ok;
    var temPromo = f.precoPromocional.value.trim() !== "";
    ok = marca("pf-promo", temPromo && !(d.precoPromocional > 0 && (!(d.preco > 0) || d.precoPromocional < d.preco))) && ok;
    var erroData = d.promocaoAte && !temPromo ? T.dataSemPromo : d.promocaoAte && d.promocaoAte < A.hoje() ? T.dataPassou : "";
    ok = marca("pf-ate", !!erroData, erroData) && ok;
    ok = marca("pf-est", !(d.estoque >= 0) || !/^\d+$/.test(f.estoque.value.trim())) && ok;
    return ok;
  }
  function primeiroInvalido() {
    var inv = $('.ped__form [aria-invalid="true"]');
    if (!inv) return;
    if (inv.id === "pf-fotos") { $(".pfotos-field").scrollIntoView({ block: "center" }); }
    inv.focus();
  }

  /* Salvar: cria escondido (se novo) → envia fotos novas → apaga as removidas → ordena → grava os campos (com "Mostrar no site").
     Cada passo atualiza E.servidor, então "Salvar" de novo depois de um erro continua de onde parou. */
  function salvar(f) {
    var al = $("[data-pf-alert]"); al.hidden = true;
    var d = ler();
    if (!validar(f, d)) { primeiroInvalido(); return; }
    var btn = f.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "Salvando…";
    var id = S.edit;
    var inicio = id ? Promise.resolve() : P().chamar(API.admin.criarProduto(Object.assign({}, d, { ativo: false }))).then(function (p) {
      id = S.edit = p.id; E.criado = true; trocar(p);
      $("#ped-title").textContent = "Editar produto";
    });
    inicio.then(function () {
      var novas = E.fotos.filter(function (x) { return E.servidor.indexOf(x.k) < 0; });
      return novas.reduce(function (pr, x) {
        return pr.then(function () {
          return P().chamar(API.admin.enviarFoto(id, x.file)).then(function (p) { E.servidor.push(x.k); trocar(p); });
        });
      }, Promise.resolve());
    }).then(function () {
      var ficam = E.fotos.map(function (x) { return x.k; });
      var sai = E.servidor.filter(function (k) { return ficam.indexOf(k) < 0; });
      sai.sort(function (a, b) { return E.servidor.indexOf(b) - E.servidor.indexOf(a); });
      return sai.reduce(function (pr, k) {
        return pr.then(function () {
          return P().chamar(API.admin.apagarFoto(id, E.servidor.indexOf(k))).then(function (p) { E.servidor.splice(E.servidor.indexOf(k), 1); trocar(p); });
        });
      }, Promise.resolve());
    }).then(function () {
      var ordem = E.fotos.map(function (x) { return E.servidor.indexOf(x.k); });
      if (ordem.every(function (v, i) { return v === i; })) return null;
      return P().chamar(API.admin.ordenarFotos(id, ordem)).then(function (p) { E.servidor = E.fotos.map(function (x) { return x.k; }); trocar(p); });
    }).then(function () {
      return P().chamar(API.admin.salvarProduto(id, d));
    }).then(function (p) {
      trocar(p);
      E.base = retrato();
      fecharTela(p.ativo ? T.salvoNaLoja : T.salvoEscondido, p.id);
    }, function (e) {
      if (e && (e.status === 401 || e.status === 403)) return;
      btn.disabled = false; btn.textContent = "Salvar produto";
      var mapa = { nome: "pf-nome", categoria: "pf-cat", linha: "pf-linha", marca: "pf-marca", preco: "pf-preco", estoque: "pf-est",
        precoPromocional: "pf-promo", promocaoAte: "pf-ate", fotos: "pf-fotos" }, achou = false;
      Object.keys((e && e.campos) || {}).forEach(function (k) { if (mapa[k]) { marca(mapa[k], true, e.campos[k]); achou = true; } });
      if (achou) { primeiroInvalido(); return; }
      al.textContent = (e && e.codigo === "sem_espaco" ? "Sem espaço no navegador para guardar as fotos da demonstração. Use fotos menores ou menos fotos." : P().msg(e)) +
        (E.criado ? " O produto ficou guardado escondido da loja; clique em Salvar produto para tentar de novo." : "");
      al.hidden = false; al.setAttribute("tabindex", "-1"); al.focus();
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
        E.base = retrato();
        fecharTela("Produto apagado.");
        carregar(); /* o servidor pode ter só desativado (contrato §7) */
      }
    });
  }

  function eventosTela() {
    var box = $("[data-ped]");
    box.addEventListener("submit", function (e) { if (e.target.matches("[data-pform]")) { e.preventDefault(); salvar(e.target); } });
    box.addEventListener("click", function (e) {
      var t = e.target, b;
      if (t.closest("[data-ped-back]") || t.closest("[data-pf-cancel]")) { sair(false); return; }
      if (t.closest("[data-pf-del]")) { apagar(); return; }
      if (t.closest("[data-pprev-open]")) { abrirPrevia(); return; }
      if (t.closest("[data-pprev-close]")) { fecharPrevia(); return; }
      if ((b = t.closest("[data-pprev-aba]"))) { E.aba = b.getAttribute("data-pprev-aba"); pintarPrevia(); b.focus(); return; }
      if ((b = t.closest("[data-pf-mv]"))) {
        var i = +b.getAttribute("data-i"), para = i + +b.getAttribute("data-pf-mv");
        moverFoto(i, para);
        $("[data-pf-foto-msg]").textContent = "Foto " + (i + 1) + " agora é a " + (para + 1) + "ª" + (para === 0 ? ", a capa." : ".");
        pintarFotos('[data-pf-mv="' + b.getAttribute("data-pf-mv") + '"][data-i="' + para + '"]');
        return;
      }
      if ((b = t.closest("[data-pf-capa]"))) {
        moverFoto(+b.getAttribute("data-pf-capa"), 0);
        $("[data-pf-foto-msg]").textContent = "Essa foto agora é a capa.";
        pintarFotos('[data-pf-rm="0"]');
        return;
      }
      if ((b = t.closest("[data-pf-rm]"))) {
        var k = +b.getAttribute("data-pf-rm"), f = E.fotos.splice(k, 1)[0];
        if (f && f.file) URL.revokeObjectURL(f.url);
        $("[data-pf-foto-msg]").textContent = "Foto removida." + (E.servidor.indexOf(f.k) >= 0 ? " Ela sai da loja quando você salvar." : "");
        pintarFotos(E.fotos.length ? '[data-pf-rm="' + Math.min(k, E.fotos.length - 1) + '"]' : "[data-pf-foto]");
      }
    });
    box.addEventListener("keydown", function (e) {
      var b = e.target.closest("[data-pprev-aba]");
      if (b && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); E.aba = E.aba === "vitrine" ? "pdp" : "vitrine"; pintarPrevia(); $('[data-pprev-aba="' + E.aba + '"]').focus(); }
      if (e.key === "Escape" && E.previaAberta) { e.preventDefault(); fecharPrevia(); }
    });
    box.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches("[data-pf-foto]")) { addFotos(t); return; }
      if (t.name === "linha") $("[data-pf-marca]").hidden = t.value !== "grife";
      if (t.name === "ativo" || t.name === "categoria" || t.name === "linha" || t.name === "promocaoAte") previa();
    });
    box.addEventListener("input", function (e) {
      var t = e.target;
      if (t.getAttribute("aria-invalid") === "true") A.mark(t, false);
      if (t.name === "estoque") { var v = A.digits(t.value).slice(0, 3); if (v !== t.value) t.value = v; }
      if (t.name === "preco" || t.name === "precoPromocional") { var w = t.value.replace(/[^\d.,]/g, ""); if (w !== t.value) t.value = w; }
      previa();
    });
    window.addEventListener("popstate", function () {
      if (E.voltarPop) { E.voltarPop = false; return; }
      if (E.aberta) sair(true);
    });
    window.addEventListener("beforeunload", function (e) { if (mudou()) { e.preventDefault(); e.returnValue = ""; } });
    window.matchMedia("(min-width: 960px)").addEventListener("change", function (m) { if (m.matches) fecharPrevia(true); });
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
      if ((b = t.closest("[data-p-edit]"))) { abrirTela(b.getAttribute("data-p-edit")); }
    });
    box.addEventListener("input", function (e) {
      var t = e.target;
      if (t.matches("[data-prod-search]")) { S.q = t.value; render(); $("[data-prod-search]").focus(); }
      if (t.matches("[data-p-entrada-q]")) { var v = A.digits(t.value).slice(0, 3); if (v !== t.value) t.value = v; A.mark(t, false); }
    });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-p-entrada-q]")) { e.preventDefault(); entrada(e.target.getAttribute("data-p-entrada-q")); }
    });
    $("[data-prod-new]").addEventListener("click", function () { abrirTela(null); });
    eventosTela();
  }

  A.produtosUI = {
    mostrar: function () { carregar(); },
    iniciar: function () { if ($("[data-prod-wrap]")) eventos(); }
  };
  A.ready(function () { A.produtosUI.iniciar(); });
})();
