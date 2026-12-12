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

  var ROTULOS = { series: 'Séries', repeticoes: 'Reps', carga: 'Carga', descanso: 'Descanso', metodo: 'Método' };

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
      'Link: ' + U.urlBase() + '\nUsuário: ' + aluno.usuario + (senha ? '\nSenha: ' + senha : '') +
      '\n\nDica: no celular, adicione o site à tela de início para abrir como aplicativo.';
  }
  function mostrarAcesso(aluno, senha) {
    var texto = textoAcesso(aluno, senha);
    var w = U.whatsLink(aluno.telefone, texto);
    return U.modal({
      titulo: 'Acesso de ' + aluno.nome,
      html: '<p class="sub">Envie estes dados para o aluno.' + (senha ? ' <b>Anote a senha agora</b>: depois ela não aparece mais (dá para redefinir).' : '') + '</p>' +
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
              }).join('') + '</div>' : '<p class="sub">Ninguém treinando neste momento. Você recebe um aviso assim que alguém começar.</p>') +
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
                  }).join('') + '</div>' : '<p class="sub">Todos os alunos ativos treinaram nos últimos dias. 🎉</p>') +
                '</div>' +
              '</div>' +
            '</div></div>';
          var f = $('#filtroProf', el);
          if (f) f.onchange = function () { filtroProfessor(f.value); desenhar(); };
        });
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'sessoes') desenhar(); });
    var t = setInterval(desenhar, 60000);
    App.aoSair(function () { clearInterval(t); });
    return desenhar();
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
        if (!t) return true;
        return (a.nome + ' ' + a.usuario + ' ' + a.objetivo).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().indexOf(t) >= 0;
      });
      $('#listaAlunos', el).innerHTML = lista.length ? lista.map(function (a) {
        var ult = dados.ultimo[a.id];
        var agora = dados.agora[a.id];
        return '<a class="item ' + (a.ativo ? '' : 'inativo') + '" href="#/aluno/' + a.id + '">' + U.avatar(a.nome) +
          '<div class="cresce"><div class="titulo trunc">' + esc(a.nome) + '</div>' +
          '<div class="sub peq trunc">' + (dados.profs ? '<b style="color:var(--acento-2)">' + esc(nomeDe(dados.profs, a.professor_id) || 'Sem professor') + '</b> · ' : '') +
          esc(a.usuario) + (a.objetivo ? ' · ' + esc(a.objetivo) : '') + ' · ' + (dados.qtd[a.id] || 0) + ' treino(s)</div></div>' +
          (agora ? '<span class="badge badge-ok"><span class="pulso"></span>Treinando</span>'
            : !a.ativo ? '<span class="badge badge-erro">Inativo</span>'
            : '<span class="sub peq">' + (ult ? U.relativo(ult) : 'sem treinos') + '</span>') +
          ic('direita', 'p chevron') + '</a>';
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
        '<div class="busca mb">' + ic('busca') + '<input id="busca" type="search" placeholder="Buscar por nome, usuário ou objetivo"></div>' +
        '<div class="abas">' + [['ativos', 'Ativos'], ['inativos', 'Inativos'], ['todos', 'Todos']].map(function (f) {
          return '<button class="aba ' + (f[0] === filtro.status ? 'ativa' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="lista" id="listaAlunos"></div></div>';
      $('#busca', el).oninput = function (e) { filtro.texto = e.target.value; pintar(); };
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
  var ABAS_ALUNO = [['treinos', 'Treinos', 'haltere'], ['historico', 'Histórico', 'historico'], ['avaliacoes', 'Avaliações', 'regua'],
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
          '<button class="btn btn-peq" id="btnAcesso">' + ic('chave', 'p') + 'Enviar acesso</button></div></div>' +
        (a.observacoes ? '<div class="msg msg-aviso mb" style="margin-top:0">' + esc(a.observacoes) + '</div>' : '') +
        '<div class="abas">' + ABAS_ALUNO.map(function (x) {
          return '<a class="aba ' + (x[0] === aba ? 'ativa' : '') + '" href="#/aluno/' + a.id + '/' + x[0] + '">' + ic(x[2], 'p') + x[1] + '</a>';
        }).join('') + '</div><div id="abaConteudo"><div class="spinner"></div></div></div>';
      $('#btnAcesso', el).onclick = function () { mostrarAcesso(a); };
      var alvo = $('#abaConteudo', el);
      var fn = { treinos: abaTreinos, historico: abaHistorico, avaliacoes: abaAvaliacoes, mensagens: abaMensagens, dados: abaDados }[aba] || abaTreinos;
      return fn(alvo, a);
    });
  }
  App.rota('/aluno/:id', paginaAluno, A);
  App.rota('/aluno/:id/:aba', paginaAluno, A);

  /* ---------- Aba: treinos ---------- */
  function abaTreinos(el, aluno) {
    return API.listarTreinos(aluno.id).then(function (treinos) {
      el.innerHTML = '<div class="btns mb"><a class="btn btn-primario" href="#/aluno/' + aluno.id + '/treino/novo">' + ic('mais', 'p') + 'Novo treino</a>' +
        '<button class="btn" id="btnImportar">' + ic('copiar', 'p') + 'Copiar de outro aluno</button>' +
        (treinos.length ? '<button class="btn btn-fantasma" onclick="window.print()">' + ic('impressora', 'p') + 'Imprimir</button>' : '') + '</div>' +
        (treinos.length ? treinos.map(function (t, i) {
          return '<div class="card ' + (t.ativo ? '' : 'inativo') + '" style="' + (t.ativo ? '' : 'opacity:.6') + '">' +
            '<div class="card-titulo"><div class="letra" aria-hidden="true">' + esc(U.letraTreino(t.nome, i)) + '</div>' +
              '<div class="cresce"><h3>' + esc(t.nome) + (t.ativo ? '' : ' <span class="badge">Oculto do aluno</span>') + '</h3>' +
              '<div class="sub peq">' + t.exercicios.length + ' exercício(s) · atualizado ' + U.relativo(t.atualizado_em) + '</div></div></div>' +
            (t.descricao ? '<p class="sub">' + esc(t.descricao) + '</p>' : '') +
            '<ol class="sub" style="margin:6px 0 12px;padding-left:22px">' + t.exercicios.map(function (e) {
              return '<li><span style="color:var(--texto)">' + esc(e.exercicio) + '</span>' +
                (e.series || e.repeticoes ? ' — ' + esc(e.series) + (e.series && e.repeticoes ? 'x' : '') + esc(e.repeticoes) : '') +
                (e.carga ? ' · ' + esc(e.carga) : '') + '</li>';
            }).join('') + '</ol>' +
            '<div class="btns">' +
              '<a class="btn btn-peq btn-primario" href="#/aluno/' + aluno.id + '/treino/' + t.id + '">' + ic('editar', 'p') + 'Editar</a>' +
              '<button class="btn btn-peq" data-acao="duplicar" data-id="' + t.id + '">' + ic('copiar', 'p') + 'Duplicar</button>' +
              '<button class="btn btn-peq" data-acao="enviar" data-id="' + t.id + '">' + ic('alunos', 'p') + 'Copiar p/ aluno</button>' +
              '<button class="btn btn-peq" data-acao="ativo" data-id="' + t.id + '">' + (t.ativo ? 'Ocultar' : 'Mostrar') + '</button>' +
              (i > 0 ? '<button class="btn btn-peq btn-fantasma" data-acao="subir" data-id="' + t.id + '" title="Mover para cima">' + ic('cima', 'p') + '</button>' : '') +
              (i < treinos.length - 1 ? '<button class="btn btn-peq btn-fantasma" data-acao="descer" data-id="' + t.id + '" title="Mover para baixo">' + ic('baixo', 'p') + '</button>' : '') +
              '<button class="btn btn-peq btn-perigo" data-acao="excluir" data-id="' + t.id + '">' + ic('lixo', 'p') + '</button>' +
            '</div></div>';
        }).join('') : '<div class="card">' + U.vazio('haltere', 'Este aluno ainda não tem treinos. Crie o primeiro ou copie de outro aluno.') + '</div>');

      var porId = {};
      treinos.forEach(function (t) { porId[t.id] = t; });
      function recarregar() { return abaTreinos(el, aluno); }

      $$('[data-acao]', el).forEach(function (b) {
        b.onclick = function () {
          var t = porId[b.dataset.id], ac = b.dataset.acao, i = treinos.indexOf(t);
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
            var ids = treinos.map(function (x) { return x.id; });
            var j = ac === 'subir' ? i - 1 : i + 1;
            ids[i] = ids[j]; ids[j] = t.id;
            return API.reordenarTreinos(ids).then(recarregar).catch(U.erro);
          }
          if (ac === 'enviar') return copiarParaAluno([t], aluno).then(function () { /* nada */ }).catch(U.erro);
        };
      });
      $('#btnImportar', el).onclick = function () { importarDeAluno(aluno).then(function (n) { if (n) recarregar(); }).catch(U.erro); };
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
          return API.salvarTreino({ aluno_id: destinoId, nome: nome, descricao: t.descricao, ativo: true, ordem: ++ordem, exercicios: t.exercicios });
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

  /* ---------- Editor de treino ---------- */
  App.rota('/aluno/:id/treino/:tid', function (el, params) {
    var novo = params.tid === 'novo';
    var alterado = false;
    return Promise.all([
      API.obterPerfil(params.id),
      novo ? Promise.resolve(null) : API.obterTreino(params.tid),
      API.listarBiblioteca(),
      API.listarTreinos(params.id)
    ]).then(function (r) {
      var aluno = r[0], treino = r[1], bib = r[2], existentes = r[3];
      if (!aluno) throw new Error('Aluno não encontrado.');
      if (!novo && !treino) throw new Error('Treino não encontrado.');
      treino = treino || { aluno_id: aluno.id, nome: '', descricao: '', ativo: true, ordem: existentes.length + 1, exercicios: [{}] };
      var bibPorNome = {};
      bib.forEach(function (b) { bibPorNome[b.nome.toLowerCase()] = b; });

      function linhaEx(e, i) {
        e = e || {};
        return '<div class="editor-ex" data-ex>' +
          '<div class="linha cab-ex"><span class="ex-num">' + (i + 1) + '</span>' +
            '<input data-c="exercicio" list="bibLista" placeholder="Nome do exercício" value="' + esc(e.exercicio) + '" maxlength="200">' +
            '<div class="acoes-ex"><button type="button" class="btn btn-peq btn-fantasma" data-m="-1" title="Subir">' + ic('cima', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-fantasma" data-m="1" title="Descer">' + ic('baixo', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-fantasma" data-dup title="Duplicar">' + ic('copiar', 'p') + '</button>' +
            '<button type="button" class="btn btn-peq btn-perigo" data-del title="Remover">' + ic('lixo', 'p') + '</button></div></div>' +
          '<div class="campos">' +
            ['series', 'repeticoes', 'carga', 'descanso'].map(function (c) {
              var ph = { series: '4', repeticoes: '10-12', carga: '20 kg', descanso: '60s' }[c];
              return '<div><label>' + ROTULOS[c] + '</label><input data-c="' + c + '" value="' + esc(e[c]) + '" placeholder="' + ph + '" maxlength="60"></div>';
            }).join('') +
            '<div style="grid-column:span 2"><label>Método / técnica</label><input data-c="metodo" value="' + esc(e.metodo) + '" placeholder="Drop-set, bi-set, rest-pause..." maxlength="200"></div>' +
            '<div style="grid-column:span 2"><label>Vídeo (link)</label><input data-c="video_url" type="url" value="' + esc(e.video_url) + '" placeholder="https://youtube.com/..." maxlength="500"></div>' +
            '<div class="inteiro"><label>Observação</label><input data-c="observacao" value="' + esc(e.observacao) + '" placeholder="Dicas de execução, cadência..." maxlength="500"></div>' +
          '</div></div>';
      }
      function lerExercicios() {
        return $$('[data-ex]', el).map(function (box) {
          var o = {};
          $$('[data-c]', box).forEach(function (inp) { o[inp.dataset.c] = inp.value.trim(); });
          return o;
        });
      }
      function pintarExercicios(lista) {
        $('#exs', el).innerHTML = lista.map(linhaEx).join('');
        $('#qtdEx', el).textContent = lista.length;
      }

      el.innerHTML = '<div class="pagina">' +
        '<a class="voltar" href="#/aluno/' + aluno.id + '/treinos">' + ic('esquerda', 'p') + esc(aluno.nome) + '</a>' +
        '<h1>' + (novo ? 'Novo treino' : 'Editar treino') + '</h1><p class="sub mb">Para ' + esc(aluno.nome) + '</p>' +
        '<datalist id="bibLista">' + bib.map(function (b) { return '<option value="' + esc(b.nome) + '">' + esc(b.grupo) + '</option>'; }).join('') + '</datalist>' +
        '<div class="card"><div class="campos resp">' +
          '<div class="inteiro"><label>Nome do treino *</label><input id="tNome" maxlength="120" value="' + esc(treino.nome) + '" placeholder="A - Peito e Tríceps"></div>' +
          '<div class="inteiro"><label>Orientações gerais</label><textarea id="tDesc" maxlength="2000" placeholder="Aquecimento, intervalo, cardio no final...">' + esc(treino.descricao) + '</textarea></div>' +
          '<div class="inteiro"><label class="check"><input type="checkbox" id="tAtivo" ' + (treino.ativo !== false ? 'checked' : '') + '> Visível para o aluno</label></div>' +
        '</div></div>' +
        '<div class="linha entre mb"><h2 style="margin:0">Exercícios (<span id="qtdEx">0</span>)</h2>' +
          '<span class="sub peq">Comece a digitar para usar a biblioteca</span></div>' +
        '<div id="exs"></div>' +
        '<button type="button" class="btn btn-bloco" id="btnAddEx">' + ic('mais', 'p') + 'Adicionar exercício</button>' +
        '<div class="btns mt" style="position:sticky;bottom:calc(var(--nav-h) + 10px);background:var(--bg);padding:10px 0;z-index:5">' +
          '<button class="btn btn-primario btn-grande cresce" id="btnSalvar">' + ic('check', 'p') + 'Salvar treino</button>' +
          '<a class="btn btn-grande" href="#/aluno/' + aluno.id + '/treinos">Cancelar</a></div></div>';

      pintarExercicios(treino.exercicios.length ? treino.exercicios : [{}]);

      var exs = $('#exs', el);
      el.addEventListener('input', function () { alterado = true; });
      exs.addEventListener('change', function (e) {
        if (e.target.dataset.c !== 'exercicio') return;
        var b = bibPorNome[e.target.value.trim().toLowerCase()];
        var box = e.target.closest('[data-ex]');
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
        if (b.dataset.del !== undefined) {
          if (lista[i].exercicio && !confirm('Remover "' + lista[i].exercicio + '"?')) return;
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
      $('#btnAddEx', el).onclick = function () {
        var lista = lerExercicios();
        var ult = lista[lista.length - 1] || {};
        lista.push({ series: ult.series || '', repeticoes: ult.repeticoes || '', descanso: ult.descanso || '' });
        pintarExercicios(lista);
        var inps = $$('[data-c=exercicio]', el);
        inps[inps.length - 1].focus();
      };
      $('#btnSalvar', el).onclick = function () {
        var btn = this;
        var dados = {
          id: treino.id, aluno_id: aluno.id, ordem: treino.ordem,
          nome: $('#tNome', el).value.trim(), descricao: $('#tDesc', el).value.trim(), ativo: $('#tAtivo', el).checked,
          exercicios: lerExercicios().filter(function (x) { return x.exercicio; })
        };
        if (!dados.nome) { U.toast('Dê um nome ao treino.', 'erro'); $('#tNome', el).focus(); return; }
        if (!dados.exercicios.length) { U.toast('Adicione pelo menos um exercício.', 'erro'); return; }
        var repetido = existentes.some(function (t) { return t.id !== treino.id && t.nome.toLowerCase() === dados.nome.toLowerCase(); });
        if (repetido) { U.toast('Este aluno já tem um treino com esse nome.', 'erro'); return; }
        btn.disabled = true;
        API.salvarTreino(dados).then(function () {
          alterado = false;
          U.toast('Treino salvo! O aluno já pode ver.', 'ok');
          App.ir('/aluno/' + aluno.id + '/treinos');
        }).catch(function (e) { btn.disabled = false; U.erro(e); });
      };

      function avisoSaida(e) { if (alterado) { e.preventDefault(); e.returnValue = ''; } }
      window.addEventListener('beforeunload', avisoSaida);
      App.aoSair(function () { window.removeEventListener('beforeunload', avisoSaida); });
      if (novo) $('#tNome', el).focus();
    });
  }, A);

  /* ---------- Aba: histórico ---------- */
  function abaHistorico(el, aluno) {
    function desenhar() {
      return Promise.all([API.listarSessoes({ alunoId: aluno.id, limite: 500 }), API.listarTreinos(aluno.id)]).then(function (r) {
        var sessoes = r[0];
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
            return '<div class="item" style="cursor:default"><div class="cresce">' +
              '<div class="linha entre nowrap"><b class="trunc">' + esc(s.treino_nome) + '</b>' + statusSessao(s) + '</div>' +
              '<div class="sub peq">' + U.dataHoraBR(s.iniciado_em) + ' · ' + U.duracaoTxt(min) +
              ' · ' + contarFeitos(s, totalEx[s.treino_id]) + ' exercícios' + (s.esforco ? ' · esforço ' + s.esforco + '/10' : '') + '</div>' +
              (s.comentario ? '<div class="ex-obs">' + esc(s.comentario) + '</div>' : '') +
              cargasDaSessao(s) + '</div></div>';
          }).join('') + '</div>' : '<div class="card">' + U.vazio('historico', 'Nenhum treino registrado ainda.') + '</div>');
      });
    }
    App.aoEvento(function (ev) { if (ev.tabela === 'sessoes' && ev.novo && ev.novo.aluno_id === aluno.id) desenhar(); });
    return desenhar();
  }
  function cargasDaSessao(s) {
    var p = s.progresso || {};
    var itens = Object.keys(p).filter(function (k) { return p[k] && p[k].carga; }).map(function (k) {
      return '<span class="chip"><b>' + esc(p[k].nome || 'Ex.') + '</b>' + esc(p[k].carga) + '</span>';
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

  function abaAvaliacoes(el, aluno) {
    return API.listarAvaliacoes(aluno.id).then(function (lista) {
      el.innerHTML = '<div class="btns mb"><button class="btn btn-primario" id="btnNovaAv">' + ic('mais', 'p') + 'Nova avaliação</button></div>' + tabelaAvaliacoes(lista, true);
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
              if (!confirm('Excluir esta avaliação?')) return false;
              return API.excluirAvaliacao(a.id);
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
      var v = U.valoresForm(f);
      if (!v.nome) return U.toast('Informe o nome.', 'erro');
      if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) return U.toast('Usuário inválido (3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado).', 'erro');
      if (v.usuario === aluno.usuario) delete v.usuario;
      if (v.professor_id && v.professor_id !== aluno.professor_id) {
        if (!confirm('Transferir ' + aluno.nome + ' para ' + nomeDe(profs, v.professor_id) + '? O novo professor passa a ver treinos, histórico e mensagens.')) return;
      }
      API.atualizarAluno(aluno.id, v).then(function () {
        U.toast('Dados salvos.', 'ok');
        App.navegar();
      }).catch(U.erro);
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
    $('#btnAtivo', el).onclick = function () {
      API.atualizarAluno(aluno.id, { ativo: !aluno.ativo }).then(function () {
        U.toast(aluno.ativo ? 'Acesso desativado.' : 'Acesso reativado.', 'ok');
        App.navegar();
      }).catch(U.erro);
    };
    $('#btnExcluir', el).onclick = function () {
      U.modal({
        titulo: 'Excluir ' + aluno.nome,
        html: '<p class="sub">Para confirmar, digite o usuário <b>' + esc(aluno.usuario) + '</b>:</p><form><input name="c" autocapitalize="none"></form>',
        botoes: [{ texto: 'Cancelar', valor: null }, {
          texto: 'Excluir', classe: 'btn-perigo', acao: function (m) {
            if (U.valoresForm(m).c !== aluno.usuario) throw new Error('O usuário digitado não confere.');
            return API.excluirAluno(aluno.id);
          }
        }]
      }).then(function (ok) { if (ok) { U.toast('Aluno excluído.', 'ok'); App.ir('/alunos'); } });
    };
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
        el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Mensagens</h1><p class="sub">Converse com cada aluno dentro do app.</p></div>' +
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
  App.rota('/biblioteca', function (el) {
    var busca = '';
    function desenhar() {
      return API.listarBiblioteca().then(function (lista) {
        var grupos = {};
        lista.forEach(function (b) { (grupos[b.grupo || 'Outros'] = grupos[b.grupo || 'Outros'] || []).push(b); });
        el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Biblioteca de exercícios</h1>' +
          '<p class="sub">Cadastre uma vez (com vídeo e dicas) e use em qualquer treino.</p></div>' +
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
              (U.urlSegura(b.video_url) ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(b.video_url) + '">' + ic('video', 'p') + 'Ver vídeo</a>' : '') +
              '<p class="sub peq mt">Exercício da academia: você pode usar nos treinos, mas só o administrador altera.</p>' });
          }
          var gruposLista = Object.keys(grupos).concat(['Peito', 'Costas', 'Pernas', 'Glúteos', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Cardio', 'Alongamento'])
            .filter(function (g, i, a) { return g !== 'Outros' && a.indexOf(g) === i; });
          U.modal({
            titulo: b.id ? 'Editar exercício' : 'Novo exercício',
            html: '<form><label>Nome *</label><input name="nome" maxlength="200" value="' + esc(b.nome) + '">' +
              '<label>Grupo muscular</label><input name="grupo" list="gruposLista" maxlength="60" value="' + esc(b.grupo) + '">' +
              '<datalist id="gruposLista">' + gruposLista.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' +
              '<label>Vídeo (link do YouTube, Instagram, Drive...)</label><input name="video_url" type="url" maxlength="500" value="' + esc(b.video_url) + '">' +
              '<label>Dicas de execução</label><textarea name="instrucoes" maxlength="1000">' + esc(b.instrucoes) + '</textarea></form>',
            botoes: [
              b.id ? { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
                if (!confirm('Excluir "' + b.nome + '" da biblioteca? Os treinos já montados não mudam.')) return false;
                return API.excluirBiblioteca(b.id);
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
   * Configurações
   * ================================================================ */
  App.rota('/configuracoes', function (el) {
    return Promise.all([API.obterConfig(), API.obterConfigPublica()]).then(function (r) {
      var c = r[0], pub = r[1];
      var permissao = window.Notification ? Notification.permission : 'indisponível';
      el.innerHTML = '<div class="pagina"><h1>Configurações</h1><p class="sub mb">Avisos e informações do sistema.</p>' +
        '<div class="card"><h3>Academia</h3><p class="sub">Aparece para todos: na tela de login, no topo do app e no chat do aluno.</p>' +
          '<form id="formAcademia" class="campos resp">' +
            '<div class="inteiro"><label>Nome da academia / marca</label><input name="nome_academia" maxlength="60" value="' + esc(pub.nome_academia || CFG.NOME_ACADEMIA || '') + '" placeholder="Treinos Franca"></div>' +
            '<div><label>Nome padrão do professor (aluno sem professor)</label><input name="nome_professor" maxlength="60" value="' + esc(pub.nome_professor || '') + '" placeholder="' + esc(API.perfil().nome) + '"></div>' +
            '<div><label>WhatsApp do professor</label><input name="whatsapp_professor" inputmode="tel" maxlength="30" value="' + esc(pub.whatsapp_professor || '') + '" placeholder="(16) 99999-9999"></div>' +
            '<div class="inteiro btns mt"><button class="btn btn-primario" type="submit">Salvar</button></div></form></div>' +
        '<div class="card"><h3>Meu perfil</h3><p class="sub">Seu nome, telefone e senha de acesso.</p><a class="btn" href="#/perfil">' + ic('usuario', 'p') + 'Editar meu perfil</a></div>' +
        '<div class="card"><h3>Link da plataforma</h3><p class="sub">É o mesmo link para você e para os alunos. Cada um vê só o que pode.</p>' +
          '<div class="linha nowrap"><input readonly value="' + esc(U.urlBase()) + '" id="linkApp"><button class="btn" id="btnCopiarLink">' + ic('copiar', 'p') + '</button></div></div>' +

        '<div class="card"><h3>Notificações neste aparelho</h3>' +
          '<p class="sub">Situação: <b>' + ({ granted: 'ativadas', denied: 'bloqueadas no navegador', 'default': 'ainda não autorizadas' }[permissao] || permissao) + '</b>. ' +
          'Com o app aberto (mesmo em outra aba), você recebe um alerta com som quando um aluno começar ou terminar um treino ou mandar mensagem.</p>' +
          '<div class="btns"><button class="btn btn-primario" id="btnPermissao">' + ic('sino', 'p') + 'Ativar notificações</button>' +
          '<button class="btn" id="btnTestar">Testar som</button></div></div>' +

        '<div class="card"><h3>Avisos no Telegram (opcional)</h3>' +
          '<p class="sub">Para receber no celular <b>mesmo com o app fechado</b>. Passo a passo no LEIA-ME (seção "Avisos no Telegram"). ' +
          'Precisa da extensão <b>pg_net</b> ligada no Supabase.</p>' +
          '<form id="formTg"><label>Token do bot</label><input name="telegram_token" autocomplete="off" value="' + esc(c.telegram_token || '') + '" placeholder="123456:ABC-DEF...">' +
          '<label>Chat ID</label><input name="telegram_chat_id" autocomplete="off" value="' + esc(c.telegram_chat_id || '') + '" placeholder="123456789">' +
          '<div class="btns mt"><button class="btn btn-primario" type="submit">Salvar</button></div></form></div>' +

        (API.demo ? '<div class="card"><h3>Modo demonstração</h3><p class="sub">Apaga tudo o que foi feito no modo demonstração e volta aos dados de exemplo.</p>' +
          '<button class="btn btn-perigo" id="btnResetDemo">Restaurar dados de exemplo</button></div>' : '') +
        '</div>';
      $('#formAcademia', el).onsubmit = function (e) {
        e.preventDefault();
        var v = U.valoresForm(e.target);
        if (!v.nome_professor) v.nome_professor = API.perfil().nome;
        API.salvarConfigPublica(v).then(function () {
          CFG.NOME_ACADEMIA = v.nome_academia || CFG.NOME_ACADEMIA;
          return App.recarregarConfig();
        }).then(function () { U.toast('Salvo! Já aparece para todos.', 'ok'); App.navegar(); }).catch(U.erro);
      };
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
      $('#formTg', el).onsubmit = function (e) {
        e.preventDefault();
        API.salvarConfig(U.valoresForm(e.target)).then(function () { U.toast('Configuração salva.', 'ok'); }).catch(U.erro);
      };
      var rd = $('#btnResetDemo', el);
      if (rd) rd.onclick = function () {
        U.confirmar('Restaurar demonstração', 'Apagar os dados do modo demonstração?', 'Restaurar', true).then(function (ok) {
          if (ok) { API.resetarDemo(); location.reload(); }
        });
      };
    });
  }, SO_ADMIN);

  /* ================================================================
   * Professores (só administrador)
   * ================================================================ */
  function formProfessor(p) {
    p = p || {};
    var novo = !p.id;
    return '<form class="campos resp">' +
      '<div class="inteiro"><label>Nome completo *</label><input name="nome" required maxlength="120" value="' + esc(p.nome) + '"></div>' +
      '<div><label>Usuário (login) *</label><input name="usuario" required autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" value="' + esc(p.usuario) + '" placeholder="carla.mendes"></div>' +
      (novo ? '<div><label>Senha inicial *</label><div class="linha nowrap"><input name="senha" required minlength="6" value="' + gerarSenha() + '"><button type="button" class="btn btn-peq" data-gerar title="Gerar outra">↻</button></div></div>' : '<div></div>') +
      '<div class="inteiro"><label>Telefone / WhatsApp (aparece para os alunos dele)</label><input name="telefone" inputmode="tel" maxlength="30" value="' + esc(p.telefone) + '" placeholder="(16) 99999-9999"></div>' +
      (novo ? '' : '<div class="inteiro"><label class="check"><input type="checkbox" name="ativo" ' + (p.ativo ? 'checked' : '') + '> Acesso ativo</label></div>') +
      '</form>';
  }

  App.rota('/professores', function (el) {
    function desenhar() {
      return Promise.all([API.listarProfessores(), API.listarAlunos(), API.listarSessoes({ desde: new Date(Date.now() - 7 * 864e5).toISOString(), limite: 1000 })]).then(function (r) {
        var profs = r[0], alunos = r[1], sessoes = r[2];
        var qtd = {}, ativosSemana = {}, profDoAluno = {};
        alunos.forEach(function (a) { profDoAluno[a.id] = a.professor_id; if (a.ativo) qtd[a.professor_id] = (qtd[a.professor_id] || 0) + 1; });
        sessoes.forEach(function (s) { if (s.status === 'concluido') { var p = profDoAluno[s.aluno_id]; ativosSemana[p] = (ativosSemana[p] || 0) + 1; } });
        var lista = profs.slice().sort(function (a, b) { return (a.papel === 'admin' ? 0 : 1) - (b.papel === 'admin' ? 0 : 1) || a.nome.localeCompare(b.nome); });
        el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Professores</h1>' +
          '<p class="sub">Cada professor vê só os alunos dele. Você (administrador) vê todos.</p></div>' +
          '<button class="btn btn-primario" id="btnNovoProf">' + ic('mais', 'p') + 'Novo professor</button></div>' +
          '<div class="lista">' + lista.map(function (p) {
            var admin = p.papel === 'admin';
            return '<button class="item ' + (p.ativo ? '' : 'inativo') + '" data-id="' + p.id + '">' + U.avatar(p.nome) +
              '<div class="cresce"><div class="titulo trunc">' + esc(p.nome) + (admin ? ' <span class="badge badge-acento">Administrador</span>' : '') + '</div>' +
              '<div class="sub peq trunc">' + (admin ? esc(p.email || '') : esc(p.usuario)) + ' · ' + (qtd[p.id] || 0) + ' aluno(s) ativo(s) · ' +
              (ativosSemana[p.id] || 0) + ' treino(s) na semana</div></div>' +
              (p.ativo ? '' : '<span class="badge badge-erro">Inativo</span>') + ic('direita', 'p chevron') + '</button>';
          }).join('') + '</div></div>';
        var porId = {};
        profs.forEach(function (p) { porId[p.id] = p; });
        $('#btnNovoProf', el).onclick = function () { novoProfessor().then(function (ok) { if (ok) desenhar(); }); };
        $$('[data-id]', el).forEach(function (b) {
          b.onclick = function () {
            var p = porId[b.dataset.id];
            if (p.papel === 'admin') { filtroProfessor(p.id); App.ir('/alunos'); return; }
            abrirProfessor(p, profs, qtd[p.id] || 0).then(function (mudou) { if (mudou) desenhar(); });
          };
        });
      });
    }
    return desenhar();
  }, SO_ADMIN);

  function novoProfessor() {
    return U.modal({
      titulo: 'Novo professor', html: formProfessor(), aoAbrir: function (f) { ligarFormAluno(f, true); },
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Cadastrar professor', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f);
          if (!v.nome) throw new Error('Informe o nome.');
          if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) throw new Error('Usuário: de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.');
          if (v.senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          return API.criarProfessor(v).then(function () { return v; });
        }
      }]
    }).then(function (v) {
      if (!v) return false;
      U.toast('Professor cadastrado!', 'ok');
      return mostrarAcesso({ nome: v.nome, usuario: v.usuario, telefone: v.telefone }, v.senha).then(function () { return true; });
    });
  }

  function abrirProfessor(p, profs, nAlunos) {
    var mudou = false;
    return U.modal({
      titulo: p.nome, html: formProfessor(p) +
        '<div class="btns mt"><button type="button" class="btn btn-peq" data-alunos>' + ic('alunos', 'p') + 'Ver alunos (' + nAlunos + ')</button>' +
        '<button type="button" class="btn btn-peq" data-acesso>' + ic('chave', 'p') + 'Enviar acesso</button>' +
        '<button type="button" class="btn btn-peq" data-senha>' + ic('chave', 'p') + 'Redefinir senha</button>' +
        '<button type="button" class="btn btn-peq btn-perigo" data-excluir>' + ic('lixo', 'p') + 'Excluir</button></div>',
      aoAbrir: function (f) {
        ligarFormAluno(f, false);
        $('[data-alunos]', f).onclick = function () { filtroProfessor(p.id); $('[data-fechar]', f).click(); App.ir('/alunos'); };
        $('[data-acesso]', f).onclick = function () { mostrarAcesso(p); };
        $('[data-senha]', f).onclick = function () {
          var s = prompt('Nova senha para ' + p.nome + ' (mínimo 6 caracteres):', gerarSenha());
          if (!s) return;
          if (s.length < 6) return U.toast('A senha precisa ter pelo menos 6 caracteres.', 'erro');
          API.redefinirSenha(p.id, s).then(function () { mostrarAcesso(p, s); }).catch(U.erro);
        };
        $('[data-excluir]', f).onclick = function () {
          var outros = profs.filter(function (x) { return x.id !== p.id && x.ativo; });
          U.modal({
            titulo: 'Excluir ' + p.nome,
            html: '<p class="sub">O login do professor é apagado. Os <b>' + nAlunos + ' aluno(s)</b> e os exercícios dele passam para:</p>' +
              '<form><select name="destino">' + opcoesProfessor(outros, API.perfil().id) + '</select>' +
              '<label>Para confirmar, digite o usuário <b>' + esc(p.usuario) + '</b></label><input name="c" autocapitalize="none"></form>',
            botoes: [{ texto: 'Cancelar', valor: null }, {
              texto: 'Excluir professor', classe: 'btn-perigo', acao: function (m) {
                var v = U.valoresForm(m);
                if (v.c !== p.usuario) throw new Error('O usuário digitado não confere.');
                return API.excluirProfessor(p.id, v.destino);
              }
            }]
          }).then(function (ok) {
            if (!ok) return;
            mudou = true; U.toast('Professor excluído e alunos transferidos.', 'ok');
            $('[data-fechar]', f).click();
          });
        };
      },
      botoes: [{ texto: 'Fechar', valor: null }, {
        texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f);
          if (!v.nome) throw new Error('Informe o nome.');
          if (!/^[a-z0-9._-]{3,40}$/.test(v.usuario)) throw new Error('Usuário inválido.');
          if (v.usuario === p.usuario) delete v.usuario;
          return API.atualizarAluno(p.id, v).then(function () { U.toast('Professor atualizado.', 'ok'); });
        }
      }]
    }).then(function (r) { return !!r || mudou; });
  }

})();
