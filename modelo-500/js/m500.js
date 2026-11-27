/* Aero Ótica — modelo R$ 500: vitrine com abas, foto ampliada e compra pelo WhatsApp. */
(function () {
  "use strict";
  var A = window.AERO;
  var LISTA = A.produtos().slice(0, 12); /* o modelo-500 usa os 12 primeiros */
  var filtro = "";
  var escolhido = null;

  function card(p) {
    return '<li class="card">' +
      '<div class="card__media">' + A.img(p, 0, "(min-width: 1200px) 22vw, (min-width: 900px) 30vw, 50vw") +
        (p.exemplo ? '<span class="tag-demo">Exemplo</span>' : "") +
        '<button class="card__zoom" type="button" data-zoom="' + p.id + '" aria-label="Ampliar foto: ' + A.esc(p.nome) + '"><span class="card__zoom-ico">' + A.icons.zoom + "</span></button>" +
      "</div>" +
      '<div class="card__body">' +
        '<p class="card__meta">' + A.cat(p) + " · " + A.linha(p) + "</p>" +
        '<h3 class="card__name">' + A.esc(p.nome) + "</h3>" +
        '<p class="card__price">' + A.fmt(p.preco) + "</p>" +
      "</div>" +
      '<div class="card__actions"><button class="btn" type="button" data-buy="' + p.id + '">' + A.icons.wa + "Comprar pelo WhatsApp</button></div>" +
    "</li>";
  }

  function render() {
    var grid = document.querySelector("[data-grid]");
    var f = filtro.split(":");
    var l = LISTA.filter(function (p) { return !filtro || p[f[0]] === f[1]; });
    grid.innerHTML = l.map(card).join("");
  }

  function setTab(v) {
    filtro = v;
    document.querySelectorAll("[data-tab]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-tab") === v ? "true" : "false");
    });
    render();
  }

  function openBuy(id) {
    escolhido = A.produto(id);
    if (!escolhido) return;
    var m = document.getElementById("buy-modal");
    m.querySelector("[data-chosen]").innerHTML = A.img(escolhido, 0, "64px", 'loading="eager"') +
      "<div><p class=\"small muted\">Você escolheu:</p><p><strong style=\"font-weight:500\">" + A.esc(escolhido.nome) + "</strong></p><p>" + A.fmt(escolhido.preco) + "</p></div>";
    m.querySelector("[data-ok]").hidden = true;
    m.querySelector("[data-alert]").hidden = true;
    A.openModal(m);
  }

  function mensagem(d) {
    return "Olá, Aero Ótica! Quero comprar este produto:\n\n" +
      "• Produto: " + escolhido.nome + "\n" +
      "• Preço: " + A.fmt(escolhido.preco) + "\n\n" +
      "Meus dados:\n" +
      "• Nome: " + d.nome + "\n" +
      "• Telefone: " + d.telefone + "\n" +
      "• Nascimento: " + (d.nascimento || "não informado") + "\n\n" +
      "Vim pelo site.";
  }

  function submit(e) {
    e.preventDefault();
    var f = e.target;
    var nome = f.nome, tel = f.telefone, nasc = f.nascimento, ac = f.aceite;
    var ok = true;
    ok = A.mark(nome, !nome.value.trim()) && ok;
    ok = A.mark(tel, !A.validPhone(tel.value)) && ok;
    ok = A.mark(nasc, nasc.value.trim() !== "" && !A.validDate(nasc.value.trim())) && ok;
    ok = A.mark(ac, !ac.checked) && ok;
    f.querySelector("[data-alert]").hidden = ok;
    if (!ok) {
      var bad = f.querySelector('[aria-invalid="true"]');
      if (bad) bad.focus();
      return;
    }
    var url = A.wa(mensagem({ nome: nome.value.trim(), telefone: tel.value.trim(), nascimento: nasc.value.trim() }));
    f.querySelector("[data-ok]").hidden = false;
    window.open(url, "_blank", "noopener");
  }

  A.ready(function () {
    render();
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tab]");
      if (t) { setTab(t.getAttribute("data-tab")); return; }
      var z = e.target.closest("[data-zoom]");
      if (z) { A.zoom(A.produto(z.getAttribute("data-zoom")), 0); return; }
      var b = e.target.closest("[data-buy]");
      if (b) { openBuy(b.getAttribute("data-buy")); return; }
      var c = e.target.closest("[data-filter-categoria], [data-filter-linha]");
      if (c) {
        var k = c.hasAttribute("data-filter-categoria") ? "categoria" : "linha";
        setTab(k + ":" + c.getAttribute("data-filter-" + k));
      }
    });
    var form = document.getElementById("buy-form");
    A.bindMasks(form);
    form.addEventListener("submit", submit);
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true") A.mark(e.target, false);
    });
    form.addEventListener("change", function (e) {
      if (e.target.type === "checkbox" && e.target.checked) A.mark(e.target, false);
    });
  });
})();
