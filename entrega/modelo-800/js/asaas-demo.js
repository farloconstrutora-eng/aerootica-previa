/* Aero Ótica — asaas-demo.html (FARLO-108). Só no modo demo do api.js.
   Faz o papel da página de pagamento do Asaas (contrato v1.5 §6): mostra o valor e deixa aprovar, recusar ou voltar sem pagar.
   Cada botão grava o resultado no demo (AeroAPI.demo.resultadoCartao) e volta para pedido.html?id=<id>&retorno=asaas. */
(function () {
  "use strict";
  var A = window.AERO, API = window.AeroAPI;
  if (!A || !API) return;

  A.ready(function () {
    var pg = document.querySelector("[data-asd]");
    if (!pg) return;
    var id = null;
    try { id = new URLSearchParams(location.search).get("pedido"); } catch (e) { id = null; }
    function $(s) { return pg.querySelector(s); }
    function erro(txt) {
      $("[data-wait]").hidden = true; $("[data-on]").hidden = true;
      $("[data-erro-txt]").textContent = txt; $("[data-erro]").hidden = false;
    }
    function volta() { return "pedido.html?id=" + encodeURIComponent(id) + "&retorno=asaas"; }

    if (!API.modoDemo || !API.demo) { erro("Esta página só existe no modo de demonstração. Com o servidor no ar, o cartão é pago na página do Asaas."); return; }
    if (!id) { erro("Não achamos o pedido desta cobrança."); return; }

    API.pedidos.get(id).then(function (o) {
      if (o.status !== "aguardando_pagamento") {
        erro("O pedido nº " + o.numero + " não está esperando pagamento.");
        var a = $("[data-erro] a"); a.href = "pedido.html?id=" + encodeURIComponent(o.id); a.textContent = "Ver o pedido";
        return;
      }
      var pgto = o.pagamento || {}, n = pgto.parcelas || 1;
      $("[data-num]").textContent = "nº " + o.numero;
      $("[data-forma]").textContent = "Cartão de crédito em " + n + "x" + (n > 1 ? " de " + API.centavos(Math.round(o.total / n)) : "");
      $("[data-total]").textContent = API.centavos(o.total) + (o.frete === null ? " + frete a combinar" : "");
      $("[data-wait]").hidden = true; $("[data-on]").hidden = false;
    }, function (e) {
      if (e && e.status === 401) { location.replace("entrar.html?volta=" + encodeURIComponent("asaas-demo.html?pedido=" + id)); return; }
      erro(e && e.status === 404 ? "Não achamos este pedido na sua conta." : (e && e.mensagem) || "Não deu para carregar o pedido.");
    });

    pg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-r]");
      if (!b || b.disabled) return;
      var bts = Array.prototype.slice.call(pg.querySelectorAll("[data-r]")), msg = $("[data-msg]");
      bts.forEach(function (x) { x.disabled = true; });
      b.setAttribute("data-txt", b.textContent); b.textContent = "Voltando para a loja…";
      msg.hidden = true;
      API.demo.resultadoCartao(id, b.getAttribute("data-r")).then(function () {
        location.assign(volta());
      }, function (err) {
        bts.forEach(function (x) { x.disabled = false; });
        b.textContent = b.getAttribute("data-txt");
        msg.textContent = (err && err.mensagem) || "Não deu para registrar. Tente de novo."; msg.hidden = false;
      });
    });
  });
})();
