/* Página do aluno: digita o código e vê o próprio treino. */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var API_URL = (CFG.API_URL || '').trim();
  var MODO_DEMO = !API_URL;
  var CHAVE_CODIGO = 'treino_ultimo_codigo';
  var CHAVE_DEMO = 'treinos_demo_db'; // compartilhada com o modo demo do admin

  /* Dados de exemplo do modo demonstração (quando API_URL está vazio) */
  var DEMO_PADRAO = {
    alunos: [{ nome: 'Aluno Demonstração', codigo: 'demo', objetivo: 'Hipertrofia', observacoes: 'Beber bastante água.', ativo: true }],
    treinos: {
      demo: [
        { nome: 'A - Peito e Tríceps', exercicios: [
          { exercicio: 'Supino reto', series: '4', repeticoes: '10-12', carga: '20 kg', descanso: '60s', observacao: '', video: '' },
          { exercicio: 'Crucifixo inclinado', series: '3', repeticoes: '12', carga: '10 kg', descanso: '60s', observacao: 'Descer devagar', video: '' },
          { exercicio: 'Tríceps corda', series: '3', repeticoes: '15', carga: '', descanso: '45s', observacao: '', video: '' }
        ] },
        { nome: 'B - Costas e Bíceps', exercicios: [
          { exercicio: 'Puxada frontal', series: '4', repeticoes: '10', carga: '40 kg', descanso: '60s', observacao: '', video: '' },
          { exercicio: 'Rosca direta', series: '3', repeticoes: '12', carga: '', descanso: '45s', observacao: '', video: '' }
        ] }
      ]
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var estado = { dados: null, abaAtiva: 0 };

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function urlSegura(u) {
    u = String(u || '').trim();
    return /^https?:\/\//i.test(u) ? u : '';
  }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function apagar(k) { try { localStorage.removeItem(k); } catch (e) { /* ignora */ } }

  /* ---------- Dados ---------- */

  function demoBuscar(codigo) {
    var db = null;
    try { db = JSON.parse(ler(CHAVE_DEMO) || 'null'); } catch (e) { db = null; }
    if (!db) db = DEMO_PADRAO;
    var c = codigo.toLowerCase();
    var aluno = (db.alunos || []).filter(function (a) { return a.codigo.toLowerCase() === c; })[0];
    if (!aluno || aluno.ativo === false) return { ok: false, erro: 'Código não encontrado ou aluno inativo.' };
    return { ok: true, aluno: aluno, treinos: (db.treinos || {})[aluno.codigo] || [] };
  }

  function buscar(codigo) {
    if (MODO_DEMO) {
      return new Promise(function (ok) { setTimeout(function () { ok(demoBuscar(codigo)); }, 300); });
    }
    var url = API_URL + (API_URL.indexOf('?') >= 0 ? '&' : '?') + 'codigo=' + encodeURIComponent(codigo);
    return fetch(url, { method: 'GET', redirect: 'follow' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------- Telas ---------- */

  function mostrarMsg(html, tipo) {
    $('msgCodigo').innerHTML = html ? '<div class="msg msg-' + tipo + '">' + html + '</div>' : '';
  }

  function carregar(codigo) {
    codigo = String(codigo || '').trim();
    if (!codigo) return;
    $('codigo').value = codigo;
    $('btnVer').disabled = true;
    mostrarMsg('<div class="spinner"></div>', 'aviso');
    buscar(codigo).then(function (res) {
      if (!res || !res.ok) {
        mostrarMsg(esc((res && res.erro) || 'Não foi possível carregar o treino.'), 'erro');
        apagar(CHAVE_CODIGO);
        return;
      }
      guardar(CHAVE_CODIGO, codigo);
      mostrarMsg('');
      estado.dados = res;
      estado.abaAtiva = 0;
      renderTreino();
    }).catch(function () {
      mostrarMsg('Sem conexão com o servidor. Verifique a internet e tente de novo.', 'erro');
    }).then(function () {
      $('btnVer').disabled = false;
    });
  }

  function renderTreino() {
    var d = estado.dados;
    $('telaCodigo').classList.add('oculto');
    $('telaTreino').classList.remove('oculto');
    $('btnTrocar').classList.remove('oculto');

    $('nomeAluno').textContent = d.aluno.nome;
    var info = '';
    if (d.aluno.objetivo) info += '<p class="sub" style="margin:4px 0"><b>Objetivo:</b> ' + esc(d.aluno.objetivo) + '</p>';
    if (d.aluno.observacoes) info += '<div class="msg msg-aviso pre">' + esc(d.aluno.observacoes) + '</div>';
    $('infoAluno').innerHTML = info;

    var treinos = d.treinos || [];
    if (!treinos.length) {
      $('abas').innerHTML = '';
      $('listaExercicios').innerHTML = '<div class="card vazio">Seu professor ainda não cadastrou treinos para você.</div>';
      return;
    }
    if (estado.abaAtiva >= treinos.length) estado.abaAtiva = 0;

    $('abas').innerHTML = treinos.map(function (t, i) {
      return '<button type="button" role="tab" class="aba' + (i === estado.abaAtiva ? ' ativa' : '') +
        '" data-i="' + i + '" aria-selected="' + (i === estado.abaAtiva) + '">' + esc(t.nome) + '</button>';
    }).join('');

    var t = treinos[estado.abaAtiva];
    $('listaExercicios').innerHTML = t.exercicios.map(function (ex, i) {
      var pilulas = [
        ['Séries', ex.series], ['Reps', ex.repeticoes], ['Carga', ex.carga], ['Descanso', ex.descanso]
      ].filter(function (p) { return p[1]; }).map(function (p) {
        return '<span class="pilula"><b>' + p[0] + '</b>' + esc(p[1]) + '</span>';
      }).join('');
      var video = urlSegura(ex.video);
      return '<article class="ex" data-i="' + i + '">' +
        '<div class="ex-num">' + (i + 1) + '</div>' +
        '<div class="ex-corpo">' +
          '<div class="ex-nome">' + esc(ex.exercicio) + '</div>' +
          (pilulas ? '<div class="ex-dados">' + pilulas + '</div>' : '') +
          (ex.observacao ? '<div class="ex-obs">' + esc(ex.observacao) + '</div>' : '') +
          (video ? '<a class="ex-video" href="' + esc(video) + '" target="_blank" rel="noopener noreferrer">▶ Ver vídeo</a>' : '') +
        '</div></article>';
    }).join('') + '<p class="sub" style="text-align:center">Toque num exercício para marcá-lo como feito.</p>';
  }

  /* ---------- Eventos ---------- */

  $('formCodigo').addEventListener('submit', function (ev) {
    ev.preventDefault();
    carregar($('codigo').value);
  });

  $('abas').addEventListener('click', function (ev) {
    var b = ev.target.closest('.aba');
    if (!b) return;
    estado.abaAtiva = Number(b.getAttribute('data-i'));
    renderTreino();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Marcar exercício como feito (só visual, não salva)
  $('listaExercicios').addEventListener('click', function (ev) {
    if (ev.target.closest('a')) return;
    var card = ev.target.closest('.ex');
    if (card) card.classList.toggle('feito');
  });

  $('btnTrocar').addEventListener('click', function () {
    apagar(CHAVE_CODIGO);
    estado.dados = null;
    $('telaTreino').classList.add('oculto');
    $('btnTrocar').classList.add('oculto');
    $('telaCodigo').classList.remove('oculto');
    $('codigo').value = '';
    $('codigo').focus();
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  });

  /* ---------- Início ---------- */

  if (CFG.NOME_ACADEMIA) {
    $('marca').textContent = CFG.NOME_ACADEMIA;
    document.title = 'Meu Treino · ' + CFG.NOME_ACADEMIA;
  }
  if (MODO_DEMO) $('avisoDemo').classList.remove('oculto');

  var params = new URLSearchParams(location.search);
  var inicial = params.get('codigo') || ler(CHAVE_CODIGO);
  if (inicial) carregar(inicial);

})();
