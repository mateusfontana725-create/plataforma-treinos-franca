/* TELA DE BLOQUEIO TEMPORÁRIA — vale só para o login "franca.teste".
 * Para remover: apague este arquivo e a linha <script src="js/bloqueio.js"> do index.html.
 * Isolado: só age para esse login, não altera dados e qualquer erro aqui é ignorado. */
(function () {
  'use strict';
  var USUARIO = 'franca.teste';

  function usuarioAtual() {
    try {
      var p = window.API && window.API.perfil && window.API.perfil();
      if (!p) return '';
      var campos = [p.usuario, p.email, p.nome].map(function (x) { return String(x || '').toLowerCase().trim(); });
      return campos.some(function (c) { return c === USUARIO || c.indexOf(USUARIO + '@') === 0; }) ? USUARIO : '';
    } catch (e) { return ''; }
  }

  function estilo() {
    if (document.getElementById('blqEstilo')) return;
    var s = document.createElement('style'); s.id = 'blqEstilo';
    s.textContent = '#blqRaiz{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:#0a0b0d;color:#eef0f3;text-align:center;font-family:Inter,system-ui,sans-serif}' +
      '#blqRaiz .c{max-width:360px;width:100%}' +
      '#blqRaiz .ic{width:84px;height:84px;margin:0 auto 18px;border-radius:8px;border:1px solid rgba(16,185,129,.3);background:rgba(16,185,129,.08);display:flex;align-items:center;justify-content:center;color:#34d399}' +
      '#blqRaiz svg{width:40px;height:40px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '#blqRaiz h1{font-family:"Barlow Condensed","Arial Narrow",system-ui,sans-serif;font-size:2.3rem;margin:0 0 8px;line-height:1.05}' +
      '#blqRaiz p{margin:0 0 22px;color:#8f97a3;line-height:1.5}' +
      '#blqRaiz button{font:inherit;font-weight:700;cursor:pointer;width:100%;min-height:46px;border-radius:6px;margin-top:10px;border:1px solid #23272f;background:#14161a;color:#eef0f3}' +
      '#blqRaiz .p{background:#10b981;border-color:#10b981;color:#03140d}';
    document.head.appendChild(s);
  }

  function mostrar() {
    if (document.getElementById('blqRaiz')) return;
    estilo();
    var raiz = document.createElement('div'); raiz.id = 'blqRaiz'; raiz.setAttribute('role', 'alertdialog'); raiz.setAttribute('aria-modal', 'true');
    raiz.innerHTML = '<div class="c"><div class="ic"><svg viewBox="0 0 24 24"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>' +
      '<h1>Aplicativo bloqueado</h1><p>O acesso desta conta está suspenso. Fale com o professor para liberar.</p>' +
      '<button type="button" class="p" data-blq="verificar">Já fui liberado, tentar de novo</button>' +
      '<button type="button" data-blq="sair">Sair</button></div>';
    document.body.appendChild(raiz);
    raiz.onclick = function (e) {
      var b = e.target.closest('[data-blq]'); if (!b) return;
      if (b.dataset.blq === 'sair') { try { window.API.sair().then(function () { location.hash = ''; location.reload(); }); } catch (x) { location.reload(); } }
      else location.reload();
    };
  }

  function oculto() { var r = document.getElementById('blqRaiz'); if (r) r.remove(); }

  setInterval(function () {
    try { if (usuarioAtual() === USUARIO) mostrar(); else oculto(); } catch (e) { /* nunca atrapalha o app */ }
  }, 500);
})();
