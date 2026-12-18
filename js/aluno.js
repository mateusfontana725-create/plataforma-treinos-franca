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
  // "40s", "1 min": é tempo, não repetição. Sem unidade, segue como repetições.
  function ehTempo(v) { return /\d\s*(s|seg|segs|segundos|min)\b/i.test(String(v || '')); }
  // Bi-set: "junto" = feito junto com o exercício seguinte. Agrupa em blocos de índices, ex.: [[0], [1, 2], [3]].
  function ehJunto(e) { return !!e && (e.junto === true || e.junto === 'true'); }
  function blocosDe(exs) {
    var b = [], i = 0;
    while (i < exs.length) {
      var g = [i];
      while (ehJunto(exs[i]) && i + 1 < exs.length) { i++; g.push(i); }
      b.push(g); i++;
    }
    return b;
  }
  function rotuloBloco(n) { return n === 2 ? 'Bi-set' : n === 3 ? 'Tri-set' : 'Circuito'; }
  function blocoHtml(g, cards) {
    return g.length > 1
      ? '<div class="bloco-biset"><div class="biset-tag">' + ic('copiar', 'p') + rotuloBloco(g.length) + ' · feitos juntos</div>' + cards + '</div>'
      : cards;
  }
  function htmlBlocos(exs, cardFn) {
    return blocosDe(exs).map(function (g) {
      return blocoHtml(g, g.map(function (i) { return cardFn(exs[i], i); }).join(''));
    }).join('');
  }
  function modDe(t) { return window.MODALIDADES[t && t.modalidade] || window.MODALIDADES.musculacao; }
  // O que mais importa em cada modalidade, na ordem em que aparece (os 3 primeiros preenchidos ganham destaque)
  var PRIORIDADE = {
    musculacao: ['series', 'repeticoes', 'carga', 'descanso'],
    corrida: ['distancia', 'duracao', 'ritmo', 'series', 'descanso'],
    natacao: ['distancia', 'estilo', 'ritmo', 'series', 'descanso'],
    ciclismo: ['duracao', 'distancia', 'ritmo', 'series', 'descanso'],
    funcional: ['series', 'repeticoes', 'duracao', 'carga', 'descanso'],
    livre: ['duracao', 'series']
  };
  var SERIES_ROTULO = { musculacao: 'Marque cada série feita', corrida: 'Marque cada repetição feita', natacao: 'Marque cada repetição nadada', ciclismo: 'Marque cada repetição pedalada', funcional: 'Marque cada volta feita', livre: 'Marque cada série feita' };
  function idDe(M) { return Object.keys(window.MODALIDADES).filter(function (k) { return window.MODALIDADES[k] === M; })[0] || 'musculacao'; }
  function chips(e, M) {
    M = M || window.MODALIDADES.musculacao;
    var id = idDe(M), rotulos = {};
    M.campos.forEach(function (c) { rotulos[c[0]] = c[1]; });
    if (id === 'musculacao') {
      rotulos.repeticoes = (e.tipo === 'tempo' || (!e.tipo && ehTempo(e.repeticoes))) ? 'Tempo' : 'Reps';
      rotulos.series = 'Séries';
    }
    var ordem = (PRIORIDADE[id] || []).filter(function (c) { return e[c] && rotulos[c] && !(c === 'series' && id !== 'musculacao' && String(e[c]).trim() === '1'); });
    M.campos.forEach(function (c) { if (c[0] === 'series' && id !== 'musculacao' && String(e.series).trim() === '1') e = Object.assign({}, e, { series: '' }); });
    M.campos.forEach(function (c) { if (e[c[0]] && ordem.indexOf(c[0]) < 0) ordem.push(c[0]); });
    var grandes = ordem.slice(0, 3), pequenos = ordem.slice(3);
    return '<div class="metas">' + grandes.map(function (c) {
        return '<div class="meta"><span class="meta-rot">' + esc(rotulos[c]) + '</span><span class="meta-val">' + esc(e[c]) + '</span></div>';
      }).join('') + '</div>' +
      (pequenos.length || e.metodo ? '<div class="chips">' + pequenos.map(function (c) { return '<span class="chip"><b>' + esc(rotulos[c]) + '</b>' + esc(e[c]) + '</span>'; }).join('') +
        (e.metodo ? '<span class="chip"><b>Método</b>' + esc(e.metodo) + '</span>' : '') + '</div>' : '');
  }
  function linkVideo(e) {
    var u = U.urlSegura(e.video_url);
    return u ? U.videoMini(u, e.exercicio) : '';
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
   * Início  (abas: Meu treino · abas do professor · Biblioteca)
   * ================================================================ */
  var CHAVE_ABA = 'tf_aba_inicio';
  var BIB = '#biblioteca';
  var catBiblioteca = '';
  function lerAba() { try { return sessionStorage.getItem(CHAVE_ABA); } catch (e) { return null; } }
  function gravarAba(v) { try { sessionStorage.setItem(CHAVE_ABA, v); } catch (e) { /* ignora */ } }
  function chaveEx(n) { return API.chaveExercicio(n); }

  App.rota('/inicio', function (el) {
    var p = eu();
    return Promise.all([
      API.listarTreinos(p.id), API.listarSessoes({ alunoId: p.id, limite: 400 }), API.obterPerfil(p.id),
      API.listarProntosAluno().catch(function () { return []; })   // sem a atualização do banco, só não mostra a biblioteca
    ]).then(function (r) {
      var treinos = r[0], sessoes = r[1], perfil = r[2] || p, prontos = r[3];
      var aberta = sessaoAberta(sessoes);
      var concluidas = sessoes.filter(function (s) { return s.status === 'concluido'; });
      var mes = new Date(); mes.setDate(1); mes.setHours(0, 0, 0, 0);
      var noMes = concluidas.filter(function (s) { return new Date(s.iniciado_em) >= mes; }).length;
      var seq = sequencia(sessoes);
      // sugere o próximo treino da sequência (depois do último treino do plano concluído)
      // fila = mesma aba + mesma modalidade: o próximo é o seguinte ao último concluído DELA
      var filas = [], proximos = {}, porChave = {};
      treinos.forEach(function (t) {
        var g = window.grupoDoTreino(t);
        if (!porChave[g.chave]) { porChave[g.chave] = { chave: g.chave, aba: g.aba, mod: g.mod, itens: [] }; filas.push(porChave[g.chave]); }
        porChave[g.chave].itens.push(t);
      });
      filas.forEach(function (f) {
        var filaIds = f.itens.map(function (t) { return t.id; });
        var ult = concluidas.filter(function (s) { return s.treino_id && filaIds.indexOf(s.treino_id) >= 0; })[0];
        var idx = ult ? filaIds.indexOf(ult.treino_id) : -1;
        f.proximo = f.itens[(idx + 1) % f.itens.length];
        proximos[f.proximo.id] = true;
      });
      var hora = new Date().getHours();
      var saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

      // abas: "Meu treino" (treinos sem aba) + uma por aba nomeada pelo professor + Biblioteca
      var nomesAbas = [];
      treinos.forEach(function (t) { if (t.aba && nomesAbas.indexOf(t.aba) < 0) nomesAbas.push(t.aba); });
      var abas = [];
      if (!nomesAbas.length || treinos.some(function (t) { return !t.aba; })) abas.push({ id: '', rotulo: 'Meu treino' });
      nomesAbas.forEach(function (n) { abas.push({ id: 'a:' + n, rotulo: n }); });
      if (prontos.length) abas.push({ id: BIB, rotulo: 'Biblioteca' });
      var atual = lerAba();
      if (atual === null && !treinos.length && prontos.length) atual = BIB;
      if (!abas.some(function (a) { return a.id === atual; })) atual = abas[0].id;

      function cardTreino(t, i) {
        var ultimaVez = concluidas.filter(function (s) { return s.treino_id === t.id; })[0];
        return '<a class="treino-card" href="#/treino/' + t.id + '"><div class="linha nowrap"><div class="letra">' + esc(U.letraTreino(t.nome, i)) + '</div>' +
          '<div class="cresce"><div class="titulo trunc"><b>' + esc(t.nome) + '</b></div><div class="sub peq">' + t.exercicios.length + ' exercícios' +
          (ultimaVez ? ' · feito ' + U.relativo(ultimaVez.iniciado_em) : ' · ainda não feito') + '</div></div>' +
          (proximos[t.id] && !aberta ? '<span class="badge badge-acento">Próximo</span>' : '') + ic('direita', 'p chevron') + '</div></a>';
      }

      // destaque: o próximo treino da fila (modalidade) dentro da aba aberta
      function destaqueHtml(f) {
        if (!f || aberta) return '';
        var s0 = f.proximo, M = window.MODALIDADES[f.mod];
        var ultimaVez = concluidas.filter(function (s) { return s.treino_id === s0.id; })[0];
        return '<a class="destaque-treino" href="#/treino/' + s0.id + '"><div class="sub peq" style="color:inherit;opacity:.85">' + ic('play', 'p') +
          ' Próximo treino de ' + esc(M.curto || M.nome) + (f.itens.length > 1 ? ' · ' + (f.itens.indexOf(s0) + 1) + ' de ' + f.itens.length : '') + '</div>' +
          '<div class="dt-nome">' + esc(s0.nome) + '</div>' +
          '<div class="dt-info">' + s0.exercicios.length + ' ' + (s0.exercicios.length === 1 ? M.item.toLowerCase() : M.itens) +
          (ultimaVez ? ' · feito ' + U.relativo(ultimaVez.iniciado_em) : ' · ainda não feito') + '</div>' +
          '<span class="btn btn-grande btn-bloco dt-btn">Ver e começar' + ic('direita', 'p') + '</span></a>';
      }

      // agrupa os treinos prontos por título (categoria), mantendo a ordem de cada grupo
      function blocosBib(lista) {
        var ordem = [], mapa = {};
        lista.forEach(function (m) {
          var c = m.categoria || 'Outros';
          if (!mapa[c]) { mapa[c] = { titulo: c, itens: [] }; ordem.push(mapa[c]); }
          mapa[c].itens.push(m);
        });
        return ordem;
      }

      function painel() {
        if (atual === BIB) {
          var cats = prontos.map(function (m) { return m.categoria || 'Outros'; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).sort();
          if (catBiblioteca && cats.indexOf(catBiblioteca) < 0) catBiblioteca = '';
          var lista = prontos.filter(function (m) { return !catBiblioteca || (m.categoria || 'Outros') === catBiblioteca; });
          return (cats.length > 1 ? '<div class="cat-chips">' + [''].concat(cats).map(function (c) {
              return '<button type="button" class="' + (c === catBiblioteca ? 'ativa' : '') + '" data-cat="' + esc(c) + '">' + esc(c || 'Todos') + '</button>';
            }).join('') + '</div>' : '') +
            blocosBib(lista).map(function (b) { return (catBiblioteca ? '' : '<h3 class="titulo-fila">' + esc(b.titulo.toUpperCase()) + '</h3>') + '<div class="lista">' + b.itens.map(function (m) {
              var vez = concluidas.filter(function (s) { return s.modelo_id === m.id; })[0];
              return '<a class="treino-card" href="#/pronto/' + m.id + '"><div class="linha nowrap"><div class="letra">' + esc((m.categoria || m.nome).charAt(0).toUpperCase()) + '</div>' +
                '<div class="cresce"><div class="titulo trunc"><b>' + esc(m.nome) + '</b></div><div class="sub peq">' + esc(m.categoria || 'Treino pronto') + ' · ' +
                m.exercicios.length + ' etapa' + (m.exercicios.length === 1 ? '' : 's') + (vez ? ' · feito ' + U.relativo(vez.iniciado_em) : '') + '</div></div>' + ic('direita', 'p chevron') + '</div></a>';
            }).join('') + '</div>'; }).join('');
        }
        // blocos por modalidade dentro da aba: título, próximo treino e lista de cada uma
        var daAba = filas.filter(function (f) { return atual === '' ? !f.aba : ('a:' + f.aba) === atual; });
        var blocosAba = [];
        window.ORDEM_MODALIDADES.forEach(function (k) { daAba.forEach(function (f) { if (f.mod === k) blocosAba.push(f); }); });
        return blocosAba.length ? blocosAba.map(function (f) {
            var M = window.MODALIDADES[f.mod];
            return '<h3 class="titulo-fila">' + esc((M.curto || M.nome).toUpperCase()) + '</h3>' + destaqueHtml(f) +
              '<div class="lista">' + f.itens.map(function (t) { return cardTreino(t, f.itens.indexOf(t)); }).join('') + '</div>';
          }).join('')
          : '<div class="card">' + U.vazio('haltere', treinos.length ? 'Nenhum treino nesta aba.' :
            'Seu professor ainda não montou seu treino. Você vai receber um aviso quando estiver pronto.' + (prontos.length ? ' Enquanto isso, veja a aba Biblioteca.' : '')) + '</div>';
      }

      el.innerHTML = '<div class="pagina">' +
        '<h1>' + saud + ', ' + esc(perfil.nome.split(' ')[0]) + '</h1>' +
        '<p class="sub mb">' + (perfil.objetivo ? 'Objetivo: ' + esc(perfil.objetivo) : 'Bora treinar?') + '</p>' +
        (aberta ? '<a class="card linha nowrap" href="#/sessao/' + aberta.id + '" style="border-color:var(--ok);text-decoration:none;color:inherit">' +
          '<span class="pulso"></span><div class="cresce"><b>Treino em andamento</b><div class="sub peq">' + esc(aberta.treino_nome) +
          ' · começou ' + U.horaBR(aberta.iniciado_em) + '</div></div><span class="btn btn-ok btn-peq">Continuar</span></a>' : '') +
        '<div class="card"><div class="card-titulo"><h3>Esta semana</h3>' +
          (seq > 1 ? '<span class="badge badge-acento">' + ic('fogo', 'p') + seq + ' semanas seguidas</span>' : '') + '</div>' + semanaHtml(sessoes) +
          '<div class="linha mt sub peq"><span><b style="color:var(--texto)">' + noMes + '</b> treino(s) este mês</span><span>·</span><span><b style="color:var(--texto)">' + concluidas.length + '</b> no total</span></div></div>' +
        (function () {
          var s = window.Fin.situacao(perfil.pago_ate);
          return s.k === 'vencido' || s.k === 'logo' ? '<a class="card linha nowrap" href="#/pagamento" style="border-color:' + (s.k === 'vencido' ? 'var(--erro)' : 'var(--aviso)') + ';text-decoration:none;color:inherit">' + ic('dinheiro') +
            '<div class="cresce"><b>Mensalidade: ' + esc(s.txt.toLowerCase()) + '</b><div class="sub peq">Toque para ver o PIX e a validade</div></div>' + ic('direita') + '</a>' : '';
        })() +
        (perfil.observacoes ? '<div class="msg msg-aviso mb"><b>Recado do professor:</b> ' + esc(perfil.observacoes) + '</div>' : '') +
        '<div class="linha entre"><h2 style="margin:6px 0 10px">' + (abas.length > 1 ? 'Treinar' : 'Meus treinos') + '</h2>' +
          (treinos.length ? '<button class="btn btn-peq btn-fantasma" onclick="window.print()">' + ic('impressora', 'p') + '</button>' : '') + '</div>' +
        '<div id="abasInicio"></div><div id="painelInicio"></div></div>';

      function desenhar() {
        $('#abasInicio', el).innerHTML = abas.length > 1 ? '<div class="abas" role="tablist">' + abas.map(function (a) {
          return '<button type="button" role="tab" class="aba ' + (a.id === atual ? 'ativa' : '') + '" data-aba="' + esc(a.id) + '">' + esc(a.rotulo) + '</button>';
        }).join('') + '</div>' : '';
        $('#painelInicio', el).innerHTML = painel();
      }
      el.onclick = function (ev) {
        var b = ev.target.closest('[data-aba]');
        if (b) { atual = b.dataset.aba; gravarAba(atual); desenhar(); return; }
        var c = ev.target.closest('[data-cat]');
        if (c) { catBiblioteca = c.dataset.cat; desenhar(); }
      };
      desenhar();

      API.lembrarPagamento().catch(function () {});
      // primeiro acesso: tutorial com a tela escurecida e uma seta em cada botão
      if (!U.jaViuTour('inicio_' + p.id)) setTimeout(function () { iniciarTour(false); }, 700);
    });
  }, AL);

  function iniciarTour(manual) {
    var id = eu().id;
    if (manual) location.hash = '#/inicio';
    setTimeout(function () {
      U.tour([
        { alvo: '.destaque-treino', titulo: 'Seu treino da vez', texto: 'Aqui aparece o próximo treino da sequência do seu professor. Toque em “Ver e começar” para treinar.' },
        { alvo: '#abasInicio', titulo: 'Abas de treino', texto: 'Se você tem mais de um tipo de treino, troque de aba aqui. “Biblioteca” traz treinos prontos para escolher.' },
        { alvo: '.semana', titulo: 'Sua semana', texto: 'Os dias que você treinou ficam marcados com ✓. Tente não quebrar a sequência!' },
        { alvo: '#nav a[data-rota="/turma"]', titulo: 'Turma', texto: 'Veja quem da turma treinou e comemore com os colegas.' },
        { alvo: '#nav a[data-rota="/historico"]', titulo: 'Histórico', texto: 'Todos os treinos que você já fez, com data e duração.' },
        { alvo: '#nav a[data-rota="/chat"]', titulo: 'Fale com o professor', texto: 'Tire dúvidas e mande recados direto para o seu professor.' },
        { alvo: '#nav a[data-rota="/cargas"]', titulo: 'Sua evolução', texto: 'Acompanhe suas cargas, recordes e seus testes físicos.' },
        { alvo: '#btnPerfil, [data-rota="/perfil"], #btnMenu', titulo: 'Seu perfil', texto: 'Aqui você muda o tema, o tamanho das letras e a senha. Você pode rever este tutorial por lá.' }
      ], 'inicio_' + id);
    }, manual ? 500 : 0);
  }
  window.iniciarTourAluno = iniciarTour;

  // tutorial rápido na primeira vez que abre um treino
  function tourTreino(emSessao) {
    var id = eu().id;
    var chave = (emSessao ? 'sessao_' : 'treino_') + id;
    if (U.jaViuTour(chave)) return;
    setTimeout(function () {
      U.tour(emSessao ? [
        { alvo: '.series', titulo: 'Marque as séries', texto: 'Toque em cada número quando terminar a série. O descanso começa sozinho.' },
        { alvo: '.vid-mini', titulo: 'Vídeo do exercício', texto: 'Quando houver vídeo, ele aparece aqui pequeno. Toque para ampliar e ver a execução.' },
        { alvo: '#btnFinalizar', titulo: 'Terminou?', texto: 'Toque em Finalizar treino para registrar. Dá para cancelar pelo X no topo.' }
      ] : [
        { alvo: '.vid-mini', titulo: 'Vídeo do exercício', texto: 'Quando houver vídeo, ele aparece aqui pequeno. Toque para ampliar e ver a execução.' },
        { alvo: '#btnIniciar', titulo: 'Começar o treino', texto: 'Toque aqui para iniciar. Seu professor é avisado e o cronômetro começa.' }
      ], chave);
    }, 600);
  }
  window.tourTreinoAluno = tourTreino;

  /* ================================================================
   * Detalhe do treino (do plano ou da biblioteca)
   * ================================================================ */
  function ultimoRecordeHtml(mc) {
    if (!mc) return '';
    return '<div class="ultimo-recorde">Última carga: <b>' + esc(mc.ultima.carga_txt) + '</b>' +
      (mc.recorde ? ' · ' + ic('trofeu', 'p') + 'Recorde: <b>' + esc(mc.recorde.carga_txt) + '</b>' : '') + '</div>';
  }

  // o: { voltar, voltarTexto, ehDele(sessao), iniciar(sessao->promise), rotuloEx }
  function telaDetalhe(el, t, sessoes, registros, o) {
    var aberta = sessaoAberta(sessoes);
    var mapa = window.Comunidade.mapaCargas(registros);
    el.innerHTML = '<div class="pagina">' +
      '<a class="voltar" href="#/inicio">' + ic('esquerda', 'p') + 'Início</a>' +
      '<h1>' + esc(t.nome) + '</h1><p class="sub">' + (o.subtitulo || '') + t.exercicios.length + ' ' + (t.exercicios.length === 1 ? modDe(t).item.toLowerCase() : modDe(t).itens) + '</p>' +
      (t.descricao ? '<div class="msg msg-aviso mb">' + esc(t.descricao) + '</div>' : '<div class="mb"></div>') +
      htmlBlocos(t.exercicios, function (e, i) {
        return '<div class="ex"><div class="ex-cab"><span class="ex-num">' + (i + 1) + '</span><div class="cresce">' +
          '<div class="ex-nome">' + esc(e.exercicio) + '</div>' + chips(e, modDe(t)) +
          (modDe(t).cargaSessao ? ultimoRecordeHtml(mapa[chaveEx(e.exercicio)]) : '') +
          (e.observacao ? '<div class="ex-obs">' + esc(e.observacao) + '</div>' : '') +
          '</div></div>' + linkVideo(e) + '</div>';
      }) +
      '<div style="position:sticky;bottom:calc(var(--nav-h) + 12px);margin-top:16px">' +
        (aberta && !o.ehDele(aberta)
          ? '<div class="msg msg-aviso">Você está com o treino <b>' + esc(aberta.treino_nome) + '</b> em andamento. <a href="#/sessao/' + aberta.id + '">Continuar ou finalizar</a> antes de começar outro.</div>'
          : aberta
            ? '<a class="btn btn-ok btn-bloco btn-grande" href="#/sessao/' + aberta.id + '">' + ic('play', 'p') + 'Continuar treino</a>'
            : '<button class="btn btn-primario btn-bloco btn-grande" id="btnIniciar">' + ic('play', 'p') + 'Iniciar treino</button>') +
      '</div></div>';
    if (window.tourTreinoAluno) window.tourTreinoAluno(false);
    var b = $('#btnIniciar', el);
    if (b) b.onclick = function () {
      b.disabled = true; b.textContent = 'Iniciando...';
      o.iniciar().then(function (s) {
        U.toast('Treino iniciado! Seu professor foi avisado. Bom treino!', 'ok');
        App.ir('/sessao/' + s.id);
      }).catch(function (e) { b.disabled = false; b.innerHTML = ic('play', 'p') + 'Iniciar treino'; U.erro(e); });
    };
  }

  App.rota('/treino/:id', function (el, params) {
    var p = eu();
    return Promise.all([API.obterTreino(params.id), API.listarSessoes({ alunoId: p.id, limite: 400 }), API.listarRegistrosCarga(p.id).catch(function () { return []; })]).then(function (r) {
      var t = r[0];
      if (!t) throw new Error('Treino não encontrado.');
      telaDetalhe(el, t, r[1], r[2], {
        ehDele: function (s) { return s.treino_id === t.id; },
        iniciar: function () { return API.iniciarSessao(t); }
      });
    });
  }, AL);

  App.rota('/pronto/:id', function (el, params) {
    var p = eu();
    return Promise.all([API.obterProntoAluno(params.id), API.listarSessoes({ alunoId: p.id, limite: 400 }), API.listarRegistrosCarga(p.id).catch(function () { return []; })]).then(function (r) {
      var m = r[0];
      if (!m) throw new Error('Este treino não está mais disponível na biblioteca.');
      telaDetalhe(el, m, r[1], r[2], {
        biblioteca: true, subtitulo: (m.categoria ? m.categoria + ' · ' : ''),
        ehDele: function (s) { return s.modelo_id === m.id; },
        iniciar: function () { return API.iniciarSessaoPronto(m); }
      });
    });
  }, AL);

  /* ================================================================
   * Treino em andamento
   * ================================================================ */
  App.rota('/sessao/:id', function (el, params) {
    var p = eu();
    return API.obterSessao(params.id).then(function (s) {
      if (!s) throw new Error('Treino não encontrado.');
      if (s.status !== 'em_andamento') { App.ir('/historico'); return; }
      var buscar = s.treino_id ? API.obterTreino(s.treino_id)
        : s.modelo_id ? API.obterProntoAluno(s.modelo_id).then(function (m) {
          // treino da biblioteca: os exercícios não têm id próprio, então usamos a posição
          return m && { id: null, nome: m.nome, descricao: m.descricao, modalidade: m.modalidade, exercicios: (m.exercicios || []).map(function (e, i) { return Object.assign({ id: 'm' + i }, e); }) };
        }) : Promise.resolve(null);
      return Promise.all([buscar, API.listarRegistrosCarga(p.id).catch(function () { return []; })]).then(function (r) {
        if (!r[0]) {
          el.innerHTML = '<div class="pagina"><div class="msg msg-erro">' + (s.modelo_id ? 'Este treino da biblioteca não está mais disponível.' : 'Este treino foi removido pelo professor.') +
            '</div><button class="btn btn-perigo mt" id="btnCancelarSem">Cancelar esta sessão</button></div>';
          $('#btnCancelarSem', el).onclick = function () {
            API.finalizarSessao(s.id, { status: 'cancelado', progresso: s.progresso || {} }).then(function () { App.ir('/inicio'); }).catch(U.erro);
          };
          return;
        }
        montarSessao(el, s, r[0], window.Comunidade.mapaCargas(r[1]));
      });
    });
  }, AL);

  function montarSessao(el, sessao, treino, ultimas) {
    ultimas = ultimas || {};
    var progresso = JSON.parse(JSON.stringify(sessao.progresso || {}));
    var chaveLocal = 'tf_sessao_' + sessao.id;
    try {
      var local = JSON.parse(localStorage.getItem(chaveLocal) || 'null');
      if (local) progresso = Object.assign(progresso, local);
    } catch (e) { /* ignora */ }
    treino.exercicios.forEach(function (e) {
      var p = progresso[e.id] = progresso[e.id] || {};
      p.nome = e.exercicio;
      // carga automática: começa com a carga mais alta (recorde) que o aluno já fez neste exercício (ele pode trocar)
      var mc = ultimas[chaveEx(e.exercicio)];
      if (modDe(treino).cargaSessao && !p.carga && mc) p.carga = (mc.recorde && mc.recorde.carga_txt) || mc.ultima.carga_txt;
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

    var circuito = treino.modalidade === 'funcional';        // circuito: tudo junto, sem "um por vez"
    // segundos de descanso depois deste exercício (0 = sem descanso; em circuito, vazio também é sem descanso)
    function descansoDe(e) {
      var bl = blocosDe(treino.exercicios), g = null, k = treino.exercicios.indexOf(e);
      for (var b = 0; b < bl.length; b++) if (bl[b].indexOf(k) >= 0) g = bl[b];
      var v = e.descanso || (g ? treino.exercicios[g[0]].descanso : '');
      if (!String(v || '').trim()) return circuito ? 0 : 60;
      return segundosDescanso(v);
    }
    // Carga do exercício: um campo só, ou uma carga por série (drop set, pirâmide...)
    function numCarga(t) { var m = String(t || '').replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; }
    function resumoCarga(p) {   // a maior carga das séries é a que vale para recorde e histórico
      var lista = (p.cargas || []).filter(function (c) { return String(c).trim(); }), melhor = '', n = -1;
      lista.forEach(function (c) { var k = numCarga(c); if (k !== null && k > n) { n = k; melhor = c; } });
      return melhor || lista[0] || '';
    }
    function cargaHtml(e, p) {
      if (p.cargas) {
        return '<div class="carga-bloco carga-series"><span class="sub peq">Carga de cada série:</span><div class="cs-lista">' +
          p.series.map(function (x, j) {
            return '<label class="cs"><span>Série ' + (j + 1) + '</span><input data-cs="' + j + '" placeholder="' + esc(e.carga || 'ex.: 20 kg') + '" value="' + esc(p.cargas[j] || '') + '" maxlength="40"></label>';
          }).join('') + '</div><button type="button" class="link-carga" data-cargamodo="uma">Usar uma carga só</button></div>';
      }
      return '<div class="carga-bloco"><div class="carga-usada"><span class="sub peq">Carga que usei:</span><input data-carga placeholder="' + esc(e.carga || 'ex.: 20 kg') + '" value="' + esc(p.carga || '') + '" maxlength="40"></div>' +
        (p.series.length > 1 ? '<button type="button" class="link-carga" data-cargamodo="varias">' + ic('mais', 'p') + 'Cargas diferentes por série</button>' : '') + '</div>';
    }
    function exHtml(e, i) {
        var p = progresso[e.id];
        return '<div class="ex" data-ex="' + e.id + '"><div class="ex-cab"><button class="ex-num" data-feito style="border:0;cursor:pointer" aria-label="Marcar como feito">' + (i + 1) + '</button>' +
          '<div class="cresce"><div class="ex-nome">' + esc(e.exercicio) + '</div>' + chips(e, modDe(treino)) +
          (e.observacao ? '<div class="ex-obs">' + esc(e.observacao) + '</div>' : '') + '</div></div>' + linkVideo(e) +
          (p.series.length > 1 || modDe(treino) !== window.MODALIDADES.musculacao ? '<div class="sub peq" style="margin-top:10px">' + (SERIES_ROTULO[idDe(modDe(treino))] || 'Marque cada série feita') + '</div>' : '') +
          '<div class="series">' + p.series.map(function (ok, j) {
            return '<button class="serie ' + (ok ? 'ok' : '') + '" data-serie="' + j + '" aria-label="Série ' + (j + 1) + '">' + (ok ? '✓' : j + 1) + '</button>';
          }).join('') + '</div>' +
          (circuito && i < treino.exercicios.length - 1 ? '<div class="elo-circuito">' + (descansoDe(e) > 0
            ? ic('relogio', 'p') + 'Descanso de ' + descansoDe(e) + 's, depois vá para o próximo'
            : '↓ Sem descanso: passe direto para o próximo exercício') + '</div>' : '') +
          (modDe(treino).cargaSessao ? cargaHtml(e, p) +
          ultimoRecordeHtml(ultimas[chaveEx(e.exercicio)]) : '') + '</div>';
    }

    el.innerHTML = '<div class="pagina">' +
      '<div class="sessao-topo"><div class="topo-l1"><div class="barra-progresso"><div id="barra" style="width:0"></div></div>' +
        '<button class="btn btn-peq" id="btnModo"></button>' +
        '<button class="btn btn-peq btn-fantasma" data-cancelar aria-label="Cancelar treino" title="Cancelar treino">' + ic('x', 'p') + '</button></div>' +
        '<div class="topo-l2"><div class="cresce"><div class="etapa">' + esc(treino.nome) + '</div><span class="sub peq" id="txtProg"></span></div>' +
        '<span class="cronometro" id="cron">00:00</span></div></div>' +
      (circuito ? '<div class="msg msg-aviso mb" style="margin-top:0"><b>Circuito:</b> faça os exercícios um após o outro, na ordem. Só descanse quando o treino indicar. ' +
        U.info('Em cada exercício aparece se há descanso antes do próximo. Sem descanso, passe direto.') + '</div>' : '') +
      (treino.descricao ? '<div class="msg msg-aviso mb" style="margin-top:0">' + esc(treino.descricao) + '</div>' : '') +
      '<div id="exs"></div><div id="foco" class="foco" hidden></div>' +
      '<div class="btns mt"><button class="btn btn-ok btn-grande cresce" id="btnFinalizar">' + ic('check', 'p') + 'Finalizar treino</button></div>' +
      '<div class="centro mt"><button class="btn btn-fantasma btn-peq" id="btnCancelar">Cancelar este treino</button></div>' +
      '</div><div id="descanso"></div>';

    // altura do cabeçalho fixo: usada para a lista nunca ficar por baixo dele
    (function () {
      var topo = $('.sessao-topo', el);
      function medir() { document.documentElement.style.setProperty('--sessao-h', (topo ? topo.offsetHeight : 0) + 'px'); }
      medir();
      if (window.ResizeObserver && topo) { var ro = new ResizeObserver(medir); ro.observe(topo); App.aoSair(function () { ro.disconnect(); document.documentElement.style.removeProperty('--sessao-h'); }); }
    })();
    function exPorId(id) { return treino.exercicios.filter(function (e) { return e.id === id; })[0]; }
    function atualizar() {
      var total = treino.exercicios.length, feitos = 0;
      treino.exercicios.forEach(function (e) {
        var p = progresso[e.id];
        p.feito = p.series.length ? p.series.every(Boolean) : !!p.feito;
        if (p.feito) feitos++;
        var box = $('#exs [data-ex="' + e.id + '"]', el);
        if (box) {
          box.classList.toggle('feito', p.feito);
          $('[data-feito]', box).innerHTML = p.feito ? '✓' : String(treino.exercicios.indexOf(e) + 1);
        }
      });
      $('#txtProg', el).textContent = feitos + ' de ' + total + ' ' + (total === 1 ? modDe(treino).item.toLowerCase() : modDe(treino).itens);
      $('#barra', el).style.width = (total ? feitos / total * 100 : 0) + '%';
      return feitos;
    }
    function renderLista() { $('#exs', el).innerHTML = htmlBlocos(treino.exercicios, exHtml); }
    renderLista();
    atualizar();

    function cronTxt() {
      var s = Math.floor((Date.now() - new Date(sessao.iniciado_em)) / 1000);
      var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
      return (h ? h + ':' : '') + ('0' + m).slice(-2) + ':' + ('0' + ss).slice(-2);
    }
    var cron = setInterval(function () {
      var c = $('#cron', el);
      if (!c) { clearInterval(cron); document.body.classList.remove('foco-ativo'); return; }
      c.textContent = cronTxt();
      var cf = $('#cronFoco', el);
      if (cf) cf.textContent = c.textContent;
    }, 1000);

    /* Modo "um por vez" (tela cheia, como um story) ou lista com todos os exercícios */
    var blocos = blocosDe(treino.exercicios), blocoDo = {};
    blocos.forEach(function (g, bi) { g.forEach(function (i) { blocoDo[i] = bi; }); });
    function blocoFeito(bi) { return blocos[bi].every(function (i) { return progresso[treino.exercicios[i].id].feito; }); }
    var modo = 'foco', atual = 0;
    try { modo = localStorage.getItem('tf_modo_sessao') === 'lista' ? 'lista' : 'foco'; } catch (e) { /* ignora */ }
    if (circuito) modo = 'lista';
    for (var q = 0; q < treino.exercicios.length; q++) { if (!progresso[treino.exercicios[q].id].feito) { atual = q; break; } }
    // próximo bloco (exercício ou bi-set) que ainda tem algo por fazer, depois do bloco de "de"
    function proximoPendente(de) {
      var nb = blocos.length;
      for (var k = 1; k < nb; k++) {
        var bi = (blocoDo[de] + k) % nb;
        if (!blocoFeito(bi)) return blocos[bi][0];
      }
      return -1;
    }
    function renderFoco() {
      var n = treino.exercicios.length, bi = blocoDo[atual], g = blocos[bi];
      atualizar();
      var cards = g.map(function (i) { return exHtml(treino.exercicios[i], i); }).join('');
      $('#foco', el).innerHTML =
        '<div class="foco-topo"><div class="topo-l1"><div class="segs">' + blocos.map(function (g2, b2) {
          return '<button class="seg ' + (blocoFeito(b2) ? 'feito ' : '') + (b2 === bi ? 'atual' : '') + '" data-ir="' + g2[0] + '" aria-label="Exercício ' + (g2[0] + 1) + '"></button>';
        }).join('') + '</div>' +
          '<button class="btn btn-peq" data-modo="lista">' + ic('menu', 'p') + 'Ver treino todo</button>' +
          '<button class="btn btn-peq btn-fantasma" data-cancelar aria-label="Cancelar treino" title="Cancelar treino">' + ic('x', 'p') + '</button></div>' +
        '<div class="topo-l2"><div class="cresce"><div class="etapa">' + esc(g.map(function (i) { return treino.exercicios[i].exercicio; }).join(' + ')) + '</div>' +
          '<span class="sub peq">' + esc(treino.nome) + ' · ' + (g.length > 1 ? rotuloBloco(g.length) + ' · exercícios ' + (g[0] + 1) + '–' + (g[g.length - 1] + 1) : 'Exercício ' + (g[0] + 1)) + ' de ' + n + '</span></div>' +
          '<span class="cronometro" id="cronFoco">' + cronTxt() + '</span></div></div>' +
        '<div class="foco-corpo">' + blocoHtml(g, cards) + '</div>' +
        '<div class="foco-rodape">' + (bi > 0 ? '<button class="btn" data-nav="-1">' + ic('esquerda', 'p') + 'Anterior</button>' : '<span></span>') +
          (bi < blocos.length - 1 ? '<button class="btn btn-primario" data-nav="1">Próximo' + ic('direita', 'p') + '</button>'
            : '<button class="btn btn-ok" data-finalizar>' + ic('check', 'p') + 'Finalizar treino</button>') + '</div>';
    }
    function setModo(m) {
      modo = m;
      if (!circuito) try { localStorage.setItem('tf_modo_sessao', m); } catch (e) { /* ignora */ }
      $('#foco', el).hidden = m !== 'foco';
      $('#exs', el).hidden = m === 'foco';
      document.body.classList.toggle('foco-ativo', m === 'foco');
      $('#btnModo', el).innerHTML = ic('play', 'p') + 'Um por vez';
      $('#btnModo', el).style.display = (m === 'foco' || circuito) ? 'none' : '';
      if (m === 'foco') renderFoco(); else { renderLista(); atualizar(); }
    }

    // Cronômetro de descanso
    var tDesc = null, fimDesc = 0;
    function pararDescanso() { clearInterval(tDesc); tDesc = null; var d = $('#descanso'); if (d) d.innerHTML = ''; }
    function iniciarDescanso(seg) {
      pararDescanso();
      if (!(seg > 0)) return;                       // descanso 0: sem cronômetro e sem aviso
      fimDesc = Date.now() + seg * 1000;
      var box = $('#descanso');
      box.innerHTML = '<div class="descanso-flutuante">' + ic('relogio') + '<div class="cresce"><div class="sub peq">Descanso</div><div class="tempo" id="tempoDesc"></div></div>' +
        '<button class="btn btn-peq btn-primario" id="pularDesc">Pular</button></div>';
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

    el.addEventListener('click', function (ev) {
      var nav = ev.target.closest('[data-nav]');
      if (nav) { atual = blocos[Math.max(0, Math.min(blocos.length - 1, blocoDo[atual] + (+nav.dataset.nav)))][0]; renderFoco(); return; }
      var ir = ev.target.closest('[data-ir]');
      if (ir) { atual = +ir.dataset.ir; renderFoco(); return; }
      if (ev.target.closest('[data-cancelar]')) { $('#btnCancelar', el).click(); return; }
      var mo = ev.target.closest('[data-modo]');
      if (mo) { if (!circuito) setModo(mo.dataset.modo); return; }
      if (ev.target.closest('#btnModo')) { if (!circuito) setModo('foco'); return; }
      if (ev.target.closest('[data-finalizar]')) { $('#btnFinalizar', el).click(); return; }
      var box = ev.target.closest('[data-ex]');
      if (!box) return;
      var e = exPorId(box.dataset.ex), p = progresso[e.id];
      var cm = ev.target.closest('[data-cargamodo]');
      if (cm) {
        if (cm.dataset.cargamodo === 'varias') p.cargas = p.series.map(function () { return p.carga || ''; });
        else { p.carga = resumoCarga(p) || p.carga || ''; delete p.cargas; }
        $('.carga-bloco', box).outerHTML = cargaHtml(e, p);
        salvar(); return;
      }
      var bs = ev.target.closest('[data-serie]');
      if (bs) {
        var j = +bs.dataset.serie;
        p.series[j] = !p.series[j];
        bs.classList.toggle('ok', p.series[j]);
        bs.textContent = p.series[j] ? '✓' : j + 1;
        var feitosAntes = atualizar();
        salvar();
        var idxAntes = atual;
        if (modo === 'foco') renderFoco();
        if (p.series[j]) {
          if (navigator.vibrate) navigator.vibrate(30);
          var acabouTudo = feitosAntes === treino.exercicios.length;
          // bi-set: sem descanso entre os exercícios do bloco; descansa depois do último
          var gBloco = blocos[blocoDo[treino.exercicios.indexOf(e)]];
          var ultimoDoBloco = treino.exercicios[gBloco[gBloco.length - 1]] === e;
          if (acabouTudo) { pararDescanso(); U.toast('<b>Tudo feito!</b>Toque em "Finalizar treino".', 'ok'); }
          else if (ultimoDoBloco) {
            var segD = descansoDe(e);
            if (segD > 0) iniciarDescanso(segD);
            else {
              pararDescanso();
              // sem descanso: leva o aluno direto ao próximo exercício pendente (modo lista)
              if (modo === 'lista' && blocoFeito(blocoDo[idxAntes])) {
                var pr = proximoPendente(idxAntes);
                var cartao = pr >= 0 ? $('#exs [data-ex="' + treino.exercicios[pr].id + '"]', el) : null;
                if (cartao) {
                  cartao.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  cartao.classList.add('proximo');
                  setTimeout(function () { cartao.classList.remove('proximo'); }, 1800);
                }
              }
            }
          }
          // terminou todas as séries deste exercício: depois de um instante, mostra o próximo pendente
          if (modo === 'foco' && blocoFeito(blocoDo[idxAntes])) {
            var prox = proximoPendente(idxAntes);
            if (prox >= 0) setTimeout(function () { if (modo === 'foco' && atual === idxAntes) { atual = prox; renderFoco(); } }, 700);
          }
        }
        return;
      }
      if (ev.target.closest('[data-feito]')) {
        var marcar = !p.feito;
        p.series = p.series.map(function () { return marcar; });
        $$('[data-serie]', box).forEach(function (b, j) { b.classList.toggle('ok', marcar); b.textContent = marcar ? '✓' : j + 1; });
        atualizar(); salvar();
        if (modo === 'foco') renderFoco();
      }
    });
    el.addEventListener('input', function (ev) {
      var pp = ev.target.closest('[data-ex]');
      if (!pp) return;
      pp = progresso[pp.dataset.ex];
      if (ev.target.dataset.cs !== undefined) { pp.cargas[+ev.target.dataset.cs] = ev.target.value.trim(); pp.carga = resumoCarga(pp); salvar(); return; }
      if (ev.target.dataset.carga === undefined) return;
      pp.carga = ev.target.value.trim();
      salvar();
    });

    function limparLocal() { try { localStorage.removeItem(chaveLocal); } catch (e) { /* ignora */ } }
    setModo(modo);
    if (window.tourTreinoAluno) window.tourTreinoAluno(true);

    $('#btnFinalizar', el).onclick = function () {
      var feitos = atualizar(), total = treino.exercicios.length;
      U.modal({
        titulo: 'Finalizar treino',
        html: (feitos < total ? '<div class="msg msg-aviso" style="margin-top:0">Você marcou ' + feitos + ' de ' + total + ' exercícios. Tudo bem finalizar assim mesmo.</div>' : '<p class="sub">Mandou bem!</p>') +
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
        clearInterval(cron); pararDescanso(); document.body.classList.remove('foco-ativo');
        var min = U.duracaoMin(sessao.iniciado_em);
        return API.recordesDaSessao(sessao.id).catch(function () { return []; }).then(function (recs) {
          el.innerHTML = '<div class="pagina centro" style="padding-top:8vh"><div class="icone-grande">' + ic('trofeu', 'g') + '</div><h1>Treino concluído!</h1>' +
            '<p class="sub">' + esc(treino.nome) + ' · ' + U.duracaoTxt(min) + '</p>' +
            (recs.length ? '<div class="mt"><h3>Novo recorde!</h3>' + recs.map(function (r) {
              return '<div class="recorde-linha">' + ic('trofeu') + '<span><b>' + esc(r.exercicio) + '</b> · ' + esc(r.carga_txt) + '</span></div>';
            }).join('') + '</div>' : '') +
            '<p class="sub">Seu professor recebeu o aviso. Descanse e se hidrate!</p>' +
            '<div class="btns mt" style="justify-content:center"><a class="btn btn-primario" href="#/inicio">Voltar ao início</a>' +
            '<a class="btn" href="#/turma">Ver a turma</a><a class="btn" href="#/cargas">Minhas cargas</a></div></div>';
        });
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

      el.innerHTML = '<div class="pagina"><h1>Histórico</h1>' +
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
        '<div><h2 style="margin:0">' + esc(nome) + '</h2></div></div>' +
        (w ? '<a class="btn btn-peq" href="' + esc(w) + '" target="_blank" rel="noopener">' + ic('whats', 'p') + 'WhatsApp</a>' : '') + '</div><div id="chatBox"></div></div>';
      return U.montarChat($('#chatBox', el), p.id, nome.split(' ')[0]);
    });
  }, AL);


  /* ================================================================
   * Pagamento (validade da mensalidade + PIX do professor)
   * ================================================================ */
  App.rota('/pagamento', function (el) {
    var p = eu();
    return API.meuPagamento().then(function (m) {
      var sit = window.Fin.situacao(m.pago_ate);
      var cor = { ok: 'var(--ok)', logo: 'var(--aviso)', vencido: 'var(--erro)', sem: 'var(--borda)' }[sit.k];
      el.innerHTML = '<div class="pagina"><h1>Pagamento' + U.info('Aqui você vê até quando seu treino está pago e para onde enviar o pagamento. Depois de pagar, toque em “Já paguei” para avisar o professor; ele confirma e atualiza a validade.') + '</h1>' +
        '<div class="card" style="border-color:' + cor + '"><div class="linha entre"><div><div class="sub peq">Validade do seu treino</div>' +
          '<div style="font-size:1.6rem;font-weight:800">' + (m.pago_ate ? U.dataBR(m.pago_ate) : '—') + '</div></div>' + sit.badge + '</div>' +
          '<div class="sub" style="margin-top:6px">' + esc(sit.txt) + (m.valor_mensal ? ' · Mensalidade: <b>' + esc(window.Fin.moeda(m.valor_mensal)) + '</b>' : '') + '</div></div>' +
        '<div class="card"><h3>Como pagar' + U.info('Faça o PIX para a chave abaixo e depois avise o professor.') + '</h3>' +
          (m.pix_chave
            ? '<div class="sub peq">' + (m.recebedor ? 'Favorecido: ' + esc(m.recebedor) : 'PIX') + '</div>' +
              '<div class="linha nowrap mt"><input readonly id="pixChave" value="' + esc(m.pix_chave) + '" style="font-weight:700"><button class="btn btn-primario" id="btnCopiarPix">' + ic('copiar', 'p') + 'Copiar</button></div>' +
              (m.pix_obs ? '<p class="sub" style="white-space:pre-wrap;margin:10px 0 0">' + esc(m.pix_obs) + '</p>' : '')
            : '<p class="sub" style="margin:0">O professor ainda não cadastrou a chave PIX. Fale com ele pelo chat.</p>') +
          '<div class="btns mt"><button class="btn btn-ok" id="btnPaguei">' + ic('check', 'p') + 'Já paguei, avisar o professor</button></div></div>' +
        '<h2>Histórico</h2>' +
        (m.historico && m.historico.length ? '<div class="card tabela-wrap"><table><thead><tr><th>Pago em</th><th class="num">Valor</th><th>Válido até</th></tr></thead><tbody>' +
          m.historico.map(function (h) { return '<tr><td>' + U.dataBR(h.pago_em) + '</td><td class="num">' + (esc(window.Fin.moeda(h.valor)) || '–') + '</td><td>' + U.dataBR(h.valido_ate) + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="card">' + U.vazio('regua', 'Nenhum pagamento registrado ainda.') + '</div>') + '</div>';
      var c = $('#btnCopiarPix', el);
      if (c) c.onclick = function () {
        var txt = $('#pixChave', el).value;
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).catch(function () { $('#pixChave', el).select(); document.execCommand('copy'); })
          .then(function () { U.toast('Chave PIX copiada!', 'ok'); }, function () { U.toast('Chave PIX copiada!', 'ok'); });
      };
      $('#btnPaguei', el).onclick = function () {
        U.confirmar('Avisar o professor', 'Enviar uma mensagem ao professor dizendo que você já pagou?', 'Enviar', false).then(function (ok) {
          if (!ok) return;
          return API.enviarMensagem(p.id, 'Oi! Já fiz o pagamento da mensalidade. Pode confirmar e atualizar minha validade? 🙏')
            .then(function () { U.toast('Aviso enviado ao professor.', 'ok'); });
        }).catch(U.erro);
      };
    });
  }, AL);

  /* ================================================================
   * Avaliações / evolução
   * ================================================================ */
  App.rota('/avaliacoes', function (el) {
    var p = eu();
    el.innerHTML = '<div class="pagina"><h1>Minha evolução' + U.info('Registre o recorde de cada teste físico e atualize sempre que melhorar.') + '</h1>' +
      window.Comunidade.abasEvolucao('/avaliacoes') + '<div id="testesBox"><div class="spinner"></div></div></div>';
    return window.Comunidade.montarTestes(el.querySelector('#testesBox'), p.id);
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
        '<div class="card"><h3>Aparência' + U.info('Vale só neste aparelho. Aumente o tamanho das letras se ficar difícil de ler.') + '</h3>' +
          '<div class="sub peq" style="margin:8px 0 4px">Tema</div>' +
          '<div class="btns" id="temaBtns">' + [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(function (t) {
            return '<button type="button" class="btn ' + (window.Tema.pref() === t[0] ? 'btn-primario' : '') + '" data-tema="' + t[0] + '">' + t[1] + '</button>';
          }).join('') + '</div>' +
          '<div class="sub peq" style="margin:14px 0 4px">Tamanho das letras</div>' +
          '<div class="btns" id="fonteBtns">' + [[1, 'Normal'], [1.15, 'Grande'], [1.3, 'Muito grande']].map(function (t) {
            return '<button type="button" class="btn ' + (Math.abs(window.Tema.fonte() - t[0]) < 0.01 ? 'btn-primario' : '') + '" data-fonte="' + t[0] + '">' + t[1] + '</button>';
          }).join('') + '</div></div>' +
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
        (admin ? '' : '<div class="card"><h3>Tutorial</h3><button class="btn" id="btnTour">' + ic('play', 'p') + 'Ver o tutorial de novo</button></div>') +
        '<div class="btns"><button class="btn" id="btnNotif">' + ic('sino', 'p') + 'Ativar notificações</button>' +
        '<button class="btn" id="btnSenhaP">' + ic('chave', 'p') + 'Trocar senha</button>' +
        '<button class="btn btn-perigo" id="btnSairP">' + ic('sair', 'p') + 'Sair</button></div></div>';
      $$('#fonteBtns [data-fonte]', el).forEach(function (b) {
        b.onclick = function () {
          window.Tema.definirFonte(parseFloat(b.dataset.fonte));
          $$('#fonteBtns [data-fonte]', el).forEach(function (x) { x.classList.toggle('btn-primario', x === b); });
        };
      });
      $$('#temaBtns [data-tema]', el).forEach(function (b) {
        b.onclick = function () {
          window.Tema.definir(b.dataset.tema);
          $$('#temaBtns [data-tema]', el).forEach(function (x) { x.classList.toggle('btn-primario', x === b); });
        };
      });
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
      if ($('#btnTour', el)) $('#btnTour', el).onclick = function () {
        ['inicio_', 'treino_', 'sessao_'].forEach(function (k) { try { localStorage.removeItem('tf_tour_' + k + eu().id); } catch (e) { /* ignora */ } });
        window.iniciarTourAluno(true);
      };
      $('#btnSenhaP', el).onclick = function () { $('#btnMenu').click(); setTimeout(function () { var b = $('[data-senha]'); if (b) b.click(); }, 0); };
      $('#btnSairP', el).onclick = function () { $('#btnMenu').click(); setTimeout(function () { var b = $('[data-sair]'); if (b) b.click(); }, 0); };
    });
  });
})();
