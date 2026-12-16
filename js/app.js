/*
 * Núcleo do app: utilidades de interface, rotas, login, menu e notificações.
 * As telas ficam em admin.js (professor) e aluno.js (aluno).
 */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var API = window.API;

  /* ================================================================
   * Utilidades
   * ================================================================ */
  var ICONES = {
    dinheiro: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-.8-1.5-1.2-2.8-1.2-1.7 0-2.8.8-2.8 2s1 1.6 2.8 2 2.8.8 2.8 2-1.100 2-2.800 2c-1.300 0-2.300-.4-2.800-1.200M12 6.500V8m0 8v1.500"/>',
    calendario: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    alvo: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    raio: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    amanhecer: '<path d="M12 2v8"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
    lua: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    coracao: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    ampulheta: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    casa: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    alunos: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.8 4.5 4.5"/>',
    haltere: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z"/>',
    sino: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>',
    livro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    sair: '<path d="M15 17l5-5-5-5"/><path d="M20 12H9"/><path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    lixo: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    cima: '<path d="m18 15-6-6-6 6"/>',
    baixo: '<path d="m6 9 6 6 6-6"/>',
    direita: '<path d="m9 18 6-6-6-6"/>',
    esquerda: '<path d="m15 18-6-6 6-6"/>',
    copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    play: '<path d="M7 4v16l13-8Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
    grafico: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    chave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>',
    fogo: '<path d="M12 22c4 0 7-2.7 7-7 0-4-3-6.5-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4.3 3 7 7 7Z"/>',
    whats: '<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1-1-2Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    regua: '<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
    trofeu: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    turma: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M7 20c0-3.3 2.2-5 5-5s5 1.7 5 5M1.5 18c0-2.4 1.4-3.8 3.5-4M22.5 18c0-2.4-1.4-3.8-3.5-4"/>',
    impressora: '<path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>'
  };
  function ic(nome, cls) {
    return '<svg class="svg ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONES[nome] || '') + '</svg>';
  }
  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function urlSegura(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function iniciais(nome) {
    var p = String(nome || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  function avatar(nome, cls) { return '<div class="avatar ' + (cls || '') + '">' + esc(iniciais(nome)) + '</div>'; }
  function dois(n) { return ('0' + n).slice(-2); }
  function dataBR(v) {
    if (!v) return '';
    var d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00') : new Date(v);
    return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function horaBR(v) { var d = new Date(v); return dois(d.getHours()) + ':' + dois(d.getMinutes()); }
  function dataHoraBR(v) { return v ? dataBR(v) + ' ' + horaBR(v) : ''; }
  function chaveDia(v) { var d = new Date(v); return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); }
  function inicioDoDia(d) { d = new Date(d || Date.now()); d.setHours(0, 0, 0, 0); return d; }
  function inicioDaSemana(d) { d = inicioDoDia(d); var dia = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dia); return d; }
  function diasEntre(a, b) { return Math.floor((inicioDoDia(b) - inicioDoDia(a)) / 86400000); }
  function relativo(v) {
    if (!v) return '';
    var s = Math.round((Date.now() - new Date(v).getTime()) / 1000);
    if (s < 60) return 'agora';
    if (s < 3600) return 'há ' + Math.floor(s / 60) + ' min';
    if (s < 86400) return 'há ' + Math.floor(s / 3600) + ' h';
    var d = diasEntre(v, new Date());
    if (d === 1) return 'ontem';
    if (d < 30) return 'há ' + d + ' dias';
    return dataBR(v);
  }
  function duracaoMin(ini, fim) {
    if (!ini) return 0;
    return Math.max(0, Math.round(((fim ? new Date(fim) : new Date()) - new Date(ini)) / 60000));
  }
  function duracaoTxt(min) { return min >= 60 ? Math.floor(min / 60) + 'h' + dois(min % 60) : min + ' min'; }
  function letraTreino(nome, i) {
    var m = String(nome || '').trim().match(/^([A-Za-z0-9])(\s*[-–:)|.]|\s|$)/);
    return m ? m[1].toUpperCase() : String.fromCharCode(65 + (i % 26));
  }
  function whatsLink(tel, texto) {
    var n = String(tel || '').replace(/\D/g, '');
    if (!n) return '';
    if (n.length <= 11) n = '55' + n;
    return 'https://wa.me/' + n + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }
  function urlBase() { return location.href.split('#')[0].split('?')[0]; }
  // Link oficial (o de produção) para mandar a alunos e professores. Sem ele, usa o endereço aberto agora.
  function linkApp() { return String(CFG.LINK_APP || '').trim() || urlBase(); }
  // Links de teste da Vercel (preview) pedem login na Vercel: não servem para mandar a ninguém.
  function ehLinkPreview(u) { return /\.vercel\.app/.test(u) && /-[a-z0-9]{9}-[a-z0-9-]+-projects?-|-git-/.test(u); }

  /* ---------- Toast / modal ---------- */
  function toast(msg, tipo, ms) {
    var t = document.createElement('div');
    t.className = 'toast ' + (tipo || '');
    t.innerHTML = msg;
    t.onclick = function () { t.remove(); };
    $('#toasts').appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 3800);
    return t;
  }
  function erro(e) { console.error(e); toast(esc((e && e.message) || e || 'Erro inesperado.'), 'erro', 6000); }

  /**
   * modal({ titulo, html, largo, botoes: [{ texto, classe, valor, acao(fundo) -> promise|false }] })
   * Resolve com o "valor" do botão clicado (ou null ao fechar).
   */
  function modal(o) {
    return new Promise(function (resolve) {
      var fundo = document.createElement('div');
      fundo.className = 'modal-fundo';
      var botoes = o.botoes || [{ texto: 'Fechar', valor: null }];
      fundo.innerHTML = '<div class="modal ' + (o.largo ? 'largo' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal-cab"><h2>' + esc(o.titulo || '') + '</h2>' +
        '<button class="btn-icone" data-fechar type="button" aria-label="Fechar">' + ic('x') + '</button></div>' +
        '<div class="modal-corpo">' + (o.html || '') + '</div>' +
        '<div class="modal-rodape' + (o.menu ? ' menu-vertical' : '') + '">' + botoes.map(function (b, i) {
          return '<button type="button" class="btn ' + (b.classe || '') + '" data-i="' + i + '">' + b.texto + '</button>';
        }).join('') + '</div><div class="modal-erro"></div></div>';
      function fechar(v) { fundo.remove(); document.removeEventListener('keydown', tecla); resolve(v); }
      function tecla(e) { if (e.key === 'Escape') fechar(null); }
      document.addEventListener('keydown', tecla);
      fundo.addEventListener('click', function (e) {
        if (e.target === fundo || e.target.closest('[data-fechar]')) return fechar(null);
        var b = e.target.closest('[data-i]');
        if (!b) return;
        var def = botoes[+b.dataset.i];
        if (!def.acao) return fechar(def.valor === undefined ? true : def.valor);
        var btns = $$('.modal-rodape .btn', fundo);
        btns.forEach(function (x) { x.disabled = true; });
        $('.modal-erro', fundo).innerHTML = '';
        Promise.resolve().then(function () { return def.acao(fundo); }).then(function (r) {
          if (r === false) { btns.forEach(function (x) { x.disabled = false; }); return; }
          fechar(r === undefined || r === null ? true : r);
        }).catch(function (e) {
          btns.forEach(function (x) { x.disabled = false; });
          $('.modal-erro', fundo).innerHTML = '<div class="msg msg-erro">' + esc(e.message || e) + '</div>';
        });
      });
      // Enter no formulário aciona o último botão (o principal)
      fundo.addEventListener('submit', function (e) {
        e.preventDefault();
        var ult = $$('.modal-rodape .btn', fundo).pop();
        if (ult && !ult.disabled) ult.click();
      });
      document.body.appendChild(fundo);
      var foco = $('input, textarea, select', fundo);
      if (foco && window.innerWidth > 700) foco.focus();
      if (o.aoAbrir) o.aoAbrir(fundo);
    });
  }
  // Ícone "i": o texto informativo fica escondido e abre num aviso ao tocar.
  function info(texto) {
    return '<button type="button" class="info-btn" data-info="' + esc(texto) + '" aria-label="Informação" title="Informação">i</button>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-info]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    modal({ titulo: 'Informação', html: '<p style="margin:0;white-space:pre-line">' + esc(b.getAttribute('data-info')) + '</p>', botoes: [{ texto: 'Entendi', classe: 'btn-primario' }] });
  }, true);
  // Menu de ações (lista de botões). Resolve com o "valor" do item escolhido, ou null.
  // itens: [{ texto, icone, perigo, valor }]
  function menu(titulo, itens) {
    return modal({
      titulo: titulo, menu: true,
      botoes: itens.map(function (i) {
        return { texto: (i.icone ? ic(i.icone, 'p') : '') + i.texto, classe: i.perigo ? 'btn-perigo' : '', valor: i.valor };
      })
    });
  }
  // Pergunta de confirmação no estilo do app (substitui o confirm() nativo do navegador).
  function confirmar(titulo, texto, rotulo, perigo) {
    return modal({
      titulo: titulo,
      html: '<div class="confirmar">' + (perigo ? '<div class="confirmar-icone">' + ic('lixo', 'p') + '</div>' : '') +
        '<p class="confirmar-texto">' + texto + '</p></div>',
      botoes: [{ texto: 'Cancelar', valor: false }, { texto: rotulo || 'Confirmar', classe: perigo ? 'btn-perigo' : 'btn-primario', valor: true }]
    });
  }
  function valoresForm(raiz) {
    var o = {};
    $$('[name]', raiz).forEach(function (el) {
      o[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
    });
    return o;
  }
  function carregando(el) { el.innerHTML = '<div class="spinner"></div>'; }
  function vazio(icone, texto) { return '<div class="vazio">' + ic(icone) + '<div>' + texto + '</div></div>'; }

  /* ================================================================
   * Rotas  (#/caminho/:param)
   * ================================================================ */
  var rotas = [];
  var limpezas = [];
  function rota(padrao, fn, papel) {
    var nomes = [];
    var re = new RegExp('^' + padrao.replace(/:(\w+)/g, function (_, n) { nomes.push(n); return '([^/]+)'; }) + '/?$');
    rotas.push({ re: re, nomes: nomes, fn: fn, papel: papel });
  }
  function aoSair(fn) { limpezas.push(fn); }
  function ehEquipe(p) { p = p || API.perfil(); return !!p && (p.papel === 'admin' || p.papel === 'professor'); }
  // 'equipe' = admin ou professor
  function temPapel(p, papel) { return papel === 'equipe' ? ehEquipe(p) : p.papel === papel; }
  function ir(caminho) { if (location.hash === '#' + caminho) navegar(); else location.hash = caminho; }

  function navegar() {
    var perfil = API.perfil();
    if (!perfil) return telaLogin();
    limpezas.splice(0).forEach(function (f) { try { f(); } catch (e) { /* ignora */ } });
    var caminho = location.hash.replace(/^#/, '') || '/';
    if (caminho === '/') { ir(ehEquipe(perfil) ? '/painel' : '/inicio'); return; }
    var alvo = null, params = {};
    rotas.some(function (r) {
      if (r.papel && !temPapel(perfil, r.papel)) return false;
      var m = caminho.match(r.re);
      if (!m) return false;
      r.nomes.forEach(function (n, i) { params[n] = decodeURIComponent(m[i + 1]); });
      alvo = r; return true;
    });
    if (!alvo) { ir('/'); return; }
    montarCasca();
    atualizarNav(caminho);
    pintarSecoes(caminho);
    var cont = $('#conteudo');
    carregando(cont);
    if (entrada) { var cls = entrada > 0 ? 'entra-dir' : 'entra-esq'; entrada = 0; cont.classList.add(cls); setTimeout(function () { cont.classList.remove(cls); }, 260); }
    window.scrollTo(0, 0);
    Promise.resolve().then(function () { return alvo.fn(cont, params); }).catch(function (e) {
      cont.innerHTML = '<div class="pagina"><div class="msg msg-erro">' + esc(e.message || e) + '</div></div>';
      console.error(e);
    });
  }

  /* ================================================================
   * Login
   * ================================================================ */
  function telaLogin() {
    cascaMontada = false;
    document.title = 'Entrar · ' + (CFG.NOME_ACADEMIA || 'Treinos');
    $('#app').innerHTML =
      '<div class="tela-login"><div class="caixa-login">' +
        '<div class="logo">' + ic('haltere') + '</div>' +
        '<h1 class="centro">' + esc(CFG.NOME_ACADEMIA || 'Treinos') + '</h1>' +
        '<p class="sub centro">Entre com o usuário e a senha que você recebeu.</p>' +
        '<form class="card mt" id="formLogin" autocomplete="on">' +
          '<label for="lUsuario">Usuário <span class="peq">(ou e-mail, para o dono)</span></label>' +
          '<input id="lUsuario" name="usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required placeholder="ex.: joao.silva">' +
          '<label for="lSenha">Senha</label>' +
          '<input id="lSenha" name="senha" type="password" autocomplete="current-password" required>' +
          '<button class="btn btn-primario btn-bloco btn-grande mt" type="submit" id="btnEntrar">Entrar</button>' +
          '<div id="msgLogin"></div>' +
        '</form>' +
        (API.demo ? '<div class="msg msg-aviso"><b>Modo demonstração</b> (Supabase não configurado em js/config.js).<br>' +
          'Dono: <b>admin</b> · Professora: <b>carla</b> · Aluno: <b>joao</b> (senha <b>demo</b> para todos)<br>' +
          '<span class="peq">Abra duas abas, uma de cada, para ver as notificações em tempo real.</span></div>' : '') +
        (CFG.PERMITIR_CADASTRO === 'nao' ? '' : '<button type="button" class="btn btn-bloco mt" id="btnCadastro">Ainda não tenho cadastro · Solicitar acesso</button>') +
        '<p class="sub centro peq mt">Esqueceu a senha? Fale com seu professor.</p>' +
      '</div></div>';
    if ($('#btnCadastro')) $('#btnCadastro').onclick = telaCadastro;
    $('#formLogin').onsubmit = function (e) {
      e.preventDefault();
      var btn = $('#btnEntrar');
      btn.disabled = true; btn.textContent = 'Entrando...';
      $('#msgLogin').innerHTML = '';
      API.entrar($('#lUsuario').value, $('#lSenha').value).then(function (p) {
        if (!p.ativo) {
          return API.sair().then(function () {
            throw new Error(p.pendente ? 'Seu cadastro está aguardando aprovação do administrador. Assim que for liberado, é só entrar aqui.' : 'Seu acesso está desativado. Fale com seu professor.');
          });
        }
        location.hash = '/';
        aoEntrar();
        navegar();
      }).catch(function (e) {
        $('#msgLogin').innerHTML = '<div class="msg msg-erro">' + esc(e.message) + '</div>';
        btn.disabled = false; btn.textContent = 'Entrar';
      });
    };
  }

  /* Autocadastro: a pessoa pede acesso; o administrador aprova e define a função. */
  function telaCadastro() {
    var tipo = 'aluno';
    $('#app').innerHTML =
      '<div class="tela-login"><div class="caixa-login">' +
        '<div class="logo">' + ic('haltere') + '</div>' +
        '<h1 class="centro">Solicitar acesso' + info('O administrador vai conferir o seu cadastro e liberar o acesso. Aluno ou professor é só um aviso para ele: quem decide a sua função é o administrador.') + '</h1>' +
        '<form class="card mt" id="formCadastro" autocomplete="on">' +
          '<label>Eu sou</label><div class="cat-chips" id="cadTipo"><button type="button" class="ativa" data-tipo="aluno">Aluno</button><button type="button" data-tipo="professor">Professor</button></div>' +
          '<label for="cNome">Nome completo</label><input id="cNome" name="nome" required maxlength="120" autocomplete="name">' +
          '<label for="cTel">Telefone / WhatsApp <span class="peq">(opcional)</span></label><input id="cTel" name="telefone" type="tel" inputmode="tel" maxlength="30" autocomplete="tel">' +
          '<label for="cUsuario">Usuário para entrar' + info('De 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado. Ex.: joao.silva') + '</label>' +
          '<input id="cUsuario" name="usuario" required autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="ex.: joao.silva">' +
          '<label for="cSenha">Senha <span class="peq">(mínimo 6 caracteres)</span></label><input id="cSenha" name="senha" type="password" required minlength="6" autocomplete="new-password">' +
          '<label for="cSenha2">Repita a senha</label><input id="cSenha2" name="senha2" type="password" required minlength="6" autocomplete="new-password">' +
          '<button class="btn btn-primario btn-bloco btn-grande mt" type="submit" id="btnEnviarCad">Enviar solicitação</button>' +
          '<div id="msgCad"></div>' +
        '</form>' +
        '<button type="button" class="btn btn-fantasma btn-bloco mt" id="btnVoltarLogin">Já tenho cadastro · Entrar</button>' +
      '</div></div>';
    $('#btnVoltarLogin').onclick = telaLogin;
    $('#cadTipo').onclick = function (e) {
      var b = e.target.closest('[data-tipo]'); if (!b) return;
      tipo = b.dataset.tipo;
      $$('#cadTipo [data-tipo]').forEach(function (x) { x.classList.toggle('ativa', x === b); });
    };
    $('#cUsuario').oninput = function () { this.value = this.value.toLowerCase().replace(/\s+/g, ''); };
    $('#formCadastro').onsubmit = function (e) {
      e.preventDefault();
      var msg = $('#msgCad'), btn = $('#btnEnviarCad');
      if ($('#cSenha').value !== $('#cSenha2').value) { msg.innerHTML = '<div class="msg msg-erro">As senhas não são iguais.</div>'; return; }
      btn.disabled = true; btn.textContent = 'Enviando...'; msg.innerHTML = '';
      var usuario = $('#cUsuario').value.trim().toLowerCase();
      API.solicitarAcesso({ nome: $('#cNome').value.trim(), telefone: $('#cTel').value.trim(), usuario: usuario, senha: $('#cSenha').value, tipo: tipo }).then(function () {
        $('#app').innerHTML =
          '<div class="tela-login"><div class="caixa-login"><div class="logo">' + ic('check') + '</div>' +
          '<h1 class="centro">Solicitação enviada!</h1>' +
          '<div class="card mt centro"><p>Assim que o administrador aprovar, você já pode entrar com o usuário <b>' + esc(usuario) + '</b> e a senha que criou.</p></div>' +
          '<button type="button" class="btn btn-primario btn-bloco btn-grande mt" id="btnVoltarLogin2">Voltar para o login</button></div></div>';
        $('#btnVoltarLogin2').onclick = telaLogin;
      }).catch(function (er) {
        msg.innerHTML = '<div class="msg msg-erro">' + esc(er.message || er) + '</div>';
        btn.disabled = false; btn.textContent = 'Enviar solicitação';
      });
    };
  }

  /* ================================================================
   * Casca (topo + navegação)
   * ================================================================ */
  var cascaMontada = false;
  var naoLidas = { notificacoes: 0, mensagens: 0 };

  function itensNav(p) {
    if (p.papel === 'admin') {
      return [
        ['/painel', 'casa', 'Painel'], ['/acompanhamento', 'grafico', 'Acompanhar'], ['/financeiro', 'dinheiro', 'Financeiro'], ['/alunos', 'alunos', 'Alunos'], ['/turmas', 'turma', 'Turmas'], ['/professores', 'usuario', 'Equipe'],
        ['/mensagens', 'chat', 'Mensagens', 'mensagens'], ['/modelos', 'livro', 'Treinos prontos']
      ];
    }
    if (p.papel === 'professor') {
      return [
        ['/painel', 'casa', 'Painel'], ['/acompanhamento', 'grafico', 'Acompanhar'], ['/financeiro', 'dinheiro', 'Financeiro'], ['/alunos', 'alunos', 'Meus alunos'], ['/turmas', 'turma', 'Turmas'], ['/mensagens', 'chat', 'Mensagens', 'mensagens'],
        ['/modelos', 'livro', 'Treinos prontos'], ['/notificacoes', 'sino', 'Avisos', 'notificacoes']
      ];
    }
    return [
      ['/inicio', 'casa', 'Início'], ['/turma', 'turma', 'Turma'], ['/historico', 'historico', 'Histórico'], ['/chat', 'chat', 'Professor', 'mensagens'],
      ['/cargas', 'trofeu', 'Evolução'], ['/pagamento', 'dinheiro', 'Pagamento']
    ];
  }


  /* ================================================================
   * Carrossel de seções: arrastar para o lado troca de tela (celular)
   * ================================================================ */
  var swipeLigado = false, entrada = 0;
  function secoesDoPerfil() { var p = API.perfil(); return p ? itensNav(p).map(function (it) { return { rota: it[0], nome: it[2] }; }) : []; }
  function indiceSecao(caminho) {
    var l = secoesDoPerfil();
    for (var i = 0; i < l.length; i++) if (l[i].rota === caminho) return i;   // só nas telas principais (não nas internas)
    return -1;
  }
  function pintarSecoes(caminho) {
    var box = $('#secoes'); if (!box) return;
    var l = secoesDoPerfil(), i = indiceSecao(caminho);
    box.hidden = i < 0;
    if (i < 0) return;
    box.innerHTML = '<span class="secao-nome">' + esc(l[i].nome) + '</span><span class="secao-pontos">' + l.map(function (s, k) {
      return '<button type="button" class="ponto' + (k === i ? ' ativo' : '') + '" data-sec="' + s.rota + '" aria-label="' + esc(s.nome) + '"></button>';
    }).join('') + '</span>';
  }
  function irSecao(dir) {
    var caminho = (location.hash || '#/').slice(1), i = indiceSecao(caminho), l = secoesDoPerfil(), j = i + dir;
    var cont = $('#conteudo');
    if (i < 0 || !cont) return false;
    if (j < 0 || j >= l.length) return false;
    entrada = dir;
    cont.classList.add(dir > 0 ? 'sai-esq' : 'sai-dir');
    setTimeout(function () { cont.classList.remove('sai-esq', 'sai-dir'); ir(l[j].rota); }, 110);
    return true;
  }
  function ligarSwipe() {
    if (swipeLigado) return; swipeLigado = true;
    var x0 = 0, y0 = 0, t0 = 0, ativo = false, travado = false;
    function rolavelX(el) {
      for (var n = el; n && n !== document.body; n = n.parentElement) {
        if (/^(INPUT|TEXTAREA|SELECT|VIDEO|IFRAME)$/.test(n.tagName) || n.hasAttribute('data-noswipe') || n.classList.contains('grafico')) return true;
        var o = getComputedStyle(n).overflowX;
        if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true;
      }
      return false;
    }
    document.addEventListener('touchstart', function (e) {
      ativo = false; travado = false;
      if (e.touches.length !== 1 || window.innerWidth >= 900) return;
      if (document.querySelector('.drawer-fundo, .modal-fundo, .tour, .foco:not([hidden]), #fpRaiz')) return;
      if (indiceSecao((location.hash || '#/').slice(1)) < 0) return;
      if (!e.target.closest('#conteudo') || rolavelX(e.target)) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); ativo = true;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!ativo || travado) return;
      var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { travado = true; return; }   // é rolagem vertical
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!ativo || travado) return; ativo = false;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, ms = Date.now() - t0;
      var rapido = Math.abs(dx) > 40 && ms < 350;
      if ((Math.abs(dx) > 80 || rapido) && Math.abs(dx) > Math.abs(dy) * 1.6) irSecao(dx < 0 ? 1 : -1);
    }, { passive: true });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-sec]'); if (b) ir(b.dataset.sec);
    });
  }

  function montarCasca() {
    if (cascaMontada) return;
    cascaMontada = true;
    var p = API.perfil();
    document.title = CFG.NOME_ACADEMIA || 'Treinos';
    var nome = esc(CFG.NOME_ACADEMIA || 'Treinos').replace(/^(\S+)\s+(.+)$/, '$1 <span>$2</span>');
    $('#app').innerHTML =
      (API.demo ? '<div class="faixa-demo">Modo demonstração — os dados ficam só neste navegador</div>' : '') +
      '<header class="topo"><div class="topo-int">' +
        '<div class="marca">' + nome + (p.papel === 'admin' ? '<small>ADMIN</small>' : p.papel === 'professor' ? '<small>PROFESSOR</small>' : '') + '</div>' +
        '<a class="btn-icone" href="#/notificacoes" aria-label="Notificações">' + ic('sino') + '<span class="contador oculto" data-cont="notificacoes"></span></a>' +
        '<button class="btn-icone" id="btnMenu" type="button" aria-label="Menu">' + ic('menu') + '<span class="contador oculto" data-cont="mensagens"></span></button>' +
      '</div></header>' +
      '<div class="secoes" id="secoes" hidden></div>' +
      '<div class="layout">' +
        '<nav class="nav" id="nav">' + itensNav(p).map(function (it) {
          return '<a href="#' + it[0] + '" data-rota="' + it[0] + '">' + ic(it[1]) + '<span>' + it[2] + '</span>' +
            (it[3] ? '<span class="contador oculto" data-cont="' + it[3] + '"></span>' : '') + '</a>';
        }).join('') + '</nav>' +
        '<main class="conteudo" id="conteudo"></main>' +
      '</div>';
    $('#btnMenu').onclick = abrirMenu;
    ligarSwipe();
    pintarContadores();
  }

  function atualizarNav(caminho) {
    $$('#nav a').forEach(function (a) {
      var r = a.dataset.rota;
      a.classList.toggle('ativo', caminho === r || caminho.indexOf(r + '/') === 0 ||
        (r === '/alunos' && caminho.indexOf('/aluno/') === 0) || (r === '/professores' && caminho.indexOf('/professor/') === 0) || (r === '/modelos' && caminho === '/biblioteca') || (r === '/inicio' && /^\/(treino|sessao|pronto)\//.test(caminho)) || (r === '/cargas' && caminho === '/avaliacoes'));
    });
  }

  // Menu (hambúrguer): tudo num só lugar — navegação, atalhos e a conta.
  function abrirMenu(e) {
    if (e) e.stopPropagation();
    var velho = $('.drawer-fundo');
    if (velho) { velho.remove(); return; }
    var p = API.perfil(), eq = p.papel !== 'aluno';
    var atual = (location.hash || '#/').slice(1);
    var link = function (rota, icone, texto, cont) {
      return '<a href="#' + rota + '" class="' + (atual === rota || atual.indexOf(rota + '/') === 0 ? 'ativo' : '') + '">' + ic(icone) + '<span>' + texto + '</span>' +
        (cont ? '<span class="contador contador-inline oculto" data-cont="' + cont + '"></span>' : '') + '</a>';
    };
    var itens = itensNav(p).filter(function (it) { return it[0] !== '/notificacoes'; }).map(function (it) { return link(it[0], it[1], it[2], it[3]); }).join('');
    var rotasNav = itensNav(p).map(function (it) { return it[0]; });
    var extras = (eq && rotasNav.indexOf('/modelos') < 0 ? link('/modelos', 'livro', 'Treinos prontos') : '') +
      (eq ? link('/biblioteca', 'haltere', 'Biblioteca de exercícios') : '') +
      (p.papel === 'admin' ? link('/configuracoes', 'engrenagem', 'Configurações') : '') +
      link('/notificacoes', 'sino', 'Avisos', 'notificacoes');
    var fundo = document.createElement('div');
    fundo.className = 'drawer-fundo';
    fundo.innerHTML = '<aside class="drawer" role="dialog" aria-label="Menu">' +
      '<div class="drawer-topo"><div class="linha nowrap" style="gap:10px;min-width:0">' + avatar(p.nome) +
        '<div style="min-width:0"><b class="trunc" style="display:block">' + esc(p.nome) + '</b><div class="sub peq">' + ({ admin: 'Administrador', professor: 'Professor' }[p.papel] || 'Aluno') + ' · ' + esc(p.usuario || '') + '</div></div></div>' +
        '<button type="button" class="btn-icone" data-fechar aria-label="Fechar menu">' + ic('x') + '</button></div>' +
      '<div class="drawer-lista">' + itens + '<div class="drawer-sep"></div>' + extras +
        '<div class="drawer-sep"></div>' + link('/perfil', 'usuario', 'Meu perfil') +
        '<button type="button" data-senha>' + ic('chave') + '<span>Trocar minha senha</span></button>' +
        '<button type="button" data-notif>' + ic('sino') + '<span>Ativar notificações</span></button>' +
        '<button type="button" data-sair style="color:var(--erro)">' + ic('sair') + '<span>Sair</span></button></div></aside>';
    document.body.appendChild(fundo);
    pintarContadores();
    function fechar() { fundo.remove(); document.removeEventListener('keydown', tecla); }
    function tecla(ev) { if (ev.key === 'Escape') fechar(); }
    document.addEventListener('keydown', tecla);
    fundo.onclick = function (ev) {
      if (ev.target === fundo || ev.target.closest('[data-fechar]')) return fechar();
      if (ev.target.closest('a')) return fechar();
      if (ev.target.closest('[data-sair]')) { fechar(); sair(); }
      if (ev.target.closest('[data-senha]')) { fechar(); trocarSenha(); }
      if (ev.target.closest('[data-notif]')) { fechar(); pedirPermissaoNotificacao(true); }
    };
  }

  function sair() {
    API.sair().then(function () { pararAssinatura(); location.hash = ''; telaLogin(); });
  }

  function trocarSenha() {
    modal({
      titulo: 'Trocar minha senha',
      html: '<form><label>Nova senha</label><input name="s1" type="password" autocomplete="new-password" minlength="6">' +
        '<label>Repita a nova senha</label><input name="s2" type="password" autocomplete="new-password"></form>',
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
          var v = valoresForm(f);
          if (v.s1.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          if (v.s1 !== v.s2) throw new Error('As senhas não conferem.');
          return API.trocarMinhaSenha(v.s1).then(function () { toast('Senha alterada.', 'ok'); });
        }
      }]
    });
  }

  /* ================================================================
   * Notificações e tempo real
   * ================================================================ */
  var desassinar = null;
  var ouvintesTela = [];
  function aoEvento(fn) {
    ouvintesTela.push(fn);
    aoSair(function () { ouvintesTela = ouvintesTela.filter(function (f) { return f !== fn; }); });
  }
  function pararAssinatura() { if (desassinar) { desassinar(); desassinar = null; } }

  function aoEntrar() {
    pararAssinatura();
    desassinar = API.assinar(function (ev) {
      if (ev.tabela === 'auth' && ev.evento === 'SAIU') { cascaMontada = false; telaLogin(); return; }
      if (ev.tabela === 'notificacoes' && ev.evento === 'INSERT') avisar(ev.novo);
      if (ev.tabela === 'notificacoes' || ev.tabela === 'mensagens') recontar();
      ouvintesTela.forEach(function (fn) { try { fn(ev); } catch (e) { console.error(e); } });
    });
    recontar();
    pedirPermissaoNotificacao(false);
    registrarSW();
  }

  function recontar() {
    var p = API.perfil();
    if (!p) return;
    Promise.all([API.listarNotificacoes(100), API.resumoConversas()]).then(function (r) {
      naoLidas.notificacoes = r[0].filter(function (n) { return !n.lida; }).length;
      naoLidas.mensagens = r[1].filter(function (m) { return !m.lida_em && m.remetente_id !== p.id; }).length;
      pintarContadores();
    }).catch(function () { /* silencioso */ });
  }
  function pintarContadores() {
    $$('[data-cont]').forEach(function (el) {
      var n = naoLidas[el.dataset.cont] || 0;
      el.textContent = n > 99 ? '99+' : n;
      el.classList.toggle('oculto', !n);
    });
    var total = naoLidas.notificacoes;
    document.title = (total ? '(' + total + ') ' : '') + (CFG.NOME_ACADEMIA || 'Treinos');
    if (navigator.setAppBadge) { try { total ? navigator.setAppBadge(total) : navigator.clearAppBadge(); } catch (e) { /* ignora */ } }
  }

  function bip() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      var ctx = bip.ctx || (bip.ctx = new C());
      [0, 0.18].forEach(function (atraso, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = i ? 1046 : 784;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + atraso);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + atraso + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + atraso + 0.16);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + atraso); o.stop(ctx.currentTime + atraso + 0.18);
      });
    } catch (e) { /* sem som */ }
  }

  function linkDaNotificacao(n) {
    var p = API.perfil();
    if (ehEquipe(p)) {
      if (n.tipo === 'mensagem' && n.aluno_id) return '/mensagens/' + n.aluno_id;
      if (n.tipo === 'solicitacao_acesso') return '/solicitacoes';
      if (n.aluno_id) return '/aluno/' + n.aluno_id + '/historico';
      return '/notificacoes';
    }
    if (n.tipo === 'mensagem') return '/chat';
    if (n.tipo === 'pagamento' || n.tipo === 'pagamento_lembrete') return '/pagamento';
    return '/inicio';
  }

  function avisar(n) {
    var emChat = n.tipo === 'mensagem' && location.hash === '#' + linkDaNotificacao(n);
    if (!emChat) {
      var t = toast('<b>' + esc(n.titulo) + '</b>' + esc(n.corpo || ''), n.tipo === 'treino_iniciado' ? 'ok' : '', 7000);
      t.onclick = function () { t.remove(); ir(linkDaNotificacao(n)); };
      bip();
    }
    if (window.Notification && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) {
      var opcoes = { body: n.corpo || '', tag: n.id, icon: 'img/icone-192.png', badge: 'img/icone-192.png', data: { url: urlBase() + '#' + linkDaNotificacao(n) } };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) { reg.showNotification(n.titulo, opcoes); })
          .catch(function () { new Notification(n.titulo, opcoes); });
      } else {
        try { new Notification(n.titulo, opcoes); } catch (e) { /* ignora */ }
      }
    }
  }

  function pedirPermissaoNotificacao(explicito) {
    if (!window.Notification) { if (explicito) toast('Este navegador não suporta notificações. No iPhone, adicione o app à Tela de Início primeiro.', 'erro', 7000); return; }
    if (Notification.permission === 'granted') { if (explicito) toast('As notificações já estão ativas neste aparelho.', 'ok'); return; }
    if (Notification.permission === 'denied') { if (explicito) toast('As notificações foram bloqueadas. Libere nas configurações do navegador para este site.', 'erro', 7000); return; }
    if (!explicito) return;
    Notification.requestPermission().then(function (r) {
      toast(r === 'granted' ? 'Notificações ativadas!' : 'Notificações não autorizadas.', r === 'granted' ? 'ok' : 'erro');
    });
  }

  function registrarSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(function () { /* opcional */ });
  }

  /* ================================================================
   * Telas comuns: notificações e chat
   * ================================================================ */
  var ICONE_NOTIF = { pagamento: 'dinheiro', pagamento_lembrete: 'dinheiro', inatividade: 'relogio', treino_iniciado: 'play', treino_concluido: 'check', mensagem: 'chat', treino_atualizado: 'haltere' };

  rota('/notificacoes', function (el) {
    function desenhar() {
      return API.listarNotificacoes(150).then(function (lista) {
        var novas = lista.filter(function (n) { return !n.lida; });
        var p = API.perfil();
        el.innerHTML = '<div class="pagina">' +
          '<div class="cabecalho-pagina"><div><h1>Notificações</h1><p class="sub">' +
            (ehEquipe(p) ? 'Quem começou e terminou treino, e mensagens dos alunos.' : 'Avisos do seu professor.') + '</p></div>' +
            '<div class="btns">' +
              (novas.length ? '<button class="btn btn-peq" id="btnTodasLidas">' + ic('check', 'p') + 'Marcar todas como lidas</button>' : '') +
              (lista.length - novas.length ? '<button class="btn btn-peq btn-fantasma" id="btnLimpar">' + ic('lixo', 'p') + 'Limpar lidas</button>' : '') +
            '</div></div>' +
          (window.Notification && Notification.permission === 'default'
            ? '<div class="msg msg-aviso linha entre mb"><span>Receba um alerta no celular/computador quando algo acontecer.</span><button class="btn btn-peq btn-primario" id="btnPermitir">Ativar alertas</button></div>' : '') +
          (lista.length ? '<div class="lista">' + lista.map(function (n) {
            return '<div class="notif ' + (n.lida ? '' : 'nova') + '" data-id="' + n.id + '">' +
              '<div class="ic ' + esc(n.tipo) + '">' + ic(ICONE_NOTIF[n.tipo] || 'sino') + '</div>' +
              '<div class="cresce"><div class="linha entre nowrap"><b class="trunc">' + esc(n.titulo) + '</b><span class="sub peq">' + relativo(n.criado_em) + '</span></div>' +
              '<div class="sub">' + esc(n.corpo) + '</div></div></div>';
          }).join('') + '</div>' : vazio('sino', 'Nenhuma notificação por enquanto.')) +
          '</div>';
        var mapa = {};
        lista.forEach(function (n) { mapa[n.id] = n; });
        $$('.notif', el).forEach(function (d) {
          d.onclick = function () {
            var n = mapa[d.dataset.id];
            API.marcarNotificacoesLidas([n.id]).then(recontar);
            ir(linkDaNotificacao(n));
          };
        });
        var b = $('#btnTodasLidas', el);
        if (b) b.onclick = function () { API.marcarNotificacoesLidas().then(function () { recontar(); desenhar(); }).catch(erro); };
        var l = $('#btnLimpar', el);
        if (l) l.onclick = function () { API.limparNotificacoes().then(desenhar).catch(erro); };
        var pr = $('#btnPermitir', el);
        if (pr) pr.onclick = function () { pedirPermissaoNotificacao(true); setTimeout(desenhar, 1500); };
      });
    }
    aoEvento(function (ev) { if (ev.tabela === 'notificacoes') desenhar(); });
    return desenhar();
  });

  /** Chat reutilizável (aluno com professor / professor com aluno). */
  function montarChat(el, alunoId, nomeOutro) {
    var eu = API.perfil();
    el.innerHTML = '<div class="chat"><div class="chat-msgs" id="msgs"><div class="spinner"></div></div>' +
      '<form class="chat-form" id="formChat"><textarea id="txtMsg" placeholder="Escreva uma mensagem..." maxlength="4000" rows="1"></textarea>' +
      '<button class="btn btn-primario" type="submit" aria-label="Enviar">' + ic('direita') + '</button></form></div>';
    var caixa = $('#msgs', el), txt = $('#txtMsg', el);
    var vistas = {};
    function ajustarAltura() {
      var chat = $('.chat', el); if (!chat || !document.body.contains(chat)) return;
      var vv = window.visualViewport, vh = vv ? vv.height : window.innerHeight;
      var nav = document.getElementById('nav'), navH = 0;
      if (nav && getComputedStyle(nav).position === 'fixed' && nav.getBoundingClientRect().top > window.innerHeight / 2) navH = nav.offsetHeight;
      var topo = chat.getBoundingClientRect().top;
      chat.style.height = Math.max(240, vh - topo - navH - 10) + 'px';
      caixa.scrollTop = caixa.scrollHeight;
    }
    window.scrollTo(0, 0);
    setTimeout(ajustarAltura, 0);
    window.addEventListener('resize', ajustarAltura);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', ajustarAltura);
    txt.addEventListener('focus', function () { setTimeout(function () { window.scrollTo(0, 0); ajustarAltura(); }, 300); });
    aoSair(function () { window.removeEventListener('resize', ajustarAltura); if (window.visualViewport) window.visualViewport.removeEventListener('resize', ajustarAltura); });
    function bolha(m) {
      return '<div class="bolha ' + (m.remetente_id === eu.id ? 'minha' : 'dele') + '">' + esc(m.texto) +
        '<span class="hora">' + horaBR(m.criado_em) + (m.remetente_id === eu.id && m.lida_em ? ' ✓✓' : '') + '</span></div>';
    }
    function desenhar(lista) {
      var html = '', dia = '';
      lista.forEach(function (m) {
        vistas[m.id] = true;
        var d = chaveDia(m.criado_em);
        if (d !== dia) {
          dia = d;
          var dd = diasEntre(m.criado_em, new Date());
          html += '<div class="chat-dia">' + (dd === 0 ? 'Hoje' : dd === 1 ? 'Ontem' : dataBR(m.criado_em)) + '</div>';
        }
        html += bolha(m);
      });
      caixa.innerHTML = html || vazio('chat', 'Nenhuma mensagem ainda. Mande um oi para ' + esc(nomeOutro) + '!');
      caixa.scrollTop = caixa.scrollHeight;
    }
    function carregar() {
      return API.listarMensagens(alunoId).then(function (l) {
        desenhar(l);
        if (l.some(function (m) { return !m.lida_em && m.remetente_id !== eu.id; })) {
          API.marcarLidas(alunoId).then(recontar);
        }
        // notificações de mensagem desta conversa ficam lidas também
        return API.listarNotificacoes(100).then(function (ns) {
          var ids = ns.filter(function (n) { return !n.lida && n.tipo === 'mensagem' && n.aluno_id === alunoId; }).map(function (n) { return n.id; });
          if (ids.length) return API.marcarNotificacoesLidas(ids).then(recontar);
        });
      });
    }
    txt.addEventListener('input', function () { txt.style.height = 'auto'; txt.style.height = Math.min(140, txt.scrollHeight) + 'px'; });
    txt.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 700) { e.preventDefault(); $('#formChat', el).requestSubmit(); }
    });
    $('#formChat', el).onsubmit = function (e) {
      e.preventDefault();
      var t = txt.value.trim();
      if (!t) return;
      txt.value = ''; txt.style.height = '';
      API.enviarMensagem(alunoId, t).then(carregar).catch(function (er) { txt.value = t; erro(er); });
    };
    aoEvento(function (ev) {
      if (ev.tabela === 'mensagens' && ev.novo && ev.novo.aluno_id === alunoId) carregar();
    });
    return carregar();
  }

  /* ================================================================
   * Início
   * ================================================================ */

  /* ================================================================
   * Tema: claro/escuro (cada pessoa) e cor de destaque (definida pelo administrador)
   * ================================================================ */
  var Tema = (function () {
    var corAtual = '';
    function pref() { try { return localStorage.getItem('tf_tema') || 'escuro'; } catch (e) { return 'escuro'; } }
    function efetivo() {
      var t = pref();
      if (t === 'auto') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro';
      return t;
    }
    function rgb(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
      if (!m) return null;
      var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
    }
    function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }
    function css(c) { return 'rgb(' + c.join(',') + ')'; }
    function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
    // recalcula todas as variáveis que dependem da cor e do tema
    function pintar() {
      var el = document.documentElement, claro = efetivo() === 'claro', c = rgb(corAtual);
      el.setAttribute('data-tema', claro ? 'claro' : 'escuro');
      ['--acento', '--acento-2', '--acento-t', '--acento-txt', '--acento-bg', '--acento-glow'].forEach(function (v) { el.style.removeProperty(v); });
      if (c) {
        var claroC = mix(c, [255, 255, 255], .35), escuroC = mix(c, [0, 0, 0], .35);
        el.style.setProperty('--acento', css(c));
        el.style.setProperty('--acento-2', css(claroC));
        el.style.setProperty('--acento-txt', lum(c) > .55 ? '#16181d' : '#ffffff');
        el.style.setProperty('--acento-bg', 'rgba(' + c.join(',') + ',.13)');
        el.style.setProperty('--acento-t', css(claro ? (lum(c) > .45 ? escuroC : c) : claroC));
        el.style.setProperty('--acento-glow', css(claro ? mix(c, [255, 255, 255], .82) : mix(c, [13, 15, 19], .84)));
      } else if (claro) {
        el.style.setProperty('--acento-t', '#047857');
      }
      var meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.setAttribute('content', claro ? '#ffffff' : '#0a0b0d');
    }
    function definir(t) {
      try { localStorage.setItem('tf_tema', t); } catch (e) { /* ignora */ }
      pintar();
    }
    function fonte() { try { return parseFloat(localStorage.getItem('tf_fonte')) || 1; } catch (e) { return 1; } }
    function definirFonte(f) {
      try { localStorage.setItem('tf_fonte', String(f)); } catch (e) { /* ignora */ }
      document.documentElement.style.setProperty('--fonte', f);
    }
    // cores antigas (laranja, amarelo) voltam para o verde padrão da identidade
    var ANTIGAS = ['#ff7a1a', '#facc15', '#eab308'];
    function definirCor(hex) { hex = String(hex || '').trim().toLowerCase(); corAtual = rgb(hex) && ANTIGAS.indexOf(hex) < 0 ? hex : ''; pintar(); }
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: light)');
      (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () { if (pref() === 'auto') pintar(); });
    }
    return { fonte: fonte, definirFonte: definirFonte, pref: pref, definir: definir, definirCor: definirCor, pintar: pintar, cor: function () { return corAtual; } };
  })();
  window.Tema = Tema;

  // Configurações editáveis pelo app (tabela config_publica) sobrepõem as de js/config.js.
  var MAPA_CONFIG = { permitir_cadastro: 'PERMITIR_CADASTRO', nome_academia: 'NOME_ACADEMIA', nome_professor: 'NOME_PROFESSOR', whatsapp_professor: 'WHATSAPP_PROFESSOR', link_app: 'LINK_APP', youtube_api_key: 'YOUTUBE_API_KEY', alerta_inatividade_dias: 'ALERTA_DIAS' };
  var PADRAO_CONFIG = {};
  Object.keys(MAPA_CONFIG).forEach(function (k) { PADRAO_CONFIG[k] = CFG[MAPA_CONFIG[k]] || ''; });
  function aplicarConfig(o) {
    o = o || {};
    Tema.definirCor(o.cor_acento);
    Object.keys(MAPA_CONFIG).forEach(function (k) {
      var v = String(o[k] || '').trim();
      CFG[MAPA_CONFIG[k]] = v || PADRAO_CONFIG[k];
    });
  }
  function recarregarConfig() {
    return API.obterConfigPublica().then(aplicarConfig).catch(function (e) { console.warn('config_publica:', e.message); })
      .then(function () { cascaMontada = false; });
  }

  function iniciar() {
    window.addEventListener('hashchange', navegar);
    API.iniciar().then(function (p) {
      return recarregarConfig().then(function () { return p; });
    }).then(function (p) {
      if (p && !p.ativo) return API.sair().then(telaLogin);
      if (p) aoEntrar();
      navegar();
    }).catch(function (e) {
      $('#app').innerHTML = '<div class="tela-login"><div class="caixa-login"><div class="msg msg-erro">' + esc(e.message || e) +
        '</div><button class="btn btn-bloco mt" onclick="location.reload()">Tentar de novo</button></div></div>';
    });
  }


  /* ---------- Vídeos: player dentro do app + busca no YouTube com confirmação ---------- */
  var ID_YT = /^[\w-]{11}$/;
  function segundosDe(t) {
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(String(t || ''));
    return m && (m[1] || m[2] || m[3]) ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  }
  // devolve { tipo: 'iframe' | 'video', src } ou null (link que não dá para incorporar)
  function embedDe(url) {
    url = urlSegura(url); if (!url) return null;
    var u; try { u = new URL(url); } catch (e) { return null; }
    var h = u.hostname.replace(/^(www|m|music)\./, ''), id = '', p = u.pathname.split('/').filter(Boolean);
    if (h === 'youtu.be') id = p[0];
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (u.searchParams.get('v')) id = u.searchParams.get('v');
      else if (/^(shorts|embed|live|v)$/.test(p[0])) id = p[1];
    }
    if (id && ID_YT.test(id)) {
      var ini = segundosDe(u.searchParams.get('t') || u.searchParams.get('start'));
      return { tipo: 'iframe', src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0&playsinline=1&modestbranding=1' + (ini ? '&start=' + ini : ''), yt: id };
    }
    if (h === 'vimeo.com' && /^\d+$/.test(p[p.length - 1] || '')) return { tipo: 'iframe', src: 'https://player.vimeo.com/video/' + p[p.length - 1] };
    if (h === 'drive.google.com' && p[0] === 'file' && p[1] === 'd' && p[2]) return { tipo: 'iframe', src: 'https://drive.google.com/file/d/' + encodeURIComponent(p[2]) + '/preview' };
    if (h === 'instagram.com' && /^(p|reel|tv)$/.test(p[0]) && p[1]) return { tipo: 'iframe', src: 'https://www.instagram.com/' + p[0] + '/' + encodeURIComponent(p[1]) + '/embed', vertical: true };
    if (/\.(mp4|webm|mov|m4v|ogg)$/i.test(u.pathname)) return { tipo: 'video', src: url };
    return null;
  }
  function playerHtml(url) {
    var e = embedDe(url), u = urlSegura(url);
    if (!u) return '<div class="msg msg-aviso" style="margin:0">Cole o link do vídeo para ver aqui.</div>';
    if (!e) return '<div class="msg msg-aviso" style="margin:0">Este link não pode ser mostrado dentro do app.</div>' +
      '<a class="btn mt" href="' + esc(u) + '" target="_blank" rel="noopener">' + ic('video', 'p') + 'Abrir o vídeo</a>';
    if (e.tipo === 'video') return '<div class="player"><video src="' + esc(e.src) + '" controls playsinline preload="metadata"></video></div>';
    return '<div class="player' + (e.vertical ? ' vertical' : '') + '"><iframe src="' + esc(e.src) + '" title="Vídeo do exercício" loading="lazy" allowfullscreen ' +
      'allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
  }
  // Vídeo "mínimo" dentro do cartão: miniatura + legenda; ao tocar, amplia o player ali mesmo
  function videoMini(url, titulo) {
    var u = urlSegura(url); if (!u) return '';
    var e = embedDe(u), thumb = e && e.yt ? 'https://i.ytimg.com/vi/' + e.yt + '/mqdefault.jpg' : '';
    return '<div class="vid-mini" data-vid-url="' + esc(u) + '"><button type="button" class="vid-mini-bt" data-vid-toggle aria-expanded="false">' +
      '<span class="vid-thumb"' + (thumb ? ' style="background-image:url(' + esc(thumb) + ')"' : '') + '><span class="vid-play">' + ic('play', 'p') + '</span></span>' +
      '<span class="cresce"><b>Vídeo do exercício</b><span class="sub peq" style="display:block">Toque para ampliar</span></span>' + ic('baixo', 'p') + '</button></div>';
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-vid-toggle]');
    if (!b) return;
    var box = b.closest('.vid-mini'), aberto = box.classList.toggle('aberto');
    var area = box.querySelector('.vid-area');
    if (aberto) {
      if (!area) { area = document.createElement('div'); area.className = 'vid-area'; box.appendChild(area); }
      area.innerHTML = playerHtml(box.getAttribute('data-vid-url'));
    } else if (area) area.innerHTML = '';             // fechar também para o vídeo
    b.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    var sub = b.querySelector('.sub'); if (sub) sub.textContent = aberto ? 'Toque para recolher' : 'Toque para ampliar';
    if (aberto) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  // Aluno: vê o vídeo sem sair do app
  function verVideo(url, titulo) {
    return modal({ titulo: titulo || 'Vídeo', html: playerHtml(url), largo: true, botoes: [{ texto: 'Fechar', valor: null }] });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-video]');
    if (!b) return;
    ev.preventDefault();
    verVideo(b.getAttribute('data-video'), b.getAttribute('data-titulo'));
  });

  /* ---------- Tutorial guiado: escurece a tela e destaca cada botão com uma seta ---------- */
  function jaViuTour(chave) { try { return localStorage.getItem('tf_tour_' + chave) === '1'; } catch (e) { return true; } }
  function marcarTour(chave) { try { localStorage.setItem('tf_tour_' + chave, '1'); } catch (e) { /* ignora */ } }
  // passos: [{ alvo: 'seletor css', titulo, texto }]; passos cujo alvo não existe são pulados
  function tour(passos, chave) {
    if (document.getElementById('tourRaiz')) return Promise.resolve();
    passos = passos.filter(function (p) { var el = document.querySelector(p.alvo); return el && el.offsetParent !== null; });
    if (!passos.length) { if (chave) marcarTour(chave); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var raiz = document.createElement('div'); raiz.id = 'tourRaiz'; raiz.className = 'tour';
      raiz.innerHTML = '<div class="tour-bloqueio"></div><div class="tour-foco"></div><div class="tour-dica" role="dialog" aria-live="polite"></div>';
      document.body.appendChild(raiz);
      var foco = raiz.querySelector('.tour-foco'), dica = raiz.querySelector('.tour-dica'), i = 0, alvo = null;
      function fim() {
        window.removeEventListener('resize', posicionar); window.removeEventListener('scroll', posicionar, true);
        raiz.remove(); if (chave) marcarTour(chave); resolve();
      }
      function posicionar() {
        if (!alvo) return;
        var r = alvo.getBoundingClientRect(), pad = 6, vw = window.innerWidth, vh = window.innerHeight;
        foco.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px';
        var dh = dica.offsetHeight, w = Math.min(320, vw - 24);
        dica.style.width = w + 'px';
        var abaixo = r.bottom + pad + 16 + dh < vh - 8 || r.top - pad - 16 - dh < 8;
        var topo = abaixo ? r.bottom + pad + 14 : r.top - pad - 14 - dh;
        var esq = Math.max(12, Math.min(vw - w - 12, r.left + r.width / 2 - w / 2));
        dica.style.left = esq + 'px'; dica.style.top = Math.max(8, topo) + 'px';
        dica.classList.toggle('seta-cima', abaixo); dica.classList.toggle('seta-baixo', !abaixo);
        dica.style.setProperty('--seta-x', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - esq)) + 'px');
      }
      function mostrar() {
        var p = passos[i]; alvo = document.querySelector(p.alvo);
        if (!alvo) { return i < passos.length - 1 ? (i++, mostrar()) : fim(); }
        alvo.scrollIntoView({ block: 'center', behavior: 'auto' });
        var ultimo = i === passos.length - 1;
        dica.innerHTML = '<div class="tour-titulo">' + esc(p.titulo) + '</div><div class="tour-texto">' + esc(p.texto) + '</div>' +
          '<div class="tour-rodape"><span class="sub peq">' + (i + 1) + ' de ' + passos.length + '</span><span class="linha">' +
          (ultimo ? '' : '<button type="button" class="btn btn-peq btn-fantasma" data-pular>Pular</button>') +
          '<button type="button" class="btn btn-peq btn-primario" data-prox>' + (ultimo ? 'Entendi!' : 'Próximo') + '</button></span></div>';
        setTimeout(posicionar, 30); posicionar();
      }
      raiz.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-prox]')) { if (i >= passos.length - 1) fim(); else { i++; mostrar(); } }
        else if (ev.target.closest('[data-pular]')) fim();
      });
      window.addEventListener('resize', posicionar); window.addEventListener('scroll', posicionar, true);
      mostrar();
    });
  }

  // Busca de vídeos no YouTube. Com chave da API (Configurações) usa a API oficial; sem chave tenta serviços públicos de busca.
  function buscaFetch(url) {
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 7000);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function (e) { clearTimeout(t); throw e; });
  }
  function consultaDe(nome) { return String(nome || '').trim() + ' exercício como fazer execução correta'; }
  function urlBuscaYouTube(nome) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(consultaDe(nome)); }
  function buscarVideos(nome) {
    var q = encodeURIComponent(consultaDe(nome)), chave = (window.CONFIG && window.CONFIG.YOUTUBE_API_KEY) || '';
    var tentativas = [];
    if (chave) tentativas.push(function () {
      return buscaFetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=6&relevanceLanguage=pt&q=' + q + '&key=' + encodeURIComponent(chave))
        .then(function (j) { return (j.items || []).map(function (i) { return { id: i.id.videoId, titulo: i.snippet.title, canal: i.snippet.channelTitle, thumb: (i.snippet.thumbnails.medium || i.snippet.thumbnails.default || {}).url }; }); });
    });
    ['https://pipedapi.kavin.rocks', 'https://api.piped.private.coffee', 'https://pipedapi.adminforge.de'].forEach(function (base) {
      tentativas.push(function () {
        return buscaFetch(base + '/search?q=' + q + '&filter=videos').then(function (j) {
          return (j.items || []).filter(function (i) { return i.url && /watch\?v=/.test(i.url); }).slice(0, 6).map(function (i) {
            return { id: i.url.split('v=')[1].split('&')[0], titulo: i.title, canal: i.uploaderName || '', thumb: i.thumbnail };
          });
        });
      });
    });
    ['https://yewtu.be', 'https://inv.nadeko.net'].forEach(function (base) {
      tentativas.push(function () {
        return buscaFetch(base + '/api/v1/search?q=' + q + '&type=video').then(function (j) {
          return (Array.isArray(j) ? j : []).slice(0, 6).map(function (i) {
            return { id: i.videoId, titulo: i.title, canal: i.author || '', thumb: i.videoThumbnails && i.videoThumbnails[4] ? i.videoThumbnails[4].url : '' };
          });
        });
      });
    });
    var i = 0;
    function proxima() {
      if (i >= tentativas.length) return Promise.reject(new Error('Não consegui buscar agora.'));
      return tentativas[i++]().then(function (l) { l = l.filter(function (x) { return x.id && ID_YT.test(x.id); }); if (!l.length) throw new Error('vazio'); return l; })
        .catch(proxima);
    }
    return proxima();
  }
  function urlDoVideo(v) { return 'https://www.youtube.com/watch?v=' + v.id; }

  // Professor/ADM: define o vídeo de UM exercício (link, ou busca com pré-visualização). Resolve com a URL, '' (remover) ou null (cancelou).
  function escolherVideo(nome, atual) {
    var ctx = {};
    return modal({
      titulo: 'Vídeo: ' + (nome || 'exercício'), largo: true,
      html: '<label>Link do vídeo (YouTube, Vimeo, Drive, Instagram ou arquivo .mp4)</label>' +
        '<input id="vdUrl" type="url" inputmode="url" maxlength="500" value="' + esc(atual || '') + '" placeholder="https://youtube.com/..." autocomplete="off">' +
        '<div id="vdPrev" class="mt">' + (atual ? playerHtml(atual) : '') + '</div>' +
        '<div class="linha entre mt"><b>Não tem o link?</b>' + info('A busca mostra sugestões do YouTube. Veja o vídeo aqui mesmo e só use se ele mostrar o exercício certo: nada é salvo sem você confirmar.') + '</div>' +
        '<div class="btns mt"><button type="button" class="btn" id="vdBuscar">' + ic('busca', 'p') + 'Buscar sugestões</button>' +
        '<a class="btn btn-fantasma" id="vdYt" target="_blank" rel="noopener" href="' + esc(urlBuscaYouTube(nome)) + '">' + ic('video', 'p') + 'Abrir busca no YouTube</a></div>' +
        '<div id="vdLista" class="vd-lista"></div>',
      aoAbrir: function (m) {
        var inp = m.querySelector('#vdUrl'), prev = m.querySelector('#vdPrev'), lista = m.querySelector('#vdLista');
        ctx.inp = inp;
        function mostrar() { prev.innerHTML = playerHtml(inp.value); }
        inp.addEventListener('change', mostrar);
        inp.addEventListener('paste', function () { setTimeout(mostrar, 0); });
        m.querySelector('#vdBuscar').onclick = function () {
          lista.innerHTML = '<div class="spinner"></div>';
          buscarVideos(nome).then(function (l) {
            lista.innerHTML = l.map(function (v) {
              return '<div class="vd-item">' + (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="" loading="lazy">' : '') +
                '<div class="cresce"><div class="titulo" style="font-size:.9rem">' + esc(v.titulo) + '</div><div class="sub peq">' + esc(v.canal) + '</div></div>' +
                '<button type="button" class="btn btn-peq" data-vd="' + v.id + '">Ver</button></div>';
            }).join('');
          }).catch(function () {
            lista.innerHTML = '<div class="msg msg-aviso">Não consegui buscar agora. Use “Abrir busca no YouTube”, escolha o vídeo e cole o link acima.</div>';
          });
        };
        lista.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-vd]'); if (!b) return;
          inp.value = 'https://www.youtube.com/watch?v=' + b.dataset.vd; mostrar();
          prev.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      },
      botoes: [{ texto: 'Cancelar', valor: null },
        atual ? { texto: 'Remover vídeo', classe: 'btn-perigo', acao: function () { return ''; } } : null,
        { texto: 'Usar este vídeo', classe: 'btn-primario', acao: function () {
          var v = (ctx.inp.value || '').trim();
          if (!v) throw new Error('Cole o link ou escolha uma sugestão.');
          if (!urlSegura(v)) throw new Error('O link precisa começar com http:// ou https://');
          return v;
        } }].filter(Boolean)
    });
  }

  // Ao salvar: para os exercícios sem vídeo, sugere um vídeo do YouTube e PERGUNTA se confere. Resolve { indice: url }.
  function sugerirVideos(itens) {
    var resultado = {}, k = 0;
    function proximo() {
      if (k >= itens.length) return Promise.resolve(resultado);
      var it = itens[k], sugestoes = null, pos = 0, corpo = null, falhou = false;
      function pintar() {
        if (!corpo) return;
        if (falhou) { corpo.innerHTML = '<div class="msg msg-aviso">Não consegui buscar vídeos agora. Você pode salvar sem vídeo e colocar o link depois.</div>'; return; }
        if (!sugestoes) { corpo.innerHTML = '<div class="spinner"></div>'; return; }
        var v = sugestoes[pos];
        corpo.innerHTML = '<p style="margin:0 0 8px"><b>Esse vídeo mostra o exercício “' + esc(it.nome) + '”?</b></p>' + playerHtml(urlDoVideo(v)) +
          '<div class="sub peq mt">' + esc(v.titulo) + ' · ' + esc(v.canal) + ' (sugestão ' + (pos + 1) + ' de ' + sugestoes.length + ')</div>';
      }
      return modal({
        titulo: 'Vídeo ' + (k + 1) + ' de ' + itens.length, largo: true,
        html: '<div id="sgCorpo"><div class="spinner"></div></div>',
        aoAbrir: function (m) {
          corpo = m.querySelector('#sgCorpo');
          buscarVideos(it.nome).then(function (l) { sugestoes = l; pintar(); }).catch(function () { falhou = true; pintar(); });
        },
        botoes: [{ texto: 'Pular este', valor: 'pular' },
          { texto: 'Outra sugestão', acao: function () { if (sugestoes && sugestoes.length > 1) { pos = (pos + 1) % sugestoes.length; pintar(); } return false; } },
          { texto: 'Sim, usar este', classe: 'btn-primario', acao: function () { if (!sugestoes) return false; return urlDoVideo(sugestoes[pos]); } }]
      }).then(function (r) {
        if (r === null) { k = itens.length; return resultado; }              // fechou: para por aqui
        if (r && r !== 'pular' && r !== true) resultado[it.indice] = r;
        k++; return proximo();
      });
    }
    return proximo();
  }

  /* Gráfico de linha em SVG (sem biblioteca). pts: [{t: ms, y: número}] em ordem cronológica.
   * opts: fmt(y) -> texto, menorMelhor (verde quando cai), cor. */
  function grafico(pts, opts) {
    opts = opts || {};
    var fmt = opts.fmt || function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
    pts = (pts || []).filter(function (p) { return isFinite(p.y); });
    if (!pts.length) return '';
    var W = 320, H = 150, L = 42, Rr = 16, T = 18, B = 26;
    var ys = pts.map(function (p) { return p.y; });
    var min = Math.min.apply(null, ys), max = Math.max.apply(null, ys);
    if (min === max) { min -= 1; max += 1; }
    var folga = (max - min) * 0.15; min -= folga; max += folga;
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    var X = function (t) { return pts.length === 1 || t1 === t0 ? (L + W - Rr) / 2 : L + (t - t0) / (t1 - t0) * (W - L - Rr); };
    var Y = function (y) { return T + (max - y) / (max - min) * (H - T - B); };
    var curto = function (t) { var d = new Date(t); return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + (opts.ano ? '/' + String(d.getFullYear()).slice(2) : ''); };
    var grade = [0, 1, 2].map(function (i) {
      var v = max - (max - min) * i / 2, y = T + (H - T - B) * i / 2;
      return '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y + '" y2="' + y + '" class="g-grade"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end" class="g-txt">' + esc(fmt(v)) + '</text>';
    }).join('');
    var linha = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.y).toFixed(1); }).join(' ');
    var area = pts.length > 1 ? '<path d="' + linha + ' L' + X(t1).toFixed(1) + ' ' + (H - B) + ' L' + X(t0).toFixed(1) + ' ' + (H - B) + ' Z" class="g-area"/>' : '';
    var pontos = pts.map(function (p, i) {
      var ult = i === pts.length - 1, x = X(p.t), y = Y(p.y);
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (ult ? 5 : 3.5) + '" class="g-ponto' + (ult ? ' g-ult' : '') + '"><title>' + curto(p.t) + ': ' + esc(fmt(p.y)) + '</title></circle>' +
        (ult || pts.length <= 4 ? '<text x="' + Math.min(x, W - Rr - 6).toFixed(1) + '" y="' + (y - 9).toFixed(1) + '" text-anchor="middle" class="g-val">' + esc(fmt(p.y)) + '</text>' : '');
    }).join('');
    var eixo = '<text x="' + X(t0).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="' + (pts.length === 1 ? 'middle' : 'start') + '" class="g-txt">' + curto(t0) + '</text>' +
      (pts.length > 1 ? '<text x="' + X(t1).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="end" class="g-txt">' + curto(t1) + '</text>' : '');
    return '<svg class="grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.rotulo || 'Gráfico de evolução') + '" preserveAspectRatio="xMidYMid meet">' + grade + area +
      (pts.length > 1 ? '<path d="' + linha + '" class="g-linha"/>' : '') + pontos + eixo + '</svg>';
  }
  /* Variação entre o primeiro e o último ponto, já colorida (verde = melhorou). */
  function variacao(pts, opts) {
    opts = opts || {};
    if (!pts || pts.length < 2) return '';
    var d = Math.round((pts[pts.length - 1].y - pts[0].y) * 100) / 100;
    if (!d) return '<span class="sub peq">sem mudança</span>';
    var bom = opts.menorMelhor ? d < 0 : d > 0;
    var fmt = opts.fmt || function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
    return '<span class="' + (bom ? 'dif-menos' : 'dif-mais') + '">' + (d > 0 ? '+' : '−') + esc(fmt(Math.abs(d))) + '</span> <span class="sub peq">desde ' + dataBR(new Date(pts[0].t).toISOString().slice(0, 10)) + '</span>';
  }

  window.UI = {
    grafico: grafico, variacao: variacao,
    ic: ic, esc: esc, urlSegura: urlSegura, $: $, $$: $$, avatar: avatar, iniciais: iniciais,
    dataBR: dataBR, horaBR: horaBR, dataHoraBR: dataHoraBR, chaveDia: chaveDia, relativo: relativo,
    inicioDoDia: inicioDoDia, inicioDaSemana: inicioDaSemana, diasEntre: diasEntre,
    duracaoMin: duracaoMin, duracaoTxt: duracaoTxt, letraTreino: letraTreino, whatsLink: whatsLink, urlBase: urlBase, linkApp: linkApp, ehLinkPreview: ehLinkPreview,
    toast: toast, erro: erro, modal: modal, menu: menu, info: info, confirmar: confirmar, valoresForm: valoresForm, carregando: carregando, vazio: vazio,
    montarChat: montarChat, bip: bip, recontar: recontar,
    embedDe: embedDe, videoMini: videoMini, tour: tour, jaViuTour: jaViuTour, playerHtml: playerHtml, verVideo: verVideo, buscarVideos: buscarVideos, escolherVideo: escolherVideo, sugerirVideos: sugerirVideos
  };
  window.App = { ehEquipe: ehEquipe, iniciar: iniciar, recarregarConfig: recarregarConfig, rota: rota, ir: ir, aoSair: aoSair, aoEvento: aoEvento, navegar: navegar };
})();
