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
        '<p class="sub peq">O recorde usa o primeiro número digitado na carga (ex.: "22,5 kg" vale 22,5). Textos sem número, como "peso corporal", não entram.' +
        (opcoes.professor ? ' Ao corrigir ou excluir uma carga, os recordes do exercício são recalculados.' : '') + '</p>';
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
    return '<div class="abas">' + [['/cargas', 'Cargas e recordes', 'trofeu'], ['/avaliacoes', 'Corpo (avaliações)', 'regua']].map(function (a) {
      return '<a class="aba ' + (a[0] === atual ? 'ativa' : '') + '" href="#' + a[0] + '">' + ic(a[2], 'p') + a[1] + '</a>';
    }).join('') + '</div>';
  }

  App.rota('/cargas', function (el) {
    var p = API.perfil();
    el.innerHTML = '<div class="pagina"><h1>Minha evolução</h1><p class="sub mb">Suas cargas e recordes, registrados sozinhos a cada treino.</p>' +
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
        el.innerHTML = '<div class="pagina"><h1>Turma</h1><p class="sub mb">Veja quem treinou e comemore junto.</p>' +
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
      el.innerHTML = '<div class="pagina"><div class="cabecalho-pagina"><div><h1>Turmas</h1>' +
        '<p class="sub">Monte grupos (ex.: Bombeiros) e acompanhe quem está treinando. Os integrantes também veem as atividades uns dos outros.</p></div>' +
        '<button class="btn btn-primario" id="btnNovaTurma">' + ic('mais', 'p') + 'Nova turma</button></div><div id="listaTurmas">' +
        (grupos.length ? '<div class="spinner"></div>' : '<div class="card">' + U.vazio('alunos', 'Nenhuma turma ainda. Crie a primeira e adicione seus alunos.') + '</div>') + '</div></div>';
      $('#btnNovaTurma', el).onclick = function () {
        formTurma().then(function (id) { if (id && id !== true) App.ir('/turmas/' + id); }).catch(U.erro);
      };
      if (!grupos.length) return;
      return Promise.all(grupos.map(function (g) { return API.feedGrupo(g.id, 60).catch(function () { return []; }); })).then(function (feeds) {
        var hoje = U.chaveDia(new Date());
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

  window.Comunidade = { agruparCargas: agruparCargas, mapaCargas: mapaCargas, montarCargas: montarCargas, abasEvolucao: abasEvolucao };
})();
