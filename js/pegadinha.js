/* PEGADINHA TEMPORÁRIA — "Fontana Plus +" para o usuário "franca.teste".
 * Para remover: apague este arquivo e a linha <script src="js/pegadinha.js"> do index.html.
 * É isolado: só age para o login "franca.teste", não toca em nenhum dado e qualquer erro aqui é ignorado. */
(function () {
  'use strict';
  var USUARIO = 'franca.teste', INTERVALO = 30000;
  var vez = 0, aberto = false, ultimo = 0;

  var FRASES = [
    'Assine Fontana Plus + para continuar.',
    'Seu período de teste de 0 segundos acabou. Assine Fontana Plus +.',
    'Foi mal, mas para continuar suando você precisa do Fontana Plus +.',
    'Detectamos esforço demais sem assinatura. Assine Fontana Plus +.',
    'Até o supino exige plano premium. Assine Fontana Plus +.'
  ];
  var BENEFICIOS = [
    '✓ Supino sem julgamento do professor',
    '✓ Descanso de 5 minutos liberado',
    '✓ 1 elogio por semana (sujeito a disponibilidade)',
    '✓ Zero propaganda de “bora, mais uma série!”',
    '✓ Direito de reclamar do treino de perna',
    '✓ Selo de Aluno Premium™ invisível'
  ];

  function sorteia(l, n) { return l.slice().sort(function () { return Math.random() - .5; }).slice(0, n); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function estilo() {
    if (document.getElementById('fpEstilo')) return;
    var s = document.createElement('style'); s.id = 'fpEstilo';
    s.textContent = '#fpRaiz{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;' +
      'background:radial-gradient(circle at 50% 0%,#5b3b00,#1a1200 60%,#000);color:#fff7dc;text-align:center;font-family:inherit}' +
      '#fpRaiz .fp-c{max-width:380px;width:100%}#fpRaiz .fp-coroa{font-size:64px;animation:fpPula 1.2s ease-in-out infinite}' +
      '@keyframes fpPula{50%{transform:translateY(-10px) rotate(-6deg)}}' +
      '#fpRaiz h1{margin:6px 0;font-size:2rem;background:linear-gradient(90deg,#ffd66b,#fff2b8,#ffb300);-webkit-background-clip:text;background-clip:text;color:transparent}' +
      '#fpRaiz .fp-frase{font-size:1.1rem;font-weight:700;margin:8px 0 14px}' +
      '#fpRaiz ul{list-style:none;padding:0;margin:0 0 14px;text-align:left;font-size:.92rem;line-height:1.7}' +
      '#fpRaiz .fp-preco{font-size:.85rem;opacity:.85}#fpRaiz .fp-preco s{opacity:.7}#fpRaiz .fp-preco b{font-size:1.6rem;color:#ffd66b;display:block}' +
      '#fpRaiz button{font:inherit;cursor:pointer;border:0;border-radius:14px;padding:14px 18px;width:100%;margin-top:10px;font-weight:800}' +
      '#fpRaiz .fp-ass{background:linear-gradient(90deg,#ffb300,#ffd66b);color:#2a1a00;font-size:1.1rem;box-shadow:0 0 24px rgba(255,179,0,.5)}' +
      '#fpRaiz .fp-nao{background:transparent;color:#d9c48a;font-weight:600;font-size:.85rem;position:relative;transition:transform .15s}' +
      '#fpRaiz .fp-mini{font-size:.7rem;opacity:.6;margin-top:14px}' +
      '#fpRaiz .fp-spin{width:34px;height:34px;border:4px solid #ffd66b55;border-top-color:#ffd66b;border-radius:50%;margin:16px auto;animation:fpG 1s linear infinite}' +
      '@keyframes fpG{to{transform:rotate(360deg)}}';
    document.head.appendChild(s);
  }

  function fechar(raiz) {
    if (raiz.parentNode) raiz.parentNode.removeChild(raiz);
    aberto = false;
  }

  function mostrar() {
    aberto = true; ultimo = Date.now(); vez++; estilo();
    var raiz = document.createElement('div'); raiz.id = 'fpRaiz'; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true');
    var tentativas = 0;
    var DESISTE = ['Agora não', 'Tem certeza? 🥺', 'Sério mesmo?', 'Olha o preço…', 'Tá bom, pode fechar 😅'];
    raiz.innerHTML = '<div class="fp-c"><div class="fp-coroa">👑</div><h1>Fontana Plus +</h1>' +
      '<div class="fp-frase">' + esc(FRASES[(vez - 1) % FRASES.length]) + '</div>' +
      '<ul>' + sorteia(BENEFICIOS, 4).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      '<div class="fp-preco"><s>De R$ 149,90/mês</s><b>R$ 100,00/mês</b>no PIX imaginário, sem fidelidade (só emocional)</div>' +
      '<button type="button" class="fp-ass">Assinar agora</button>' +
      '<button type="button" class="fp-nao">' + DESISTE[0] + '</button>' +
      '<div class="fp-mini">Oferta nº ' + vez + ' desta sessão · É uma brincadeira, ninguém é cobrado 😉</div></div>';
    document.body.appendChild(raiz);

    raiz.querySelector('.fp-ass').onclick = function () {
      raiz.querySelector('.fp-c').innerHTML = '<div class="fp-coroa">💳</div><h1>Processando…</h1><div class="fp-spin"></div><div class="fp-frase">Conferindo seu cartão imaginário</div>';
      setTimeout(function () {
        raiz.querySelector('.fp-c').innerHTML = '<div class="fp-coroa">🎉</div><h1>Aprovado!</h1><div class="fp-frase">Você agora é Aluno Premium™.<br>Válido por 30 segundos.</div>';
        setTimeout(function () { fechar(raiz); }, 1800);
      }, 2000);
    };
    var nao = raiz.querySelector('.fp-nao');
    function foge() {
      tentativas++;
      if (tentativas >= DESISTE.length) { fechar(raiz); return; }
      nao.textContent = DESISTE[tentativas];
      nao.style.transform = 'translate(' + ((Math.random() - .5) * 120).toFixed(0) + 'px,' + ((Math.random() - .5) * 60).toFixed(0) + 'px)';
    }
    nao.onclick = foge;
  }

  function usuarioAtual() {
    try { var p = window.API && window.API.perfil && window.API.perfil();
      if (!p) return '';
      var campos = [p.usuario, p.email, p.nome].map(function (x) { return String(x || '').toLowerCase().trim(); });
      return campos.some(function (c) { return c === USUARIO || c.indexOf(USUARIO + '@') === 0; }) ? USUARIO : '';
    } catch (e) { return ''; }
  }

  setInterval(function () {
    try {
      if (usuarioAtual() !== USUARIO) { ultimo = Date.now(); return; }
      if (aberto) return;
      if (!ultimo) ultimo = Date.now();
      if (Date.now() - ultimo >= INTERVALO) mostrar();
    } catch (e) { /* nunca atrapalha o app */ }
  }, 1000);
})();
