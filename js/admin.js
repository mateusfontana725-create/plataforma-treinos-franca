/* Telas do administrador (professor). */
(function () {
  'use strict';

  var API = window.API, U = window.UI, App = window.App;
  var CFG = window.CONFIG || {};
  var ic = U.ic, esc = U.esc, $ = U.$, $$ = U.$$;
  var A = 'equipe';          // admin ou professor
  var SO_ADMIN = 'admin';

  function ehAdmin() { var p = API.perfil(); return !!p && p.papel === 'admin'; }
  // Lista de professores (só o admin precisa: para escolher/transferir/filtrar)
  function carregarEquipe() { return ehAdmin() ? API.listarProfessores() : Promise.resolve(null); }
  function nomeDe(lista, id) {
    var x = (lista || []).filter(function (p) { return p.id === id; })[0];
    return x ? x.nome : '';
  }
  function opcoesProfessor(profs, selecionado) {
    return (profs || []).filter(function (p) { return p.ativo || p.id === selecionado; }).map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === selecionado ? ' selected' : '') + '>' + esc(p.nome) +
        (p.papel === 'admin' ? ' (administrador)' : '') + '</option>';
    }).join('');
  }
  var CHAVE_FILTRO = 'tf_filtro_professor';
  function filtroProfessor(v) {
    try { if (v !== undefined) sessionStorage.setItem(CHAVE_FILTRO, v); return sessionStorage.getItem(CHAVE_FILTRO) || ''; } catch (e) { return ''; }
  }
  function seletorFiltro(profs) {
    if (!profs) return '';
    var atual = filtroProfessor();
    return '<select id="filtroProf" style="width:auto;min-height:38px;padding:6px 10px"><option value="">Todos os professores</option>' +
      profs.map(function (p) { return '<option value="' + p.id + '"' + (p.id === atual ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>';
  }

  var ROTULOS = { series: 'Séries', repeticoes: 'Reps ou tempo', carga: 'Carga', descanso: 'Descanso', metodo: 'Método' };

  function statusSessao(s) {
    if (s.status === 'em_andamento') return '<span class="badge badge-ok"><span class="pulso"></span>Treinando agora</span>';
    if (s.status === 'cancelado') return '<span class="badge badge-erro">Cancelado</span>';
    return '<span class="badge badge-acento">' + ic('check', 'p') + 'Concluído</span>';
  }
  // Sessões "em andamento" há mais de 4 h provavelmente foram esquecidas abertas.
  function treinandoAgora(s) { return s.status === 'em_andamento' && U.duracaoMin(s.iniciado_em) < 240; }
  function contarFeitos(s, total) {
    var p = s.progresso || {}, n = 0;
    Object.keys(p).forEach(function (k) { if (p[k] && p[k].feito) n++; });
    return total ? n + '/' + total : n;
  }
  function textoAcesso(aluno, senha) {
    return 'Olá, ' + aluno.nome.split(' ')[0] + '! Seu acesso à plataforma de treinos ' + (CFG.NOME_ACADEMIA || '') + ':\n\n' +
      'Link: ' + U.linkApp() + '\nUsuário: ' + aluno.usuario + (senha ? '\nSenha: ' + senha : '') +
      '\n\nDica: no celular, adicione o site à tela de início para abrir como aplicativo.';
  }
  function mostrarAcesso(aluno, senha) {
    var texto = textoAcesso(aluno, senha);
    var w = U.whatsLink(aluno.telefone, texto);
    return U.modal({
      titulo: 'Acesso de ' + aluno.nome,
      html: '<p class="sub">Envie estes dados para o aluno.' + (senha ? ' <b>Anote a senha agora</b>: depois ela não aparece mais (dá para redefinir).' : '') + '</p>' +
        (U.ehLinkPreview(U.linkApp()) ? '<div class="msg msg-aviso" style="margin-top:0">Este link é de <b>teste</b> da Vercel e pede login na Vercel. ' +
          (ehAdmin() ? 'Coloque o link oficial em <b>Configurações › Link oficial do app</b>.' : 'Peça ao administrador para colocar o link oficial em Configurações.') + '</div>' : '') +
        '<textarea readonly style="min-height:170px" id="txtAcesso">' + esc(texto) + '</textarea>',
      botoes: [
        { texto: ic('copiar', 'p') + 'Copiar', acao: function (f) {
          var t = $('#txtAcesso', f);
          (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(function () { t.select(); document.execCommand('copy'); });
          U.toast('Copiado!', 'ok'); return false;
        } },
        w ? { texto: ic('whats', 'p') + 'Enviar no WhatsApp', classe: 'btn-ok', acao: function () { window.open(w, '_blank'); return false; } } : null,
        { texto: 'Fechar', classe: 'btn-primario', valor: true }
      ].filter(Boolean)
    });
  }
  function gerarSenha() {
    var c = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
    var r = new Uint32Array(8);
    (window.crypto || window.msCrypto).getRandomValues(r);
    for (var i = 0; i < 8; i++) s += c[r[i] % c.length];
    return s;
  }
  function sugerirUsuario(nome) {
    var p = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/);
    if (!p[0]) return '';
    return p.length > 1 ? p[0] + '.' + p[p.length - 1] : p[0];
  }

  /* ================================================================
   * Painel
   * ================================================================ */
  App.rota('/painel', function (el) {
    function desenhar() {
      var semana = U.inicioDaSemana();
      var desde = new Date(); desde.setDate(desde.getDate() - 35);
      return Promise.all([API.listarAlunos(), API.listarSessoes({ desde: desde.toISOString(), limite: 1000 }), API.listarSessoes({ limite: 1000 }), carregarEquipe()])
        .then(function (r) {
          var profs = r[3], fp = profs ? filtroProfessor() : '';
          if (fp) r[0] = r[0].filter(function (a) { return a.professor_id === fp; });
          var porId = {};
          r[0].forEach(function (a) { porId[a.id] = a; });
          var doFiltro = function (s) { return !fp || porId[s.aluno_id]; };
          var alunos = r[0].filter(function (a) { return a.ativo; });
          var sessoes = r[1].filter(doFiltro), todas = r[2].filter(doFiltro);
          var hoje = U.chaveDia(new Date());
          var agora = sessoes.filter(treinandoAgora);
          var deHoje = sessoes.filter(function (s) { return U.chaveDia(s.iniciado_em) === hoje && s.status !== 'cancelado'; });
          var daSemana = sessoes.filter(function (s) { return new Date(s.iniciado_em) >= semana && s.status === 'concluido'; });
          var ultimo = {};
          todas.forEach(function (s) { if (s.status !== 'cancelado' && !ultimo[s.aluno_id]) ultimo[s.aluno_id] = s.iniciado_em; });
          var ausentes = alunos.map(function (a) {
            return { a: a, dias: ultimo[a.id] ? U.diasEntre(ultimo[a.id], new Date()) : null };
          }).filter(function (x) { return x.dias === null || x.dias >= 5; })
            .sort(function (x, y) { return (y.dias === null ? 9999 : y.dias) - (x.dias === null ? 9999 : x.dias); });
          var ativosSemana = {};
          daSemana.forEach(function (s) { ativosSemana[s.aluno_id] = true; });

          // barras dos últimos 14 dias
          var dias = [];
          for (var i = 13; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); dias.push({ k: U.chaveDia(d), d: d, n: 0 }); }
          var idx = {}; dias.forEach(function (x) { idx[x.k] = x; });
          sessoes.forEach(function (s) { var x = idx[U.chaveDia(s.iniciado_em)]; if (x && s.status !== 'cancelado') x.n++; });
          var max = Math.max.apply(null, dias.map(function (x) { return x.n; }).concat([1]));
          var nomeAluno = function (id) { return (porId[id] || {}).nome || 'Aluno removido'; };

          el.innerHTML = '<div class="pagina">' +
            '<div class="cabecalho-pagina"><div><h1>Olá, ' + esc(API.perfil().nome.split(' ')[0]) + '</h1>' +
              '<p class="sub">' + new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p></div>' +
              '<div class="btns">' + seletorFiltro(profs) + '<a class="btn btn-primario" href="#/alunos/novo">' + ic('mais', 'p') + 'Novo aluno</a></div></div>' +
            '<div id="avisoSolicitacoes"></div>' +
            '<a class="card" href="#/acompanhamento" style="display:flex;gap:10px;align-items:center;color:inherit;text-decoration:none">' + ic('grafico') + '<div class="cresce"><b>Acompanhamento dos alunos</b><div class="sub peq">Último treino, frequência, pendentes e evolução de cada aluno</div></div>' + ic('direita') + '</a>' +
            '<div class="grade grade-4 mb">' +
              '<div class="stat ' + (agora.length ? 'destaque' : '') + '"><div class="valor">' + agora.length + '</div><div class="rotulo">Treinando agora</div></div>' +
              '<div class="stat"><div class="valor">' + deHoje.length + '</div><div class="rotulo">Treinos hoje</div></div>' +
              '<div class="stat"><div class="valor">' + Object.keys(ativosSemana).length + '<span class="sub" style="font-size:1rem">/' + alunos.length + '</span></div><div class="rotulo">Alunos que treinaram na semana</div></div>' +
              '<div class="stat"><div class="valor">' + ausentes.length + '</div><div class="rotulo">Sem treinar há 5+ dias</div></div>' +
            '</div>' +

            '<div class="card"><div class="card-titulo"><h2>' + (agora.length ? '<span class="pulso" style="display:inline-block;margin-right:8px"></span>' : '') + 'Treinando agora</h2></div>' +
              (agora.length ? '<div class="lista">' + agora.map(function (s) {
                return '<a class="item" href="#/aluno/' + s.aluno_id + '/historico">' + U.avatar(nomeAluno(s.aluno_id)) +
                  '<div class="cresce"><div class="titulo trunc">' + esc(nomeAluno(s.aluno_id)) + '</div><div class="sub peq">' + esc(s.treino_nome) +
                  ' · começou ' + U.horaBR(s.iniciado_em) + ' (' + U.duracaoTxt(U.duracaoMin(s.iniciado_em)) + ')</div></div>' +
                  '<span class="badge badge-ok">' + contarFeitos(s) + ' feitos</span></a>';
              }).join('') + '</div>' : '<p class="sub">Ninguém treinando agora.</p>') +
            '</div>' +

            '<div class="grade grade-2-d">' +
              '<div class="card"><div class="card-titulo"><h2>Atividade recente</h2></div>' +
                (sessoes.length ? '<div class="lista">' + sessoes.slice(0, 8).map(function (s) {
                  var min = U.duracaoMin(s.iniciado_em, s.concluido_em);
                  return '<a class="item" href="#/aluno/' + s.aluno_id + '/historico"><div class="cresce">' +
                    '<div class="linha entre nowrap"><b class="trunc">' + esc(nomeAluno(s.aluno_id)) + '</b><span class="sub peq">' + U.relativo(s.iniciado_em) + '</span></div>' +
                    '<div class="sub peq trunc">' + esc(s.treino_nome) + (s.status === 'concluido' ? ' · ' + U.duracaoTxt(min) : '') +
                    (s.esforco ? ' · esforço ' + s.esforco + '/10' : '') + '</div>' +
                    (s.comentario ? '<div class="sub peq trunc">“' + esc(s.comentario) + '”</div>' : '') +
                    '</div>' + statusSessao(s) + '</a>';
                }).join('') + '</div>' : U.vazio('historico', 'Nenhum treino registrado ainda.')) +
              '</div>' +

              '<div>' +
                '<div class="card"><div class="card-titulo"><h2>Treinos por dia</h2><span class="sub peq">14 dias</span></div>' +
                  '<div style="display:flex;align-items:flex-end;gap:4px;height:120px">' + dias.map(function (x) {
                    return '<div title="' + U.dataBR(x.d) + ': ' + x.n + '" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end">' +
                      '<span class="peq muted">' + (x.n || '') + '</span>' +
                      '<div style="width:100%;border-radius:4px 4px 0 0;background:' + (x.k === hoje ? 'var(--acento)' : 'var(--ok)') + ';opacity:' + (x.n ? 1 : .15) + ';height:' + Math.max(4, x.n / max * 85) + '%"></div>' +
                      '<span style="font-size:.62rem" class="muted">' + 'DSTQQSS'[x.d.getDay()] + '</span></div>';
                  }).join('') + '</div></div>' +

                '<div class="card"><div class="card-titulo"><h2>Precisam de atenção</h2></div>' +
                  (ausentes.length ? '<div class="lista">' + ausentes.slice(0, 8).map(function (x) {
                    var w = U.whatsLink(x.a.telefone, 'Oi ' + x.a.nome.split(' ')[0] + '! Sentimos sua falta nos treinos. Bora voltar? 💪');
                    return '<div class="item"><a class="cresce" href="#/aluno/' + x.a.id + '" style="color:inherit;text-decoration:none">' +
                      '<div class="titulo trunc">' + esc(x.a.nome) + '</div><div class="sub peq">' +
                      (x.dias === null ? 'Nunca registrou treino' : 'Último treino há ' + x.dias + ' dias') + '</div></a>' +
                      '<a class="btn btn-peq" href="#/mensagens/' + x.a.id + '" title="Mensagem">' + ic('chat', 'p') + '</a>' +
                      (w ? '<a class="btn btn-peq" href="' + esc(w) + '" target="_blank" rel="noopener" title="WhatsApp">' + ic('whats', 'p') + '</a>' : '') + '</div>';
                  }).join('') + '</div>' : '<p class="sub">Todos os alunos ativos treinaram nos últimos dias.</p>') +
                '</div>' +
              '</div>' +
            '</div></div>';
          var f = $('#filtroProf', el);
          if (f) f.onchange = function () { filtroProfessor(f.value); desenhar(); };
          if (ehAdmin()) API.listarSolicitacoes().then(function (l) {
            var box = $('#avisoSolicitacoes', el);
            if (box && l.length) box.innerHTML = '<a class="card" href="#/solicitacoes" style="display:flex;gap:10px;align-items:center;color:inherit;text-decoration:none;border-color:var(--acento)">' +
              ic('usuario') + '<div class="cresce"><b>' + l.length + (l.length === 1 ? ' pessoa pediu acesso' : ' pessoas pediram acesso') + '</b><div class="sub peq">Toque para aceitar ou recusar</div></div>' + ic('direita') + '</a>';
          }).catch(function () {});
        });
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'sessoes') desenhar(); });
    API.verificarInatividade(limiteInatividade()).then(function () { return U.recontar(); }).catch(function () {});
    var t = setInterval(desenhar, 60000);
    App.aoSair(function () { clearInterval(t); });
    return desenhar();
  }, A);


  /* ================================================================
   * Acompanhamento dos alunos
   * ================================================================ */
  function limiteInatividade() { var n = parseInt(CFG.ALERTA_DIAS, 10); return n >= 1 && n <= 90 ? n : 7; }
  var FILTROS_ACOMP = [['todos', 'Todos'], ['alerta', 'Em alerta'], ['atencao', 'Atenção'], ['pendentes', 'Com treino pendente'], ['ok', 'Em dia']];

  function calcularAcompanhamento(d, limite) {
    var hoje = new Date(), semIni = U.inicioDaSemana(), UM = 86400000;
    var porAluno = {}, trPor = {}, avPor = {};
    d.sessoes.forEach(function (s) { (porAluno[s.aluno_id] = porAluno[s.aluno_id] || []).push(s); });
    d.treinos.forEach(function (t) { if (t.ativo !== false) (trPor[t.aluno_id] = trPor[t.aluno_id] || []).push(t); });
    d.avaliacoes.forEach(function (a) { (avPor[a.aluno_id] = avPor[a.aluno_id] || []).push(a); });
    return d.alunos.filter(function (a) { return a.ativo; }).map(function (a) {
      var ses = porAluno[a.id] || [], semanas = [0, 0, 0, 0, 0, 0, 0, 0], feitos = {};
      ses.forEach(function (s) {
        if (s.status !== 'concluido') return;
        var w = Math.round((semIni - U.inicioDaSemana(new Date(s.iniciado_em))) / (7 * UM));
        if (w >= 0 && w < 8) semanas[w]++;
        if (w === 0) { if (s.treino_id) feitos[s.treino_id] = true; feitos['n:' + (s.treino_nome || '')] = true; }
      });
      var trs = trPor[a.id] || [];
      var pend = trs.filter(function (t) { return !feitos[t.id] && !feitos['n:' + t.nome]; });
      var rec = semanas[0] + semanas[1] + semanas[2] + semanas[3], ant = semanas[4] + semanas[5] + semanas[6] + semanas[7];
      var ultimo = d.ultimos[a.id] || null;
      var dias = ultimo ? U.diasEntre(ultimo, hoje) : (a.criado_em ? U.diasEntre(a.criado_em, hoje) : 0);
      var status = !ultimo && dias < limite ? 'novo' : dias >= limite ? 'alerta' : dias >= Math.max(3, Math.ceil(limite / 2)) ? 'atencao' : 'ok';
      var corpo = '', av = avPor[a.id] || [];
      [['peso', 'Peso', ' kg'], ['gordura', 'Gordura', '%'], ['cintura', 'Cintura', ' cm']].some(function (c) {
        var l = av.filter(function (x) { return x[c[0]] !== null && x[c[0]] !== undefined; });
        if (l.length < 2) return false;
        var df = Math.round((l[0][c[0]] - l[1][c[0]]) * 10) / 10;
        corpo = { rot: c[1], dif: df, un: c[2], menor: true };
        return true;
      });
      return { a: a, ultimo: ultimo, dias: dias, nunca: !ultimo, status: status, semana: semanas[0], semanas: semanas.slice(0, 4).reverse(),
        freq: Math.round(rec / 4 * 10) / 10, tendencia: rec > ant ? 1 : rec < ant ? -1 : 0, temAnt: ant > 0 || rec > 0, total: trs.length, pend: pend, corpo: corpo };
    });
  }

  function cartaoAcomp(x, limite) {
    var a = x.a, w = U.whatsLink(a.telefone, 'Oi ' + a.nome.split(' ')[0] + '! Sentimos sua falta nos treinos. Bora voltar? 💪');
    var badge = { alerta: '<span class="badge badge-erro">' + (x.nunca ? 'Nunca treinou' : 'Parado há ' + x.dias + ' dias') + '</span>',
      atencao: '<span class="badge badge-aviso">' + x.dias + ' dias sem treinar</span>', ok: '<span class="badge badge-ok">Em dia</span>', novo: '<span class="badge">Novo</span>' }[x.status];
    var maxB = Math.max.apply(null, x.semanas.concat([1]));
    var barras = '<span class="mini-barras" title="Treinos nas últimas 4 semanas (a última é a atual)">' + x.semanas.map(function (n, i) {
      return '<i style="height:' + Math.max(4, n / maxB * 22) + 'px;opacity:' + (n ? 1 : .3) + '"' + (i === 3 ? ' class="atual"' : '') + '></i>';
    }).join('') + '</span>';
    var tend = !x.temAnt ? '<span class="sub">—</span>' : x.tendencia > 0 ? '<span class="dif-menos">▲ treinando mais</span>' : x.tendencia < 0 ? '<span class="dif-mais">▼ treinando menos</span>' : '<span class="sub">▬ estável</span>';
    var corpo = x.corpo ? '<div class="sub peq">' + x.corpo.rot + ' <span class="' + (x.corpo.dif <= 0 === x.corpo.menor ? 'dif-menos' : 'dif-mais') + '">' + (x.corpo.dif > 0 ? '+' : x.corpo.dif < 0 ? '−' : '') + String(Math.abs(x.corpo.dif)).replace('.', ',') + x.corpo.un + '</span></div>' : '';
    return '<div class="acomp acomp-' + x.status + '" data-aluno="' + a.id + '">' +
      '<div class="linha nowrap" style="gap:10px">' + U.avatar(a.nome) +
        '<a class="cresce" href="#/aluno/' + a.id + '/historico" style="color:inherit;text-decoration:none"><div class="titulo trunc">' + esc(a.nome) + '</div><div class="mt0">' + badge + '</div></a>' +
        '<a class="btn btn-peq" href="#/mensagens/' + a.id + '" title="Mensagem" aria-label="Mensagem">' + ic('chat', 'p') + '</a>' +
        (w ? '<a class="btn btn-peq" href="' + esc(w) + '" target="_blank" rel="noopener" title="WhatsApp" aria-label="WhatsApp">' + ic('whats', 'p') + '</a>' : '') + '</div>' +
      '<div class="acomp-grade">' +
        '<div><span class="rot">Último treino</span><b>' + (x.ultimo ? U.relativo(x.ultimo) : 'Nenhum') + '</b></div>' +
        '<div><span class="rot">Na semana</span><b>' + x.semana + (x.semana === 1 ? ' treino' : ' treinos') + '</b></div>' +
        '<div><span class="rot">Frequência</span><b>' + String(x.freq).replace('.', ',') + '/sem</b> ' + barras + '</div>' +
        '<div><span class="rot">Pendentes</span>' + (x.total ? '<b>' + x.pend.length + ' de ' + x.total + '</b><div class="sub peq trunc">' + (x.pend.length ? esc(x.pend.slice(0, 2).map(function (t) { return t.nome; }).join(', ')) + (x.pend.length > 2 ? '…' : '') : 'tudo feito na semana ✓') + '</div>' : '<b class="sub">Sem treino cadastrado</b>') + '</div>' +
        '<div class="largo"><span class="rot">Evolução recente</span>' + tend + corpo + ' <a href="#/aluno/' + a.id + '/avaliacoes" class="peq">ver gráficos ' + ic('direita', 'p') + '</a></div>' +
      '</div></div>';
  }

  App.rota('/acompanhamento', function (el) {
    var filtro = 'todos', busca = '', dados = null, limite = limiteInatividade();
    function lista() {
      var linhas = calcularAcompanhamento(dados, limite);
      var ordem = { alerta: 0, atencao: 1, novo: 2, ok: 3 };
      linhas.sort(function (p, q) { return ordem[p.status] - ordem[q.status] || q.dias - p.dias || p.a.nome.localeCompare(q.a.nome); });
      return linhas;
    }
    function desenhar() {
      var linhas = lista(), aberto = filtro;
      var cont = { todos: linhas.length, alerta: 0, atencao: 0, ok: 0, pendentes: 0 };
      var treinaram = 0, pendTotal = 0;
      linhas.forEach(function (x) { if (cont[x.status] !== undefined) cont[x.status]++; if (x.pend.length) { cont.pendentes++; pendTotal += x.pend.length; } if (x.semana) treinaram++; });
      var vis = linhas.filter(function (x) {
        if (busca && x.a.nome.toLowerCase().indexOf(busca) < 0) return false;
        return aberto === 'todos' || (aberto === 'pendentes' ? x.pend.length : x.status === aberto);
      });
      $('#acStats', el).innerHTML =
        '<div class="stat"><div class="valor">' + treinaram + '<span class="sub" style="font-size:1rem">/' + linhas.length + '</span></div><div class="rotulo">Treinaram na semana</div></div>' +
        '<div class="stat ' + (cont.alerta ? 'destaque' : '') + '"><div class="valor">' + cont.alerta + '</div><div class="rotulo">Em alerta (' + limite + '+ dias parados)</div></div>' +
        '<div class="stat"><div class="valor">' + cont.atencao + '</div><div class="rotulo">Pedindo atenção</div></div>' +
        '<div class="stat"><div class="valor">' + pendTotal + '</div><div class="rotulo">Treinos pendentes na semana</div></div>';
      $('#acFiltros', el).innerHTML = FILTROS_ACOMP.map(function (f) {
        return '<button type="button" class="chip-btn ' + (f[0] === aberto ? 'ativo' : '') + '" data-f="' + f[0] + '">' + f[1] + ' <b>' + cont[f[0]] + '</b></button>';
      }).join('');
      $('#acLista', el).innerHTML = vis.length ? vis.map(function (x) { return cartaoAcomp(x, limite); }).join('') :
        '<div class="card">' + U.vazio('alunos', linhas.length ? 'Nenhum aluno neste filtro.' : 'Nenhum aluno ativo ainda.') + '</div>';
      $$('[data-f]', el).forEach(function (b) { b.onclick = function () { filtro = b.dataset.f; desenhar(); }; });
    }
    function carregar() {
      return Promise.all([API.dadosAcompanhamento(), carregarEquipe()]).then(function (r) {
        var profs = r[1], fp = profs ? filtroProfessor() : '';
        dados = r[0];
        if (fp) {
          dados.alunos = dados.alunos.filter(function (a) { return a.professor_id === fp; });
        }
        var ids = {}; dados.alunos.forEach(function (a) { ids[a.id] = true; });
        ['sessoes', 'treinos', 'avaliacoes'].forEach(function (k) { dados[k] = dados[k].filter(function (x) { return ids[x.aluno_id]; }); });
        if (!el.querySelector('#acStats')) {
          el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Acompanhamento' +
            U.info('Resumo de cada aluno ativo. <b>Na semana</b>: treinos concluídos desde segunda-feira. <b>Frequência</b>: média de treinos por semana nas últimas 4 semanas. <b>Pendentes</b>: treinos cadastrados que o aluno ainda não fez esta semana. <b>Em alerta</b>: parado há ' + limite + ' dias ou mais; você é avisado automaticamente (muda em Configurações).') +
            '</h1><p class="sub">Quem treinou, quem sumiu e quem está evoluindo.</p></div><div class="btns">' + seletorFiltro(profs) + '</div></div>' +
            '<div class="grade grade-4 mb" id="acStats"></div>' +
            '<div class="linha mb" style="gap:8px"><input type="search" id="acBusca" placeholder="Buscar aluno" style="max-width:240px" autocomplete="off"></div>' +
            '<div class="chips-filtro mb" id="acFiltros"></div><div id="acLista" class="acomp-lista"></div></div>';
          $('#acBusca', el).oninput = function (e) { busca = e.target.value.trim().toLowerCase(); desenhar(); };
          var f = $('#filtroProf', el);
          if (f) f.onchange = function () { filtroProfessor(f.value); carregar(); };
        }
        desenhar();
      });
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'sessoes') carregar().catch(function () {}); });
    return carregar().then(function () {
      API.verificarInatividade(limite).then(function () { return U.recontar(); }).catch(function () {});
    });
  }, A);


  /* ================================================================
   * Financeiro (equipe)
   * ================================================================ */
  var FILTROS_FIN = [['todos', 'Todos'], ['vencido', 'Vencidos'], ['logo', 'Vencem logo'], ['ok', 'Em dia'], ['sem', 'Sem validade']];

  function modalPagamento(a) {
    var F = window.Fin;
    var padrao = F.proximaValidade(a.pago_ate);
    return U.modal({
      titulo: 'Marcar como pago · ' + a.nome.split(' ')[0],
      html: '<form class="campos">' +
        '<div><label>Valor pago (R$)</label><input name="valor" inputmode="decimal" value="' + esc(a.valor_mensal ? String(a.valor_mensal).replace('.', ',') : '') + '" placeholder="Ex.: 100,00"></div>' +
        '<div><label>Data do pagamento</label><input type="date" name="pago_em" value="' + F.hoje() + '"></div>' +
        '<div class="inteiro"><label>Treino válido até</label><input type="date" name="valido_ate" value="' + padrao + '">' +
          '<div class="btns mt0" style="margin-top:6px"><button type="button" class="btn btn-peq" data-mes="1">+1 mês</button><button type="button" class="btn btn-peq" data-mes="3">+3 meses</button><button type="button" class="btn btn-peq" data-mes="12">+1 ano</button></div></div>' +
        '<div class="inteiro"><label>Observação (opcional)</label><input name="observacao" maxlength="300" placeholder="Ex.: pago em dinheiro"></div></form>',
      aoAbrir: function (m) {
        $$('[data-mes]', m).forEach(function (b) {
          b.onclick = function () {
            var campo = $('[name=valido_ate]', m), base = campo.value && F.dias(campo.value) > 0 ? campo.value : F.hoje();
            campo.value = F.addMes(a.pago_ate && F.dias(a.pago_ate) > 0 && campo.value === padrao ? a.pago_ate : base, Number(b.dataset.mes));
          };
        });
      },
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Confirmar pagamento', classe: 'btn-primario', acao: function (m) {
          var v = U.valoresForm($('form', m));
          if (!v.valido_ate) { U.toast('Informe até quando o treino vale.', 'erro'); return false; }
          var valor = F.numero(v.valor);
          return API.registrarPagamento({ aluno_id: a.id, valor: valor, pago_em: v.pago_em, valido_ate: v.valido_ate, observacao: v.observacao }).then(function () {
            if (valor && !a.valor_mensal) return API.ajustarFinanceiro(a.id, { pago_ate: v.valido_ate, valor_mensal: valor });
          });
        }
      }]
    });
  }

  function modalAjustarFin(a, pagamentos) {
    var F = window.Fin;
    return U.modal({
      titulo: 'Validade e valor · ' + a.nome.split(' ')[0],
      html: '<form class="campos"><div><label>Treino válido até</label><input type="date" name="pago_ate" value="' + esc(a.pago_ate || '') + '"></div>' +
        '<div><label>Mensalidade (R$)</label><input name="valor_mensal" inputmode="decimal" value="' + esc(a.valor_mensal ? String(a.valor_mensal).replace('.', ',') : '') + '" placeholder="Ex.: 100,00"></div></form>' +
        '<h3 style="margin:16px 0 6px">Pagamentos registrados</h3>' +
        (pagamentos.length ? '<div class="lista">' + pagamentos.slice(0, 12).map(function (x) {
          return '<div class="item"><div class="cresce"><b>' + (esc(F.moeda(x.valor)) || 'Sem valor') + '</b><div class="sub peq">Pago em ' + U.dataBR(x.pago_em) + ' · válido até ' + U.dataBR(x.valido_ate) + (x.observacao ? ' · ' + esc(x.observacao) : '') + '</div></div>' +
            '<button type="button" class="btn btn-peq btn-perigo" data-delpag="' + x.id + '" aria-label="Excluir pagamento">' + ic('lixo', 'p') + '</button></div>';
        }).join('') + '</div>' : '<p class="sub">Nenhum pagamento registrado.</p>'),
      aoAbrir: function (m) {
        $$('[data-delpag]', m).forEach(function (b) {
          b.onclick = function () {
            U.confirmar('Excluir pagamento', 'Excluir este registro? A validade volta para a do pagamento anterior.', 'Excluir', true).then(function (ok) {
              if (!ok) return;
              API.excluirPagamento(b.dataset.delpag).then(function () { U.toast('Pagamento excluído.', 'ok'); $('[data-fechar]', m).click(); }).catch(U.erro);
            });
          };
        });
      },
      botoes: [{ texto: 'Fechar', valor: null }, {
        texto: 'Salvar', classe: 'btn-primario', acao: function (m) {
          var v = U.valoresForm($('form', m));
          return API.ajustarFinanceiro(a.id, { pago_ate: v.pago_ate || null, valor_mensal: F.numero(v.valor_mensal) });
        }
      }]
    });
  }

  function modalMeuPix() {
    return API.obterPerfil(API.perfil().id).then(function (eu) {
      return U.modal({
        titulo: 'Meu PIX / forma de pagamento',
        html: '<p class="sub mb">É isto que seus alunos veem na aba Pagamento.</p><form>' +
          '<label>Chave PIX</label><input name="chave" maxlength="200" value="' + esc(eu.pix_chave || '') + '" placeholder="CPF, e-mail, telefone ou chave aleatória" autocomplete="off">' +
          '<label>Outras formas / instruções</label><textarea name="obs" maxlength="500" placeholder="Ex.: Favorecido: Fulano. Também aceito dinheiro e cartão. Pagar até o dia 10.">' + esc(eu.pix_obs || '') + '</textarea></form>',
        botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Salvar', classe: 'btn-primario', acao: function (m) { return API.salvarPix(U.valoresForm($('form', m))); } }]
      });
    });
  }

  App.rota('/financeiro', function (el) {
    var filtro = 'todos', busca = '', dados = null, F = window.Fin;
    function linhas() {
      var ordem = { vencido: 0, logo: 1, sem: 2, ok: 3 };
      return dados.alunos.filter(function (a) { return a.ativo; }).map(function (a) { return { a: a, s: F.situacao(a.pago_ate) }; })
        .sort(function (x, y) { return ordem[x.s.k] - ordem[y.s.k] || (x.s.d === null ? 0 : x.s.d) - (y.s.d === null ? 0 : y.s.d) || x.a.nome.localeCompare(y.a.nome); });
    }
    function desenhar() {
      var l = linhas(), cont = { todos: l.length, vencido: 0, logo: 0, ok: 0, sem: 0 };
      l.forEach(function (x) { cont[x.s.k]++; });
      var mes = F.hoje().slice(0, 7), recebido = 0, esperado = 0;
      dados.pagamentos.forEach(function (x) { if (String(x.pago_em).slice(0, 7) === mes && x.valor) recebido += Number(x.valor); });
      l.forEach(function (x) { if (x.s.k === 'vencido' || x.s.k === 'logo') esperado += Number(x.a.valor_mensal || 0); });
      $('#fnStats', el).innerHTML =
        '<div class="stat"><div class="valor" style="font-size:1.3rem">' + esc(F.moeda(recebido) || 'R$ 0,00') + '</div><div class="rotulo">Recebido neste mês</div></div>' +
        '<div class="stat ' + (cont.vencido ? 'destaque' : '') + '"><div class="valor">' + cont.vencido + '</div><div class="rotulo">Vencidos</div></div>' +
        '<div class="stat"><div class="valor">' + cont.logo + '</div><div class="rotulo">Vencem em até 5 dias</div></div>' +
        '<div class="stat"><div class="valor" style="font-size:1.3rem">' + esc(F.moeda(esperado) || 'R$ 0,00') + '</div><div class="rotulo">A receber (vencidos e a vencer)</div></div>';
      $('#fnFiltros', el).innerHTML = FILTROS_FIN.map(function (f) {
        return '<button type="button" class="chip-btn ' + (f[0] === filtro ? 'ativo' : '') + '" data-f="' + f[0] + '">' + f[1] + ' <b>' + cont[f[0]] + '</b></button>';
      }).join('');
      var vis = l.filter(function (x) { return (!busca || x.a.nome.toLowerCase().indexOf(busca) >= 0) && (filtro === 'todos' || x.s.k === filtro); });
      $('#fnLista', el).innerHTML = vis.length ? vis.map(function (x) {
        var a = x.a, zap = U.whatsLink(a.telefone, 'Oi ' + a.nome.split(' ')[0] + '! Passando para lembrar da mensalidade do treino' + (a.pago_ate ? ' (validade: ' + U.dataBR(a.pago_ate) + ')' : '') + '. Qualquer dúvida é só falar! 💪');
        return '<div class="acomp acomp-' + (x.s.k === 'vencido' ? 'alerta' : x.s.k === 'logo' ? 'atencao' : 'ok') + '">' +
          '<div class="linha nowrap" style="gap:10px">' + U.avatar(a.nome) + '<a class="cresce" href="#/aluno/' + a.id + '" style="color:inherit;text-decoration:none"><div class="titulo trunc">' + esc(a.nome) + '</div><div>' + x.s.badge + '</div></a>' +
            (zap ? '<a class="btn btn-peq" href="' + esc(zap) + '" target="_blank" rel="noopener" title="Lembrar no WhatsApp" aria-label="WhatsApp">' + ic('whats', 'p') + '</a>' : '') + '</div>' +
          '<div class="acomp-grade"><div><span class="rot">Válido até</span><b>' + (a.pago_ate ? U.dataBR(a.pago_ate) : '—') + '</b></div>' +
            '<div><span class="rot">Mensalidade</span><b>' + (esc(F.moeda(a.valor_mensal)) || '—') + '</b></div></div>' +
          '<div class="btns"><button class="btn btn-primario cresce" data-pago="' + a.id + '">' + ic('check', 'p') + 'Marcar como pago</button>' +
            '<button class="btn" data-ajuste="' + a.id + '" title="Editar validade, valor e histórico" aria-label="Editar">' + ic('editar', 'p') + '</button></div></div>';
      }).join('') : '<div class="card">' + U.vazio('alunos', l.length ? 'Nenhum aluno neste filtro.' : 'Nenhum aluno ativo ainda.') + '</div>';
      $$('[data-f]', el).forEach(function (b) { b.onclick = function () { filtro = b.dataset.f; desenhar(); }; });
      $$('[data-pago]', el).forEach(function (b) { b.onclick = function () { var a = achar(b.dataset.pago); modalPagamento(a).then(function (ok) { if (ok) { U.toast('Pagamento registrado. O aluno foi avisado.', 'ok'); carregar(); } }).catch(U.erro); }; });
      $$('[data-ajuste]', el).forEach(function (b) {
        b.onclick = function () {
          var a = achar(b.dataset.ajuste);
          modalAjustarFin(a, dados.pagamentos.filter(function (x) { return x.aluno_id === a.id; })).then(function () { carregar(); }).catch(U.erro);
        };
      });
    }
    function achar(id) { return dados.alunos.filter(function (a) { return a.id === id; })[0]; }
    function carregar() {
      return Promise.all([API.listarFinanceiro(), carregarEquipe()]).then(function (r) {
        var profs = r[1], fp = profs ? filtroProfessor() : '';
        dados = r[0];
        if (fp) {
          dados.alunos = dados.alunos.filter(function (a) { return a.professor_id === fp; });
          var ids = {}; dados.alunos.forEach(function (a) { ids[a.id] = true; });
          dados.pagamentos = dados.pagamentos.filter(function (x) { return ids[x.aluno_id]; });
        }
        if (!$('#fnStats', el)) {
          el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Financeiro' +
            U.info('Marque quando um aluno pagar e defina até quando o treino vale; ele é avisado e vê a validade na aba Pagamento. O aluno também recebe lembretes perto do vencimento. Sua chave PIX aparece para os seus alunos.') +
            '</h1><p class="sub">Mensalidades, validade e quem está em atraso.</p></div><div class="btns">' + seletorFiltro(profs) +
            '<button class="btn" id="btnMeuPix">' + ic('chave', 'p') + 'Meu PIX</button></div></div>' +
            '<div class="grade grade-4 mb" id="fnStats"></div>' +
            '<div class="linha mb"><input type="search" id="fnBusca" placeholder="Buscar aluno" style="max-width:240px" autocomplete="off"></div>' +
            '<div class="chips-filtro mb" id="fnFiltros"></div><div id="fnLista" class="acomp-lista"></div></div>';
          $('#fnBusca', el).oninput = function (e) { busca = e.target.value.trim().toLowerCase(); desenhar(); };
          $('#btnMeuPix', el).onclick = function () { modalMeuPix().then(function (ok) { if (ok) U.toast('PIX salvo. Os alunos já veem.', 'ok'); }).catch(U.erro); };
          var f = $('#filtroProf', el);
          if (f) f.onchange = function () { filtroProfessor(f.value); carregar(); };
        }
        desenhar();
      });
    }
    return carregar();
  }, A);

  /* ================================================================
   * Alunos
   * ================================================================ */
  function formAluno(a, profs) {
    a = a || {};
    var novo = !a.id;
    var profAtual = a.professor_id || (novo ? (filtroProfessor() || API.perfil().id) : '');
    return '<form class="campos resp">' +
      '<div class="inteiro"><label>Nome completo *</label><input name="nome" required maxlength="120" value="' + esc(a.nome) + '"></div>' +
      '<div><label>Usuário (login) *</label><input name="usuario" required autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" pattern="[a-z0-9._\\-]{3,40}" value="' + esc(a.usuario) + '" placeholder="joao.silva"></div>' +
      (novo ? '<div><label>Senha inicial *</label><div class="linha nowrap"><input name="senha" required minlength="6" value="' + gerarSenha() + '"><button type="button" class="btn btn-peq" data-gerar title="Gerar outra">↻</button></div></div>' : '<div></div>') +
      '<div><label>Telefone / WhatsApp</label><input name="telefone" inputmode="tel" maxlength="30" value="' + esc(a.telefone) + '" placeholder="(16) 99999-9999"></div>' +
      '<div><label>Data de nascimento</label><input name="nascimento" type="date" value="' + esc(a.nascimento || '') + '"></div>' +
      (profs ? '<div class="inteiro"><label>Professor responsável</label><select name="professor_id">' + opcoesProfessor(profs, profAtual) + '</select></div>' : '') +
      '<div class="inteiro"><label>Objetivo</label><input name="objetivo" maxlength="200" value="' + esc(a.objetivo) + '" placeholder="Hipertrofia, emagrecimento, condicionamento..."></div>' +
      '<div class="inteiro"><label>Observações (lesões, restrições...) — o aluno também vê</label><textarea name="observacoes" maxlength="2000">' + esc(a.observacoes) + '</textarea></div>' +
      (novo ? '' : '<div class="inteiro"><label class="check"><input type="checkbox" name="ativo" ' + (a.ativo ? 'checked' : '') + '> Acesso ativo (desmarque para bloquear o login sem apagar nada)</label></div>') +
      '</form>';
  }
  function ligarFormAluno(f, novo) {
    var nome = $('[name=nome]', f), usuario = $('[name=usuario]', f), mexeu = !novo;
    usuario.addEventListener('input', function () { mexeu = true; usuario.value = usuario.value.toLowerCase().replace(/\s/g, ''); });
    nome.addEventListener('input', function () { if (!mexeu) usuario.value = sugerirUsuario(nome.value); });
    var g = $('[data-gerar]', f);
    if (g) g.onclick = function () { $('[name=senha]', f).value = gerarSenha(); };
  }

  function novoAluno() {
    return carregarEquipe().then(function (profs) { return U.modal({
      titulo: 'Novo aluno', html: formAluno(null, profs), aoAbrir: function (f) { ligarFormAluno(f, true); },
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Cadastrar aluno', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f);
          if (!v.nome) throw new Error('Informe o nome.');
          if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) throw new Error('Usuário: de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado (sem espaço e sem acento).');
          if (v.senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          return API.criarAluno(v).then(function (id) { return { id: id, v: v }; });
        }
      }]
    }); }).then(function (r) {
      if (!r) return null;
      U.toast('Aluno cadastrado!', 'ok');
      return mostrarAcesso({ nome: r.v.nome, usuario: r.v.usuario, telefone: r.v.telefone }, r.v.senha).then(function () { return r.id; });
    });
  }

  function telaAlunos(el, params) {
    var filtro = { texto: '', status: 'ativos' };
    var dados = null;
    function pintar() {
      var t = filtro.texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      var fp = dados.profs ? filtroProfessor() : '';
      var lista = dados.alunos.filter(function (a) {
        if (fp && a.professor_id !== fp) return false;
        if (filtro.status === 'ativos' && !a.ativo) return false;
        if (filtro.status === 'inativos' && a.ativo) return false;
        if (filtro.status === 'treinando' && !dados.agora[a.id]) return false;
        if (filtro.status === 'parados' && (!a.ativo || (dados.ultimo[a.id] && new Date(dados.ultimo[a.id]) > new Date(Date.now() - 7 * 864e5)))) return false;
        if (filtro.status === 'semtreino' && (!a.ativo || dados.qtd[a.id])) return false;
        if (!t) return true;
        return (a.nome + ' ' + a.usuario + ' ' + a.objetivo + ' ' + (a.telefone || '') + ' ' + (a.telefone || '').replace(/\D/g, '') + ' ' + (a.email || '')).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().indexOf(t) >= 0;
      });
      $('#listaAlunos', el).innerHTML = lista.length ? lista.map(function (a) {
        var ult = dados.ultimo[a.id];
        var agora = dados.agora[a.id];
        return '<div class="item-linha"><a class="item ' + (a.ativo ? '' : 'inativo') + '" href="#/aluno/' + a.id + '">' + U.avatar(a.nome) +
          '<div class="cresce"><div class="titulo trunc">' + esc(a.nome) + '</div>' +
          '<div class="sub peq trunc">' + (dados.profs ? '<b style="color:var(--acento-2)">' + esc(nomeDe(dados.profs, a.professor_id) || 'Sem professor') + '</b> · ' : '') +
          esc(a.usuario) + (a.objetivo ? ' · ' + esc(a.objetivo) : '') + ' · ' + (dados.qtd[a.id] || 0) + ' treino(s)</div></div>' +
          (agora ? '<span class="badge badge-ok"><span class="pulso"></span>Treinando</span>'
            : !a.ativo ? '<span class="badge badge-erro">Inativo</span>'
            : '<span class="sub peq">' + (ult ? U.relativo(ult) : 'sem treinos') + '</span>') +
          ic('direita', 'p chevron') + '</a>' +
          '<button class="btn-icone" type="button" data-acoes="' + a.id + '" title="Editar ou excluir" aria-label="Ações de ' + esc(a.nome) + '">' + ic('menu') + '</button></div>';
      }).join('') : U.vazio('alunos', dados.alunos.length ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda.');
    }
    return Promise.all([API.listarAlunos(), API.listarSessoes({ limite: 1000 }), carregarEquipe()]).then(function (r) {
      dados = { alunos: r[0], ultimo: {}, agora: {}, qtd: {}, profs: r[2] };
      r[1].forEach(function (s) {
        if (s.status !== 'cancelado' && !dados.ultimo[s.aluno_id]) dados.ultimo[s.aluno_id] = s.iniciado_em;
        if (treinandoAgora(s)) dados.agora[s.aluno_id] = true;
      });
      return Promise.all(r[0].map(function (a) { return API.listarTreinos(a.id).then(function (l) { dados.qtd[a.id] = l.length; }); }));
    }).then(function () {
      var ativos = dados.alunos.filter(function (a) { return a.ativo; }).length;
      el.innerHTML = '<div class="pagina">' +
        '<div class="cabecalho-pagina"><div><h1>' + (ehAdmin() ? 'Alunos' : 'Meus alunos') + '</h1><p class="sub">' + ativos + ' ativo(s) · ' + (dados.alunos.length - ativos) + ' inativo(s)</p></div>' +
        '<div class="btns">' + seletorFiltro(dados.profs) + '<button class="btn btn-primario" id="btnNovo">' + ic('mais', 'p') + 'Novo aluno</button></div></div>' +
        '<div class="busca mb">' + ic('busca') + '<input id="busca" type="search" placeholder="Buscar por nome, usuário, telefone ou objetivo"></div>' +
        '<div class="abas">' + [['ativos', 'Ativos'], ['treinando', 'Treinando agora'], ['parados', 'Sem treinar há 7+ dias'], ['semtreino', 'Sem treino montado'], ['inativos', 'Inativos'], ['todos', 'Todos']].map(function (f) {
          return '<button class="aba ' + (f[0] === filtro.status ? 'ativa' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="lista" id="listaAlunos"></div></div>';
      $('#busca', el).oninput = function (e) { filtro.texto = e.target.value; pintar(); };
      $('#listaAlunos', el).onclick = function (e) {
        var b = e.target.closest('[data-acoes]');
        if (!b) return;
        var a = dados.alunos.filter(function (x) { return x.id === b.dataset.acoes; })[0];
        acoesAluno(a).then(function (mudou) { if (mudou) App.navegar(); }).catch(U.erro);
      };
      var fsel = $('#filtroProf', el);
      if (fsel) fsel.onchange = function () { filtroProfessor(fsel.value); pintar(); };
      $$('[data-f]', el).forEach(function (b) {
        b.onclick = function () { filtro.status = b.dataset.f; $$('[data-f]', el).forEach(function (x) { x.classList.toggle('ativa', x === b); }); pintar(); };
      });
      $('#btnNovo', el).onclick = function () { novoAluno().then(function (id) { if (id) App.ir('/aluno/' + id); }); };
      pintar();
      if (params && params.novo) $('#btnNovo', el).click();
    });
  }
  App.rota('/alunos', telaAlunos, A);
  App.rota('/alunos/novo', function (el) { history.replaceState(null, '', '#/alunos'); return telaAlunos(el, { novo: true }); }, A);

  /* ================================================================
   * Página do aluno (abas)
   * ================================================================ */
  var ABAS_ALUNO = [['treinos', 'Treinos', 'haltere'], ['historico', 'Histórico', 'historico'], ['cargas', 'Cargas', 'trofeu'], ['avaliacoes', 'Avaliações', 'regua'],
    ['mensagens', 'Mensagens', 'chat'], ['dados', 'Dados e acesso', 'usuario']];

  function paginaAluno(el, params) {
    var aba = params.aba || 'treinos';
    return Promise.all([API.obterPerfil(params.id), carregarEquipe()]).then(function (r) {
      var a = r[0], profs = r[1];
      if (!a) throw new Error('Aluno não encontrado.');
      var w = U.whatsLink(a.telefone);
      el.innerHTML = '<div class="pagina">' +
        '<a class="voltar" href="#/alunos">' + ic('esquerda', 'p') + 'Alunos</a>' +
        '<div class="cabecalho-pagina"><div class="linha nowrap">' + U.avatar(a.nome, 'g') +
          '<div class="cresce"><h1 class="trunc">' + esc(a.nome) + '</h1><div class="sub">' +
          (profs ? 'Professor: <b>' + esc(nomeDe(profs, a.professor_id) || '—') + '</b> · ' : '') + esc(a.usuario) +
          (a.objetivo ? ' · ' + esc(a.objetivo) : '') + (a.ativo ? '' : ' · <span class="badge badge-erro">Inativo</span>') + '</div></div></div>' +
          '<div class="btns">' + (w ? '<a class="btn btn-peq" target="_blank" rel="noopener" href="' + esc(w) + '">' + ic('whats', 'p') + 'WhatsApp</a>' : '') +
          '<button class="btn btn-peq" id="btnAcesso">' + ic('chave', 'p') + 'Enviar acesso</button>' +
          '<button class="btn btn-peq" id="btnEditarAluno">' + ic('editar', 'p') + 'Editar</button></div></div>' +
        (a.observacoes ? '<div class="msg msg-aviso mb" style="margin-top:0">' + esc(a.observacoes) + '</div>' : '') +
        '<div class="abas">' + ABAS_ALUNO.map(function (x) {
          return '<a class="aba ' + (x[0] === aba ? 'ativa' : '') + '" href="#/aluno/' + a.id + '/' + x[0] + '">' + ic(x[2], 'p') + x[1] + '</a>';
        }).join('') + '</div><div id="abaConteudo"><div class="spinner"></div></div></div>';
      $('#btnAcesso', el).onclick = function () { mostrarAcesso(a); };
      $('#btnEditarAluno', el).onclick = function () { editarAluno(a).then(function (ok) { if (ok) App.navegar(); }).catch(U.erro); };
      var alvo = $('#abaConteudo', el);
      var fn = { treinos: abaTreinos, historico: abaHistorico, cargas: abaCargas, avaliacoes: abaAvaliacoes, mensagens: abaMensagens, dados: abaDados }[aba] || abaTreinos;
      return fn(alvo, a);
    });
  }
  App.rota('/aluno/:id', paginaAluno, A);
  App.rota('/aluno/:id/:aba', paginaAluno, A);

  /* ---------- Aba: cargas e recordes ---------- */
  function abaCargas(el, aluno) { return window.Comunidade.montarCargas(el, aluno.id, { professor: true }); }

  /* ---------- Abas reaproveitáveis ---------- */
  function semAcentoAba(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  // abas do aluno + as já usadas em outros alunos + os tipos de treino (sem repetir, ignorando maiúsculas e acentos)
  function abasGlobais(locais) {
    return API.listarAbas().catch(function () { return []; }).then(function (outras) {
      var padrao = [], vistos = {}, lista = [];
      (locais || []).concat(outras, padrao).forEach(function (n) {
        var k = semAcentoAba(n);
        if (n && !vistos[k]) { vistos[k] = true; lista.push(n); }
      });
      return lista;
    });
  }
  // se já existe uma aba com esse nome (ignorando maiúsculas/acentos), usa a existente
  function achaAba(nome, lista) {
    var k = semAcentoAba(nome);
    for (var i = 0; i < lista.length; i++) if (semAcentoAba(lista[i]) === k) return lista[i];
    return String(nome || '').trim();
  }
  function abaChips(lista, atual) {
    var k = semAcentoAba(atual);
    return '<div class="cat-chips chips-quebra" data-abachips>' + lista.map(function (n) {
      return '<button type="button" data-aba-nome="' + esc(n) + '" class="' + (semAcentoAba(n) === k ? 'ativa' : '') + '">' + esc(n) + '</button>';
    }).join('') + '</div>';
  }
  // liga os chips a um input: clicar escolhe a aba
  function ligarAbaChips(raiz, input) {
    function marcar() { var k = semAcentoAba(input.value); $$('[data-aba-nome]', raiz).forEach(function (b) { b.classList.toggle('ativa', semAcentoAba(b.dataset.abaNome) === k); }); }
    raiz.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-aba-nome]'); if (!b) return;
      input.value = input.value && semAcentoAba(input.value) === semAcentoAba(b.dataset.abaNome) ? '' : b.dataset.abaNome;
      marcar();
    });
    input.addEventListener('input', marcar);
  }

  /* ---------- Aba: treinos ---------- */
  // Resolve: null (cancelou), texto (nome novo, '' = devolver a "Meu treino") ou { excluir: true }.
  function pedirAba(titulo, atual, sugestoes, ajuda, opcoes) {
    var botoes = [{ texto: 'Cancelar', valor: null }];
    if (opcoes && opcoes.excluir) botoes.push({ texto: ic('lixo', 'p') + 'Excluir aba', classe: 'btn-perigo', acao: function () { return { excluir: true }; } });
    botoes.push({ texto: 'Salvar', classe: 'btn-primario', acao: function (f) { return U.valoresForm(f).aba; } });
    return abasGlobais(sugestoes).then(function (lista) {
      botoes[botoes.length - 1].acao = function (f) { return achaAba(U.valoresForm(f).aba, lista); };
      return U.modal({
        titulo: titulo,
        html: '<form><label>Escolha uma aba ou crie uma nova' + U.info(ajuda) + '</label>' + abaChips(lista, atual) +
          '<input name="aba" maxlength="40" value="' + esc(atual) + '" placeholder="Ou digite o nome de uma nova aba"></form>',
        aoAbrir: function (m) { ligarAbaChips(m, $('[name=aba]', m)); },
        botoes: botoes
      });
    });
  }

  // Cria uma aba escolhendo os treinos que entram nela.
  function novaAba(treinos, abasNomes) {
    return abasGlobais(abasNomes).then(function (lista) { return novaAbaModal(treinos, lista); });
  }
  function novaAbaModal(treinos, abasNomes) {
    return U.modal({
      titulo: 'Nova aba',
      aoAbrir: function (m) { ligarAbaChips(m, $('[name=aba]', m)); },
      html: '<form><label>Escolha uma aba ou crie uma nova</label>' + abaChips(abasNomes, '') +
        '<input name="aba" maxlength="40" placeholder="Ou digite o nome de uma nova aba">' +
        '<label>Quais treinos entram nela?</label>' +
        (treinos.length ? treinos.map(function (t) {
          return '<label class="check-linha"><input type="checkbox" name="t_' + t.id + '" value="' + t.id + '"><span>' + esc(t.nome) +
            (t.aba ? ' <span class="sub peq">(hoje em: ' + esc(t.aba) + ')</span>' : '') + '</span></label>';
        }).join('') : '<p class="sub peq">Crie um treino antes de montar uma aba.</p>') +
        '<p class="sub peq">Os treinos marcados saem da aba atual e vão para esta.</p></form>',
      botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Criar aba', classe: 'btn-primario', acao: function (f) {
        var nome = achaAba(String(f.querySelector('[name=aba]').value || '').trim().slice(0, 40), abasNomes);
        var ids = Array.prototype.slice.call(f.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return c.value; });
        if (!nome) throw new Error('Informe o nome da aba.');
        if (!ids.length) throw new Error('Marque pelo menos um treino.');
        return Promise.all(ids.map(function (id) { return API.definirAba(id, nome); })).then(function () { return nome; });
      } }]
    });
  }

  function chaveFila(t) { return window.grupoDoTreino(t).chave; }
  function filaDe(treinos, t) { return treinos.filter(function (x) { return chaveFila(x) === chaveFila(t); }); }
  // lista os treinos agrupados por aba (padrão: a modalidade), mantendo a ordem de cada fila
  function ordemPorFila(treinos) {
    var r = [], vistos = {};
    treinos.forEach(function (t) {
      var k = chaveFila(t);
      if (vistos[k]) return;
      vistos[k] = true;
      treinos.forEach(function (x) { if (chaveFila(x) === k) r.push(x); });
    });
    return r;
  }

  function abaTreinos(el, aluno) {
    return API.listarTreinos(aluno.id).then(function (treinos) {
      var abasNomes = treinos.map(function (t) { return t.aba; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
      el.innerHTML = '<div class="btns mb"><a class="btn btn-primario" href="#/aluno/' + aluno.id + '/treino/novo">' + ic('mais', 'p') + 'Novo treino</a>' +
        '<button class="btn" id="btnMaisTopo">Mais ' + ic('baixo', 'p') + '</button></div>' +
        (abasNomes.length ? '<div class="chips mb">' + abasNomes.map(function (n) {
          return '<button type="button" class="chip" style="cursor:pointer;color:var(--texto)" data-renaba="' + esc(n) + '">' + esc(n) + ' (' +
            treinos.filter(function (t) { return t.aba === n; }).length + ') ' + ic('editar', 'p') + '</button>';
        }).join('') + '</div>' : '') +
        (treinos.length ? ordemPorFila(treinos).map(function (t, i) {
          var fila = filaDe(treinos, t), posFila = fila.indexOf(t) + 1;
          return (posFila === 1 ? '<h3 class="titulo-fila">' + esc(window.grupoDoTreino(t).rotulo) +
              ' <span class="sub peq">' + fila.length + (fila.length === 1 ? ' treino' : ' treinos') + ' · o aluno segue esta ordem' +
              U.info('Cada tipo de treino, dentro de uma aba, tem a sua fila. Quando o aluno termina um, o próximo daquela fila passa a ser o destaque dele. Use “Mover para cima/baixo” para mudar a ordem dentro da fila.') + '</span></h3>' : '') +
          '<div class="card ' + (t.ativo ? '' : 'inativo') + '" style="' + (t.ativo ? '' : 'opacity:.6') + '">' +
            '<div class="card-titulo"><div class="letra" aria-hidden="true" title="Posição na fila">' + posFila + 'º</div>' +
              '<div class="cresce"><h3>' + esc(t.nome) + (t.ativo ? '' : ' <span class="badge">Oculto do aluno</span>') +
              (t.aba ? ' <span class="badge badge-acento">Aba: ' + esc(t.aba) + '</span>' : '') + '</h3>' +
              '<div class="sub peq">' + t.exercicios.length + ' exercício(s) · atualizado ' + U.relativo(t.atualizado_em) + '</div></div></div>' +
            (t.descricao ? '<p class="sub">' + esc(t.descricao) + '</p>' : '') +
            '<ol class="sub" style="margin:6px 0 12px;padding-left:22px">' + t.exercicios.map(function (e) {
              return '<li><span style="color:var(--texto)">' + esc(e.exercicio) + '</span>' + (e.junto === true || e.junto === 'true' ? ' <span class="badge badge-acento">bi-set ↓</span>' : '') +
                (resumoEx(e, t.modalidade) ? ' — ' + esc(resumoEx(e, t.modalidade)) : '') + '</li>';
            }).join('') + '</ol>' +
            '<div class="btns">' +
              '<a class="btn btn-peq btn-primario" href="#/aluno/' + aluno.id + '/treino/' + t.id + '">' + ic('editar', 'p') + 'Editar</a>' +
              '<button class="btn btn-peq" data-mais="' + t.id + '">Mais ' + ic('baixo', 'p') + '</button>' +
            '</div></div>';
        }).join('') : '<div class="card">' + U.vazio('haltere', 'Este aluno ainda não tem treinos. Use um treino pronto, crie um personalizado ou copie de outro aluno.') + '</div>');

      var porId = {};
      treinos.forEach(function (t) { porId[t.id] = t; });
      function recarregar() { return abaTreinos(el, aluno); }

      function executar(ac, t) {
        {
          var i = treinos.indexOf(t);
          if (ac === 'excluir') {
            return U.confirmar('Excluir treino', 'Excluir <b>' + esc(t.nome) + '</b>? O histórico de treinos feitos continua salvo.', 'Excluir', true)
              .then(function (ok) { if (ok) return API.excluirTreino(t.id).then(recarregar); }).catch(U.erro);
          }
          if (ac === 'duplicar') {
            var c = JSON.parse(JSON.stringify(t)); delete c.id; c.nome = t.nome + ' (cópia)'; c.ordem = treinos.length + 1;
            return API.salvarTreino(c).then(function () { U.toast('Treino duplicado.', 'ok'); return recarregar(); }).catch(U.erro);
          }
          if (ac === 'ativo') {
            var d = JSON.parse(JSON.stringify(t)); d.ativo = !t.ativo;
            return API.salvarTreino(d).then(recarregar).catch(U.erro);
          }
          if (ac === 'subir' || ac === 'descer') {
            // troca de lugar com o vizinho da MESMA modalidade; as outras filas não mudam
            var fila = filaDe(treinos, t), k = fila.indexOf(t), viz = fila[ac === 'subir' ? k - 1 : k + 1];
            if (!viz) return;
            var ids = treinos.map(function (x) { return x.id; });
            var a = ids.indexOf(t.id), b = ids.indexOf(viz.id);
            ids[a] = viz.id; ids[b] = t.id;
            return API.reordenarTreinos(ids).then(recarregar).catch(U.erro);
          }
          if (ac === 'aba') {
            return pedirAba('Aba do treino "' + t.nome + '"', t.aba || '', abasNomes,
              'Deixe vazio para o treino ficar na aba principal (Meu treino). Use outra aba para separar fases (ex.: periodização) ou ambientes (ex.: Treino em casa).')
              .then(function (nome) { if (nome !== null) return API.definirAba(t.id, nome).then(recarregar); }).catch(U.erro);
          }
          if (ac === 'enviar') return copiarParaAluno([t], aluno).then(function () { /* nada */ }).catch(U.erro);
          if (ac === 'modelo') return salvarComoModelo(t).catch(U.erro);
        }
      }
      $$('[data-mais]', el).forEach(function (b) {
        b.onclick = function () {
          var t = porId[b.dataset.mais], fila = filaDe(treinos, t), i = fila.indexOf(t);
          var itens = [
            { texto: 'Duplicar', icone: 'copiar', valor: 'duplicar' },
            { texto: 'Copiar para outro aluno', icone: 'alunos', valor: 'enviar' },
            { texto: 'Salvar como treino pronto', icone: 'livro', valor: 'modelo' },
            { texto: t.ativo ? 'Ocultar do aluno' : 'Mostrar ao aluno', valor: 'ativo' },
            { texto: 'Mudar de aba', valor: 'aba' }
          ];
          if (i > 0) itens.push({ texto: 'Mover para cima', icone: 'cima', valor: 'subir' });
          if (i < fila.length - 1) itens.push({ texto: 'Mover para baixo', icone: 'baixo', valor: 'descer' });
          itens.push({ texto: 'Excluir treino', icone: 'lixo', perigo: true, valor: 'excluir' });
          U.menu(t.nome, itens).then(function (ac) { if (ac) executar(ac, t); });
        };
      });
      $$('[data-renaba]', el).forEach(function (b) {
        b.onclick = function () {
          var de = b.dataset.renaba;
          pedirAba('Aba "' + de + '"', de, abasNomes, 'Vale para todos os treinos desta aba. Excluir a aba não apaga treinos: eles voltam para a aba principal (Meu treino).', { excluir: true })
            .then(function (r) {
              if (r && r.excluir) {
                return U.confirmar('Excluir aba', 'Excluir a aba <b>' + esc(de) + '</b>? Os treinos dela voltam para a aba principal (Meu treino).', 'Excluir', true).then(function (ok) {
                  if (!ok) return;
                  return API.renomearAba(aluno.id, de, '').then(function () { U.toast('Aba excluída.', 'ok'); return recarregar(); });
                });
              }
              if (r !== null && r !== de) return API.renomearAba(aluno.id, de, r).then(function () { U.toast('Aba atualizada.', 'ok'); return recarregar(); });
            })
            .catch(U.erro);
        };
      });
      $('#btnMaisTopo', el).onclick = function () {
        var itens = [
          { texto: 'Usar treino pronto', icone: 'livro', valor: 'modelo' },
          { texto: 'Copiar de outro aluno', icone: 'copiar', valor: 'importar' },
          { texto: 'Nova aba', icone: 'mais', valor: 'aba' }
        ];
        if (treinos.length) itens.push({ texto: 'Imprimir', icone: 'impressora', valor: 'imprimir' });
        U.menu('Treinos de ' + aluno.nome, itens).then(function (ac) {
          if (ac === 'modelo') return usarModelos(aluno).then(function (n) { if (n) recarregar(); });
          if (ac === 'importar') return importarDeAluno(aluno).then(function (n) { if (n) recarregar(); });
          if (ac === 'aba') return novaAba(treinos, abasNomes).then(function (n) { if (n) recarregar(); });
          if (ac === 'imprimir') window.print();
        }).catch(U.erro);
      };
    });
  }

  function opcoesAlunos(excluirId) {
    return API.listarAlunos().then(function (l) {
      return l.filter(function (a) { return a.id !== excluirId; }).map(function (a) {
        return '<option value="' + a.id + '">' + esc(a.nome) + (a.ativo ? '' : ' (inativo)') + '</option>';
      }).join('');
    });
  }
  function gravarCopias(treinos, destinoId) {
    return API.listarTreinos(destinoId).then(function (existentes) {
      var usados = existentes.map(function (t) { return t.nome.toLowerCase(); });
      var ordem = existentes.length;
      return treinos.reduce(function (p, t) {
        return p.then(function () {
          var nome = t.nome;
          while (usados.indexOf(nome.toLowerCase()) >= 0) nome += ' (cópia)';
          usados.push(nome.toLowerCase());
          return API.salvarTreino({ aluno_id: destinoId, nome: nome, descricao: t.descricao, ativo: true, ordem: ++ordem, exercicios: t.exercicios, modalidade: t.modalidade });
        });
      }, Promise.resolve()).then(function () { return treinos.length; });
    });
  }
  function copiarParaAluno(treinos, origem) {
    return opcoesAlunos(origem.id).then(function (ops) {
      if (!ops) throw new Error('Cadastre outro aluno primeiro.');
      return U.modal({
        titulo: 'Copiar para outro aluno',
        html: '<p class="sub">Copiar <b>' + esc(treinos.map(function (t) { return t.nome; }).join(', ')) + '</b> para:</p><form><select name="destino">' + ops + '</select></form>',
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Copiar', classe: 'btn-primario', acao: function (f) {
            return gravarCopias(treinos, U.valoresForm(f).destino).then(function (n) { U.toast(n + ' treino(s) copiado(s).', 'ok'); });
          }
        }]
      });
    });
  }
  function importarDeAluno(aluno) {
    return opcoesAlunos(aluno.id).then(function (ops) {
      if (!ops) throw new Error('Não há outros alunos para copiar.');
      var treinosOrigem = [];
      return U.modal({
        titulo: 'Copiar treinos de outro aluno',
        html: '<form><label>Aluno de origem</label><select name="origem"><option value="">Escolha...</option>' + ops + '</select><div id="listaOrigem" class="mt"></div></form>',
        aoAbrir: function (f) {
          $('[name=origem]', f).onchange = function (e) {
            var box = $('#listaOrigem', f);
            if (!e.target.value) { box.innerHTML = ''; return; }
            U.carregando(box);
            API.listarTreinos(e.target.value).then(function (l) {
              treinosOrigem = l;
              box.innerHTML = l.length ? l.map(function (t, i) {
                return '<label class="check"><input type="checkbox" data-i="' + i + '" checked> ' + esc(t.nome) + ' <span class="sub peq">(' + t.exercicios.length + ' ex.)</span></label>';
              }).join('') : '<p class="sub">Esse aluno não tem treinos.</p>';
            });
          };
        },
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Copiar selecionados', classe: 'btn-primario', acao: function (f) {
            var sel = $$('[data-i]', f).filter(function (c) { return c.checked; }).map(function (c) { return treinosOrigem[+c.dataset.i]; });
            if (!sel.length) throw new Error('Selecione pelo menos um treino.');
            return gravarCopias(sel, aluno.id).then(function (n) { U.toast(n + ' treino(s) copiado(s).', 'ok'); return n; });
          }
        }]
      });
    });
  }

  /* ================================================================
   * Solicitações de acesso (autocadastro pelo link)
   * ================================================================ */
  App.rota('/solicitacoes', function (el) {
    return Promise.all([API.listarSolicitacoes(), carregarEquipe()]).then(function (r) {
      var lista = r[0], equipe = r[1] || [], porId = {};
      lista.forEach(function (x) { porId[x.id] = x; });
      var rotuloTipo = { aluno: 'Aluno', professor: 'Professor' };
      el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Solicitações de acesso' +
        U.info('Quem pede acesso pelo link aparece aqui. O tipo que a pessoa escolheu (aluno ou professor) é só um aviso: você decide a função ao aceitar.') + '</h1></div></div>' +
        (lista.length ? lista.map(function (x) {
          return '<div class="card"><div class="linha nowrap">' + U.avatar(x.nome, 'g') + '<div class="cresce"><h3 class="trunc" style="margin:0">' + esc(x.nome) + '</h3>' +
            '<div class="sub peq">' + esc(x.usuario) + (x.telefone ? ' · ' + esc(x.telefone) : '') + ' · pediu ' + U.relativo(x.pedido_em || x.criado_em) + '</div>' +
            '<div style="margin-top:4px"><span class="badge badge-acento">Disse ser: ' + esc(rotuloTipo[x.tipo_pedido] || 'Aluno') + '</span></div></div></div>' +
            '<div class="btns mt"><button class="btn btn-primario" data-aceitar="' + x.id + '">' + ic('check', 'p') + 'Aceitar</button>' +
            '<button class="btn btn-perigo" data-recusar="' + x.id + '">Recusar</button></div></div>';
        }).join('') : '<div class="card">' + U.vazio('usuario', 'Nenhuma solicitação no momento.') + '</div>') + '</div>';

      function aceitar(x) {
        var equipeAtiva = equipe.filter(function (p) { return p.ativo !== false; });
        return U.modal({
          titulo: 'Aceitar ' + x.nome,
          html: '<form class="campos"><div class="inteiro"><label>Quem é essa pessoa?' + U.info('Define o que ela pode ver. Aluno: só os próprios treinos. Professor: gerencia os alunos dele. Administrador: vê e altera tudo.') + '</label>' +
            '<select name="papel" id="apPapel"><option value="aluno"' + (x.tipo_pedido !== 'professor' ? ' selected' : '') + '>Aluno</option>' +
            '<option value="professor"' + (x.tipo_pedido === 'professor' ? ' selected' : '') + '>Professor</option><option value="admin">Administrador</option></select></div>' +
            '<div class="inteiro" id="apProfBox"><label>Professor responsável</label><select name="professor">' + equipeAtiva.map(function (p) {
              return '<option value="' + p.id + '"' + (p.id === API.perfil().id ? ' selected' : '') + '>' + esc(p.nome) + (p.papel === 'admin' ? ' (administrador)' : '') + '</option>';
            }).join('') + '</select></div></form>',
          aoAbrir: function (f) {
            var sel = f.querySelector('#apPapel'), box = f.querySelector('#apProfBox');
            function ajustar() { box.hidden = sel.value !== 'aluno'; }
            sel.onchange = ajustar; ajustar();
          },
          botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Aceitar', classe: 'btn-primario', acao: function (f) {
            var v = U.valoresForm(f);
            if (v.papel === 'admin') {
              return U.confirmar('Tornar administrador', 'Tornar <b>' + esc(x.nome) + '</b> ADMINISTRADOR? Vai ver e alterar tudo, inclusive a equipe.', 'Tornar administrador', false).then(function (ok) {
                if (!ok) return false;
                return API.aprovarSolicitacao(x.id, 'admin', null);
              });
            }
            return API.aprovarSolicitacao(x.id, v.papel, v.papel === 'aluno' ? v.professor : null);
          } }]
        });
      }
      el.onclick = function (ev) {
        var a = ev.target.closest('[data-aceitar]'), c = ev.target.closest('[data-recusar]');
        if (a) aceitar(porId[a.dataset.aceitar]).then(function (ok) { if (ok) { U.toast('Acesso liberado.', 'ok'); App.navegar(); } }).catch(U.erro);
        if (c) {
          var x = porId[c.dataset.recusar];
          U.confirmar('Recusar solicitação', 'Recusar o pedido de <b>' + esc(x.nome) + '</b>? O cadastro é apagado e a pessoa não consegue entrar.', 'Recusar', true)
            .then(function (ok) { if (ok) return API.recusarSolicitacao(x.id).then(function () { U.toast('Solicitação recusada.', 'ok'); App.navegar(); }); }).catch(U.erro);
        }
      };
    });
  }, SO_ADMIN);

  /* ---------- Editor de treino (do aluno ou treino pronto) ---------- */
  App.rota('/aluno/:id/treino/:tid', function (el, params) {
    var novo = params.tid === 'novo';
    return Promise.all([
      API.obterPerfil(params.id),
      novo ? Promise.resolve(null) : API.obterTreino(params.tid),
      API.listarBiblioteca(),
      API.listarTreinos(params.id),
      API.nomesExerciciosUsados().catch(function () { return []; })
    ]).then(function (r) {
      var aluno = r[0], treino = r[1], existentes = r[3];
      if (!aluno) throw new Error('Aluno não encontrado.');
      if (!novo && !treino) throw new Error('Treino não encontrado.');
      montarEditor(el, {
        novo: novo, bib: r[2], usados: r[4], aluno: aluno,
        abas: existentes.map(function (t) { return t.aba; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }),
        treino: treino || { aluno_id: aluno.id, nome: '', descricao: '', aba: '', ativo: true, ordem: existentes.length + 1, exercicios: [{}] },
        voltar: '#/aluno/' + aluno.id + '/treinos', voltarTexto: aluno.nome,
        titulo: novo ? 'Novo treino' : 'Editar treino', sub: 'Para ' + esc(aluno.nome),
        nomesUsados: existentes.filter(function (t) { return !treino || t.id !== treino.id; }).map(function (t) { return t.nome.toLowerCase(); }),
        salvar: function (dados) {
          dados.id = treino && treino.id; dados.aluno_id = aluno.id; dados.ordem = treino ? treino.ordem : existentes.length + 1;
          return API.salvarTreino(dados).then(function () {
            U.toast('Treino salvo! O aluno já pode ver.', 'ok');
            App.ir('/aluno/' + aluno.id + '/treinos');
          });
        }
      });
    });
  }, A);


  /* ---------- Importar treino a partir de texto (colunas separadas por ponto e vírgula) ---------- */
  var MODALIDADES = window.MODALIDADES, ORDEM_MOD = window.ORDEM_MODALIDADES;
  function semAcentoTxt(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
  function modalidadePorPalavra(t) {
    var n = semAcentoTxt(t);
    for (var k = 0; k < ORDEM_MOD.length; k++) if (window.ALIAS_MODALIDADE[ORDEM_MOD[k]].indexOf(n) >= 0) return ORDEM_MOD[k];
    return '';
  }
  function modalidadeNaFrase(t) {
    var m = modalidadePorPalavra(t);
    if (m) return m;
    var ps = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
    for (var i = 0; i < ps.length; i++) {
      if (ps[i] === 'treino') continue;                    // "treino" sozinho é genérico
      m = modalidadePorPalavra(ps[i]);
      if (m) return m;
    }
    return '';
  }
  function exemploDe(id) {
    var M = MODALIDADES[id];
    return (M.curto || M.nome.split(' ')[0]) + '; Nome do treino; Orientações gerais (opcional)\n' + M.cabecalho + '\n' + M.exemplo;
  }
  var EXEMPLO_TEXTO = exemploDe('musculacao');
  function instrucoesIA() {
    var t = 'Converta o treino que eu ditar para o formato abaixo, sem explicações e sem formatação extra (somente o texto puro).\n\n' +
      'Regras gerais:\n' +
      '- Colunas separadas por ponto e vírgula (;). Uma linha por exercício/etapa.\n' +
      '- PRIMEIRA linha: CATEGORIA; nome do treino; orientações gerais (opcional). A categoria é uma destas palavras: ' +
        ORDEM_MOD.map(function (k) { return (MODALIDADES[k].curto || MODALIDADES[k].nome); }).join(', ') + '.\n' +
      '- SEGUNDA linha: o cabeçalho da categoria (veja abaixo).\n' +
      '- Campo sem informação fica vazio (mantenha os ; para não deslocar as colunas).\n' +
      '- Se o texto tiver mais de um treino, gere um bloco para cada um, separados por uma linha em branco.\n\n' +
      'Formatos por categoria:\n';
    ORDEM_MOD.forEach(function (k) {
      var M = MODALIDADES[k];
      t += '\n[' + (M.curto || M.nome) + ']\nCabeçalho: ' + M.cabecalho + '\nObservações: ' + M.regra + '\nExemplo:\n' + exemploDe(k) + '\n';
    });
    return t;
  }

  // texto -> { modalidade, nome, descricao, exercicios[], avisos[] }
  function interpretarTreinoTexto(texto, modalidadeAtual) {
    var linhas = String(texto || '').replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var sep = /;/.test(texto) ? ';' : (/\t/.test(texto) ? '\t' : (/\|/.test(texto) ? '|' : ';'));
    var res = { modalidade: '', nome: '', descricao: '', exercicios: [], avisos: [] }, treinos = 0, cabecalhoVisto = false, camposVistos = {};
    var mod = modalidadeAtual || 'musculacao', cols = MODALIDADES[mod].texto.slice();
    var apelidos = { exercicio: 'exercicio', etapa: 'exercicio', atividade: 'exercicio', nome: 'exercicio', series: 'series', serie: 'series', voltas: 'series',
      repeticoes: 'repeticoes', reps: 'repeticoes', rep: 'repeticoes', carga: 'carga', peso: 'carga', descanso: 'descanso', intervalo: 'descanso', recuperacao: 'descanso',
      observacao: 'observacao', obs: 'observacao', observacoes: 'observacao', biset: 'junto', junto: 'junto', metodo: 'metodo', tecnica: 'metodo', video: 'video_url', link: 'video_url',
      distancia: 'distancia', dist: 'distancia', tempo: 'duracao', duracao: 'duracao', ritmo: 'ritmo', pace: 'ritmo', cadencia: 'ritmo', velocidade: 'ritmo', estilo: 'estilo', nado: 'estilo' };
    function campoDe(txt) {
      var c = apelidos[semAcentoTxt(txt)];
      if (!c) return '';
      var tem = MODALIDADES[mod].texto;
      if (c === 'repeticoes' && tem.indexOf('repeticoes') < 0) c = 'series';
      if (c === 'duracao' && tem.indexOf('duracao') < 0 && tem.indexOf('repeticoes') >= 0) c = 'repeticoes';
      return c;
    }
    linhas.forEach(function (linha) {
      var c = linha.split(sep).map(function (x) { return x.trim(); });
      var m = modalidadePorPalavra(c[0]);
      // 1ª linha sem a palavra exata: aceita "Treino de corrida; Tiros" (poucas células, nenhuma numérica)
      if (!m && treinos === 0 && !cabecalhoVisto && c.length <= 3 && !c.some(function (x) { return /\d/.test(x); }) && !campoDe(c[0])) m = modalidadeNaFrase(c[0]);
      if (m && (c.length > 1 || treinos === 0)) {          // 1ª palavra = categoria: abre um treino
        treinos++;
        if (treinos === 1) { mod = m; res.modalidade = m; cols = MODALIDADES[m].texto.slice(); res.nome = c[1] || ''; res.descricao = c.slice(2).join('; ').trim(); }
        return;
      }
      if (treinos > 1) return;                            // só o primeiro treino do texto
      var n0 = campoDe(c[0]);
      if (n0 === 'exercicio' && c.length > 1 && c.slice(1).some(function (x) { return campoDe(x); })) {
        cols = c.map(function (x) { return campoDe(x) || ''; });   // cabeçalho define a ordem das colunas
        cabecalhoVisto = true;
        c.forEach(function (x) { camposVistos[semAcentoTxt(x)] = true; });
        return;
      }
      var o = {};
      if (c.length === 1) {                               // linha sem separador: "Supino reto 4x10 20kg 60s"
        o = interpretarLinhaLivre(c[0]);
        if (MODALIDADES[mod].texto.indexOf('repeticoes') < 0 && o.repeticoes) { o.distancia = o.repeticoes; delete o.repeticoes; }
      } else {
        c.forEach(function (v, i) { if (cols[i] && v) o[cols[i]] = v; });
      }
      if (!o.exercicio) return;
      o.exercicio = o.exercicio.replace(/^[\s\-–•*]+|^\d+[.)]\s+/g, '').trim();
      var mm = /^(\d+)\s*[xX×]\s*(.+)$/.exec(o.series || '');                 // "4x10" na coluna de séries
      if (mm && !o.repeticoes && MODALIDADES[mod].texto.indexOf('repeticoes') >= 0) { o.series = mm[1]; o.repeticoes = mm[2]; }
      if (MODALIDADES[mod].extras.indexOf('tipo') >= 0) {
        mm = /^(\d+(?:[.,]\d+)?)\s*(s|seg|segundos?|min|minutos?)$/i.exec(o.repeticoes || '');   // "40s" = por tempo
        if (mm) { o.tipo = 'tempo'; o.repeticoes = mm[1] + (/^min/i.test(mm[2]) ? 'min' : 's'); }
      }
      if (o.junto !== undefined) o.junto = /^(s|sim|x|1|true|verdadeiro|biset|bi-set|junto)$/i.test(String(o.junto).trim()) ? 'true' : '';
      if (o.series) o.series = String(o.series).replace(/\D/g, '') || o.series;
      res.exercicios.push(o);
    });
    if (treinos > 1) res.avisos.push('Havia mais de um treino no texto: usei só o primeiro.');
    if (!res.modalidade && res.exercicios.length) {
      var d = modalidadeNaFrase(res.nome || '');
      if (!d) {
        var cv = Object.keys(camposVistos).join(' ');
        if (/estilo|nado/.test(cv)) d = 'natacao';
        else if (/cadencia|rpm/.test(cv)) d = 'ciclismo';
        else if (/distancia|dist|ritmo|pace/.test(cv)) d = 'corrida';
        else if (res.exercicios.some(function (e) { return e.estilo; })) d = 'natacao';
        else if (res.exercicios.some(function (e) { return e.distancia || e.ritmo; })) d = 'corrida';
      }
      if (d) {
        res.modalidade = d; res.deduzida = true;
        if (MODALIDADES[d].texto.indexOf('repeticoes') < 0) res.exercicios.forEach(function (e) { if (e.repeticoes && !e.series) { e.series = e.repeticoes; } delete e.repeticoes; });
      }
    }
    return res;
  }
  // "Supino reto 4x10 20kg 60s" -> {exercicio, series, repeticoes, carga, descanso}
  function interpretarLinhaLivre(l) {
    var o = {}, t = ' ' + l.trim() + ' ', m;
    if ((m = t.match(/(\d+)\s*[xX×]\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:km|m)?)/i))) { o.series = m[1]; o.repeticoes = m[2].replace(/\s/g, ''); t = t.replace(m[0], ' '); }
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*kg/i))) { o.carga = m[1].replace(',', '.') + ' kg'; t = t.replace(m[0], ' '); }
    if ((m = t.match(/(\d+)\s*(seg|s|min)\b/i))) { o.descanso = m[1] + (m[2].toLowerCase() === 'min' ? ' min' : 's'); t = t.replace(m[0], ' '); }
    o.exercicio = t.replace(/[\s,;:\-–]+$/, '').replace(/\s+/g, ' ').trim();
    return o;
  }
  window.interpretarTreinoTexto = interpretarTreinoTexto;

  // Resumo de um item do treino conforme a modalidade (ex.: "4x10 · 20 kg" ou "8× · 400 m · 4:30/km")
  function resumoEx(e, id) {
    var M = MODALIDADES[id] || MODALIDADES.musculacao, p = [];
    var combinado = M.campos.some(function (c) { return c[0] === 'series'; }) && M.campos.some(function (c) { return c[0] === 'repeticoes'; });
    M.campos.forEach(function (c) {
      var k = c[0], v = e[k];
      if (!v) return;
      if (k === 'series') p.push(combinado ? v + (e.repeticoes ? 'x' + e.repeticoes : '') : v + '×');
      else if (k === 'repeticoes' && combinado && e.series) return;
      else p.push(v);
    });
    return p.join(' · ');
  }
  window.resumoEx = resumoEx;

  function montarEditor(el, cfg) {
    var treino = cfg.treino, bib = cfg.bib, alterado = false, modelo = !cfg.aluno;
    var modId = MODALIDADES[treino.modalidade] ? treino.modalidade : 'musculacao';
    function MOD() { return MODALIDADES[modId]; }
    var abasLista = cfg.abas || [];
    if (!modelo) abasGlobais(cfg.abas).then(function (l) {
      abasLista = l;
      var box = $('#abaChipsBox', el);
      if (box) { box.innerHTML = abaChips(l, $('#tAba', el).value); ligarAbaChips(box, $('#tAba', el)); }
    });
    if (cfg.novo && cfg.aluno) {
      // sugere começar de um treino pronto
      API.listarModelos().then(function (ms) {
        var box = $('#usarModelo', el);
        if (!box || !ms.length) return;
        box.innerHTML = '<div class="card"><label>Começar de um treino pronto (opcional)</label><select id="selModelo"><option value="">Em branco</option>' +
          ms.map(function (m, k) { return '<option value="' + k + '">' + esc((m.categoria ? m.categoria + ' · ' : '') + m.nome) + ' (' + m.exercicios.length + ' ex.)</option>'; }).join('') +
          '</select></div>';
        $('#selModelo', el).onchange = function (e) {
          var m = ms[+e.target.value];
          if (!m) return;
          function aplicar() {
            if (!$('#tNome', el).value.trim()) $('#tNome', el).value = m.nome;
            if (!$('#tDesc', el).value.trim()) $('#tDesc', el).value = m.descricao || '';
            if (MODALIDADES[m.modalidade]) definirModalidade(m.modalidade);
            pintarExercicios(m.exercicios.length ? JSON.parse(JSON.stringify(m.exercicios)) : [{}]);
            alterado = true;
          }
          if (alterado && lerExercicios().some(function (x) { return x.exercicio; })) {
            U.confirmar('Substituir exercícios', 'Substituir os exercícios já preenchidos pelos do treino pronto?', 'Substituir', true).then(function (ok) {
              if (ok) aplicar(); else e.target.value = '';
            });
            return;
          }
          aplicar();
        };
      });
    }
      var bibPorNome = { get: function (n) { return acharExercicio(bib, n); } };
      var gruposBib = bib.map(function (b) { return b.grupo || ''; }).filter(function (g, i, a) { return g && a.indexOf(g) === i; }).sort();

      function linhaEx(e, i) {
        e = e || {};
        var M = MOD(), ex = M.extras;
        var tipo = e.tipo || (/\d\s*(s|seg|segs|segundos|min)\b/i.test(String(e.repeticoes || '')) ? 'tempo' : 'reps');
        var junto = e.junto === true || e.junto === 'true';
        return '<div class="editor-ex" data-ex>' +
          '<div class="linha cab-ex"><span class="ex-num">' + (i + 1) + '</span>' +
            '<div class="ac-wrap"><input data-c="exercicio" autocomplete="off" placeholder="' + esc(M.ph) + '" value="' + esc(e.exercicio) + '" maxlength="200"><div class="ac-lista" hidden></div></div>' +
            '<div class="acoes-ex"><button type="button" class="btn btn-peq btn-fantasma" data-m="-1" title="Subir">' + ic('cima', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-fantasma" data-m="1" title="Descer">' + ic('baixo', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq ' + (e.video_url ? 'btn-primario' : 'btn-fantasma') + '" data-vid title="' + (e.video_url ? 'Vídeo definido' : 'Adicionar vídeo') + '">' + ic('video', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-fantasma" data-dup title="Duplicar">' + ic('copiar', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-perigo" data-del title="Remover">' + ic('lixo', 'p') + '</button></div></div>' +
          '<div class="campos">' + M.campos.map(function (c) {
            return '<div><label>' + c[1] + '</label><input data-c="' + c[0] + '" value="' + esc(e[c[0]]) + '" placeholder="' + esc(c[2]) + '" maxlength="60"></div>';
          }).join('') + '</div>' +
          '<details class="ex-mais"' + (junto || e.metodo || e.video_url || e.observacao || e.grupo ? ' open' : '') + '><summary>Mais opções</summary><div class="campos">' +
            (ex.indexOf('tipo') >= 0 ? '<div><label>Medida</label><select data-c="tipo"><option value="reps"' + (tipo === 'reps' ? ' selected' : '') + '>Repetições</option>' +
              '<option value="tempo"' + (tipo === 'tempo' ? ' selected' : '') + '>Tempo</option></select></div>' : '') +
            (ex.indexOf('junto') >= 0 ? '<div style="align-self:end"><label class="check"><input type="checkbox" data-c="junto"' + (junto ? ' checked' : '') + '> Bi-set com o próximo</label></div>' : '') +
            (ex.indexOf('metodo') >= 0 ? '<div class="inteiro"><label>Método / técnica</label><input data-c="metodo" value="' + esc(e.metodo) + '" placeholder="Drop-set, rest-pause..." maxlength="200"></div>' : '') +
            (M.biblioteca ? '<div class="inteiro"><label>Categoria (grupo muscular)' + U.info('Fica salva na biblioteca junto com o vídeo. Da próxima vez, é só começar a escrever o nome ou a categoria (ex.: peitoral) que o exercício aparece para preencher sozinho.') + '</label><input data-c="grupo" list="gruposBib" value="' + esc(e.grupo !== undefined ? e.grupo : ((bibPorNome.get(e.exercicio) || {}).grupo || '')) + '" placeholder="Peitoral, Perna, Costas..." maxlength="60" autocomplete="off"></div>' : '') +
            '<div class="inteiro"><label>Vídeo (link)</label><input data-c="video_url" type="url" value="' + esc(e.video_url) + '" placeholder="https://youtube.com/..." maxlength="500"></div>' +
            '<div class="inteiro"><label>Observação</label><input data-c="observacao" value="' + esc(e.observacao) + '" placeholder="Dicas de execução, cadência..." maxlength="500"></div>' +
          '</div></details>' +
          '</div>';
      }
      // troca o tipo de treino (musculação, corrida...): o formulário muda de acordo
      function definirModalidade(id) {
        if (!MODALIDADES[id]) return;
        modId = id;
        $$('#modChips [data-mod]', el).forEach(function (b) { b.classList.toggle('ativa', b.dataset.mod === id); });
        var g = $('#btnGrupos', el); if (g) g.hidden = !MOD().biblioteca;
        var r = $('#rotItens', el); if (r) r.textContent = MOD().itens.charAt(0).toUpperCase() + MOD().itens.slice(1);
      }
      function lerExercicios() {
        return $$('[data-ex]', el).map(function (box) {
          var o = {};
          $$('[data-c]', box).forEach(function (inp) {
            o[inp.dataset.c] = inp.type === 'checkbox' ? (inp.checked ? 'true' : '') : inp.value.trim();
          });
          return o;
        });
      }
      function pintarExercicios(lista) {
        $('#exs', el).innerHTML = lista.map(linhaEx).join('');
        $('#qtdEx', el).textContent = lista.length;
      }

      el.innerHTML = '<div class="pagina">' +
        '<a class="voltar" href="' + cfg.voltar + '">' + ic('esquerda', 'p') + esc(cfg.voltarTexto) + '</a>' +
        '<h1>' + cfg.titulo + '</h1><p class="sub mb">' + cfg.sub + '</p>' +
        '<div id="usarModelo"></div>' +
        '<div class="card"><div class="campos resp">' +
          '<div class="inteiro"><label>Tipo de treino</label><div class="cat-chips" id="modChips">' + ORDEM_MOD.map(function (k) {
            return '<button type="button" data-mod="' + k + '" class="' + (k === modId ? 'ativa' : '') + '">' + esc(MODALIDADES[k].curto || MODALIDADES[k].nome) + '</button>';
          }).join('') + '</div></div>' +
          '<div class="inteiro"><label>Nome do treino *</label><input id="tNome" maxlength="120" value="' + esc(treino.nome) + '" placeholder="A - Peito e Tríceps"></div>' +
          '<div class="inteiro"><label>Orientações gerais</label><textarea id="tDesc" maxlength="2000" placeholder="Aquecimento, intervalo, cardio no final...">' + esc(treino.descricao) + '</textarea></div>' +
          (modelo ? '<div class="inteiro"><label>Categoria</label><input id="tCat" list="catLista" maxlength="60" value="' + esc(treino.categoria) + '" placeholder="Iniciante, Divisão ABC, Emagrecimento...">' +
              '<datalist id="catLista">' + (cfg.categorias || []).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div>'
            : '<div class="inteiro"><label class="check"><input type="checkbox" id="tAtivo" ' + (treino.ativo !== false ? 'checked' : '') + '> Visível para o aluno</label></div>' +
              '<div class="inteiro"><label>Aba do treino (opcional)' + U.info('Sem aba, o treino fica na aba principal do aluno (Meu treino), organizado por tipo. Para separar em outra aba, toque numa que já existe ou digite um nome novo (ex.: Treino em casa). Nomes iguais não se repetem.') + '</label>' +
              '<div id="abaChipsBox"></div><input id="tAba" maxlength="40" value="' + esc(treino.aba) + '" placeholder="Deixe vazio para a aba principal"></div>') +
          (modelo ? '<div class="inteiro"><label class="check"><input type="checkbox" id="tPublico" ' + (treino.publico ? 'checked' : '') + '> Mostrar na biblioteca dos alunos</label>' +
            '<p class="sub peq" style="margin:4px 0 0">Os alunos poderão escolher e fazer este treino quando quiserem. ' +
            'Treino seu: só os seus alunos veem. Treino da academia (administrador): todos veem.</p></div>' : '') +
        '</div></div>' +
        '<div class="linha entre mb"><h2 style="margin:0"><span id="rotItens">Exercícios</span> (<span id="qtdEx">0</span>)</h2>' +
          '<div class="btns"><button type="button" class="btn btn-peq" id="btnGrupos"' + (MOD().biblioteca ? '' : ' hidden') + '>' + ic('livro', 'p') + 'Por grupo</button>' +
          '<button type="button" class="btn btn-peq" id="btnTexto">' + ic('editar', 'p') + 'Colar texto</button></div></div>' +
        '<div id="exs"></div>' +
        '<datalist id="gruposBib">' + gruposBib.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' +
        '<button type="button" class="btn btn-bloco" id="btnAddEx">' + ic('mais', 'p') + 'Adicionar item</button>' +
        '<div class="btns mt" style="position:sticky;bottom:calc(var(--nav-h) + 10px);background:var(--bg);padding:10px 0;z-index:5">' +
          '<button class="btn btn-primario btn-grande cresce" id="btnSalvar">' + ic('check', 'p') + (modelo ? 'Salvar treino pronto' : 'Salvar treino') + '</button>' +
          '<a class="btn btn-grande" href="' + cfg.voltar + '">Cancelar</a></div></div>';

      pintarExercicios(treino.exercicios.length ? treino.exercicios : [{}]);
      definirModalidade(modId);
      $('#modChips', el).onclick = function (ev) {
        var b = ev.target.closest('[data-mod]');
        if (!b || b.dataset.mod === modId) return;
        var lista = lerExercicios(), preenchido = lista.some(function (x) { return x.exercicio; });
        function trocar() { alterado = true; definirModalidade(b.dataset.mod); pintarExercicios(lista.length ? lista : [{}]); }
        if (preenchido) {
          U.confirmar('Mudar o tipo de treino', 'Os campos mudam para ' + esc(MODALIDADES[b.dataset.mod].nome) + '. Os nomes dos itens ficam, mas campos que não existem no novo tipo são descartados.', 'Mudar', false)
            .then(function (ok) { if (ok) trocar(); });
        } else trocar();
      };

      var exs = $('#exs', el);
      el.addEventListener('input', function () { alterado = true; });

      // Busca na biblioteca enquanto digita (ou ao tocar no campo, mostra os primeiros).
      function mostrarSugestoes(inp) {
        var box = inp.parentNode.querySelector('.ac-lista');
        if (!MOD().biblioteca) { box.hidden = true; return; }
        var t = semAcento(inp.value.trim());
        var achados = bib.filter(function (b) {
          return !t || semAcento(b.nome).indexOf(t) >= 0 || semAcento(b.grupo).indexOf(t) >= 0;
        });
        // nomes já usados em treinos (que não estão na biblioteca), do mais frequente ao menos
        var cont = {}, nomesBib = bib.map(function (b) { return semAcento(b.nome); });
        (cfg.usados || []).forEach(function (n) {
          var k = semAcento(String(n || '').trim()); if (!k || nomesBib.indexOf(k) >= 0) return;
          (cont[k] = cont[k] || { nome: String(n).trim(), n: 0 }).n++;
        });
        Object.keys(cont).map(function (k) { return cont[k]; })
          .filter(function (c) { return !t || semAcento(c.nome).indexOf(t) >= 0; })
          .sort(function (a, b) { return b.n - a.n; })
          .forEach(function (c) { achados.push({ nome: c.nome, grupo: 'usado antes' }); });
        achados = achados.slice(0, 10);
        if (!achados.length) { box.hidden = true; return; }
        box.innerHTML = achados.map(function (b) {
          return '<button type="button" class="ac-item" data-ac="' + esc(b.nome) + '"><b>' + esc(b.nome) + '</b>' +
            (b.grupo ? ' <span class="sub peq">' + esc(b.grupo) + '</span>' : '') + (b.video_url ? ' <span class="sub peq">' + ic('video', 'p') + '</span>' : '') + '</button>';
        }).join('');
        box.hidden = false;
      }
      function fecharSugestoes(inp) { var box = inp.parentNode.querySelector('.ac-lista'); if (box) box.hidden = true; }
      exs.addEventListener('focusin', function (e) { if (e.target.dataset.c === 'exercicio') mostrarSugestoes(e.target); });
      exs.addEventListener('input', function (e) { if (e.target.dataset.c === 'exercicio') mostrarSugestoes(e.target); });
      exs.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && e.target.dataset.c === 'exercicio') fecharSugestoes(e.target);
      });
      exs.addEventListener('focusout', function (e) {
        if (e.target.dataset.c === 'exercicio') setTimeout(function () { fecharSugestoes(e.target); }, 150);
      });
      // mousedown (e não click) para o campo não perder o foco antes da escolha
      exs.addEventListener('mousedown', function (e) {
        var it = e.target.closest('[data-ac]');
        if (!it) return;
        e.preventDefault();
        var inp = it.closest('.ac-wrap').querySelector('input');
        inp.value = it.dataset.ac;
        fecharSugestoes(inp);
        alterado = true;
        inp.dispatchEvent(new Event('change', { bubbles: true }));   // preenche vídeo e observação
      });

      exs.addEventListener('click', function (e) {
        var bv = e.target.closest('[data-vid]'); if (!bv) return;
        var box = bv.closest('[data-ex]'), campo = $('[data-c=video_url]', box);
        U.escolherVideo($('[data-c=exercicio]', box).value.trim(), campo.value.trim()).then(function (url) {
          if (url === null) return;
          campo.value = url; alterado = true;
          bv.classList.toggle('btn-primario', !!url); bv.classList.toggle('btn-fantasma', !url);
        });
      });
      exs.addEventListener('input', function (e) {
        if (e.target.dataset.c !== 'video_url') return;
        var bv = $('[data-vid]', e.target.closest('[data-ex]'));
        if (bv) { bv.classList.toggle('btn-primario', !!e.target.value.trim()); bv.classList.toggle('btn-fantasma', !e.target.value.trim()); }
      });

      exs.addEventListener('change', function (e) {
        if (e.target.dataset.c !== 'exercicio') return;
        var b = bibPorNome.get(e.target.value);
        var box = e.target.closest('[data-ex]');
        if (b && b.nome !== e.target.value.trim() && MOD().biblioteca) { U.toast('Reconheci “' + esc(b.nome) + '” da biblioteca.', 'ok'); e.target.value = b.nome; }
        if (b && b.grupo) { var gi = $('[data-c=grupo]', box); if (gi && !gi.value) gi.value = b.grupo; }
        if (b && b.video_url) {
          var v = $('[data-c=video_url]', box);
          if (!v.value) v.value = b.video_url;
        }
        if (b && b.instrucoes) {
          var o = $('[data-c=observacao]', box);
          if (!o.value) o.value = b.instrucoes;
        }
      });
      exs.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        var boxes = $$('[data-ex]', el);
        var i = boxes.indexOf(b.closest('[data-ex]'));
        var lista = lerExercicios();
        if (b.dataset.del !== undefined && lista[i].exercicio) {
          U.confirmar('Remover exercício', 'Remover <b>' + esc(lista[i].exercicio) + '</b> deste treino?', 'Remover', true).then(function (ok) {
            if (!ok) return;
            lista.splice(i, 1);
            alterado = true;
            pintarExercicios(lista);
          });
          return;
        }
        if (b.dataset.del !== undefined) {
          lista.splice(i, 1);
        } else if (b.dataset.dup !== undefined) {
          lista.splice(i + 1, 0, JSON.parse(JSON.stringify(lista[i])));
        } else if (b.dataset.m) {
          var j = i + Number(b.dataset.m);
          if (j < 0 || j >= lista.length) return;
          var x = lista[i]; lista[i] = lista[j]; lista[j] = x;
        } else return;
        alterado = true;
        pintarExercicios(lista);
      });
      $('#btnGrupos', el).onclick = function () {
        var grupos = bib.map(function (b) { return b.grupo || ''; }).filter(function (g, i, a) { return a.indexOf(g) === i; }).sort(function (a, b) { return (a || 'zzz').localeCompare(b || 'zzz'); });
        if (!bib.length) return U.toast('A biblioteca de exercícios está vazia. Cadastre exercícios na aba Biblioteca.', 'erro');
        var atual = null, marcados = {}, busca = '';
        function nomeGrupo(g) { return g || 'Sem grupo'; }
        U.modal({
          titulo: 'Exercícios por grupo muscular', largo: true,
          html: '<div class="cat-chips" id="gpChips"></div><div class="busca mt">' + ic('busca') + '<input id="gpBusca" type="search" placeholder="Buscar dentro do grupo"></div><div id="gpLista" class="mt"></div>',
          aoAbrir: function (f) {
            function pintarGp() {
              f.querySelector('#gpChips').innerHTML = [null].concat(grupos).map(function (g) {
                var n = g === null ? bib.length : bib.filter(function (b) { return (b.grupo || '') === g; }).length;
                return '<button type="button" data-g="' + (g === null ? '*' : esc(g)) + '" class="' + (g === atual || (g === null && atual === null) ? 'ativa' : '') + '">' + (g === null ? 'Todos' : esc(nomeGrupo(g))) + ' (' + n + ')</button>';
              }).join('');
              var t = semAcento(busca);
              var lista = bib.filter(function (b) { return (atual === null || (b.grupo || '') === atual) && (!t || semAcento(b.nome).indexOf(t) >= 0); });
              f.querySelector('#gpLista').innerHTML = lista.length ? lista.map(function (b) {
                return '<label class="check-linha"><input type="checkbox" data-n="' + esc(b.nome) + '"' + (marcados[b.nome] ? ' checked' : '') + '><span>' + esc(b.nome) +
                  (atual === null && b.grupo ? ' <span class="sub peq">' + esc(b.grupo) + '</span>' : '') + '</span></label>';
              }).join('') : '<p class="sub">Nenhum exercício aqui.</p>';
            }
            f.addEventListener('click', function (ev) {
              var g = ev.target.closest('[data-g]');
              if (g) { atual = g.dataset.g === '*' ? null : g.dataset.g; pintarGp(); }
            });
            f.addEventListener('change', function (ev) { if (ev.target.dataset.n) marcados[ev.target.dataset.n] = ev.target.checked; });
            f.querySelector('#gpBusca').oninput = function () { busca = this.value; pintarGp(); };
            pintarGp();
          },
          botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Adicionar ao treino', classe: 'btn-primario', acao: function () {
            var nomes = Object.keys(marcados).filter(function (n) { return marcados[n]; });
            if (!nomes.length) { U.toast('Marque pelo menos um exercício.', 'erro'); return false; }
            var lista = lerExercicios().filter(function (x) { return x.exercicio; });
            var ult = lista[lista.length - 1] || {};
            nomes.forEach(function (n) { lista.push({ exercicio: n, series: ult.series || '', repeticoes: ult.repeticoes || '', descanso: ult.descanso || '' }); });
            alterado = true;
            pintarExercicios(lista);
            U.toast(nomes.length + ' exercício(s) adicionado(s).', 'ok');
          } }]
        });
      };
      $('#btnTexto', el).onclick = function () {
        U.modal({
          titulo: 'Colar treino em texto',
          html: '<form><p class="sub peq">Cole o texto padrão. A <b>primeira palavra</b> é o tipo de treino (Musculação, Corrida, Natação...) e define as colunas. Separe por <b>;</b>.</p>' +
            '<textarea name="texto" rows="9" placeholder="' + esc(EXEMPLO_TEXTO) + '" style="font-family:ui-monospace,Menlo,monospace;font-size:.82rem"></textarea>' +
            '<label class="check-linha mt"><input type="checkbox" name="substituir" checked><span>Apagar os exercícios que já estão na tela</span></label>' +
            '<button type="button" class="btn btn-peq btn-fantasma mt" id="btnCopiarIA">' + ic('copiar', 'p') + 'Copiar instruções para a IA</button></form>',
          botoes: [{ texto: 'Cancelar' }, { texto: 'Preencher treino', classe: 'btn-primario', acao: function (f) {
            var v = U.valoresForm(f);
            var r = interpretarTreinoTexto(v.texto || '', modId);
            if (!r.exercicios.length) { U.toast('Não encontrei nenhum exercício no texto.', 'erro'); return false; }
            var atuais = lerExercicios().filter(function (x) { return x.exercicio; });
            var trocouMod = r.modalidade && r.modalidade !== modId;
            if (trocouMod) definirModalidade(r.modalidade);
            var lista = (v.substituir || trocouMod) ? r.exercicios : atuais.concat(r.exercicios);
            if (r.nome && !$('#tNome', el).value.trim()) $('#tNome', el).value = r.nome;
            if (r.descricao && !$('#tDesc', el).value.trim()) $('#tDesc', el).value = r.descricao;
            alterado = true;
            pintarExercicios(lista);
            U.toast((r.modalidade ? 'Tipo: ' + MODALIDADES[r.modalidade].nome + (r.deduzida ? ' (deduzido do texto)' : '') + '. ' : '') + r.exercicios.length + ' item(ns) preenchido(s). Confira e ajuste.' + (r.avisos.length ? ' ' + r.avisos.join(' ') : ''), 'ok', 6000);
          } }]
        });
        setTimeout(function () {
          var b = document.getElementById('btnCopiarIA');
          if (b) b.onclick = function () {
            (navigator.clipboard ? navigator.clipboard.writeText(instrucoesIA()) : Promise.reject()).then(function () { U.toast('Instruções copiadas. Cole na sua IA.', 'ok'); })
              .catch(function () { U.toast('Não consegui copiar automaticamente.', 'erro'); });
          };
        }, 50);
      };
      $('#btnAddEx', el).onclick = function () {
        var lista = lerExercicios();
        var ult = lista[lista.length - 1] || {};
        lista.push({ series: ult.series || '', repeticoes: ult.repeticoes || '', descanso: ult.descanso || '' });
        pintarExercicios(lista);
        var inps = $$('[data-c=exercicio]', el);
        inps[inps.length - 1].focus();
      };
      var jaOfereceuVideo = false;
      // antes de salvar: oferece buscar vídeo (com confirmação) para os exercícios que ficaram sem
      function oferecerVideos() {
        if (jaOfereceuVideo) return Promise.resolve();
        var sem = [];
        $$('[data-ex]', el).forEach(function (box, i) {
          var nome = $('[data-c=exercicio]', box).value.trim();
          if (nome && !$('[data-c=video_url]', box).value.trim()) sem.push({ indice: i, nome: nome });
        });
        if (!sem.length) return Promise.resolve();
        jaOfereceuVideo = true;
        return U.modal({
          titulo: 'Exercícios sem vídeo',
          html: '<p style="margin:0">' + sem.length + (sem.length === 1 ? ' exercício está sem vídeo.' : ' exercícios estão sem vídeo.') + ' Quer que eu procure no YouTube?' +
            U.info('Eu mostro um vídeo sugerido para cada exercício e você diz se confere. Só entra no treino o que você aprovar. O aluno assiste dentro do app.') + '</p>',
          botoes: [{ texto: 'Salvar sem vídeo', valor: 'nao' }, { texto: 'Buscar vídeos', classe: 'btn-primario', valor: 'sim' }]
        }).then(function (r) {
          if (r !== 'sim') return r === null ? Promise.reject(new Error('cancelado')) : null;
          return U.sugerirVideos(sem).then(function (mapa) {
            var boxes = $$('[data-ex]', el);
            Object.keys(mapa).forEach(function (i) {
              var box = boxes[+i]; if (!box) return;
              $('[data-c=video_url]', box).value = mapa[i];
              var bv = $('[data-vid]', box); if (bv) { bv.classList.add('btn-primario'); bv.classList.remove('btn-fantasma'); }
            });
          });
        });
      }
      $('#btnSalvar', el).onclick = function () {
        oferecerVideos().then(salvarAgora, function () { /* cancelou */ });
      };
      // Todo exercício novo do treino entra na biblioteca (com vídeo e categoria); os que já existem só ganham o que faltava.
      function registrarNaBiblioteca(lista, grupos) {
        var n = 0, visto = {};
        return lista.reduce(function (cadeia, x, i) {
          return cadeia.then(function () {
            var nome = String(x.exercicio || '').trim(), k = chaveExercicio(nome);
            if (!k || visto[k]) return;
            visto[k] = true;
            var ja = acharExercicio(bib, nome), grupo = grupos[i] || '';
            if (ja) x.exercicio = ja.nome;   // grafia única, a da biblioteca
            if (!ja) {
              return API.salvarBiblioteca({ nome: nome, grupo: grupo, video_url: x.video_url || '', instrucoes: '' }).then(function () { n++; }, function () { /* sem permissão: segue */ });
            }
            var novoV = x.video_url && x.video_url !== ja.video_url, novoG = !ja.grupo && grupo;   // o vídeo mais recente vale
            if (novoV || novoG) {
              return API.salvarBiblioteca({ id: ja.id, nome: ja.nome, grupo: novoG ? grupo : ja.grupo, video_url: novoV ? x.video_url : ja.video_url, instrucoes: ja.instrucoes || '' }).then(function () {}, function () {});
            }
          });
        }, Promise.resolve()).then(function () { return n; });
      }
      function salvarAgora() {
        var btn = $('#btnSalvar', el);
        var dados = {
          nome: $('#tNome', el).value.trim(), descricao: $('#tDesc', el).value.trim(),
          exercicios: lerExercicios().filter(function (x) { return x.exercicio; }), modalidade: modId
        };
        if (modelo) { dados.categoria = $('#tCat', el).value.trim(); dados.publico = $('#tPublico', el).checked; }
        else { dados.ativo = $('#tAtivo', el).checked; dados.aba = achaAba($('#tAba', el).value.trim(), abasLista); }
        if (!dados.nome) { U.toast('Dê um nome ao treino.', 'erro'); $('#tNome', el).focus(); return; }
        if (!dados.exercicios.length) { U.toast('Adicione pelo menos um exercício.', 'erro'); return; }
        if ((cfg.nomesUsados || []).indexOf(dados.nome.toLowerCase()) >= 0) {
          U.toast(modelo ? 'Já existe um treino pronto com esse nome.' : 'Este aluno já tem um treino com esse nome.', 'erro'); return;
        }
        btn.disabled = true;
        alterado = false;
        var grupos = dados.exercicios.map(function (x) { return x.grupo || ''; });
        dados.exercicios.forEach(function (x) { delete x.grupo; });
        (MOD().biblioteca ? registrarNaBiblioteca(dados.exercicios, grupos) : Promise.resolve(0))
          .then(function (n) {
            if (n) U.toast(n === 1 ? '1 exercício novo foi para a biblioteca.' : n + ' exercícios novos foram para a biblioteca.', 'ok');
            return cfg.salvar(dados);
          })
          .catch(function (e) { btn.disabled = false; alterado = true; U.erro(e); });
      }

      function avisoSaida(e) { if (alterado) { e.preventDefault(); e.returnValue = ''; } }
      window.addEventListener('beforeunload', avisoSaida);
      App.aoSair(function () { window.removeEventListener('beforeunload', avisoSaida); });
      if (cfg.novo) $('#tNome', el).focus();
  }


  /* ---------- Aba: histórico ---------- */
  function abaHistorico(el, aluno) {
    function desenhar() {
      return Promise.all([API.listarSessoes({ alunoId: aluno.id, limite: 500 }), API.listarTreinos(aluno.id)]).then(function (r) {
        var sessoes = r[0], porSessao = {};
        sessoes.forEach(function (x) { porSessao[x.id] = x; });
        var totalEx = {};
        r[1].forEach(function (t) { totalEx[t.id] = t.exercicios.length; });
        var feitas = sessoes.filter(function (s) { return s.status === 'concluido'; });
        var dias = {};
        sessoes.forEach(function (s) { if (s.status !== 'cancelado') dias[U.chaveDia(s.iniciado_em)] = true; });
        var semanaIni = U.inicioDaSemana();
        var naSemana = feitas.filter(function (s) { return new Date(s.iniciado_em) >= semanaIni; }).length;
        var mes = new Date(); mes.setDate(mes.getDate() - 30);
        var noMes = feitas.filter(function (s) { return new Date(s.iniciado_em) >= mes; }).length;
        var mediaMin = feitas.length ? Math.round(feitas.reduce(function (t, s) { return t + U.duracaoMin(s.iniciado_em, s.concluido_em); }, 0) / feitas.length) : 0;

        // mapa das últimas 12 semanas
        var ini = U.inicioDaSemana(); ini.setDate(ini.getDate() - 7 * 11);
        var celulas = '';
        for (var d = new Date(ini); d <= new Date(); d.setDate(d.getDate() + 1)) {
          celulas += '<span class="' + (dias[U.chaveDia(d)] ? 't' : '') + '" title="' + U.dataBR(d) + '"></span>';
        }

        el.innerHTML = '<div class="grade grade-4 mb">' +
          '<div class="stat"><div class="valor">' + naSemana + '</div><div class="rotulo">Nesta semana</div></div>' +
          '<div class="stat"><div class="valor">' + noMes + '</div><div class="rotulo">Últimos 30 dias</div></div>' +
          '<div class="stat"><div class="valor">' + feitas.length + '</div><div class="rotulo">Total concluídos</div></div>' +
          '<div class="stat"><div class="valor">' + (mediaMin ? U.duracaoTxt(mediaMin) : '–') + '</div><div class="rotulo">Duração média</div></div></div>' +
          '<div class="card"><div class="card-titulo"><h3>Frequência — 12 semanas</h3></div><div class="mapa" style="grid-template-columns:repeat(7,1fr);max-width:260px;grid-auto-flow:row">' + celulas + '</div></div>' +
          (sessoes.length ? '<div class="lista">' + sessoes.map(function (s) {
            var min = U.duracaoMin(s.iniciado_em, s.concluido_em);
            return '<button class="item" data-sessao="' + s.id + '"><div class="cresce">' +
              '<div class="linha entre nowrap"><b class="trunc">' + esc(s.treino_nome) + '</b>' + statusSessao(s) + '</div>' +
              '<div class="sub peq">' + U.dataHoraBR(s.iniciado_em) + ' · ' + U.duracaoTxt(min) +
              ' · ' + contarFeitos(s, totalEx[s.treino_id]) + ' exercícios' + (s.esforco ? ' · esforço ' + s.esforco + '/10' : '') + '</div>' +
              (s.comentario ? '<div class="ex-obs">' + esc(s.comentario) + '</div>' : '') +
              cargasDaSessao(s) + '</div>' + ic('editar', 'p chevron') + '</button>';
          }).join('') + '</div>' : '<div class="card">' + U.vazio('historico', 'Nenhum treino registrado ainda.') + '</div>');
        $$('[data-sessao]', el).forEach(function (b) { b.onclick = function () { editarSessao(porSessao[b.dataset.sessao]); }; });
      });
    }
    function editarSessao(s) {
      return U.modal({
        titulo: 'Treino de ' + U.dataBR(s.iniciado_em),
        html: '<form class="campos"><div class="inteiro"><label>' + esc(s.treino_nome) + ' — esforço (1 a 10)</label><input name="esforco" type="number" min="1" max="10" value="' + (s.esforco || '') + '"></div>' +
          (s.comentario ? '<div class="inteiro"><label>Comentário do aluno</label><div class="ex-obs" style="margin:0">' + esc(s.comentario) + '</div></div>' : '') + '</form>',
        botoes: [
          { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
            return U.confirmar('Excluir treino feito', 'Excluir este treino feito? As cargas e os recordes dele também saem.', 'Excluir', true).then(function (ok) {
              if (!ok) return false;
              return API.excluirSessao(s.id);
            });
          } },
          { texto: 'Cancelar', valor: null },
          { texto: 'Salvar', classe: 'btn-primario', acao: function (f) { return API.editarSessao(s.id, U.valoresForm(f)); } }
        ]
      }).then(function (r) { if (r) desenhar(); }).catch(U.erro);
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'sessoes' && ev.novo && ev.novo.aluno_id === aluno.id) desenhar(); });
    return desenhar();
  }
  function cargasDaSessao(s) {
    var p = s.progresso || {};
    var itens = Object.keys(p).filter(function (k) {
      return p[k] && p[k].carga && (p[k].feito || (p[k].series || []).indexOf(true) >= 0);   // carga sugerida de exercício não feito não conta
    }).map(function (k) {
      return '<span class="chip"><b>' + esc(p[k].nome || 'Ex.') + '</b>' + esc(p[k].cargas && p[k].cargas.filter(function (c) { return c; }).length > 1 ? p[k].cargas.filter(function (c) { return c; }).join(' / ') : p[k].carga) + '</span>';
    });
    return itens.length ? '<div class="chips">' + itens.join('') + '</div>' : '';
  }

  /* ---------- Aba: avaliações ---------- */
  var CAMPOS_AV = [['peso', 'Peso (kg)'], ['altura', 'Altura (m)'], ['gordura', '% Gordura'], ['cintura', 'Cintura (cm)'],
    ['quadril', 'Quadril (cm)'], ['peito', 'Peito (cm)'], ['braco', 'Braço (cm)'], ['coxa', 'Coxa (cm)']];
  function imc(a) { return a.peso && a.altura ? (a.peso / (a.altura * a.altura)).toFixed(1) : ''; }

  function tabelaAvaliacoes(lista, editavel) {
    if (!lista.length) return '<div class="card">' + U.vazio('regua', 'Nenhuma avaliação registrada.') + '</div>';
    var cols = CAMPOS_AV.filter(function (c) { return lista.some(function (a) { return a[c[0]] !== null && a[c[0]] !== undefined; }); });
    return '<div class="card tabela-wrap"><table><thead><tr><th>Data</th>' + cols.map(function (c) { return '<th class="num">' + c[1] + '</th>'; }).join('') +
      '<th class="num">IMC</th>' + (editavel ? '<th></th>' : '') + '</tr></thead><tbody>' +
      lista.map(function (a, i) {
        var ant = lista[i + 1];
        return '<tr><td>' + U.dataBR(a.data) + (a.observacoes ? '<div class="sub peq" style="white-space:normal;max-width:200px">' + esc(a.observacoes) + '</div>' : '') + '</td>' +
          cols.map(function (c) {
            var v = a[c[0]], dif = '';
            if (ant && v !== null && ant[c[0]] !== null && ant[c[0]] !== undefined) {
              var d = Math.round((v - ant[c[0]]) * 10) / 10;
              if (d) dif = ' <span class="' + (d < 0 ? 'dif-menos' : 'dif-mais') + '">' + (d > 0 ? '+' : '') + String(d).replace('.', ',') + '</span>';
            }
            return '<td class="num">' + (v === null || v === undefined ? '–' : String(v).replace('.', ',')) + dif + '</td>';
          }).join('') + '<td class="num">' + (imc(a).replace('.', ',') || '–') + '</td>' +
          (editavel ? '<td><button class="btn btn-peq btn-fantasma" data-ed="' + a.id + '">' + ic('editar', 'p') + '</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  window.tabelaAvaliacoes = tabelaAvaliacoes;

  var METRICAS_GRAF = [['peso', 'Peso', ' kg', true], ['gordura', '% de gordura', '%', true], ['cintura', 'Cintura', ' cm', true], ['quadril', 'Quadril', ' cm', true],
    ['peito', 'Peito', ' cm', false], ['braco', 'Braço', ' cm', false], ['coxa', 'Coxa', ' cm', false]];
  function graficosAvaliacoes(lista) {
    var asc = lista.slice().sort(function (a, b) { return a.data.localeCompare(b.data); });
    var cartoes = METRICAS_GRAF.concat([['imc', 'IMC', '', true]]).map(function (m) {
      var pts = asc.map(function (a) {
        var v = m[0] === 'imc' ? (a.peso && a.altura ? a.peso / (a.altura * a.altura) : null) : a[m[0]];
        return v === null || v === undefined || v === '' ? null : { t: new Date(a.data + 'T12:00:00').getTime(), y: Number(v) };
      }).filter(Boolean);
      if (!pts.length) return '';
      var fmt = function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
      var ult = pts[pts.length - 1];
      return '<div class="card graf-card"><div class="card-titulo"><h3>' + m[1] + '</h3><div style="text-align:right"><b style="font-size:1.25rem">' + fmt(ult.y) + m[2] + '</b>' +
        (pts.length > 1 ? '<div>' + U.variacao(pts, { menorMelhor: m[3], fmt: fmt }) + '</div>' : '') + '</div></div>' +
        (pts.length > 1 ? U.grafico(pts, { fmt: fmt, rotulo: 'Evolução de ' + m[1], ano: true }) : '<p class="sub peq">Registre mais uma avaliação para ver a linha de evolução.</p>') + '</div>';
    }).join('');
    return cartoes ? '<h2>Gráficos de evolução' + U.info('Cada ponto é uma avaliação. Verde = mudança na direção esperada (peso, gordura e medidas de cintura/quadril caindo; peito, braço e coxa subindo). Depende do objetivo do aluno, então use como guia.') + '</h2><div class="grade grade-2-d mb">' + cartoes + '</div>' : '';
  }
  window.graficosAvaliacoes = graficosAvaliacoes;

  function abaAvaliacoes(el, aluno) {
    return API.listarAvaliacoes(aluno.id).then(function (lista) {
      el.innerHTML = '<h2 class="mt0">Testes físicos</h2><div id="testesBox"></div>' +
        graficosAvaliacoes(lista) + '<h2>Medidas do corpo</h2><div class="btns mb"><button class="btn btn-primario" id="btnNovaAv">' + ic('mais', 'p') + 'Nova avaliação</button></div>' + tabelaAvaliacoes(lista, true);
      window.Comunidade.montarTestes(el.querySelector('#testesBox'), aluno.id);
      var porId = {};
      lista.forEach(function (a) { porId[a.id] = a; });
      function editar(a) {
        a = a || { data: new Date().toISOString().slice(0, 10), altura: lista[0] ? lista[0].altura : '' };
        return U.modal({
          titulo: a.id ? 'Editar avaliação' : 'Nova avaliação',
          html: '<form class="campos"><div class="inteiro"><label>Data</label><input type="date" name="data" value="' + esc(a.data) + '"></div>' +
            CAMPOS_AV.map(function (c) {
              return '<div><label>' + c[1] + '</label><input name="' + c[0] + '" inputmode="decimal" value="' + (a[c[0]] === null || a[c[0]] === undefined ? '' : String(a[c[0]]).replace('.', ',')) + '"></div>';
            }).join('') + '<div class="inteiro"><label>Observações</label><textarea name="observacoes">' + esc(a.observacoes) + '</textarea></div></form>',
          botoes: [
            a.id ? { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
              return U.confirmar('Excluir avaliação', 'Excluir esta avaliação? Não dá para desfazer.', 'Excluir', true).then(function (ok) {
                if (!ok) return false;
                return API.excluirAvaliacao(a.id);
              });
            } } : null,
            { texto: 'Cancelar', valor: null },
            { texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
              var v = U.valoresForm(f); v.id = a.id; v.aluno_id = aluno.id;
              return API.salvarAvaliacao(v);
            } }
          ].filter(Boolean)
        }).then(function (r) { if (r) abaAvaliacoes(el, aluno); });
      }
      $('#btnNovaAv', el).onclick = function () { editar(); };
      $$('[data-ed]', el).forEach(function (b) { b.onclick = function () { editar(porId[b.dataset.ed]); }; });
    });
  }

  /* ---------- Aba: mensagens ---------- */
  function abaMensagens(el, aluno) {
    return U.montarChat(el, aluno.id, aluno.nome.split(' ')[0]);
  }

  /* ---------- Aba: dados e acesso ---------- */
  function abaDados(el, aluno) {
    return carregarEquipe().then(function (profs) { montarAbaDados(el, aluno, profs); });
  }
  // Editar / excluir aluno: usados na lista, no topo da página do aluno e na aba "Dados e acesso".
  function salvarDadosAluno(aluno, v, profs) {
    if (!v.nome) return Promise.reject(new Error('Informe o nome.'));
    if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) return Promise.reject(new Error('Usuário inválido (3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado).'));
    if (v.usuario === aluno.usuario) delete v.usuario;
    var transferir = v.professor_id && v.professor_id !== aluno.professor_id;
    var perguntar = transferir
      ? U.confirmar('Transferir aluno', 'Transferir <b>' + esc(aluno.nome) + '</b> para <b>' + esc(nomeDe(profs, v.professor_id)) + '</b>? O novo professor passa a ver treinos, histórico e mensagens.', 'Transferir', false)
      : Promise.resolve(true);
    return perguntar.then(function (ok) {
      if (!ok) return false;
      return API.atualizarAluno(aluno.id, v).then(function () { U.toast('Dados salvos.', 'ok'); return true; });
    });
  }
  function editarAluno(aluno) {
    return carregarEquipe().then(function (profs) {
      return U.modal({
        titulo: 'Editar ' + aluno.nome, html: formAluno(aluno, profs),
        aoAbrir: function (m) { ligarFormAluno($('form', m), false); },
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Salvar', classe: 'btn-primario', acao: function (m) { return salvarDadosAluno(aluno, U.valoresForm($('form', m)), profs); }
        }]
      });
    });
  }
  function excluirAluno(aluno) {
    return U.modal({
      titulo: 'Excluir ' + aluno.nome,
      html: '<p class="sub">Apaga o login, os treinos, o histórico, as avaliações e as mensagens. <b>Não dá para desfazer.</b> Se for só uma pausa, prefira desativar o acesso.</p>' +
        '<form><label>Para confirmar, digite o usuário <b>' + esc(aluno.usuario) + '</b></label><input name="c" autocapitalize="none" autocomplete="off"></form>',
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Excluir', classe: 'btn-perigo', acao: function (m) {
          if (U.valoresForm(m).c.toLowerCase() !== aluno.usuario) throw new Error('O usuário digitado não confere.');
          return API.excluirAluno(aluno.id);
        }
      }]
    }).then(function (ok) { if (ok) U.toast('Aluno excluído.', 'ok'); return !!ok; });
  }
  function alternarAtivo(aluno) {
    return API.atualizarAluno(aluno.id, { ativo: !aluno.ativo }).then(function () {
      U.toast(aluno.ativo ? 'Acesso desativado.' : 'Acesso reativado.', 'ok'); return true;
    });
  }
  // Menu de ações de um aluno (botão da lista)
  function acoesAluno(aluno) {
    var escolha = null;
    return U.modal({
      titulo: aluno.nome,
      html: '<div class="lista">' + [
        ['editar', 'editar', 'Editar dados'], ['acesso', 'chave', 'Enviar acesso'],
        ['ativo', 'usuario', aluno.ativo ? 'Desativar acesso' : 'Reativar acesso'], ['excluir', 'lixo', 'Excluir aluno']
      ].map(function (x) {
        return '<button type="button" class="item" data-acao-aluno="' + x[0] + '"' + (x[0] === 'excluir' ? ' style="color:var(--erro)"' : '') + '>' + ic(x[1]) + '<div class="cresce titulo">' + x[2] + '</div></button>';
      }).join('') + '</div>',
      aoAbrir: function (m) {
        $$('[data-acao-aluno]', m).forEach(function (b) { b.onclick = function () { escolha = b.dataset.acaoAluno; $('[data-fechar]', m).click(); }; });
      }
    }).then(function () {
      if (escolha === 'editar') return editarAluno(aluno);
      if (escolha === 'acesso') return mostrarAcesso(aluno).then(function () { return false; });
      if (escolha === 'ativo') return alternarAtivo(aluno);
      if (escolha === 'excluir') return excluirAluno(aluno);
      return false;
    });
  }

  function montarAbaDados(el, aluno, profs) {
    el.innerHTML = '<div class="card">' + formAluno(aluno, profs) +
      '<div class="btns mt"><button class="btn btn-primario" id="btnSalvarAluno">' + ic('check', 'p') + 'Salvar dados</button></div><div id="msgAluno"></div></div>' +
      '<div class="card"><h3>Acesso</h3><p class="sub">Usuário de login: <b>' + esc(aluno.usuario) + '</b>. A senha não fica visível; se o aluno esquecer, defina uma nova.</p>' +
        '<div class="btns"><button class="btn" id="btnSenha">' + ic('chave', 'p') + 'Redefinir senha</button>' +
        '<button class="btn" id="btnAtivo">' + (aluno.ativo ? 'Desativar acesso' : 'Reativar acesso') + '</button></div></div>' +
      '<div class="card" style="border-color:rgba(248,113,113,.35)"><h3>Excluir aluno</h3><p class="sub">Apaga o login, os treinos, o histórico, as avaliações e as mensagens. Não dá para desfazer. Se for só uma pausa, prefira desativar.</p>' +
        '<button class="btn btn-perigo" id="btnExcluir">' + ic('lixo', 'p') + 'Excluir definitivamente</button></div>';
    var f = $('form', el);
    ligarFormAluno(f, false);
    $('#btnSalvarAluno', el).onclick = function () {
      salvarDadosAluno(aluno, U.valoresForm(f), profs).then(function (ok) { if (ok) App.navegar(); }).catch(U.erro);
    };
    $('#btnSenha', el).onclick = function () {
      U.modal({
        titulo: 'Redefinir senha de ' + aluno.nome,
        html: '<form><label>Nova senha</label><div class="linha nowrap"><input name="senha" minlength="6" value="' + gerarSenha() + '"><button type="button" class="btn btn-peq" data-gerar>↻</button></div></form>',
        aoAbrir: function (m) { $('[data-gerar]', m).onclick = function () { $('[name=senha]', m).value = gerarSenha(); }; },
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Salvar nova senha', classe: 'btn-primario', acao: function (m) {
            var s = U.valoresForm(m).senha;
            if (s.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
            return API.redefinirSenha(aluno.id, s).then(function () { return s; });
          }
        }]
      }).then(function (s) { if (s) mostrarAcesso(aluno, s); });
    };
    $('#btnAtivo', el).onclick = function () { alternarAtivo(aluno).then(App.navegar).catch(U.erro); };
    $('#btnExcluir', el).onclick = function () { excluirAluno(aluno).then(function (ok) { if (ok) App.ir('/alunos'); }); };
    return Promise.resolve();
  }

  /* ================================================================
   * Mensagens (lista de conversas)
   * ================================================================ */
  App.rota('/mensagens', function (el) {
    function desenhar() {
      return Promise.all([API.listarAlunos(), API.resumoConversas()]).then(function (r) {
        var eu = API.perfil().id;
        var ultima = {}, nl = {};
        r[1].forEach(function (m) {
          if (!ultima[m.aluno_id]) ultima[m.aluno_id] = m;
          if (!m.lida_em && m.remetente_id !== eu) nl[m.aluno_id] = (nl[m.aluno_id] || 0) + 1;
        });
        var alunos = r[0].filter(function (a) { return a.ativo || ultima[a.id]; }).sort(function (a, b) {
          var ma = ultima[a.id], mb = ultima[b.id];
          if (ma && mb) return mb.criado_em.localeCompare(ma.criado_em);
          if (ma || mb) return ma ? -1 : 1;
          return a.nome.localeCompare(b.nome);
        });
        el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Mensagens</h1></div>' +
          '<button class="btn" id="btnTodos">' + ic('chat', 'p') + 'Mensagem para todos</button></div>' +
          (alunos.length ? '<div class="lista">' + alunos.map(function (a) {
            var m = ultima[a.id];
            return '<a class="item" href="#/mensagens/' + a.id + '">' + U.avatar(a.nome) +
              '<div class="cresce"><div class="linha entre nowrap"><b class="trunc">' + esc(a.nome) + '</b>' +
              (m ? '<span class="sub peq">' + U.relativo(m.criado_em) + '</span>' : '') + '</div>' +
              '<div class="sub peq trunc">' + (m ? (m.remetente_id === eu ? 'Você: ' : '') + esc(m.texto) : 'Nenhuma mensagem') + '</div></div>' +
              (nl[a.id] ? '<span class="contador contador-inline">' + nl[a.id] + '</span>' : '') + '</a>';
          }).join('') + '</div>' : U.vazio('chat', 'Cadastre alunos para conversar.'));
        $('#btnTodos', el).onclick = function () {
          var ativos = r[0].filter(function (a) { return a.ativo; });
          U.modal({
            titulo: ehAdmin() ? 'Mensagem para todos os alunos ativos' : 'Mensagem para todos os seus alunos',
            html: '<p class="sub">Vai para a conversa de cada um dos ' + ativos.length + ' aluno(s) ativos.</p><form><textarea name="t" maxlength="4000" placeholder="Ex.: Academia fechada no feriado..."></textarea></form>',
            botoes: [{ texto: 'Cancelar', valor: null }, {
              texto: 'Enviar', classe: 'btn-primario', acao: function (f) {
                var t = U.valoresForm(f).t;
                if (!t) throw new Error('Escreva a mensagem.');
                return Promise.all(ativos.map(function (a) { return API.enviarMensagem(a.id, t); }));
              }
            }]
          }).then(function (ok) { if (ok) { U.toast('Mensagem enviada.', 'ok'); desenhar(); } });
        };
      });
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'mensagens') desenhar(); });
    return desenhar();
  }, A);

  App.rota('/mensagens/:id', function (el, params) {
    return API.obterPerfil(params.id).then(function (a) {
      if (!a) throw new Error('Aluno não encontrado.');
      el.innerHTML = '<div class="pagina"><a class="voltar" href="#/mensagens">' + ic('esquerda', 'p') + 'Conversas</a>' +
        '<div class="linha nowrap mb">' + U.avatar(a.nome) + '<div class="cresce"><h2 style="margin:0">' + esc(a.nome) + '</h2>' +
        '<a class="sub peq" href="#/aluno/' + a.id + '">Ver treinos e histórico</a></div></div><div id="chatBox"></div></div>';
      return U.montarChat($('#chatBox', el), a.id, a.nome.split(' ')[0]);
    });
  }, A);

  /* ================================================================
   * Biblioteca de exercícios
   * ================================================================ */
  function abasBiblioteca(atual) {
    return '<div class="abas mb">' + [['/modelos', 'Treinos prontos'], ['/biblioteca', 'Exercícios']].map(function (a) {
      return '<a class="aba ' + (a[0] === atual ? 'ativa' : '') + '" href="#' + a[0] + '">' + a[1] + '</a>';
    }).join('') + '</div>';
  }

  App.rota('/biblioteca', function (el) {
    var busca = '';
    function desenhar() {
      return API.listarBiblioteca().then(function (lista) {
        var grupos = {};
        lista.forEach(function (b) { (grupos[b.grupo || 'Outros'] = grupos[b.grupo || 'Outros'] || []).push(b); });
        el.innerHTML = '<div class="pagina">' + abasBiblioteca('/biblioteca') + '<div class="cabecalho-pagina"><div><h1>Biblioteca de exercícios' + U.info('Cadastre uma vez (com vídeo e dicas) e use em qualquer treino.') + '</h1></div>' +
          '<button class="btn btn-primario" id="btnNovoBib">' + ic('mais', 'p') + 'Novo exercício</button></div>' +
          '<div class="busca mb">' + ic('busca') + '<input id="buscaBib" type="search" placeholder="Buscar exercício" value="' + esc(busca) + '"></div>' +
          '<div id="gruposBib"></div></div>';
        var porId = {};
        lista.forEach(function (b) { porId[b.id] = b; });
        function pintar() {
          var t = busca.toLowerCase();
          var html = Object.keys(grupos).sort().map(function (g) {
            var itens = grupos[g].filter(function (b) { return !t || b.nome.toLowerCase().indexOf(t) >= 0 || g.toLowerCase().indexOf(t) >= 0; });
            if (!itens.length) return '';
            return '<h3 class="mt">' + esc(g) + ' <span class="sub peq">(' + itens.length + ')</span></h3><div class="lista">' + itens.map(function (b) {
              var meu = ehAdmin() || b.dono_id === API.perfil().id;
              return '<button class="item" data-id="' + b.id + '"><div class="cresce"><div class="titulo trunc">' + esc(b.nome) +
                (meu ? '' : ' <span class="badge">Academia</span>') + '</div>' +
                (b.instrucoes ? '<div class="sub peq trunc">' + esc(b.instrucoes) + '</div>' : '') + '</div>' +
                (b.video_url ? ic('video', 'p') : '') + ic('editar', 'p chevron') + '</button>';
            }).join('') + '</div>';
          }).join('');
          $('#gruposBib', el).innerHTML = html || U.vazio('livro', 'Nenhum exercício encontrado.');
          $$('[data-id]', el).forEach(function (b) { b.onclick = function () { editar(porId[b.dataset.id]); }; });
        }
        $('#buscaBib', el).oninput = function (e) { busca = e.target.value; pintar(); };
        $('#btnNovoBib', el).onclick = function () { editar(); };
        pintar();
        function editar(b) {
          b = b || {};
          if (b.id && !ehAdmin() && b.dono_id !== API.perfil().id) {
            return U.modal({ titulo: b.nome, html: '<p class="sub">' + esc(b.grupo) + '</p>' +
              (b.instrucoes ? '<p>' + esc(b.instrucoes) + '</p>' : '') +
              (U.urlSegura(b.video_url) ? '<button type="button" class="btn" data-video="' + esc(b.video_url) + '" data-titulo="' + esc(b.nome) + '">' + ic('video', 'p') + 'Ver vídeo</button>' : '') +
              '<p class="sub peq mt">Exercício da academia: você pode usar nos treinos, mas só o administrador altera.</p>' });
          }
          var gruposLista = Object.keys(grupos).concat(['Peito', 'Costas', 'Pernas', 'Glúteos', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Cardio', 'Alongamento'])
            .filter(function (g, i, a) { return g !== 'Outros' && a.indexOf(g) === i; });
          U.modal({
            titulo: b.id ? 'Editar exercício' : 'Novo exercício',
            html: '<form><label>Nome *</label><input name="nome" maxlength="200" value="' + esc(b.nome) + '">' +
              '<label>Grupo muscular</label><input name="grupo" list="gruposLista" maxlength="60" value="' + esc(b.grupo) + '">' +
              '<datalist id="gruposLista">' + gruposLista.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' +
              '<label>Vídeo (link do YouTube, Instagram, Drive...)</label><div class="linha nowrap"><input name="video_url" type="url" maxlength="500" value="' + esc(b.video_url) + '">' +
              '<button type="button" class="btn" id="bibVid" title="Ver ou buscar vídeo">' + ic('video', 'p') + '</button></div>' +
              '<label>Dicas de execução</label><textarea name="instrucoes" maxlength="1000">' + esc(b.instrucoes) + '</textarea></form>',
            aoAbrir: function (m) {
              var bv = m.querySelector('#bibVid'); if (!bv) return;
              bv.onclick = function () {
                var campo = m.querySelector('[name=video_url]'), nome = m.querySelector('[name=nome]').value.trim();
                U.escolherVideo(nome || 'exercício', campo.value.trim()).then(function (u) { if (u !== null) campo.value = u; });
              };
            },
            botoes: [
              b.id ? { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
                return U.confirmar('Excluir exercício', 'Excluir <b>' + esc(b.nome) + '</b> da biblioteca? Os treinos já montados não mudam.', 'Excluir', true).then(function (ok) {
                  if (!ok) return false;
                  return API.excluirBiblioteca(b.id);
                });
              } } : null,
              { texto: 'Cancelar', valor: null },
              { texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
                var v = U.valoresForm(f); v.id = b.id;
                if (!v.nome) throw new Error('Informe o nome.');
                if (v.video_url && !U.urlSegura(v.video_url)) throw new Error('O link do vídeo precisa começar com http:// ou https://');
                return API.salvarBiblioteca(v);
              } }
            ].filter(Boolean)
          }).then(function (r) { if (r) desenhar(); });
        }
      });
    }
    return desenhar();
  }, A);

  /* ================================================================
   * Treinos prontos (modelos)
   * ================================================================ */
  function podeEditarModelo(m) { return ehAdmin() || m.dono_id === API.perfil().id; }

  // Escolher aluno(s) e copiar o(s) treino(s) pronto(s) para eles.
  function aplicarEmAlunos(modelos) {
    return API.listarAlunos().then(function (alunos) {
      alunos = alunos.filter(function (a) { return a.ativo; });
      if (!alunos.length) throw new Error('Cadastre um aluno primeiro.');
      return U.modal({
        titulo: 'Aplicar em alunos',
        html: '<p class="sub">Copiar <b>' + esc(modelos.map(function (m) { return m.nome; }).join(', ')) + '</b> para:</p>' +
          '<div class="busca mb">' + ic('busca') + '<input id="buscaAplicar" type="search" placeholder="Filtrar alunos"></div>' +
          '<form id="listaAplicar" style="max-height:45vh;overflow:auto">' + alunos.map(function (a) {
            return '<label class="check" data-nome="' + esc(semAcento(a.nome + ' ' + a.usuario)) + '"><input type="checkbox" value="' + a.id + '"> ' + esc(a.nome) + '</label>';
          }).join('') + '</form>' +
          '<p class="sub peq mt">Cada aluno recebe uma cópia: depois dá para ajustar carga e exercícios só dele, sem mexer no treino pronto.</p>',
        aoAbrir: function (m) {
          $('#buscaAplicar', m).oninput = function (e) {
            var t = semAcento(e.target.value);
            $$('[data-nome]', m).forEach(function (l) { l.style.display = l.dataset.nome.indexOf(t) >= 0 ? '' : 'none'; });
          };
        },
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Aplicar', classe: 'btn-primario', acao: function (m) {
            var ids = $$('#listaAplicar input', m).filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
            if (!ids.length) throw new Error('Marque pelo menos um aluno.');
            return ids.reduce(function (p, id) { return p.then(function () { return gravarCopias(modelos, id); }); }, Promise.resolve())
              .then(function () { U.toast('Treino aplicado em ' + ids.length + ' aluno(s).', 'ok'); return ids.length; });
          }
        }]
      });
    });
  }

  // Na aba de treinos do aluno: escolher treinos prontos para ele.
  function usarModelos(aluno) {
    return API.listarModelos().then(function (ms) {
      if (!ms.length) throw new Error('Ainda não há treinos prontos. Crie em Biblioteca › Treinos prontos.');
      return U.modal({
        titulo: 'Usar treino pronto',
        html: '<p class="sub">Marque os treinos que vão para <b>' + esc(aluno.nome) + '</b>. Depois você ajusta o que quiser só para ele.</p>' +
          '<form style="max-height:50vh;overflow:auto">' + ms.map(function (m, k) {
            return '<label class="check"><input type="checkbox" data-k="' + k + '"> ' + esc(m.nome) +
              ' <span class="sub peq">(' + (m.categoria ? esc(m.categoria) + ' · ' : '') + m.exercicios.length + ' ex.)</span></label>';
          }).join('') + '</form>',
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Adicionar', classe: 'btn-primario', acao: function (f) {
            var sel = $$('[data-k]', f).filter(function (c) { return c.checked; }).map(function (c) { return ms[+c.dataset.k]; });
            if (!sel.length) throw new Error('Marque pelo menos um treino.');
            return gravarCopias(sel, aluno.id).then(function (n) { U.toast(n + ' treino(s) adicionado(s).', 'ok'); return n; });
          }
        }]
      });
    });
  }

  // Na aba de treinos do aluno: guardar um treino como pronto.
  function salvarComoModelo(t) {
    return API.listarModelos().then(function (ms) {
      var cats = ms.map(function (m) { return m.categoria; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; });
      return U.modal({
        titulo: 'Salvar como treino pronto',
        html: '<form><label>Nome</label><input name="nome" maxlength="120" value="' + esc(t.nome) + '">' +
          '<label>Categoria</label><input name="categoria" list="catLista2" maxlength="60" placeholder="Iniciante, Divisão ABC...">' +
          '<datalist id="catLista2">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></form>' +
          '<p class="sub peq">Os ' + t.exercicios.length + ' exercícios são copiados. As cargas também; se quiser, apague depois no treino pronto.</p>',
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
            var v = U.valoresForm(f);
            if (!v.nome) throw new Error('Informe o nome.');
            if (ms.some(function (m) { return m.nome.toLowerCase() === v.nome.toLowerCase(); })) throw new Error('Já existe um treino pronto com esse nome.');
            return API.salvarModelo({ nome: v.nome, categoria: v.categoria, descricao: t.descricao, exercicios: t.exercicios, modalidade: t.modalidade })
              .then(function () { U.toast('Salvo em Treinos prontos.', 'ok'); });
          }
        }]
      });
    });
  }

  App.rota('/modelos', function (el) {
    var filtro = { texto: '', cat: '', dono: 'todos' };
    return Promise.all([API.listarModelos(), carregarEquipe()]).then(function (r) {
      var ms = r[0], equipe = r[1] || [], eu = API.perfil().id;
      function ehPerfilAdm(id) { return equipe.some(function (p) { return p.id === id && p.papel === 'admin'; }); }
      var cats = ms.map(function (m) { return m.categoria || 'Sem categoria'; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).sort();
      el.innerHTML = '<div class="pagina">' + abasBiblioteca('/modelos') +
        '<div class="cabecalho-pagina"><div><h1>Treinos prontos' + U.info('Monte uma vez e aplique em vários alunos. Cada aluno recebe uma cópia que você pode personalizar.') + '</h1></div>' +
        '<a class="btn btn-primario" href="#/modelos/novo">' + ic('mais', 'p') + 'Novo treino pronto</a></div>' +
        '<div class="busca mb">' + ic('busca') + '<input id="buscaMod" type="search" placeholder="Buscar por nome ou exercício"></div>' +
        '<div class="btns mb"><select id="catMod" style="width:auto"><option value="">Todas as categorias</option>' +
          cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select>' +
          (ehAdmin() ? '' : '<select id="donoMod" style="width:auto"><option value="todos">Meus e da academia</option><option value="meus">Só os meus</option><option value="academia">Só da academia</option></select>') +
        '</div><div id="listaMod"></div></div>';
      function pintar() {
        var t = semAcento(filtro.texto);
        var lista = ms.filter(function (m) {
          if (filtro.cat && (m.categoria || 'Sem categoria') !== filtro.cat) return false;
          if (filtro.dono === 'meus' && m.dono_id !== eu) return false;
          if (filtro.dono === 'academia' && m.dono_id === eu) return false;
          return !t || semAcento(m.nome + ' ' + m.categoria + ' ' + m.exercicios.map(function (e) { return e.exercicio; }).join(' ')).indexOf(t) >= 0;
        });
        var grupos = {};
        lista.forEach(function (m) { (grupos[m.categoria || 'Sem categoria'] = grupos[m.categoria || 'Sem categoria'] || []).push(m); });
        $('#listaMod', el).innerHTML = Object.keys(grupos).sort().map(function (g) {
          return '<h3 class="mt">' + esc(g) + ' <span class="sub peq">(' + grupos[g].length + ')</span></h3>' + grupos[g].map(function (m) {
            var meu = podeEditarModelo(m);
            return '<div class="linha-mod" data-ver="' + m.id + '"><div class="cresce"><div class="trunc"><b>' + esc(m.nome) + '</b>' +
              (m.dono_id === eu ? '' : '<span class="badge">' + (m.dono_id && nomeDe(equipe, m.dono_id) && !ehPerfilAdm(m.dono_id) ? 'De ' + esc(nomeDe(equipe, m.dono_id)) : 'Academia') + '</span>') +
              (m.publico ? '<span class="badge badge-ok">Alunos</span>' : '') + '</div>' +
              '<div class="sub peq">' + esc((MODALIDADES[m.modalidade] || MODALIDADES.musculacao).curto || (MODALIDADES[m.modalidade] || MODALIDADES.musculacao).nome) + ' · ' + m.exercicios.length + ' item(ns)</div></div>' +
              '<button class="btn btn-peq btn-fantasma" data-mais="' + m.id + '" aria-label="Ações">' + ic('baixo', 'p') + '</button></div>';
          }).join('');
        }).join('') || U.vazio('haltere', ms.length ? 'Nenhum treino pronto com esses filtros.' : 'Nenhum treino pronto ainda. Crie o primeiro!');
      }
      var porId = {};
      ms.forEach(function (m) { porId[m.id] = m; });
      $('#buscaMod', el).oninput = function (e) { filtro.texto = e.target.value; pintar(); };
      $('#catMod', el).onchange = function (e) { filtro.cat = e.target.value; pintar(); };
      if ($('#donoMod', el)) $('#donoMod', el).onchange = function (e) { filtro.dono = e.target.value; pintar(); };
      function acaoModelo(ac, m) {
        if (ac === 'aplicar') return aplicarEmAlunos([m]).catch(U.erro);
        if (ac === 'abrir') return App.ir('/modelos/' + m.id);
        if (ac === 'dup') {
          var c = JSON.parse(JSON.stringify(m)); delete c.id; c.publico = false;
          var nomes = ms.map(function (x) { return x.nome.toLowerCase(); });
          while (nomes.indexOf(c.nome.toLowerCase()) >= 0) c.nome += ' (cópia)';
          return API.salvarModelo(c).then(function (id) { U.toast('Duplicado. Agora é seu: ajuste à vontade.', 'ok'); App.ir('/modelos/' + id); }).catch(U.erro);
        }
        if (ac === 'pub') {
          var mp = JSON.parse(JSON.stringify(m)); mp.publico = !mp.publico;
          return API.salvarModelo(mp).then(function () {
            U.toast(mp.publico ? 'Publicado: seus alunos já podem escolher este treino.' : 'Removido da biblioteca dos alunos.', 'ok'); App.navegar();
          }).catch(U.erro);
        }
        if (ac === 'del') {
          return U.confirmar('Excluir treino pronto', 'Excluir <b>' + esc(m.nome) + '</b>? Os alunos que já receberam continuam com o treino deles.', 'Excluir', true)
            .then(function (ok) { if (ok) return API.excluirModelo(m.id).then(function () { App.navegar(); }); }).catch(U.erro);
        }
      }
      function menuModelo(m) {
        var meu = podeEditarModelo(m);
        var itens = [{ texto: 'Aplicar em alunos', icone: 'alunos', valor: 'aplicar' }, { texto: meu ? 'Editar' : 'Ver', icone: meu ? 'editar' : 'livro', valor: 'abrir' },
          { texto: 'Duplicar', icone: 'copiar', valor: 'dup' }];
        if (meu) itens.push({ texto: m.publico ? 'Ocultar dos alunos' : 'Publicar para os alunos', valor: 'pub' });
        if (meu) itens.push({ texto: 'Excluir', icone: 'lixo', perigo: true, valor: 'del' });
        return U.menu(m.nome, itens).then(function (ac) { if (ac) acaoModelo(ac, m); });
      }
      function detalhesModelo(m) {
        var meu = podeEditarModelo(m);
        U.modal({
          titulo: m.nome, largo: true,
          html: '<div class="sub peq mb">' + esc(m.categoria || 'Sem categoria') + (m.publico ? ' · na biblioteca dos alunos' : '') + '</div>' +
            (m.descricao ? '<p>' + esc(m.descricao) + '</p>' : '') +
            '<ol style="padding-left:22px;margin:0">' + m.exercicios.map(function (e) {
              var det = resumoEx(e, m.modalidade);
              return '<li>' + esc(e.exercicio) + (det ? ' <span class="sub">' + esc(det) + '</span>' : '') + '</li>';
            }).join('') + '</ol>',
          botoes: [{ texto: 'Fechar', valor: null }, { texto: 'Mais', valor: 'mais' }, { texto: ic('alunos', 'p') + 'Aplicar em alunos', classe: 'btn-primario', valor: 'aplicar' }]
        }).then(function (r) {
          if (r === 'aplicar') acaoModelo('aplicar', m);
          else if (r === 'mais') menuModelo(m);
        });
      }
      $('#listaMod', el).onclick = function (e) {
        var b = e.target.closest('[data-mais]');
        if (b) return menuModelo(porId[b.dataset.mais]);
        var l = e.target.closest('[data-ver]');
        if (l) detalhesModelo(porId[l.dataset.ver]);
      };
      pintar();
    });
  }, A);

  App.rota('/modelos/:mid', function (el, params) {
    var novo = params.mid === 'novo';
    return Promise.all([API.listarModelos(), API.listarBiblioteca(), API.nomesExerciciosUsados().catch(function () { return []; })]).then(function (r) {
      var ms = r[0];
      var m = novo ? { nome: '', categoria: '', descricao: '', exercicios: [{}] } : ms.filter(function (x) { return x.id === params.mid; })[0];
      if (!m) throw new Error('Treino pronto não encontrado.');
      if (!novo && !podeEditarModelo(m)) {
        el.innerHTML = '<div class="pagina"><a class="voltar" href="#/modelos">' + ic('esquerda', 'p') + 'Treinos prontos</a>' +
          '<h1>' + esc(m.nome) + '</h1><p class="sub">' + esc(m.categoria) + ' · treino da academia (só o administrador altera). Use "Duplicar" para ter uma versão sua.</p>' +
          (m.descricao ? '<p>' + esc(m.descricao) + '</p>' : '') +
          '<div class="card"><ol style="padding-left:22px;margin:0">' + m.exercicios.map(function (e) {
            return '<li>' + esc(e.exercicio) + ' <span class="sub">' + esc(resumoEx(e, m.modalidade)) + '</span></li>';
          }).join('') + '</ol></div>' +
          '<button class="btn btn-primario mt" id="btnAplicar">' + ic('alunos', 'p') + 'Aplicar em alunos</button></div>';
        $('#btnAplicar', el).onclick = function () { aplicarEmAlunos([m]).catch(U.erro); };
        return;
      }
      montarEditor(el, {
        novo: novo, bib: r[1], usados: r[2], treino: m,
        voltar: '#/modelos', voltarTexto: 'Treinos prontos',
        titulo: novo ? 'Novo treino pronto' : 'Editar treino pronto',
        sub: 'Modelo para aplicar em vários alunos. Quem já recebeu não muda ao editar aqui.',
        categorias: ms.map(function (x) { return x.categoria; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }),
        nomesUsados: ms.filter(function (x) { return x.id !== m.id; }).map(function (x) { return x.nome.toLowerCase(); }),
        salvar: function (dados) {
          dados.id = m.id;
          return API.salvarModelo(dados).then(function () { U.toast('Treino pronto salvo.', 'ok'); App.ir('/modelos'); });
        }
      });
    });
  }, A);

  /* ================================================================
   * Configurações
   * ================================================================ */
  App.rota('/configuracoes', function (el) {
    return Promise.all([API.obterConfig(), API.obterConfigPublica()]).then(function (r) {
      var c = r[0], pub = r[1];
      var permissao = window.Notification ? Notification.permission : 'indisponível';
      el.innerHTML = '<div class="pagina"><h1>Configurações</h1>' +
        '<div class="card"><h3>Academia' + U.info('Aparece para todos: na tela de login, no topo do app e no chat do aluno.') + '</h3>' +
          '<form id="formAcademia" class="campos resp">' +
            '<div class="inteiro"><label>Nome da academia / marca</label><input name="nome_academia" maxlength="60" value="' + esc(pub.nome_academia || CFG.NOME_ACADEMIA || '') + '" placeholder="Treinos Franca"></div>' +
            '<div><label>Nome padrão do professor (aluno sem professor)</label><input name="nome_professor" maxlength="60" value="' + esc(pub.nome_professor || '') + '" placeholder="' + esc(API.perfil().nome) + '"></div>' +
            '<div><label>WhatsApp do professor</label><input name="whatsapp_professor" inputmode="tel" maxlength="30" value="' + esc(pub.whatsapp_professor || '') + '" placeholder="(16) 99999-9999"></div>' +
            '<div class="inteiro"><label>Link oficial do app (vai nas mensagens de acesso)</label><input name="link_app" type="url" maxlength="200" value="' + esc(pub.link_app || '') + '" placeholder="https://seu-app.vercel.app/"></div>' +
            '<div class="inteiro btns mt"><button class="btn btn-primario" type="submit">Salvar</button></div></form></div>' +
        '<div class="card"><h3>Cores do aplicativo' + U.info('A cor de destaque (botões, links, barras) vale para todos. Cada pessoa escolhe sozinha o tema claro ou escuro, e o tamanho das letras, em Perfil → Aparência.') + '</h3>' +
          '<div class="cores" id="coresPre">' + [['#10b981', 'Verde (padrão)'], ['#22c55e', 'Verde claro'], ['#06b6d4', 'Ciano'], ['#3b82f6', 'Azul'], ['#a855f7', 'Roxo'], ['#ec4899', 'Rosa'], ['#ef4444', 'Vermelho']].map(function (c) {
            return '<button type="button" class="cor-bolinha" data-cor="' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '" style="background:' + c[0] + '"></button>';
          }).join('') + '</div>' +
          '<div class="linha mt"><label style="margin:0">Outra cor</label><input type="color" id="corLivre" value="' + esc(pub.cor_acento || '#10b981') + '" style="width:56px;height:38px;padding:2px">' +
          '<button class="btn" id="btnCorPadrao">Voltar ao padrão</button></div></div>' +
        '<div class="card"><h3>Cadastro pelo link' + U.info('Quando ligado, a tela de login mostra “Ainda não tenho cadastro”. Quem pedir acesso só entra depois que você aceitar em Solicitações.') + '</h3>' +
          '<label class="linha nowrap" style="cursor:pointer"><input type="checkbox" id="cfgCadastro"' + (pub.permitir_cadastro === 'nao' ? '' : ' checked') + ' style="width:auto"> Permitir que novas pessoas solicitem acesso</label>' +
          '<div class="mt"><a class="btn" href="#/solicitacoes">' + ic('usuario', 'p') + 'Ver solicitações</a></div></div>' +
        '<div class="card"><h3>Busca de vídeos (YouTube)' + U.info('Opcional. Sem chave, o app tenta buscar vídeos por serviços públicos e, se não der, abre a busca do YouTube para você colar o link. Com uma chave da API do YouTube Data v3 a busca é mais estável. Crie a chave no Google Cloud e RESTRINJA ao endereço do seu site: ela fica visível para quem usa o app.') + '</h3>' +
          '<form id="formYt" class="linha nowrap"><input name="youtube_api_key" maxlength="80" value="' + esc(pub.youtube_api_key || '') + '" placeholder="Chave da API (opcional)" autocomplete="off"><button class="btn btn-primario" type="submit">Salvar</button></form></div>' +
        '<div class="card"><h3>Alerta de inatividade' + U.info('Quando um aluno ativo ficar esse número de dias sem registrar treino, o professor dele e o administrador recebem um aviso (uma vez por período parado). O aviso é gerado quando alguém da equipe abre o app.') + '</h3>' +
          '<form id="formAlerta" class="linha nowrap"><input name="dias" type="number" min="1" max="90" inputmode="numeric" style="max-width:90px" value="' + limiteInatividade() + '"><span class="sub">dias sem treinar</span><button class="btn btn-primario" type="submit">Salvar</button></form></div>' +
        '<div class="card"><h3>Meu perfil</h3><a class="btn" href="#/perfil">' + ic('usuario', 'p') + 'Editar meu perfil</a></div>' +
        '<div class="card"><h3>Link da plataforma' + U.info('É o mesmo link para você e para os alunos. Cada um vê só o que pode.') + '</h3>' +
          (U.ehLinkPreview(U.linkApp()) ? '<div class="msg msg-aviso">Este é um link de <b>teste</b> da Vercel (pede login na Vercel). Preencha o <b>link oficial</b> acima.</div>' : '') +
          '<div class="linha nowrap"><input readonly value="' + esc(U.linkApp()) + '" id="linkApp"><button class="btn" id="btnCopiarLink">' + ic('copiar', 'p') + '</button></div></div>' +

        '<div class="card"><h3>Notificações neste aparelho' + U.info('Com o app aberto (mesmo em outra aba), você recebe um alerta com som quando um aluno começar ou terminar um treino ou mandar mensagem.') + '</h3>' +
          '<p class="sub">Situação: <b>' + ({ granted: 'ativadas', denied: 'bloqueadas no navegador', 'default': 'ainda não autorizadas' }[permissao] || permissao) + '</b></p>' +
          '<div class="btns"><button class="btn btn-primario" id="btnPermissao">' + ic('sino', 'p') + 'Ativar notificações</button>' +
          '<button class="btn" id="btnTestar">Testar som</button></div></div>' +

        (API.demo ? '<div class="card"><h3>Modo demonstração' + U.info('Apaga tudo o que foi feito no modo demonstração e volta aos dados de exemplo.') + '</h3>' +
          '<button class="btn btn-perigo" id="btnResetDemo">Restaurar dados de exemplo</button></div>' : '') +
        '</div>';
      $('#formAcademia', el).onsubmit = function (e) {
        e.preventDefault();
        var v = U.valoresForm(e.target);
        if (!v.nome_professor) v.nome_professor = API.perfil().nome;
        if (v.link_app && !/^https?:\/\//.test(v.link_app)) return U.toast('O link precisa começar com https://', 'erro');
        if (v.link_app && !/\/$/.test(v.link_app)) v.link_app += '/';
        API.salvarConfigPublica(v).then(function () {
          CFG.NOME_ACADEMIA = v.nome_academia || CFG.NOME_ACADEMIA;
          return App.recarregarConfig();
        }).then(function () { U.toast('Salvo! Já aparece para todos.', 'ok'); App.navegar(); }).catch(U.erro);
      };
      $('#cfgCadastro', el).onchange = function (e) {
        API.salvarConfigPublica({ permitir_cadastro: e.target.checked ? 'sim' : 'nao' })
          .then(function () { return App.recarregarConfig(); })
          .then(function () { U.toast(e.target.checked ? 'Cadastro pelo link ligado.' : 'Cadastro pelo link desligado.', 'ok'); }).catch(U.erro);
      };
      $('#formAlerta', el).onsubmit = function (e) {
        e.preventDefault();
        var n = parseInt(U.valoresForm(e.target).dias, 10);
        if (!(n >= 1 && n <= 90)) return U.toast('Use um número de 1 a 90.', 'erro');
        API.salvarConfigPublica({ alerta_inatividade_dias: String(n) }).then(function () { return App.recarregarConfig(); }).then(function () { U.toast('Salvo. Alerta após ' + n + ' dias.', 'ok'); }).catch(U.erro);
      };
      $('#formYt', el).onsubmit = function (e) {
        e.preventDefault();
        API.salvarConfigPublica({ youtube_api_key: U.valoresForm(e.target).youtube_api_key.trim() })
          .then(function () { return App.recarregarConfig(); }).then(function () { U.toast('Salvo.', 'ok'); }).catch(U.erro);
      };
      function salvarCor(hex) {
        window.Tema.definirCor(hex);
        API.salvarConfigPublica({ cor_acento: hex }).then(function () { U.toast(hex ? 'Cor salva. Já vale para todos.' : 'Cor padrão restaurada.', 'ok'); })
          .catch(U.erro);
      }
      $$('#coresPre [data-cor]', el).forEach(function (b) { b.onclick = function () { $('#corLivre', el).value = b.dataset.cor; salvarCor(b.dataset.cor); }; });
      $('#corLivre', el).onchange = function () { salvarCor(this.value); };
      $('#btnCorPadrao', el).onclick = function () { $('#corLivre', el).value = '#10b981'; salvarCor(''); };
      $('#btnCopiarLink', el).onclick = function () {
        var i = $('#linkApp', el); i.select();
        (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).catch(function () { document.execCommand('copy'); });
        U.toast('Link copiado.', 'ok');
      };
      $('#btnPermissao', el).onclick = function () {
        if (!window.Notification) return U.toast('Este navegador não suporta notificações. No iPhone, adicione o site à Tela de Início e abra por lá.', 'erro', 7000);
        Notification.requestPermission().then(function () { App.navegar(); });
      };
      $('#btnTestar', el).onclick = function () { U.bip(); U.toast('<b>Teste</b>Assim chega o aviso quando um aluno começar um treino.', 'ok'); };
      var rd = $('#btnResetDemo', el);
      if (rd) rd.onclick = function () {
        U.confirmar('Restaurar demonstração', 'Apagar os dados do modo demonstração?', 'Restaurar', true).then(function (ok) {
          if (ok) { API.resetarDemo(); location.reload(); }
        });
      };
    });
  }, SO_ADMIN);

  /* ================================================================
   * Equipe: administradores e professores (só administrador)
   * ================================================================ */
  var FUNCOES = { admin: 'Administrador', professor: 'Professor', aluno: 'Aluno' };
  function idDoDono(equipe) {
    var admins = equipe.filter(function (p) { return p.papel === 'admin'; })
      .sort(function (a, b) { return String(a.criado_em).localeCompare(String(b.criado_em)) || a.id.localeCompare(b.id); });
    return admins[0] ? admins[0].id : null;
  }
  function semAcento(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  // Reconhece o mesmo exercício escrito de outro jeito: maiúsculas, acento, espaço, plural e 1 letra de diferença (Burpee/burpe, Francês/Frances).
  function chaveExercicio(t) {
    return semAcento(t).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; }).join(' ');
  }
  function distancia1(a, b) {   // verdadeiro se a e b diferem em no máximo 1 letra (troca, falta ou sobra)
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  function acharExercicio(lista, nome) {
    var k = chaveExercicio(nome); if (!k) return null;
    var exato = lista.filter(function (b) { return chaveExercicio(b.nome) === k; })[0];
    if (exato) return exato;
    if (k.length < 5 || /\d/.test(k)) return null;
    return lista.filter(function (b) {
      var o = chaveExercicio(b.nome);
      return !/\d/.test(o) && (distancia1(k, o) || distancia1(k.replace(/ /g, ''), o.replace(/ /g, '')));
    })[0] || null;
  }

  function formMembro(p, papel) {
    p = p || {};
    var novo = !p.id;
    return '<form class="campos resp">' +
      '<div class="inteiro"><label>Nome completo *</label><input name="nome" required maxlength="120" value="' + esc(p.nome) + '"></div>' +
      '<div><label>Usuário (login) *</label><input name="usuario" required autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" value="' + esc(p.usuario) + '" placeholder="carla.mendes"></div>' +
      (novo ? '<div><label>Senha inicial *</label><div class="linha nowrap"><input name="senha" required minlength="6" value="' + gerarSenha() + '"><button type="button" class="btn btn-peq" data-gerar title="Gerar outra">↻</button></div></div>' : '<div></div>') +
      '<div class="inteiro"><label>Telefone / WhatsApp' + (papel === 'professor' ? ' (aparece para os alunos dele)' : '') + '</label><input name="telefone" inputmode="tel" maxlength="30" value="' + esc(p.telefone) + '" placeholder="(16) 99999-9999"></div>' +
      (novo ? '' : '<div class="inteiro"><label class="check"><input type="checkbox" name="ativo" ' + (p.ativo ? 'checked' : '') + '> Acesso ativo</label></div>') +
      '</form>';
  }

  function escolherFuncao() {
    return new Promise(function (resolve) {
      var escolha = null;
      U.modal({
        titulo: 'Cadastrar pessoa',
        html: '<p class="sub">Qual vai ser a função?</p><div class="lista">' + [
          ['admin', 'engrenagem', 'Administrador', 'Acesso total: todos os alunos, a equipe e as configurações.'],
          ['professor', 'haltere', 'Professor', 'Vê e cuida só dos alunos dele.']
        ].map(function (f) {
          return '<button type="button" class="item" data-funcao="' + f[0] + '">' + ic(f[1]) +
            '<div class="cresce"><div class="titulo">' + f[2] + '</div><div class="sub peq">' + f[3] + '</div></div>' + ic('direita', 'p chevron') + '</button>';
        }).join('') + '</div>',
        aoAbrir: function (m) {
          $$('[data-funcao]', m).forEach(function (b) {
            b.onclick = function () { escolha = b.dataset.funcao; $('[data-fechar]', m).click(); };
          });
        },
        botoes: [{ texto: 'Cancelar', valor: null }]
      }).then(function () { resolve(escolha); });
    });
  }

  function novoMembro(papel) {
    return U.modal({
      titulo: 'Novo ' + FUNCOES[papel].toLowerCase(), html:
        (papel === 'admin' ? '<div class="msg msg-aviso" style="margin-top:0">Administradores veem e alteram tudo. Cadastre só quem for de confiança.</div>' : '') +
        formMembro(null, papel),
      aoAbrir: function (f) { ligarFormAluno(f, true); },
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Cadastrar', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f); v.papel = papel;
          if (!v.nome) throw new Error('Informe o nome.');
          if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) throw new Error('Usuário: de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.');
          if (v.senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          return API.criarMembro(v).then(function () { return v; });
        }
      }]
    }).then(function (v) {
      if (!v) return false;
      U.toast(FUNCOES[papel] + ' cadastrado!', 'ok');
      return mostrarAcesso({ nome: v.nome, usuario: v.usuario, telefone: v.telefone }, v.senha).then(function () { return true; });
    });
  }

  App.rota('/professores', function (el) {
    var filtro = { texto: '', funcao: 'todos', status: 'ativos' };
    var dados = null;
    function pintar() {
      var t = semAcento(filtro.texto);
      var lista = dados.equipe.filter(function (p) {
        if (filtro.funcao !== 'todos' && p.papel !== filtro.funcao) return false;
        if (filtro.status === 'ativos' && !p.ativo) return false;
        if (filtro.status === 'inativos' && p.ativo) return false;
        return !t || semAcento(p.nome + ' ' + p.usuario + ' ' + (p.email || '') + ' ' + (p.telefone || '')).indexOf(t) >= 0;
      }).sort(function (a, b) { return (a.papel === 'admin' ? 0 : 1) - (b.papel === 'admin' ? 0 : 1) || a.nome.localeCompare(b.nome); });
      var eu = API.perfil().id;
      $('#listaEquipe', el).innerHTML = lista.length ? lista.map(function (p) {
        var dono = p.id === dados.dono;
        return '<button class="item ' + (p.ativo ? '' : 'inativo') + '" data-id="' + p.id + '">' + U.avatar(p.nome) +
          '<div class="cresce"><div class="titulo trunc">' + esc(p.nome) +
            ' <span class="badge ' + (p.papel === 'admin' ? 'badge-acento' : '') + '">' + (dono ? 'Dono' : FUNCOES[p.papel]) + '</span>' +
            (p.id === eu ? ' <span class="badge">Você</span>' : '') + '</div>' +
          '<div class="sub peq trunc">' + esc(p.usuario) + (p.email && p.email.indexOf(p.usuario + '@') !== 0 ? ' · ' + esc(p.email) : '') +
            ' · ' + (dados.qtd[p.id] || 0) + ' aluno(s) · ' + (dados.semana[p.id] || 0) + ' treino(s) na semana</div></div>' +
          (p.ativo ? '' : '<span class="badge badge-erro">Inativo</span>') + ic('direita', 'p chevron') + '</button>';
      }).join('') : U.vazio('usuario', 'Ninguém encontrado com esses filtros.');
      $$('#listaEquipe [data-id]', el).forEach(function (b) {
        b.onclick = function () {
          var p = dados.porId[b.dataset.id];
          if (p.id === eu) { App.ir('/perfil'); return; }
          abrirMembro(p, dados).then(function (mudou) { if (mudou) carregar(); });
        };
      });
    }
    function carregar() {
      return Promise.all([API.listarProfessores(), API.listarAlunos(), API.listarSessoes({ desde: new Date(Date.now() - 7 * 864e5).toISOString(), limite: 1000 })]).then(function (r) {
        dados = { equipe: r[0], qtd: {}, semana: {}, porId: {}, dono: idDoDono(r[0]) };
        var profDoAluno = {};
        r[0].forEach(function (p) { dados.porId[p.id] = p; });
        r[1].forEach(function (a) { profDoAluno[a.id] = a.professor_id; if (a.ativo) dados.qtd[a.professor_id] = (dados.qtd[a.professor_id] || 0) + 1; });
        r[2].forEach(function (s) { if (s.status === 'concluido') { var p = profDoAluno[s.aluno_id]; dados.semana[p] = (dados.semana[p] || 0) + 1; } });
        var nAdm = r[0].filter(function (p) { return p.papel === 'admin'; }).length;
        el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Equipe</h1>' +
          '<p class="sub">' + nAdm + ' administrador(es) · ' + (r[0].length - nAdm) + ' professor(es). Cada professor vê só os alunos dele.</p></div>' +
          '<button class="btn btn-primario" id="btnCadastrar">' + ic('mais', 'p') + 'Cadastrar pessoa</button></div>' +
          '<div class="busca mb">' + ic('busca') + '<input id="buscaEquipe" type="search" placeholder="Buscar por nome, usuário, e-mail ou telefone" value="' + esc(filtro.texto) + '"></div>' +
          '<div class="abas" style="margin-bottom:6px">' + [['todos', 'Todos'], ['admin', 'Administradores'], ['professor', 'Professores']].map(function (f) {
            return '<button class="aba ' + (f[0] === filtro.funcao ? 'ativa' : '') + '" data-funcao="' + f[0] + '">' + f[1] + '</button>';
          }).join('') + '</div>' +
          '<div class="abas">' + [['ativos', 'Ativos'], ['inativos', 'Inativos'], ['todos', 'Todos']].map(function (f) {
            return '<button class="aba ' + (f[0] === filtro.status ? 'ativa' : '') + '" data-status="' + f[0] + '">' + f[1] + '</button>';
          }).join('') + '</div>' +
          '<div class="lista" id="listaEquipe"></div></div>';
        $('#buscaEquipe', el).oninput = function (e) { filtro.texto = e.target.value; pintar(); };
        $$('[data-funcao]', el).forEach(function (b) {
          b.onclick = function () { filtro.funcao = b.dataset.funcao; $$('[data-funcao]', el).forEach(function (x) { x.classList.toggle('ativa', x === b); }); pintar(); };
        });
        $$('[data-status]', el).forEach(function (b) {
          b.onclick = function () { filtro.status = b.dataset.status; $$('[data-status]', el).forEach(function (x) { x.classList.toggle('ativa', x === b); }); pintar(); };
        });
        $('#btnCadastrar', el).onclick = function () {
          escolherFuncao().then(function (f) {
            if (f) return novoMembro(f).then(function (ok) { if (ok) carregar(); });
          });
        };
        pintar();
      });
    }
    return carregar();
  }, SO_ADMIN);

  function abrirMembro(p, dados) {
    var mudou = false;
    var dono = p.id === dados.dono;
    if (dono) {
      return U.modal({ titulo: p.nome, html: '<p class="sub">Este é o <b>dono</b> da plataforma (o primeiro administrador). ' +
        'Só ele mesmo pode alterar os próprios dados, a senha e a função.</p>' }).then(function () { return false; });
    }
    var nAlunos = dados.qtd[p.id] || 0;
    return U.modal({
      titulo: p.nome, html:
        '<form><label>Função</label><select name="papel_novo">' +
          ['professor', 'admin'].map(function (f) { return '<option value="' + f + '"' + (p.papel === f ? ' selected' : '') + '>' + FUNCOES[f] + '</option>'; }).join('') +
        '</select></form>' + formMembro(p, p.papel) +
        '<div class="btns mt"><button type="button" class="btn btn-peq" data-alunos>' + ic('alunos', 'p') + 'Ver alunos (' + nAlunos + ')</button>' +
        '<button type="button" class="btn btn-peq" data-acesso>' + ic('chave', 'p') + 'Enviar acesso</button>' +
        '<button type="button" class="btn btn-peq" data-senha>' + ic('chave', 'p') + 'Redefinir senha</button>' +
        '<button type="button" class="btn btn-peq btn-perigo" data-excluir>' + ic('lixo', 'p') + 'Excluir</button></div>',
      aoAbrir: function (f) {
        ligarFormAluno($('form:nth-of-type(2)', f) || f, false);
        $('[data-alunos]', f).onclick = function () { filtroProfessor(p.id); $('[data-fechar]', f).click(); App.ir('/alunos'); };
        $('[data-acesso]', f).onclick = function () { mostrarAcesso(p); };
        $('[data-senha]', f).onclick = function () {
          var s = prompt('Nova senha para ' + p.nome + ' (mínimo 6 caracteres):', gerarSenha());
          if (!s) return;
          if (s.length < 6) return U.toast('A senha precisa ter pelo menos 6 caracteres.', 'erro');
          API.redefinirSenha(p.id, s).then(function () { mostrarAcesso(p, s); }).catch(U.erro);
        };
        $('[data-excluir]', f).onclick = function () {
          var outros = dados.equipe.filter(function (x) { return x.id !== p.id && x.ativo; });
          U.modal({
            titulo: 'Excluir ' + p.nome,
            html: '<p class="sub">O login é apagado. Os <b>' + nAlunos + ' aluno(s)</b> e os exercícios dessa pessoa passam para:</p>' +
              '<form><select name="destino">' + opcoesProfessor(outros, API.perfil().id) + '</select>' +
              '<label>Para confirmar, digite o usuário <b>' + esc(p.usuario) + '</b></label><input name="c" autocapitalize="none"></form>',
            botoes: [{ texto: 'Cancelar', valor: null }, {
              texto: 'Excluir', classe: 'btn-perigo', acao: function (m) {
                var v = U.valoresForm(m);
                if (v.c !== p.usuario) throw new Error('O usuário digitado não confere.');
                return API.excluirMembro(p.id, v.destino);
              }
            }]
          }).then(function (ok) {
            if (!ok) return;
            mudou = true; U.toast('Excluído e alunos transferidos.', 'ok');
            $('[data-fechar]', f).click();
          });
        };
      },
      botoes: [{ texto: 'Fechar', valor: null }, {
        texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f);
          var papelNovo = v.papel_novo; delete v.papel_novo;
          if (!v.nome) throw new Error('Informe o nome.');
          if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) throw new Error('Usuário inválido.');
          if (v.usuario === p.usuario) delete v.usuario;
          function salvar() {
            return API.atualizarAluno(p.id, v).then(function () {
              if (papelNovo !== p.papel) return API.alterarPapel(p.id, papelNovo);
            }).then(function () { U.toast('Salvo.', 'ok'); });
          }
          if (papelNovo !== p.papel && papelNovo === 'admin') {
            return U.confirmar('Tornar administrador', 'Tornar <b>' + esc(p.nome) + '</b> ADMINISTRADOR? Vai ver e alterar tudo, inclusive a equipe.', 'Tornar administrador', false).then(function (ok) {
              if (!ok) return false;
              return salvar();
            });
          }
          return salvar();
        }
      }]
    }).then(function (r) { return !!r || mudou; });
  }
})();
