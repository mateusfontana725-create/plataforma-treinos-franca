/* Telas do aluno. */
(function () {
  'use strict';

  var API = window.API, U = window.UI, App = window.App;
  var CFG = window.CONFIG || {};
  var ic = U.ic, esc = U.esc, $ = U.$, $$ = U.$$;
  var AL = 'aluno';

  function eu() { return API.perfil(); }
  function numSeries(s) { var n = parseInt(String(s || '').match(/\d+/), 10); return isFinite(n) && n > 0 ? Math.min(n, 12) : 3; }
  function segundosDescanso(d) {
    d = String(d || '').toLowerCase().replace(',', '.');
    var m = d.match(/(\d+):(\d{1,2})/);
    if (m) return +m[1] * 60 + +m[2];
    m = d.match(/(\d+(?:\.\d+)?)\s*(min|m\b|')/);
    if (m) return Math.round(parseFloat(m[1]) * 60);
    m = d.match(/(\d+)/);
    return m ? Math.min(+m[1], 900) : 60;
  }
  function chips(e) {
    return [['series', 'Séries'], ['repeticoes', 'Reps'], ['carga', 'Carga'], ['descanso', 'Descanso']].filter(function (c) { return e[c[0]]; })
      .map(function (c) { return '<span class="chip"><b>' + c[1] + '</b>' + esc(e[c[0]]) + '</span>'; }).join('') +
      (e.metodo ? '<span class="chip"><b>Método</b>' + esc(e.metodo) + '</span>' : '');
  }
  function linkVideo(e) {
    var u = U.urlSegura(e.video_url);
    return u ? '<a class="btn btn-peq" href="' + esc(u) + '" target="_blank" rel="noopener">' + ic('video', 'p') + 'Vídeo</a>' : '';
  }
  function sessaoAberta(sessoes) {
    return sessoes.filter(function (s) { return s.status === 'em_andamento' && U.duracaoMin(s.iniciado_em) < 240; })[0] || null;
  }
  function semanaHtml(sessoes) {
    var ini = U.inicioDaSemana(), dias = {}, hoje = U.chaveDia(new Date());
    sessoes.forEach(function (s) { if (s.status === 'concluido') dias[U.chaveDia(s.iniciado_em)] = true; });
    var html = '';
    for (var i = 0; i < 7; i++) {
      var d = new Date(ini); d.setDate(ini.getDate() + i);
      var k = U.chaveDia(d);
      html += '<div class="dia ' + (dias[k] ? 'treinou ' : '') + (k === hoje ? 'hoje' : '') + '">' + ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][i] +
        '<b>' + (dias[k] ? '✓' : d.getDate()) + '</b></div>';
    }
    return '<div class="semana">' + html + '</div>';
  }
  function sequencia(sessoes) {
    // semanas seguidas (até a atual) com pelo menos 1 treino concluído
    var semanas = {};
    sessoes.forEach(function (s) { if (s.status === 'concluido') semanas[U.chaveDia(U.inicioDaSemana(s.iniciado_em))] = true; });
    var n = 0, d = U.inicioDaSemana();
    if (!semanas[U.chaveDia(d)]) d.setDate(d.getDate() - 7);
    while (semanas[U.chaveDia(d)]) { n++; d.setDate(d.getDate() - 7); }
    return n;
  }

  /* ================================================================
   * Início
   * ================================================================ */
  App.rota('/inicio', function (el) {
    var p = eu();
    return Promise.all([API.listarTreinos(p.id), API.listarSessoes({ alunoId: p.id, limite: 400 }), API.obterPerfil(p.id)]).then(function (r) {
      var treinos = r[0], sessoes = r[1], perfil = r[2] || p;
      var aberta = sessaoAberta(sessoes);
      var concluidas = sessoes.filter(function (s) { return s.status === 'concluido'; });
      var mes = new Date(); mes.setDate(1); mes.setHours(0, 0, 0, 0);
      var noMes = concluidas.filter(function (s) { return new Date(s.iniciado_em) >= mes; }).length;
      var seq = sequencia(sessoes);
      // sugere o próximo treino da sequência (depois do último concluído)
      var sugerido = null;
      if (treinos.length) {
        var ult = concluidas[0];
        var idx = ult ? treinos.map(function (t) { return t.id; }).indexOf(ult.treino_id) : -1;
        sugerido = treinos[(idx + 1) % treinos.length];
      }
      var hora = new Date().getHours();
      var saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

      el.innerHTML = '<div class="pagina">' +
        '<h1>' + saud + ', ' + esc(perfil.nome.split(' ')[0]) + '! 💪</h1>' +
        '<p class="sub mb">' + (perfil.objetivo ? 'Objetivo: ' + esc(perfil.objetivo) : 'Bora treinar?') + '</p>' +
        (aberta ? '<a class="card linha nowrap" href="#/sessao/' + aberta.id + '" style="border-color:var(--ok);text-decoration:none;color:inherit">' +
          '<span class="pulso"></span><div class="cresce"><b>Treino em andamento</b><div class="sub peq">' + esc(aberta.treino_nome) +
          ' · começou ' + U.horaBR(aberta.iniciado_em) + '</div></div><span class="btn btn-ok btn-peq">Continuar</span></a>' : '') +
        '<div class="card"><div class="card-titulo"><h3>Esta semana</h3>' +
          (seq > 1 ? '<span class="badge badge-acento">' + ic('fogo', 'p') + seq + ' semanas seguidas</span>' : '') + '</div>' + semanaHtml(sessoes) +
          '<div class="linha mt sub peq"><span><b style="color:var(--texto)">' + noMes + '</b> treino(s) este mês</span><span>·</span><span><b style="color:var(--texto)">' + concluidas.length + '</b> no total</span></div></div>' +
        (perfil.observacoes ? '<div class="msg msg-aviso mb"><b>Recado do professor:</b> ' + esc(perfil.observacoes) + '</div>' : '') +
        '<div class="linha entre"><h2 style="margin:6px 0 10px">Meus treinos</h2>' +
          (treinos.length ? '<button class="btn btn-peq btn-fantasma" onclick="window.print()">' + ic('impressora', 'p') + '</button>' : '') + '</div>' +
        (treinos.length ? '<div class="lista">' + treinos.map(function (t, i) {
          var ultimaVez = concluidas.filter(function (s) { return s.treino_id === t.id; })[0];
          return '<a class="treino-card" href="#/treino/' + t.id + '"><div class="linha nowrap"><div class="letra">' + esc(U.letraTreino(t.nome, i)) + '</div>' +
            '<div class="cresce"><div class="titulo trunc"><b>' + esc(t.nome) + '</b></div><div class="sub peq">' + t.exercicios.length + ' exercícios' +
            (ultimaVez ? ' · feito ' + U.relativo(ultimaVez.iniciado_em) : ' · ainda não feito') + '</div></div>' +
            (sugerido && sugerido.id === t.id && !aberta ? '<span class="badge badge-acento">Próximo</span>' : '') + ic('direita', 'p chevron') + '</div></a>';
        }).join('') + '</div>' : '<div class="card">' + U.vazio('haltere', 'Seu professor ainda não montou seu treino. Você vai receber um aviso quando estiver pronto.') + '</div>') +
        '</div>';
    });
  }, AL);

  /* ================================================================
   * Detalhe do treino
   * ================================================================ */
  App.rota('/treino/:id', function (el, params) {
    var p = eu();
    return Promise.all([API.obterTreino(params.id), API.listarSessoes({ alunoId: p.id, limite: 400 })]).then(function (r) {
      var t = r[0], sessoes = r[1];
      if (!t) throw new Error('Treino não encontrado.');
      var aberta = sessaoAberta(sessoes);
      var ultimaCarga = {};
      sessoes.forEach(function (s) {
        var pr = s.progresso || {};
        Object.keys(pr).forEach(function (k) {
          var n = pr[k] && String(pr[k].nome || '').toLowerCase();
          if (n && pr[k].carga && !ultimaCarga[n]) ultimaCarga[n] = pr[k].carga;
        });
      });
      el.innerHTML = '<div class="pagina">' +
        '<a class="voltar" href="#/inicio">' + ic('esquerda', 'p') + 'Meus treinos</a>' +
        '<h1>' + esc(t.nome) + '</h1><p class="sub">' + t.exercicios.length + ' exercícios</p>' +
        (t.descricao ? '<div class="msg msg-aviso mb">' + esc(t.descricao) + '</div>' : '<div class="mb"></div>') +
        t.exercicios.map(function (e, i) {
          return '<div class="ex"><div class="ex-cab"><span class="ex-num">' + (i + 1) + '</span><div class="cresce">' +
            '<div class="ex-nome">' + esc(e.exercicio) + '</div><div class="chips">' + chips(e) + '</div>' +
            (ultimaCarga[e.exercicio.toLowerCase()] ? '<div class="sub peq" style="margin-top:6px">Última carga usada: <b style="color:var(--texto)">' + esc(ultimaCarga[e.exercicio.toLowerCase()]) + '</b></div>' : '') +
            (e.observacao ? '<div class="ex-obs">' + esc(e.observacao) + '</div>' : '') +
            '</div>' + linkVideo(e) + '</div></div>';
        }).join('') +
        '<div style="position:sticky;bottom:calc(var(--nav-h) + 12px);margin-top:16px">' +
          (aberta && aberta.treino_id !== t.id
            ? '<div class="msg msg-aviso">Você está com o treino <b>' + esc(aberta.treino_nome) + '</b> em andamento. <a href="#/sessao/' + aberta.id + '">Continuar ou finalizar</a> antes de começar outro.</div>'
            : aberta
              ? '<a class="btn btn-ok btn-bloco btn-grande" href="#/sessao/' + aberta.id + '">' + ic('play', 'p') + 'Continuar treino</a>'
              : '<button class="btn btn-primario btn-bloco btn-grande" id="btnIniciar">' + ic('play', 'p') + 'Iniciar treino</button>') +
        '</div></div>';
      var b = $('#btnIniciar', el);
      if (b) b.onclick = function () {
        b.disabled = true; b.textContent = 'Iniciando...';
        API.iniciarSessao(t).then(function (s) {
          U.toast('Treino iniciado! Seu professor foi avisado. Bom treino! 🔥', 'ok');
          App.ir('/sessao/' + s.id);
        }).catch(function (e) { b.disabled = false; b.innerHTML = ic('play', 'p') + 'Iniciar treino'; U.erro(e); });
      };
    });
  }, AL);

  /* ================================================================
   * Treino em andamento
   * ================================================================ */
  App.rota('/sessao/:id', function (el, params) {
    return API.obterSessao(params.id).then(function (s) {
      if (!s) throw new Error('Treino não encontrado.');
      if (s.status !== 'em_andamento') { App.ir('/historico'); return; }
      return (s.treino_id ? API.obterTreino(s.treino_id) : Promise.resolve(null)).then(function (t) {
        if (!t) throw new Error('Este treino foi removido pelo professor. Cancele esta sessão no histórico.');
        montarSessao(el, s, t);
      });
    });
  }, AL);

  function montarSessao(el, sessao, treino) {
    var progresso = JSON.parse(JSON.stringify(sessao.progresso || {}));
    var chaveLocal = 'tf_sessao_' + sessao.id;
    try {
      var local = JSON.parse(localStorage.getItem(chaveLocal) || 'null');
      if (local) progresso = Object.assign(progresso, local);
    } catch (e) { /* ignora */ }
    treino.exercicios.forEach(function (e) {
      var p = progresso[e.id] = progresso[e.id] || {};
      p.nome = e.exercicio;
      var n = numSeries(e.series);
      p.series = (p.series || []).slice(0, n);
      while (p.series.length < n) p.series.push(false);
    });

    var tSalvar = null;
    function salvar() {
      try { localStorage.setItem(chaveLocal, JSON.stringify(progresso)); } catch (e) { /* ignora */ }
      clearTimeout(tSalvar);
      tSalvar = setTimeout(function () { API.salvarProgresso(sessao.id, progresso).catch(function () { /* tenta de novo na próxima */ }); }, 900);
    }

    el.innerHTML = '<div class="pagina">' +
      '<div class="sessao-topo"><div class="linha entre nowrap"><div class="cresce"><b class="trunc" style="display:block">' + esc(treino.nome) + '</b>' +
        '<span class="sub peq" id="txtProg"></span></div><span class="cronometro" id="cron">00:00</span></div>' +
        '<div class="barra-progresso" style="margin-top:8px"><div id="barra" style="width:0"></div></div></div>' +
      (treino.descricao ? '<div class="msg msg-aviso mb" style="margin-top:0">' + esc(treino.descricao) + '</div>' : '') +
      '<div id="exs">' + treino.exercicios.map(function (e, i) {
        var p = progresso[e.id];
        return '<div class="ex" data-ex="' + e.id + '"><div class="ex-cab"><button class="ex-num" data-feito style="border:0;cursor:pointer" aria-label="Marcar como feito">' + (i + 1) + '</button>' +
          '<div class="cresce"><div class="ex-nome">' + esc(e.exercicio) + '</div><div class="chips">' + chips(e) + '</div>' +
          (e.observacao ? '<div class="ex-obs">' + esc(e.observacao) + '</div>' : '') + '</div>' + linkVideo(e) + '</div>' +
          '<div class="series">' + p.series.map(function (ok, j) {
            return '<button class="serie ' + (ok ? 'ok' : '') + '" data-serie="' + j + '" aria-label="Série ' + (j + 1) + '">' + (ok ? '✓' : j + 1) + '</button>';
          }).join('') + '</div>' +
          '<div class="carga-usada"><span class="sub peq">Carga que usei:</span><input data-carga placeholder="' + esc(e.carga || 'ex.: 20 kg') + '" value="' + esc(p.carga || '') + '" maxlength="40"></div>' +
          '</div>';
      }).join('') + '</div>' +
      '<div class="btns mt"><button class="btn btn-ok btn-grande cresce" id="btnFinalizar">' + ic('check', 'p') + 'Finalizar treino</button></div>' +
      '<div class="centro mt"><button class="btn btn-fantasma btn-peq" id="btnCancelar">Cancelar este treino</button></div>' +
      '</div><div id="descanso"></div>';

    function exPorId(id) { return treino.exercicios.filter(function (e) { return e.id === id; })[0]; }
    function atualizar() {
      var total = treino.exercicios.length, feitos = 0;
      treino.exercicios.forEach(function (e) {
        var p = progresso[e.id];
        p.feito = p.series.length ? p.series.every(Boolean) : !!p.feito;
        if (p.feito) feitos++;
        var box = $('[data-ex="' + e.id + '"]', el);
        box.classList.toggle('feito', p.feito);
        $('[data-feito]', box).innerHTML = p.feito ? '✓' : String(treino.exercicios.indexOf(e) + 1);
      });
      $('#txtProg', el).textContent = feitos + ' de ' + total + ' exercícios';
      $('#barra', el).style.width = (total ? feitos / total * 100 : 0) + '%';
      return feitos;
    }
    atualizar();

    var cron = setInterval(function () {
      var c = $('#cron', el);
      if (!c) return;
      var s = Math.floor((Date.now() - new Date(sessao.iniciado_em)) / 1000);
      var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
      c.textContent = (h ? h + ':' : '') + ('0' + m).slice(-2) + ':' + ('0' + ss).slice(-2);
    }, 1000);

    // Cronômetro de descanso
    var tDesc = null, fimDesc = 0;
    function pararDescanso() { clearInterval(tDesc); tDesc = null; var d = $('#descanso'); if (d) d.innerHTML = ''; }
    function iniciarDescanso(seg) {
      pararDescanso();
      fimDesc = Date.now() + seg * 1000;
      var box = $('#descanso');
      box.innerHTML = '<div class="descanso-flutuante">' + ic('relogio') + '<div class="cresce"><div class="sub peq">Descanso</div><div class="tempo" id="tempoDesc"></div></div>' +
        '<button class="btn btn-peq" id="maisDesc">+15s</button><button class="btn btn-peq btn-primario" id="pularDesc">Pular</button></div>';
      $('#maisDesc').onclick = function () { fimDesc += 15000; };
      $('#pularDesc').onclick = pararDescanso;
      function tick() {
        var r = Math.max(0, Math.ceil((fimDesc - Date.now()) / 1000));
        var t = $('#tempoDesc');
        if (t) t.textContent = Math.floor(r / 60) + ':' + ('0' + r % 60).slice(-2);
        if (r <= 0) {
          pararDescanso();
          U.bip();
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          U.toast('<b>Descanso acabou!</b>Próxima série.', 'ok', 3000);
        }
      }
      tick();
      tDesc = setInterval(tick, 250);
    }

    $('#exs', el).addEventListener('click', function (ev) {
      var box = ev.target.closest('[data-ex]');
      if (!box) return;
      var e = exPorId(box.dataset.ex), p = progresso[e.id];
      var bs = ev.target.closest('[data-serie]');
      if (bs) {
        var j = +bs.dataset.serie;
        p.series[j] = !p.series[j];
        bs.classList.toggle('ok', p.series[j]);
        bs.textContent = p.series[j] ? '✓' : j + 1;
        var feitosAntes = atualizar();
        salvar();
        if (p.series[j]) {
          if (navigator.vibrate) navigator.vibrate(30);
          var acabouTudo = feitosAntes === treino.exercicios.length;
          if (!acabouTudo) iniciarDescanso(segundosDescanso(e.descanso));
          else { pararDescanso(); U.toast('<b>Todos os exercícios feitos! 🎉</b>Toque em "Finalizar treino".', 'ok'); }
        }
        return;
      }
      if (ev.target.closest('[data-feito]')) {
        var marcar = !p.feito;
        p.series = p.series.map(function () { return marcar; });
        $$('[data-serie]', box).forEach(function (b, j) { b.classList.toggle('ok', marcar); b.textContent = marcar ? '✓' : j + 1; });
        atualizar(); salvar();
      }
    });
    $('#exs', el).addEventListener('input', function (ev) {
      if (ev.target.dataset.carga === undefined) return;
      progresso[ev.target.closest('[data-ex]').dataset.ex].carga = ev.target.value.trim();
      salvar();
    });

    function limparLocal() { try { localStorage.removeItem(chaveLocal); } catch (e) { /* ignora */ } }

    $('#btnFinalizar', el).onclick = function () {
      var feitos = atualizar(), total = treino.exercicios.length;
      U.modal({
        titulo: 'Finalizar treino',
        html: (feitos < total ? '<div class="msg msg-aviso" style="margin-top:0">Você marcou ' + feitos + ' de ' + total + ' exercícios. Tudo bem finalizar assim mesmo.</div>' : '<p class="sub">Mandou bem! 🎉</p>') +
          '<form><label>Como foi o esforço? (1 = muito leve, 10 = máximo)</label>' +
          '<div class="series" id="esforco">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
            return '<button type="button" class="serie" data-n="' + n + '">' + n + '</button>';
          }).join('') + '</div><input type="hidden" name="esforco">' +
          '<label>Comentário para o professor (opcional)</label><textarea name="comentario" maxlength="1000" placeholder="Ex.: senti o ombro no supino, aumentei a carga do leg..."></textarea></form>',
        aoAbrir: function (m) {
          $('#esforco', m).onclick = function (e) {
            var b = e.target.closest('[data-n]');
            if (!b) return;
            $$('[data-n]', m).forEach(function (x) { x.classList.toggle('ok', x === b); });
            $('[name=esforco]', m).value = b.dataset.n;
          };
        },
        botoes: [{ texto: 'Voltar', valor: null }, {
          texto: ic('check', 'p') + 'Concluir', classe: 'btn-ok', acao: function (m) {
            var v = U.valoresForm(m);
            clearTimeout(tSalvar);
            return API.finalizarSessao(sessao.id, { status: 'concluido', esforco: v.esforco ? +v.esforco : null, comentario: v.comentario, progresso: progresso });
          }
        }]
      }).then(function (ok) {
        if (!ok) return;
        limparLocal();
        clearInterval(cron); pararDescanso();
        var min = U.duracaoMin(sessao.iniciado_em);
        el.innerHTML = '<div class="pagina centro" style="padding-top:8vh"><div style="font-size:4rem">🏆</div><h1>Treino concluído!</h1>' +
          '<p class="sub">' + esc(treino.nome) + ' · ' + U.duracaoTxt(min) + '</p><p class="sub">Seu professor recebeu o aviso. Descanse e se hidrate!</p>' +
          '<div class="btns mt" style="justify-content:center"><a class="btn btn-primario" href="#/inicio">Voltar ao início</a><a class="btn" href="#/historico">Ver histórico</a></div></div>';
      });
    };
    $('#btnCancelar', el).onclick = function () {
      U.confirmar('Cancelar treino', 'O treino não vai contar como feito. Tem certeza?', 'Cancelar treino', true).then(function (ok) {
        if (!ok) return;
        clearTimeout(tSalvar);
        API.finalizarSessao(sessao.id, { status: 'cancelado', progresso: progresso }).then(function () { limparLocal(); App.ir('/inicio'); }).catch(U.erro);
      });
    };

    App.aoSair(function () {
      clearInterval(cron); pararDescanso();
      if (tSalvar) { clearTimeout(tSalvar); API.salvarProgresso(sessao.id, progresso).catch(function () { /* ignora */ }); }
    });
  }

  /* ================================================================
   * Histórico
   * ================================================================ */
  App.rota('/historico', function (el) {
    var p = eu();
    return API.listarSessoes({ alunoId: p.id, limite: 500 }).then(function (sessoes) {
      var concl = sessoes.filter(function (s) { return s.status === 'concluido'; });
      var dias = {};
      concl.forEach(function (s) { dias[U.chaveDia(s.iniciado_em)] = true; });
      var trinta = new Date(); trinta.setDate(trinta.getDate() - 30);
      var media = concl.length ? Math.round(concl.reduce(function (t, s) { return t + U.duracaoMin(s.iniciado_em, s.concluido_em); }, 0) / concl.length) : 0;

      // calendário do mês atual
      var hoje = new Date(), ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      var vazios = (ini.getDay() + 6) % 7, cal = '';
      for (var v = 0; v < vazios; v++) cal += '<div></div>';
      for (var d = 1; d <= new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate(); d++) {
        var k = U.chaveDia(new Date(hoje.getFullYear(), hoje.getMonth(), d));
        cal += '<div class="dia ' + (dias[k] ? 'treinou ' : '') + (d === hoje.getDate() ? 'hoje' : '') + '"><b>' + d + '</b></div>';
      }

      el.innerHTML = '<div class="pagina"><h1>Histórico</h1><p class="sub mb">Seus treinos registrados.</p>' +
        '<div class="grade grade-4 mb">' +
          '<div class="stat"><div class="valor">' + concl.filter(function (s) { return new Date(s.iniciado_em) >= trinta; }).length + '</div><div class="rotulo">Últimos 30 dias</div></div>' +
          '<div class="stat"><div class="valor">' + concl.length + '</div><div class="rotulo">Total</div></div>' +
          '<div class="stat"><div class="valor">' + sequencia(sessoes) + '</div><div class="rotulo">Semanas seguidas</div></div>' +
          '<div class="stat"><div class="valor">' + (media ? U.duracaoTxt(media) : '–') + '</div><div class="rotulo">Duração média</div></div></div>' +
        '<div class="card"><h3 style="text-transform:capitalize">' + hoje.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) + '</h3>' +
          '<div class="semana" style="margin-bottom:6px">' + ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(function (x) { return '<div class="centro sub peq">' + x + '</div>'; }).join('') + '</div>' +
          '<div class="semana">' + cal + '</div></div>' +
        (sessoes.length ? '<div class="lista">' + sessoes.map(function (s) {
          var aberta = s.status === 'em_andamento';
          var feitos = Object.keys(s.progresso || {}).filter(function (k) { return s.progresso[k] && s.progresso[k].feito; }).length;
          return '<' + (aberta ? 'a href="#/sessao/' + s.id + '"' : 'div') + ' class="item" style="' + (aberta ? '' : 'cursor:default') + '"><div class="cresce">' +
            '<div class="linha entre nowrap"><b class="trunc">' + esc(s.treino_nome) + '</b>' +
            (aberta ? '<span class="badge badge-ok"><span class="pulso"></span>Em andamento</span>' : s.status === 'cancelado' ? '<span class="badge badge-erro">Cancelado</span>' : '<span class="badge badge-acento">Concluído</span>') + '</div>' +
            '<div class="sub peq">' + U.dataHoraBR(s.iniciado_em) + (aberta ? '' : ' · ' + U.duracaoTxt(U.duracaoMin(s.iniciado_em, s.concluido_em))) +
            ' · ' + feitos + ' exercício(s)' + (s.esforco ? ' · esforço ' + s.esforco + '/10' : '') + '</div>' +
            (s.comentario ? '<div class="ex-obs">' + esc(s.comentario) + '</div>' : '') + '</div></' + (aberta ? 'a' : 'div') + '>';
        }).join('') + '</div>' : '<div class="card">' + U.vazio('historico', 'Você ainda não registrou treinos. Abra um treino e toque em "Iniciar treino".') + '</div>') +
        '</div>';
    });
  }, AL);

  /* ================================================================
   * Chat com o professor
   * ================================================================ */
  App.rota('/chat', function (el) {
    var p = eu();
    return (p.professor_id ? API.obterPerfil(p.professor_id).catch(function () { return null; }) : Promise.resolve(null)).then(function (prof) {
      var nome = (prof && prof.nome) || CFG.NOME_PROFESSOR || 'Professor';
      var w = U.whatsLink((prof && prof.telefone) || CFG.WHATSAPP_PROFESSOR);
      el.innerHTML = '<div class="pagina"><div class="linha entre nowrap mb"><div class="linha nowrap">' + U.avatar(nome) +
        '<div><h2 style="margin:0">' + esc(nome) + '</h2><div class="sub peq">Seu professor · tire suas dúvidas por aqui</div></div></div>' +
        (w ? '<a class="btn btn-peq" href="' + esc(w) + '" target="_blank" rel="noopener">' + ic('whats', 'p') + 'WhatsApp</a>' : '') + '</div><div id="chatBox"></div></div>';
      return U.montarChat($('#chatBox', el), p.id, nome.split(' ')[0]);
    });
  }, AL);

  /* ================================================================
   * Avaliações / evolução
   * ================================================================ */
  App.rota('/avaliacoes', function (el) {
    var p = eu();
    return API.listarAvaliacoes(p.id).then(function (lista) {
      var pesos = lista.filter(function (a) { return a.peso; }).slice().reverse();
      var grafico = '';
      if (pesos.length >= 2) {
        var min = Math.min.apply(null, pesos.map(function (a) { return a.peso; })), max = Math.max.apply(null, pesos.map(function (a) { return a.peso; }));
        var W = 600, H = 140, pad = 18, faixa = (max - min) || 1;
        var pts = pesos.map(function (a, i) {
          return [pad + i * (W - 2 * pad) / (pesos.length - 1), H - pad - (a.peso - min) / faixa * (H - 2 * pad)];
        });
        grafico = '<div class="card"><div class="card-titulo"><h3>Peso</h3><span class="sub peq">' + String(pesos[0].peso).replace('.', ',') + ' → <b style="color:var(--texto)">' +
          String(pesos[pesos.length - 1].peso).replace('.', ',') + ' kg</b></span></div>' +
          '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto" role="img" aria-label="Gráfico de peso">' +
          '<polyline fill="none" stroke="var(--acento)" stroke-width="3" stroke-linejoin="round" points="' + pts.map(function (q) { return q.join(','); }).join(' ') + '"/>' +
          pts.map(function (q, i) {
            return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5" fill="var(--acento)"><title>' + U.dataBR(pesos[i].data) + ': ' + pesos[i].peso + ' kg</title></circle>';
          }).join('') + '</svg></div>';
      }
      el.innerHTML = '<div class="pagina"><h1>Minha evolução</h1><p class="sub mb">Avaliações físicas feitas pelo professor.</p>' +
        grafico + window.tabelaAvaliacoes(lista, false) + '</div>';
    });
  }, AL);

  /* ================================================================
   * Perfil
   * ================================================================ */
  /* Perfil — serve para aluno e professor (cada um edita os próprios dados básicos). */
  App.rota('/perfil', function (el) {
    return API.obterPerfil(eu().id).then(function (p) {
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      var admin = p.papel !== 'aluno';
      el.innerHTML = '<div class="pagina"><div class="linha nowrap mb">' + U.avatar(p.nome, 'g') +
        '<div><h1 style="margin:0">' + esc(p.nome) + '</h1><div class="sub">' + (p.papel === 'admin' ? 'Administrador · ' + esc(p.email || '') : (p.papel === 'professor' ? 'Professor · ' : '') + 'Usuário: ' + esc(p.usuario)) + '</div></div></div>' +
        '<form class="card" id="formPerfil"><h3>Meus dados</h3><div class="campos resp">' +
          '<div class="inteiro"><label>Nome</label><input name="nome" required maxlength="120" value="' + esc(p.nome) + '"></div>' +
          '<div><label>Telefone / WhatsApp</label><input name="telefone" inputmode="tel" maxlength="30" value="' + esc(p.telefone) + '"></div>' +
          '<div><label>Data de nascimento</label><input name="nascimento" type="date" value="' + esc(p.nascimento || '') + '"></div></div>' +
          '<div class="btns mt"><button class="btn btn-primario" type="submit">' + ic('check', 'p') + 'Salvar</button></div>' +
          (admin ? '' : [['Objetivo', p.objetivo], ['Aluno desde', U.dataBR(p.criado_em)]].filter(function (x) { return x[1]; }).map(function (x) {
            return '<div class="linha entre" style="padding:8px 0;border-bottom:1px solid var(--borda)"><span class="sub">' + x[0] + '</span><span>' + esc(x[1]) + '</span></div>';
          }).join('') + '<p class="sub peq mt">Objetivo e usuário de login são definidos pelo professor.</p>') +
        '</form>' +
        (admin ? '' : '<div class="card"><h3>Instalar no celular</h3><p class="sub">' + (ios
          ? 'No Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.'
          : 'No Chrome, toque no menu <b>⋮</b> e em <b>Instalar app</b> / <b>Adicionar à tela inicial</b>.') + '</p></div>') +
        '<div class="btns"><button class="btn" id="btnNotif">' + ic('sino', 'p') + 'Ativar notificações</button>' +
        '<button class="btn" id="btnSenhaP">' + ic('chave', 'p') + 'Trocar senha</button>' +
        '<button class="btn btn-perigo" id="btnSairP">' + ic('sair', 'p') + 'Sair</button></div></div>';
      $('#formPerfil', el).onsubmit = function (e) {
        e.preventDefault();
        var v = U.valoresForm(e.target);
        if (!v.nome) return U.toast('Informe o nome.', 'erro');
        API.atualizarMeuPerfil(v).then(function () { U.toast('Dados salvos.', 'ok'); App.navegar(); }).catch(U.erro);
      };
      $('#btnNotif', el).onclick = function () {
        if (!window.Notification) return U.toast('Seu navegador não suporta notificações aqui.', 'erro');
        Notification.requestPermission().then(function (r) { U.toast(r === 'granted' ? 'Notificações ativadas!' : 'Não autorizado.', r === 'granted' ? 'ok' : 'erro'); });
      };
      $('#btnSenhaP', el).onclick = function () { $('#btnMenu').click(); setTimeout(function () { var b = $('[data-senha]'); if (b) b.click(); }, 0); };
      $('#btnSairP', el).onclick = function () { $('#btnMenu').click(); setTimeout(function () { var b = $('[data-sair]'); if (b) b.click(); }, 0); };
    });
  });
})();
