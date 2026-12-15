/*
 * Comunidade e cargas:
 *   - Cargas e recordes por exercício (histórico automático, vindo dos treinos concluídos)
 *   - Turmas (grupos) com feed de atividades, no estilo "quem treinou hoje"
 * Rotas: aluno  → #/turma, #/cargas      equipe → #/turmas, #/turmas/:id
 * Também expõe window.Comunidade para as telas de aluno.js e admin.js.
 */
(function () {
  'use strict';

  var API = window.API, U = window.UI, App = window.App;
  var ic = U.ic, esc = U.esc, $ = U.$, $$ = U.$$;
  var chave = API.chaveExercicio;

  /* ================================================================
   * Cargas e recordes
   * ================================================================ */


  // registros (do mais novo para o mais antigo) -> um item por exercício
  function agruparCargas(registros) {
    var por = {}, ordem = [];
    registros.forEach(function (r) {
      var k = chave(r.exercicio);
      if (!por[k]) { por[k] = { chave: k, nome: r.exercicio, registros: [] }; ordem.push(k); }
      por[k].registros.push(r);
    });
    return ordem.map(function (k) {
      var g = por[k];
      g.ultima = g.registros[0];
      g.recorde = null;
      // recorde atual = maior carga; em empate vale a mais antiga (quem chegou primeiro)
      g.registros.forEach(function (r) {
        if (r.carga_kg === null || r.carga_kg === undefined) return;
        if (!g.recorde || Number(r.carga_kg) > Number(g.recorde.carga_kg) ||
            (Number(r.carga_kg) === Number(g.recorde.carga_kg) && r.feito_em < g.recorde.feito_em)) g.recorde = r;
      });
      g.quebras = g.registros.filter(function (r) { return r.recorde; }).length;
      return g;
    });
  }
  function mapaCargas(registros) {
    var m = {};
    agruparCargas(registros).forEach(function (g) { m[g.chave] = g; });
    return m;
  }

  function sparkline(g) {
    var pts = g.registros.filter(function (r) { return r.carga_kg !== null && r.carga_kg !== undefined; }).slice(0, 20).reverse();
    if (pts.length < 2) return '';
    var W = 220, H = 44, pad = 6;
    var vals = pts.map(function (r) { return Number(r.carga_kg); });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), faixa = (max - min) || 1;
    var xy = pts.map(function (r, i) {
      return [pad + i * (W - 2 * pad) / (pts.length - 1), H - pad - (Number(r.carga_kg) - min) / faixa * (H - 2 * pad), r];
    });
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolução da carga">' +
      '<polyline fill="none" stroke="var(--acento)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' +
      xy.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>' +
      xy.map(function (q) {
        return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (q[2].recorde ? 4 : 2.5) + '" fill="' + (q[2].recorde ? 'var(--aviso)' : 'var(--acento)') + '"/>';
      }).join('') + '</svg>';
  }

  function cargaCardHtml(g, pode) {
    return '<details class="carga-card" data-nome="' + esc(chave(g.nome)) + '"><summary>' +
      '<div class="cresce"><div class="ex-nome trunc">' + esc(g.nome) + '</div>' +
        '<div class="sub peq">' +
          (g.recorde ? ic('trofeu', 'p') + 'Recorde <b style="color:var(--texto)">' + esc(g.recorde.carga_txt) + '</b> · ' : '') +
          'última <b style="color:var(--texto)">' + esc(g.ultima.carga_txt) + '</b> ' + U.relativo(g.ultima.feito_em) + '</div></div>' +
      sparkline(g) + ic('baixo', 'p chevron') + '</summary>' +
      '<div class="carga-hist">' + g.registros.map(function (r) {
        var e = g.recorde && g.recorde.id === r.id;
        return '<div class="linha entre nowrap"><span class="sub">' + U.dataBR(r.feito_em) + '</span><span><b>' + esc(r.carga_txt) + '</b>' +
          (r.recorde ? ' <span class="badge badge-aviso">' + ic('trofeu', 'p') + 'novo recorde</span>' : '') +
          (e && !r.recorde ? ' <span class="badge badge-acento">melhor marca</span>' : '') + '</span>' +
          (pode ? '<span style="display:flex;gap:4px;flex-shrink:0"><button class="btn btn-peq btn-fantasma" data-editreg="' + r.id + '" title="Corrigir carga">' + ic('editar', 'p') + '</button>' +
            '<button class="btn btn-peq btn-fantasma" data-delreg="' + r.id + '" title="Excluir carga">' + ic('lixo', 'p') + '</button></span>' : '') + '</div>';
      }).join('') + '</div></details>';
  }

  // Tela de cargas (usada pelo aluno em #/cargas e pelo professor na aba "Cargas").
  function montarCargas(el, alunoId, opcoes) {
    opcoes = opcoes || {};
    return API.listarRegistrosCarga(alunoId).then(function (regs) {
      var grupos = agruparCargas(regs);
      var quebras = regs.filter(function (r) { return r.recorde; }).length;
      var porId = {};
      regs.forEach(function (r) { porId[r.id] = r; });
      var recarregar = function () { return montarCargas(el, alunoId, opcoes); };
      if (!grupos.length) {
        el.innerHTML = '<div class="card">' + U.vazio('grafico', opcoes.professor
          ? 'Ainda não há cargas registradas. Elas aparecem sozinhas quando o aluno anota "Carga que usei" e conclui um treino.'
          : 'Suas cargas aparecem aqui sozinhas: anote a "Carga que usei" durante o treino e conclua. Recordes ganham um troféu 🏆.') + '</div>';
        return;
      }
      el.innerHTML = '<div class="grade grade-4 mb">' +
          '<div class="stat"><div class="valor">' + grupos.length + '</div><div class="rotulo">Exercícios com carga</div></div>' +
          '<div class="stat destaque"><div class="valor">' + quebras + '</div><div class="rotulo">Recordes batidos</div></div></div>' +
        '<div class="busca mb">' + ic('busca') + '<input id="buscaCarga" type="search" placeholder="Buscar exercício"></div>' +
        '<div id="listaCargas">' + grupos.map(function (g) { return cargaCardHtml(g, opcoes.professor); }).join('') + '</div>' +
        '<p class="sub peq">Recordes' + U.info('O recorde usa o primeiro número digitado na carga (ex.: "22,5 kg" vale 22,5). Textos sem número, como "peso corporal", não entram.' + (opcoes.professor ? ' Ao corrigir ou excluir uma carga, os recordes do exercício são recalculados.' : '')) + '</p>';
      if (opcoes.professor) {
        $$('[data-editreg]', el).forEach(function (b) { b.onclick = function () { editarCarga(porId[b.dataset.editreg], recarregar); }; });
        $$('[data-delreg]', el).forEach(function (b) { b.onclick = function () { excluirCarga(porId[b.dataset.delreg], recarregar); }; });
      }
      $('#buscaCarga', el).oninput = function (e) {
        var t = chave(e.target.value);
        $$('.carga-card', el).forEach(function (c) { c.classList.toggle('oculto', !!t && c.dataset.nome.indexOf(t) < 0); });
      };
    });
  }

  // Correção pelo professor (aba Cargas do aluno).
  function editarCarga(r, recarregar) {
    return U.modal({
      titulo: r.exercicio,
      html: '<form><label>Carga de ' + U.dataBR(r.feito_em) + '</label><input name="carga" maxlength="60" value="' + esc(r.carga_txt) + '" placeholder="Ex.: 22,5 kg">' +
        '<p class="sub peq">Ao salvar, os recordes deste exercício são recalculados.</p></form>',
      botoes: [
        { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
          return U.confirmar('Excluir carga', 'Excluir esta carga do histórico? Os recordes do exercício serão recalculados.', 'Excluir', true).then(function (ok) {
            if (!ok) return false;
            return API.excluirRegistroCarga(r.id);
          });
        } },
        { texto: 'Cancelar', valor: null },
        { texto: 'Salvar', classe: 'btn-primario', acao: function (f) { return API.editarRegistroCarga(r.id, U.valoresForm(f).carga); } }
      ]
    }).then(function (res) { if (res) return recarregar(); }).catch(U.erro);
  }

  function excluirCarga(r, recarregar) {
    return U.confirmar('Excluir carga', 'Excluir a carga de <b>' + esc(r.exercicio) + '</b> (' + esc(r.carga_txt) + ')?', 'Excluir', true).then(function (ok) {
      if (!ok) return;
      return API.excluirRegistroCarga(r.id).then(function () { U.toast('Carga excluída.', 'ok'); return recarregar(); });
    }).catch(U.erro);
  }

  function abasEvolucao(atual) {
    return '<div class="abas">' + [['/cargas', 'Cargas e recordes', 'trofeu'], ['/avaliacoes', 'Testes físicos', 'regua']].map(function (a) {
      return '<a class="aba ' + (a[0] === atual ? 'ativa' : '') + '" href="#' + a[0] + '">' + ic(a[2], 'p') + a[1] + '</a>';
    }).join('') + '</div>';
  }

  App.rota('/cargas', function (el) {
    var p = API.perfil();
    el.innerHTML = '<div class="pagina"><h1>Minha evolução</h1>' +
      abasEvolucao('/cargas') + '<div id="cargasBox"><div class="spinner"></div></div></div>';
    return montarCargas($('#cargasBox', el), p.id);
  }, 'aluno');

  /* ================================================================
   * Feed e turmas
   * ================================================================ */

  function rotuloDia(iso) {
    var d = U.diasEntre(iso, new Date());
    if (d === 0) return 'Hoje';
    if (d === 1) return 'Ontem';
    var t = new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function feedHtml(itens, euId) {
    if (!itens.length) return '<div class="card">' + U.vazio('chat', 'Ninguém treinou ainda. O primeiro treino concluído aparece aqui!') + '</div>';
    var html = '', ultimoDia = '';
    itens.forEach(function (a) {
      var dia = U.chaveDia(a.criado_em);
      if (dia !== ultimoDia) { html += '<h3 class="feed-dia">' + esc(rotuloDia(a.criado_em)) + '</h3>'; ultimoDia = dia; }
      var recs = a.recordes || [];
      html += '<div class="feed-item">' + U.avatar(a.aluno_nome) + '<div class="cresce">' +
        '<div><b>' + esc(a.aluno_nome) + '</b>' + (a.aluno_id === euId ? ' <span class="sub">(você)</span>' : '') + ' fez <b>' + esc(a.titulo) + '</b></div>' +
        '<div class="sub peq">' + U.horaBR(a.criado_em) + (a.duracao_min ? ' · ' + U.duracaoTxt(a.duracao_min) : '') +
          (a.exercicios ? ' · ' + a.exercicios + ' exercício' + (a.exercicios > 1 ? 's' : '') : '') + '</div>' +
        recs.map(function (r) {
          return '<div class="feed-pr">' + ic('trofeu', 'p') + 'Novo recorde: <b>' + esc(r.exercicio) + '</b> ' + esc(r.carga) + '</div>';
        }).join('') + '</div></div>';
    });
    return '<div class="feed">' + html + '</div>';
  }

  // "Hoje treinaram 3 de 12" + quem foi.
  function resumoHtml(membros, feed) {
    var hoje = U.chaveDia(new Date()), ontem = U.chaveDia(new Date(Date.now() - 86400000));
    function quem(dia) {
      var ids = {};
      feed.forEach(function (a) { if (U.chaveDia(a.criado_em) === dia) ids[a.aluno_id] = a.aluno_nome; });
      return ids;
    }
    var h = quem(hoje), o = quem(ontem), nh = Object.keys(h).length, no = Object.keys(o).length;
    var total = membros ? membros.length : 0;
    return '<div class="card resumo-turma"><div class="grade grade-2">' +
        '<div class="stat destaque"><div class="valor">' + nh + (total ? '<small> de ' + total + '</small>' : '') + '</div><div class="rotulo">treinaram hoje</div></div>' +
        '<div class="stat"><div class="valor">' + no + '</div><div class="rotulo">treinaram ontem</div></div></div>' +
      (nh ? '<div class="fila-avatar mt">' + Object.keys(h).map(function (id) {
        return '<span class="quem" title="' + esc(h[id]) + '">' + U.avatar(h[id]) + '<span class="peq trunc">' + esc(h[id].split(' ')[0]) + '</span></span>';
      }).join('') + '</div>' : '<p class="sub peq" style="margin:12px 0 0">Ninguém treinou hoje ainda. Que tal ser o primeiro?</p>') +
      '</div>';
  }

  function membrosHtml(membros, opcoes) {
    opcoes = opcoes || {};
    if (!membros.length) return '<p class="sub">Nenhum integrante ainda.</p>';
    return '<div class="lista">' + membros.map(function (m) {
      return '<div class="item" style="cursor:default">' + U.avatar(m.nome) + '<div class="cresce"><div class="titulo trunc">' + esc(m.nome) + '</div>' +
        '<div class="sub peq">' + (m.ultimo_treino ? 'Último treino ' + U.relativo(m.ultimo_treino) : (m.compartilha ? 'Ainda sem treinos' : 'Atividades privadas')) + '</div></div>' +
        (opcoes.remover ? '<button class="btn btn-peq btn-perigo" data-remover="' + m.id + '" title="Tirar da turma">' + ic('x', 'p') + '</button>' : '') + '</div>';
    }).join('') + '</div>';
  }

  /* ---------- Aluno: #/turma ---------- */
  var selTurma = '';   // id da turma escolhida ('' = todas)

  App.rota('/turma', function (el) {
    var eu = API.perfil();
    return API.listarGrupos().then(function (grupos) {
      if (!grupos.length) {
        el.innerHTML = '<div class="pagina"><h1>Turma</h1><div class="card">' + U.vazio('alunos',
          'Você ainda não faz parte de nenhuma turma. Quando seu professor montar uma (ex.: a do seu grupo de treino), ela aparece aqui com o que a galera está treinando.') + '</div></div>';
        return;
      }
      if (selTurma && !grupos.some(function (g) { return g.id === selTurma; })) selTurma = '';
      if (!selTurma && grupos.length === 1) selTurma = grupos[0].id;

      function desenhar() {
        var g = grupos.filter(function (x) { return x.id === selTurma; })[0];
        el.innerHTML = '<div class="pagina"><h1>Turma</h1>' +
          (grupos.length > 1 ? '<div class="abas">' + [{ id: '', nome: 'Todas' }].concat(grupos).map(function (x) {
            return '<button type="button" class="aba ' + (x.id === selTurma ? 'ativa' : '') + '" data-g="' + x.id + '">' + esc(x.nome) + '</button>';
          }).join('') + '</div>' : '') +
          (g ? '<div class="card"><h2 style="margin:0">' + esc(g.nome) + '</h2>' + (g.descricao ? '<p class="sub" style="margin:4px 0 0">' + esc(g.descricao) + '</p>' : '') +
            '<div class="sub peq" style="margin-top:6px">' + g.qtd_membros + ' integrante' + (g.qtd_membros === 1 ? '' : 's') + '</div></div>' : '') +
          '<div id="turmaBox"><div class="spinner"></div></div>' +
          '<label class="card check-linha"><input type="checkbox" id="chkCompartilha" ' + (eu.compartilha_atividade === false ? '' : 'checked') + '>' +
            '<span><b>Aparecer nas atividades da turma</b><br><span class="sub peq">Desligue se não quiser que os colegas vejam seus treinos e recordes. Seu professor continua vendo.</span></span></label></div>';
        $$('[data-g]', el).forEach(function (b) { b.onclick = function () { selTurma = b.dataset.g; desenhar(); }; });
        $('#chkCompartilha', el).onchange = function (e) {
          API.definirCompartilhamento(e.target.checked).then(function () {
            U.toast(e.target.checked ? 'Seus treinos aparecem na turma.' : 'Seus treinos ficam privados.', 'ok');
            carregar();
          }).catch(function (er) { e.target.checked = !e.target.checked; U.erro(er); });
        };
        return carregar();

        function carregar() {
          var box = $('#turmaBox', el);
          return Promise.all([g ? API.listarMembrosGrupo(g.id) : Promise.resolve(null), g ? API.feedGrupo(g.id, 80) : API.feedComunidade(80)]).then(function (r) {
            var membros = r[0], feed = r[1];
            box.innerHTML = resumoHtml(membros, feed) + '<h2 style="margin:18px 0 6px">Atividades</h2>' + feedHtml(feed, eu.id) +
              (membros ? '<details class="card mt"><summary><b>Integrantes</b> <span class="sub">(' + membros.length + ')</span></summary><div class="mt">' + membrosHtml(membros) + '</div></details>' : '');
          }).catch(function (e) { box.innerHTML = '<div class="msg msg-erro">' + esc(e.message) + '</div>'; });
        }
      }
      return desenhar();
    });
  }, 'aluno');

  /* ---------- Equipe: #/turmas ---------- */
  function formTurma(g) {
    return U.modal({
      titulo: g ? 'Editar turma' : 'Nova turma',
      html: '<form><label>Nome da turma *</label><input name="nome" maxlength="60" value="' + esc(g && g.nome) + '" placeholder="Ex.: Bombeiros, Turma da manhã">' +
        '<label>Descrição (opcional)</label><textarea name="descricao" maxlength="300" placeholder="Horários, objetivo, desafio da semana...">' + esc(g && g.descricao) + '</textarea></form>',
      botoes: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
          var v = U.valoresForm(f);
          if (!v.nome) throw new Error('Informe o nome da turma.');
          v.id = g && g.id;
          return API.salvarGrupo(v);
        }
      }]
    });
  }

  App.rota('/turmas', function (el) {
    return API.listarGrupos().then(function (grupos) {
      el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Turmas' + U.info('Monte grupos (ex.: Bombeiros) e acompanhe quem está treinando. Os integrantes também veem as atividades uns dos outros.') + '</h1></div>' +
        '<button class="btn btn-primario" id="btnNovaTurma">' + ic('mais', 'p') + 'Nova turma</button></div><div id="listaTurmas">' +
        (grupos.length ? '<div class="spinner"></div>' : '<div class="card">' + U.vazio('alunos', 'Nenhuma turma ainda. Crie a primeira e adicione seus alunos.') + '</div>') + '</div></div>';
      $('#btnNovaTurma', el).onclick = function () {
        formTurma().then(function (id) { if (id && id !== true) App.ir('/turmas/' + id); }).catch(U.erro);
      };
      if (!grupos.length) return;
      return Promise.all(grupos.map(function (g) { return API.feedGrupo(g.id, 60).catch(function () { return []; }); })).then(function (feeds) {
        var hoje = U.chaveDia(new Date());
        if (!$('#listaTurmas', el)) return;   // saiu da tela antes de carregar
        $('#listaTurmas', el).innerHTML = '<div class="lista">' + grupos.map(function (g, i) {
          var ids = {};
          feeds[i].forEach(function (a) { if (U.chaveDia(a.criado_em) === hoje) ids[a.aluno_id] = 1; });
          var n = Object.keys(ids).length;
          return '<a class="item" href="#/turmas/' + g.id + '"><div class="letra">' + esc(String(g.nome).charAt(0).toUpperCase()) + '</div><div class="cresce">' +
            '<div class="titulo trunc">' + esc(g.nome) + '</div><div class="sub peq">' + g.qtd_membros + ' integrante' + (g.qtd_membros === 1 ? '' : 's') + '</div></div>' +
            (n ? '<span class="badge badge-ok">' + n + ' treinou' + (n > 1 ? 'ram' : '') + ' hoje</span>' : '<span class="badge">ninguém hoje</span>') + ic('direita', 'p chevron') + '</a>';
        }).join('') + '</div>';
      });
    });
  }, 'equipe');

  App.rota('/turmas/:id', function (el, params) {
    var eu = API.perfil();
    return API.listarGrupos().then(function (grupos) {
      var g = grupos.filter(function (x) { return x.id === params.id; })[0];
      if (!g) throw new Error('Turma não encontrada.');
      var pode = eu.papel === 'admin' || g.dono_id === eu.id;

      return Promise.all([API.listarMembrosGrupo(g.id), API.feedGrupo(g.id, 100)]).then(function (r) {
        var membros = r[0], feed = r[1];
        el.innerHTML = '<div class="pagina"><a class="voltar" href="#/turmas">' + ic('esquerda', 'p') + 'Turmas</a>' +
          '<div class="cabecalho-pagina"><div><h1>' + esc(g.nome) + '</h1>' + (g.descricao ? '<p class="sub">' + esc(g.descricao) + '</p>' : '') + '</div>' +
          (pode ? '<div class="btns"><button class="btn btn-peq" id="btnEditTurma">' + ic('editar', 'p') + 'Editar</button>' +
            '<button class="btn btn-peq btn-perigo" id="btnExcTurma">' + ic('lixo', 'p') + 'Excluir</button></div>' : '') + '</div>' +
          resumoHtml(membros, feed) +
          '<div class="linha entre mb mt"><h2 style="margin:0">Integrantes <span class="sub">(' + membros.length + ')</span></h2>' +
            (pode ? '<button class="btn btn-primario btn-peq" id="btnAddMembros">' + ic('mais', 'p') + 'Adicionar alunos</button>' : '') + '</div>' +
          membrosHtml(membros, { remover: pode }) +
          '<h2 style="margin:22px 0 6px">Atividades</h2>' + feedHtml(feed, eu.id) + '</div>';

        if (!pode) return;
        $('#btnEditTurma', el).onclick = function () { formTurma(g).then(function (ok) { if (ok) App.navegar(); }).catch(U.erro); };
        $('#btnExcTurma', el).onclick = function () {
          U.confirmar('Excluir turma', 'Excluir <b>' + esc(g.nome) + '</b>? Os alunos continuam com seus treinos; só a turma e o feed dela deixam de existir.', 'Excluir', true)
            .then(function (ok) { if (ok) return API.excluirGrupo(g.id).then(function () { U.toast('Turma excluída.', 'ok'); App.ir('/turmas'); }); }).catch(U.erro);
        };
        $$('[data-remover]', el).forEach(function (b) {
          b.onclick = function () {
            API.removerDoGrupo(g.id, b.dataset.remover).then(function () { App.navegar(); }).catch(U.erro);
          };
        });
        $('#btnAddMembros', el).onclick = function () { adicionarAlunos(g, membros).then(function (n) { if (n) App.navegar(); }).catch(U.erro); };
      });
    });
  }, 'equipe');

  function adicionarAlunos(g, membros) {
    return API.listarAlunos().then(function (alunos) {
      var ja = {};
      membros.forEach(function (m) { ja[m.id] = true; });
      // alunos desativados não aparecem na turma, então nem são oferecidos
      var livres = alunos.filter(function (a) { return a.ativo && !ja[a.id]; });
      if (!livres.length) throw new Error('Todos os seus alunos ativos já estão nesta turma.');
      return U.modal({
        titulo: 'Adicionar alunos',
        html: '<div class="busca mb">' + ic('busca') + '<input id="buscaAddTurma" type="search" placeholder="Filtrar por nome"></div>' +
          '<form id="listaAddTurma" style="max-height:48vh;overflow:auto">' + livres.map(function (a) {
            return '<label class="check-linha" data-nome="' + esc(chave(a.nome)) + '"><input type="checkbox" name="a_' + a.id + '" value="' + a.id + '"><span>' + esc(a.nome) + '</span></label>';
          }).join('') + '</form>',
        aoAbrir: function (m) {
          $('#buscaAddTurma', m).oninput = function (e) {
            var t = chave(e.target.value);
            $$('#listaAddTurma label', m).forEach(function (l) { l.classList.toggle('oculto', !!t && l.dataset.nome.indexOf(t) < 0); });
          };
        },
        botoes: [{ texto: 'Cancelar', valor: 0 }, {
          texto: ic('check', 'p') + 'Adicionar', classe: 'btn-primario', acao: function (m) {
            var ids = $$('#listaAddTurma input:checked', m).map(function (i) { return i.value; });
            if (!ids.length) throw new Error('Marque pelo menos um aluno.');
            return API.adicionarAoGrupo(g.id, ids).then(function () { U.toast(ids.length + ' aluno(s) adicionado(s).', 'ok'); return ids.length; });
          }
        }]
      });
    });
  }


  /* ================================================================
   * Testes físicos: o aluno registra e atualiza o resultado de cada teste
   * ================================================================ */
  // [nome, tipo, melhor] — melhor: 'max' (maior vence) ou 'min' (menor vence, como tempos de corrida)
  var TESTES = [
    ['100m corrida', 'tempo', 'min'], ['400m corrida', 'tempo', 'min'], ['800m corrida', 'tempo', 'min'], ['1600m corrida', 'tempo', 'min'],
    ['2400m corrida', 'tempo', 'min'], ['3000m corrida', 'tempo', 'min'], ['5 km', 'tempo', 'min'], ['10 km', 'tempo', 'min'],
    ['Cooper (12 min)', 'metros', 'max'], ['Flexão de braço', 'reps', 'max'], ['Abdominal remador', 'reps', 'max'], ['Abdominal (1 min)', 'reps', 'max'],
    ['Barra fixa', 'reps', 'max'], ['Prancha', 'tempo', 'max'], ['Salto horizontal', 'cm', 'max'], ['Salto vertical', 'cm', 'max'],
    ['Sentar e alcançar', 'cm', 'max']
  ];
  var TIPOS = { reps: 'Repetições', tempo: 'Tempo', metros: 'Distância (m)', cm: 'Altura/distância (cm)' };
  function infoTeste(nome, tipo) {
    var k = chave(nome), c = TESTES.filter(function (t) { return chave(t[0]) === k; })[0];
    return { tipo: c ? c[1] : tipo, melhor: c ? c[2] : (tipo === 'tempo' ? 'min' : 'max') };
  }
  function fmtTempo(seg) {
    seg = Number(seg);
    if (seg < 60) return String(Math.round(seg * 100) / 100).replace('.', ',') + 's';
    var h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), x = Math.round((seg % 60) * 10) / 10;
    var xs = (x < 10 ? '0' : '') + String(x).replace('.', ',');
    return h ? h + ':' + (m < 10 ? '0' : '') + m + ':' + xs : m + ':' + xs;
  }
  function fmtValor(v, tipo) {
    var n = Number(v);
    if (tipo === 'tempo') return fmtTempo(n);
    var t = String(Math.round(n * 100) / 100).replace('.', ',');
    return t + (tipo === 'reps' ? ' reps' : tipo === 'metros' ? ' m' : ' cm');
  }
  // "8:30" -> 510 | "1:02:10" -> 3730 | "13,5" -> 13,5 (segundos)
  function lerValor(txt, tipo) {
    txt = String(txt || '').trim().replace(',', '.');
    if (!txt) return null;
    if (tipo === 'tempo' && txt.indexOf(':') >= 0) {
      var p = txt.split(':').map(Number);
      if (p.some(function (n) { return !isFinite(n) || n < 0; }) || p.length > 3) return null;
      return p.reduce(function (a, n) { return a * 60 + n; }, 0);
    }
    var n = Number(txt);
    return isFinite(n) && n >= 0 ? n : null;
  }
  function partesTempo(v) {
    if (v === null || v === undefined || v === '') return { h: '', m: '', s: '' };
    var n = Number(v), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = Math.round((n % 60) * 100) / 100;
    return { h: h ? String(h) : '', m: (h || m) ? String(m) : '', s: String(x).replace('.', ',') };
  }
  function valorParaCampo(v, tipo) {
    if (v === null || v === undefined || v === '') return '';
    if (tipo !== 'tempo') return String(v).replace('.', ',');
    var n = Number(v);
    if (n < 60) return String(n).replace('.', ',');
    var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = Math.round((n % 60) * 10) / 10;
    return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (x < 10 ? '0' : '') + String(x).replace('.', ',');
  }

  function montarTestes(el, alunoId) {
    return API.listarTestes(alunoId).then(function (lista) {
      var grupos = {}, ordem = [];
      lista.forEach(function (t) {
        var k = chave(t.teste);
        if (!grupos[k]) { grupos[k] = { nome: t.teste, tipo: t.tipo, regs: [] }; ordem.push(k); }
        grupos[k].regs.push(t);
      });
      var porId = {}; lista.forEach(function (t) { porId[t.id] = t; });

      function desenhar() {
        el.innerHTML = '<div class="btns mb"><button class="btn btn-primario" id="btnNovoTeste">' + ic('mais', 'p') + 'Registrar resultado</button></div>' +
          (ordem.length ? ordem.map(function (k) {
            var g = grupos[k], inf = infoTeste(g.nome, g.tipo);
            var melhor = g.regs.reduce(function (b, r) { return !b || (inf.melhor === 'min' ? r.valor < b.valor : r.valor > b.valor) ? r : b; }, null);
            var ult = g.regs[0], ant = g.regs[1], dif = '';
            if (ant) {
              var d = Math.round((ult.valor - ant.valor) * 100) / 100;
              if (d) {
                var bom = inf.melhor === 'min' ? d < 0 : d > 0;
                dif = ' <span class="' + (bom ? 'dif-menos' : 'dif-mais') + '">' + (d > 0 ? '+' : '−') + fmtValor(Math.abs(d), g.tipo).replace(' reps', '') + '</span>';
              }
            }
            return '<div class="card"><div class="card-titulo"><h3>' + esc(g.nome) + '</h3>' +
              '<button class="btn btn-peq" data-novo="' + esc(g.nome) + '" data-tipo="' + g.tipo + '">' + ic('mais', 'p') + 'Atualizar</button></div>' +
              '<div class="linha" style="gap:18px;margin-bottom:8px"><div><div class="sub peq">Último</div><b style="font-size:1.4rem">' + fmtValor(ult.valor, g.tipo) + '</b>' + dif + '</div>' +
              '<div><div class="sub peq">' + ic('trofeu', 'p') + 'Melhor</div><b style="font-size:1.4rem;color:var(--acento)">' + fmtValor(melhor.valor, g.tipo) + '</b></div></div>' +
              '<div class="tabela-wrap"><table><tbody>' + g.regs.map(function (r) {
                return '<tr><td>' + U.dataBR(r.data) + (r.observacoes ? '<div class="sub peq" style="white-space:normal">' + esc(r.observacoes) + '</div>' : '') + '</td>' +
                  '<td class="num"><b>' + fmtValor(r.valor, r.tipo) + '</b>' + (r.id === melhor.id ? ' ' + ic('trofeu', 'p') : '') + '</td>' +
                  '<td><button class="btn btn-peq btn-fantasma" data-ed="' + r.id + '" aria-label="Editar">' + ic('editar', 'p') + '</button></td></tr>';
              }).join('') + '</tbody></table></div></div>';
          }).join('') : '<div class="card">' + U.vazio('regua', 'Nenhum teste registrado ainda. Toque em "Registrar resultado" (ex.: flexão 60 reps, 2400m em 8:30).') + '</div>');
        $('#btnNovoTeste', el).onclick = function () { editar(); };
        $$('[data-novo]', el).forEach(function (b) { b.onclick = function () { editar({ teste: b.dataset.novo, tipo: b.dataset.tipo }); }; });
        $$('[data-ed]', el).forEach(function (b) { b.onclick = function () { editar(porId[b.dataset.ed]); }; });
      }

      function editar(t) {
        t = t || {};
        var novo = !t.id, hoje = new Date().toISOString().slice(0, 10);
        var conhecido = t.teste && TESTES.some(function (x) { return chave(x[0]) === chave(t.teste); });
        var nomes = TESTES.map(function (x) { return x[0]; });
        ordem.forEach(function (k) { if (nomes.map(chave).indexOf(k) < 0) nomes.push(grupos[k].nome); });
        return U.modal({
          titulo: novo ? 'Registrar resultado' : 'Editar resultado',
          html: '<form class="campos">' +
            '<div class="inteiro"><label>Teste</label><input name="teste" id="tsNome" list="tsLista" maxlength="80" value="' + esc(t.teste || '') + '" placeholder="Ex.: Flexão de braço, 2400m corrida..." autocomplete="off"><datalist id="tsLista">' +
              nomes.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>' +
            '<div class="inteiro" id="tsTipoBox"' + (conhecido || t.tipo ? ' hidden' : '') + '><label>Como esse teste é medido?</label><select name="tipo" id="tsTipo">' +
              Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '"' + (k === (t.tipo || 'reps') ? ' selected' : '') + '>' + TIPOS[k] + '</option>'; }).join('') + '</select></div>' +
            '<div><label><span id="tsRotulo">Resultado</span><span id="tsInfo"></span></label>' +
              '<input name="valor" id="tsValor" inputmode="decimal" value="' + esc(novo || t.tipo === 'tempo' ? '' : valorParaCampo(t.valor, t.tipo)) + '" autocomplete="off">' +
              '<div class="tempo-campos" id="tsTempo" hidden>' +
                '<label>Horas<input name="th" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="0" value="' + esc(partesTempo(t.tipo === 'tempo' ? t.valor : '').h) + '" autocomplete="off"></label>' +
                '<label>Min<input name="tm" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="0" value="' + esc(partesTempo(t.tipo === 'tempo' ? t.valor : '').m) + '" autocomplete="off"></label>' +
                '<label>Seg<input name="ts" inputmode="decimal" maxlength="6" placeholder="0" value="' + esc(partesTempo(t.tipo === 'tempo' ? t.valor : '').s) + '" autocomplete="off"></label>' +
              '</div></div>' +
            '<div><label>Data</label><input type="date" name="data" value="' + esc(t.data || hoje) + '"></div>' +
            '<div class="inteiro"><label>Observação (opcional)</label><input name="observacoes" maxlength="500" value="' + esc(t.observacoes || '') + '" placeholder="Ex.: pista de atletismo, vento a favor..."></div></form>',
          botoes: [
            !novo ? { texto: ic('lixo', 'p') + 'Excluir', classe: 'btn-perigo', acao: function () {
              return U.confirmar('Excluir resultado', 'Excluir este resultado de <b>' + esc(t.teste) + '</b> (' + fmtValor(t.valor, t.tipo) + ')?', 'Excluir', true).then(function (ok) {
                if (!ok) return false;
                return API.excluirTeste(t.id);
              });
            } } : null,
            { texto: 'Cancelar', valor: null },
            { texto: 'Salvar', classe: 'btn-primario', acao: function (f) {
              var v = U.valoresForm(f), tipo = infoTeste(v.teste || '', v.tipo || 'reps').tipo;
              if (!String(v.teste || '').trim()) { U.toast('Escolha ou escreva o nome do teste.', 'erro'); return false; }
              var num;
              if (tipo === 'tempo') {
                var th = Number(v.th || 0), tm = Number(String(v.tm || '0')), ts = Number(String(v.ts || '0').replace(',', '.'));
                if (![th, tm, ts].every(function (n) { return isFinite(n) && n >= 0; }) || ts >= 60 && (v.tm || v.th) || tm >= 60 && v.th) { U.toast('Tempo inválido: segundos e minutos vão até 59.', 'erro'); return false; }
                num = th * 3600 + tm * 60 + ts;
                if (!num) { U.toast('Informe o tempo.', 'erro'); return false; }
              } else {
                num = lerValor(v.valor, tipo);
                if (num === null) { U.toast('Resultado inválido. Use só números.', 'erro'); return false; }
              }
              return API.salvarTeste({ id: t.id, aluno_id: alunoId, teste: v.teste, tipo: tipo, valor: num, data: v.data, observacoes: v.observacoes });
            } }
          ].filter(Boolean)
        }).then(function (r) { if (r) return montarTestes(el, alunoId); });
        // (os ajustes de rótulo/dica são ligados logo abaixo, depois que o modal abre)
      }
      desenhar();

      // Ajusta rótulo/dica conforme o teste escolhido (delegado no documento, pois o modal é criado depois).
      if (!el._testesLigado) {
        el._testesLigado = true;
        function ajustar() {
          var n = document.getElementById('tsNome'); if (!n) return;
          var box = document.getElementById('tsTipoBox'), sel = document.getElementById('tsTipo');
          var conhecido = TESTES.some(function (x) { return chave(x[0]) === chave(n.value); });
          var tipo = conhecido ? infoTeste(n.value).tipo : sel.value;
          if (box) box.hidden = conhecido;
          document.getElementById('tsRotulo').textContent = { reps: 'Repetições', tempo: 'Tempo', metros: 'Distância (metros)', cm: 'Centímetros' }[tipo];
          document.getElementById('tsValor').hidden = tipo === 'tempo';
          document.getElementById('tsTempo').hidden = tipo !== 'tempo';
          var inf = document.getElementById('tsInfo'), txt = tipo === 'tempo' ? 'Preencha horas, minutos e segundos. Ex.: 8:30 = 8 em Min e 30 em Seg. Para tempos curtos, só os segundos (pode usar vírgula: 13,5).' : '';
          if (inf && inf.dataset.t !== txt) { inf.dataset.t = txt; inf.innerHTML = txt ? U.info(txt) : ''; }
        }
        document.addEventListener('input', function (e) { if (e.target && (e.target.id === 'tsNome' || e.target.id === 'tsTipo')) ajustar(); });
        document.addEventListener('change', function (e) { if (e.target && (e.target.id === 'tsNome' || e.target.id === 'tsTipo')) ajustar(); });
        new MutationObserver(ajustar).observe(document.body, { childList: true });
      }
    });
  }

  window.Comunidade = { montarTestes: montarTestes, agruparCargas: agruparCargas, mapaCargas: mapaCargas, montarCargas: montarCargas, abasEvolucao: abasEvolucao };
})();
