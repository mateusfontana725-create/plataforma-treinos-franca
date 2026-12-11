/* Página do professor: alunos e montagem de treinos. */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var API_URL = (CFG.API_URL || '').trim();
  var MODO_DEMO = !API_URL;
  var CHAVE_SENHA = 'treinos_admin_senha';
  var CHAVE_DEMO = 'treinos_demo_db'; // a página do aluno lê o mesmo banco no modo demo
  var CAMPOS = ['exercicio', 'series', 'repeticoes', 'carga', 'descanso', 'observacao', 'video'];

  var $ = function (id) { return document.getElementById(id); };

  var estado = {
    senha: null,
    alunos: [],
    atual: null,       // { aluno, treinos, original }
    abaAtiva: 0
  };

  /* =====================================================================
   * Utilitários
   * ===================================================================== */

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }
  function urlSegura(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }

  function sessaoLer() { try { return sessionStorage.getItem(CHAVE_SENHA); } catch (e) { return null; } }
  function sessaoGravar(v) { try { sessionStorage.setItem(CHAVE_SENHA, v); } catch (e) { /* ignora */ } }
  function sessaoApagar() { try { sessionStorage.removeItem(CHAVE_SENHA); } catch (e) { /* ignora */ } }

  var timerToast;
  function toast(texto, tipo) {
    var velho = document.querySelector('.toast');
    if (velho) velho.remove();
    var el = document.createElement('div');
    el.className = 'toast' + (tipo ? ' toast-' + tipo : '');
    el.setAttribute('role', 'status');
    el.textContent = texto;
    document.body.appendChild(el);
    clearTimeout(timerToast);
    timerToast = setTimeout(function () { el.remove(); }, tipo === 'erro' ? 5000 : 2600);
  }

  var cargas = 0;
  function carregando(liga, texto) {
    cargas += liga ? 1 : -1;
    if (cargas < 0) cargas = 0;
    $('carregandoTexto').textContent = texto || 'Carregando…';
    $('carregando').classList.toggle('oculto', cargas === 0);
  }

  function copiar(texto) {
    function alternativo() {
      var t = document.createElement('textarea');
      t.value = texto;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove();
      return ok ? Promise.resolve() : Promise.reject();
    }
    var p = (navigator.clipboard && window.isSecureContext)
      ? navigator.clipboard.writeText(texto).catch(alternativo)
      : alternativo();
    return p.then(function () { toast('Copiado!', 'ok'); },
      function () { window.prompt('Copie o texto abaixo:', texto); });
  }

  function linkAluno(codigo) {
    var base = new URL('./', location.href).href; // pasta do site (onde está o index.html)
    return base + '?codigo=' + encodeURIComponent(codigo);
  }
  function mensagemWhats(aluno) {
    return 'Olá, ' + aluno.nome.split(' ')[0] + '! Seu treino está aqui:\n' + linkAluno(aluno.codigo) +
      '\nSeu código de acesso: ' + aluno.codigo;
  }

  /* =====================================================================
   * Comunicação com o Apps Script
   * POST com text/plain para evitar o preflight de CORS.
   * ===================================================================== */

  function api(acao, dados, textoCarregando) {
    var corpo = Object.assign({}, dados || {}, { acao: acao, senha: estado.senha });
    carregando(true, textoCarregando);
    var p = MODO_DEMO
      ? new Promise(function (ok) { setTimeout(function () { ok(demoApi(clonar(corpo))); }, 250); })
      : fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(corpo),
        redirect: 'follow'
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    return p.then(function (res) {
      carregando(false);
      if (!res || typeof res !== 'object') throw new Error('Resposta inválida do servidor.');
      if (!res.ok && res.auth && acao !== 'login') {
        sairSemPerguntar(res.erro);
        var e = new Error(res.erro); e.tratado = true; throw e;
      }
      if (!res.ok) throw new Error(res.erro || 'Erro desconhecido.');
      return res;
    }, function (err) {
      carregando(false);
      throw new Error(err && /HTTP|fetch|network|Failed/i.test(String(err.message || err))
        ? 'Sem conexão com o servidor. Verifique a internet e a API_URL.'
        : (err.message || String(err)));
    });
  }

  function erro(e) {
    if (e && e.tratado) return;
    toast((e && e.message) || 'Erro.', 'erro');
  }

  /* =====================================================================
   * Telas
   * ===================================================================== */

  function mostrarTela(nome) {
    ['Login', 'Lista', 'Aluno'].forEach(function (t) {
      $('tela' + t).classList.toggle('oculto', t.toLowerCase() !== nome);
    });
    $('btnSair').classList.toggle('oculto', nome === 'login');
    $('barraSalvar').classList.toggle('oculto', nome !== 'aluno');
    window.scrollTo(0, 0);
  }

  /* ---------- Login ---------- */

  function entrar(senha, silencioso) {
    estado.senha = senha;
    return api('login', {}, 'Entrando…').then(function () {
      sessaoGravar(senha);
      $('senha').value = '';
      $('msgLogin').innerHTML = '';
      return carregarAlunos();
    }).catch(function (e) {
      estado.senha = null;
      sessaoApagar();
      mostrarTela('login');
      if (!silencioso) $('msgLogin').innerHTML = '<div class="msg msg-erro">' + esc(e.message) + '</div>';
    });
  }

  function sairSemPerguntar(motivo) {
    estado.senha = null;
    estado.atual = null;
    sessaoApagar();
    mostrarTela('login');
    $('msgLogin').innerHTML = motivo ? '<div class="msg msg-erro">' + esc(motivo) + '</div>' : '';
    atualizarBarra();
  }

  /* ---------- Lista de alunos ---------- */

  function carregarAlunos() {
    return api('listarAlunos', {}, 'Carregando alunos…').then(function (res) {
      estado.alunos = res.alunos || [];
      renderLista();
      if (!estado.atual) mostrarTela('lista');
    });
  }

  function renderLista() {
    var termo = norm($('busca').value);
    var inativos = $('mostrarInativos').checked;
    var lista = estado.alunos.filter(function (a) {
      if (!inativos && !a.ativo) return false;
      return !termo || norm(a.nome).indexOf(termo) >= 0 || norm(a.codigo).indexOf(termo) >= 0;
    }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });

    var ativos = estado.alunos.filter(function (a) { return a.ativo; }).length;
    $('totalAlunos').textContent = '(' + ativos + ' ativo' + (ativos === 1 ? '' : 's') + ')';

    if (!lista.length) {
      $('listaAlunos').innerHTML = '<div class="card vazio">' +
        (estado.alunos.length ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda. Toque em “+ Novo aluno”.') + '</div>';
      return;
    }
    $('listaAlunos').innerHTML = lista.map(function (a) {
      var q = a.qtdTreinos || 0;
      return '<button type="button" class="item-aluno' + (a.ativo ? '' : ' inativo') + '" data-codigo="' + esc(a.codigo) + '">' +
        '<div class="ia-corpo"><div class="ia-nome">' + esc(a.nome) +
        (a.ativo ? '' : ' <span class="badge badge-off">inativo</span>') + '</div>' +
        '<div class="sub">' + esc(a.codigo) + ' · ' + q + ' treino' + (q === 1 ? '' : 's') + '</div></div>' +
        '<span aria-hidden="true">›</span></button>';
    }).join('');
  }

  /* ---------- Aluno selecionado ---------- */

  function sujo() {
    return !!estado.atual && JSON.stringify(estado.atual.treinos) !== estado.atual.original;
  }

  function confirmarDescarte() {
    return !sujo() || window.confirm('Há alterações NÃO SALVAS nos treinos deste aluno. Descartar e continuar?');
  }

  function abrirAluno(codigo) {
    if (estado.atual && estado.atual.aluno.codigo !== codigo && !confirmarDescarte()) return Promise.resolve();
    return api('obterAluno', { codigo: codigo }, 'Carregando treinos…').then(function (res) {
      estado.atual = { aluno: res.aluno, treinos: res.treinos || [], original: JSON.stringify(res.treinos || []) };
      estado.abaAtiva = 0;
      renderAluno();
      renderTreinos();
      mostrarTela('aluno');
    }).catch(erro);
  }

  function renderAluno() {
    var a = estado.atual.aluno;
    $('cardAluno').innerHTML =
      '<div class="rotulo">Aluno</div>' +
      '<h1>' + esc(a.nome) + ' ' + (a.ativo ? '<span class="badge">ativo</span>' : '<span class="badge badge-off">inativo</span>') + '</h1>' +
      (a.objetivo ? '<p class="sub" style="margin:4px 0"><b>Objetivo:</b> ' + esc(a.objetivo) + '</p>' : '') +
      (a.observacoes ? '<p class="sub pre" style="margin:4px 0"><b>Obs.:</b> ' + esc(a.observacoes) + '</p>' : '') +
      '<div class="codigo-caixa"><span class="sub">Código</span><code>' + esc(a.codigo) + '</code>' +
        '<button class="btn btn-peq" type="button" data-acao="copiarCodigo">Copiar</button></div>' +
      '<div class="grupo-btn">' +
        '<button class="btn btn-peq" type="button" data-acao="copiarLink">📋 Copiar link + código</button>' +
        '<a class="btn btn-peq" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' +
          esc(encodeURIComponent(mensagemWhats(a))) + '">WhatsApp</a>' +
        '<button class="btn btn-peq" type="button" data-acao="editarAluno">✎ Editar dados</button>' +
        '<button class="btn btn-peq ' + (a.ativo ? 'btn-perigo' : '') + '" type="button" data-acao="alternarAtivo">' +
          (a.ativo ? 'Desativar' : 'Ativar') + '</button>' +
      '</div>';
  }

  function renderTreinos() {
    var treinos = estado.atual.treinos;
    if (estado.abaAtiva >= treinos.length) estado.abaAtiva = Math.max(0, treinos.length - 1);

    $('abasTreino').innerHTML = treinos.map(function (t, i) {
      return '<button type="button" role="tab" class="aba' + (i === estado.abaAtiva ? ' ativa' : '') +
        '" data-aba="' + i + '" aria-selected="' + (i === estado.abaAtiva) + '">' + esc(t.nome) +
        ' <small>(' + t.exercicios.length + ')</small></button>';
    }).join('') + '<button type="button" class="aba aba-nova" data-acao="novoTreino">+ Treino</button>';

    if (!treinos.length) {
      $('areaTreino').innerHTML = '<div class="card vazio">Este aluno ainda não tem treinos.<br><br>' +
        '<div class="grupo-btn" style="justify-content:center">' +
        '<button class="btn btn-primario" type="button" data-acao="novoTreino">+ Criar treino</button>' +
        '<button class="btn" type="button" data-acao="importar">Importar de outro aluno</button></div></div>';
      atualizarBarra();
      return;
    }

    var t = treinos[estado.abaAtiva];
    var n = t.exercicios.length;
    var html = '<div class="barra-treino">' +
      '<button class="btn btn-peq" type="button" data-acao="renomearTreino">✎ Renomear</button>' +
      '<button class="btn btn-peq" type="button" data-acao="duplicarTreino">⧉ Duplicar</button>' +
      '<button class="btn btn-peq" type="button" data-acao="copiarParaAluno">→ Copiar p/ aluno</button>' +
      '<button class="btn btn-peq" type="button" data-acao="importar">← Importar</button>' +
      '<button class="btn btn-peq btn-perigo" type="button" data-acao="excluirTreino">🗑 Excluir treino</button>' +
      '</div>';

    if (!n) html += '<div class="card vazio">Nenhum exercício neste treino ainda.</div>';

    html += t.exercicios.map(function (ex, i) {
      var pilulas = [['Séries', ex.series], ['Reps', ex.repeticoes], ['Carga', ex.carga], ['Desc.', ex.descanso]]
        .filter(function (p) { return p[1]; })
        .map(function (p) { return '<span class="pilula"><b>' + p[0] + '</b>' + esc(p[1]) + '</span>'; }).join('');
      var video = urlSegura(ex.video);
      return '<article class="ex">' +
        '<div class="ex-num">' + (i + 1) + '</div>' +
        '<div class="ex-corpo">' +
          '<div class="ex-nome">' + esc(ex.exercicio) + '</div>' +
          (pilulas ? '<div class="ex-dados">' + pilulas + '</div>' : '') +
          (ex.observacao ? '<div class="ex-obs">' + esc(ex.observacao) + '</div>' : '') +
          (video ? '<a class="ex-video" href="' + esc(video) + '" target="_blank" rel="noopener noreferrer">▶ vídeo</a>' : '') +
        '</div>' +
        '<div class="ex-acoes">' +
          '<div class="ex-acoes-linha">' +
            '<button class="btn btn-icone" type="button" data-acao="subir" data-ex="' + i + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="btn btn-icone" type="button" data-acao="descer" data-ex="' + i + '" aria-label="Descer"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
          '</div>' +
          '<div class="ex-acoes-linha">' +
            '<button class="btn btn-icone" type="button" data-acao="editarEx" data-ex="' + i + '" aria-label="Editar">✎</button>' +
            '<button class="btn btn-icone btn-perigo" type="button" data-acao="excluirEx" data-ex="' + i + '" aria-label="Excluir">🗑</button>' +
          '</div>' +
        '</div></article>';
    }).join('');

    html += '<button class="btn btn-primario btn-bloco" type="button" data-acao="novoEx" style="margin-top:4px">+ Adicionar exercício</button>';
    $('areaTreino').innerHTML = html;
    atualizarBarra();
  }

  function atualizarBarra() {
    var s = sujo();
    $('barraSalvar').classList.toggle('sujo', s);
    $('estadoSalvar').textContent = s ? '● Alterações não salvas' : '✓ Tudo salvo';
    $('btnSalvar').disabled = !s;
    $('btnDescartar').classList.toggle('oculto', !s);
  }

  function alterou() { renderTreinos(); }

  /* ---------- Treinos (edição local até Salvar) ---------- */

  function treinoAtual() { return estado.atual.treinos[estado.abaAtiva]; }

  function nomeTreinoExiste(nome, ignorar) {
    return estado.atual.treinos.some(function (t, i) { return i !== ignorar && norm(t.nome) === norm(nome); });
  }

  function proximaLetra() {
    var usadas = estado.atual.treinos.map(function (t) { return norm(t.nome).charAt(0); });
    for (var c = 65; c <= 90; c++) {
      var l = String.fromCharCode(c);
      if (usadas.indexOf(l.toLowerCase()) < 0) return l;
    }
    return '';
  }

  function pedirNomeTreino(titulo, inicial, ignorar) {
    var nome = window.prompt(titulo + '\n(ex.: "A - Peito e Tríceps")', inicial);
    if (nome === null) return null;
    nome = nome.trim().replace(/\s+/g, ' ');
    if (!nome) { toast('O nome do treino não pode ficar vazio.', 'erro'); return null; }
    if (nomeTreinoExiste(nome, ignorar)) { toast('Já existe um treino com esse nome.', 'erro'); return null; }
    return nome;
  }

  function nomeCopia(nome) {
    var novo = nome + ' (cópia)';
    while (nomeTreinoExiste(novo)) novo += ' (cópia)';
    return novo;
  }

  var acoesTreino = {
    novoTreino: function () {
      var l = proximaLetra();
      var nome = pedirNomeTreino('Nome do novo treino:', l ? l + ' - ' : '');
      if (!nome) return;
      estado.atual.treinos.push({ nome: nome, exercicios: [] });
      estado.abaAtiva = estado.atual.treinos.length - 1;
      alterou();
      abrirModalExercicio(-1);
    },
    renomearTreino: function () {
      var t = treinoAtual();
      var nome = pedirNomeTreino('Novo nome do treino:', t.nome, estado.abaAtiva);
      if (!nome) return;
      t.nome = nome;
      alterou();
    },
    duplicarTreino: function () {
      var t = treinoAtual();
      estado.atual.treinos.splice(estado.abaAtiva + 1, 0, { nome: nomeCopia(t.nome), exercicios: clonar(t.exercicios) });
      estado.abaAtiva++;
      alterou();
      toast('Treino duplicado. Renomeie se quiser e toque em Salvar.', 'ok');
    },
    excluirTreino: function () {
      var t = treinoAtual();
      if (!window.confirm('Excluir o treino "' + t.nome + '" com ' + t.exercicios.length + ' exercício(s)?\n(Só vale depois de Salvar.)')) return;
      estado.atual.treinos.splice(estado.abaAtiva, 1);
      if (estado.abaAtiva > 0) estado.abaAtiva--;
      alterou();
    },
    subir: function (i) { mover(i, -1); },
    descer: function (i) { mover(i, 1); },
    editarEx: function (i) { abrirModalExercicio(i); },
    novoEx: function () { abrirModalExercicio(-1); },
    excluirEx: function (i) {
      var ex = treinoAtual().exercicios[i];
      if (!window.confirm('Excluir "' + ex.exercicio + '"?')) return;
      treinoAtual().exercicios.splice(i, 1);
      alterou();
    },
    copiarParaAluno: function () { abrirModalCopiar(); },
    importar: function () { abrirModalImportar(); },
    copiarCodigo: function () { copiar(estado.atual.aluno.codigo); },
    copiarLink: function () { copiar(mensagemWhats(estado.atual.aluno)); },
    editarAluno: function () { abrirModalAluno(estado.atual.aluno); },
    alternarAtivo: function () {
      var a = estado.atual.aluno;
      if (a.ativo && !window.confirm('Desativar ' + a.nome + '? O aluno não conseguirá mais ver o treino.')) return;
      salvarAluno(a.codigo, { nome: a.nome, objetivo: a.objetivo, observacoes: a.observacoes, ativo: !a.ativo });
    }
  };

  function mover(i, d) {
    var exs = treinoAtual().exercicios;
    var j = i + d;
    if (j < 0 || j >= exs.length) return;
    var tmp = exs[i]; exs[i] = exs[j]; exs[j] = tmp;
    alterou();
  }

  function salvarTreinos() {
    if (!sujo()) return Promise.resolve(true);
    var treinos = estado.atual.treinos;
    var vazios = treinos.filter(function (t) { return !t.exercicios.length; });
    if (vazios.length && !window.confirm('Treinos sem exercícios não são gravados na planilha e vão sumir:\n• ' +
      vazios.map(function (t) { return t.nome; }).join('\n• ') + '\n\nSalvar mesmo assim?')) return Promise.resolve(false);

    var codigo = estado.atual.aluno.codigo;
    var nomeAba = (treinos[estado.abaAtiva] || {}).nome;
    return api('salvarTreinos', { codigo: codigo, treinos: treinos }, 'Salvando…').then(function (res) {
      if (!estado.atual || estado.atual.aluno.codigo !== codigo) return true;
      estado.atual.treinos = res.treinos || [];
      estado.atual.original = JSON.stringify(estado.atual.treinos);
      var idx = estado.atual.treinos.map(function (t) { return t.nome; }).indexOf(nomeAba);
      estado.abaAtiva = idx >= 0 ? idx : 0;
      atualizarQtdTreinos(codigo, estado.atual.treinos.length);
      renderTreinos();
      toast('Treinos salvos com sucesso!', 'ok');
      return true;
    }).catch(function (e) { erro(e); return false; });
  }

  function atualizarQtdTreinos(codigo, qtd) {
    estado.alunos.forEach(function (a) { if (a.codigo === codigo) a.qtdTreinos = qtd; });
    renderLista();
  }

  /* =====================================================================
   * Modais
   * ===================================================================== */

  var aoFecharModal = null;
  function abrirModal(html) {
    $('modal').innerHTML = html;
    $('modalFundo').classList.remove('oculto');
    document.body.style.overflow = 'hidden';
    var foco = $('modal').querySelector('[autofocus]') || $('modal').querySelector('input, select, textarea');
    if (foco) setTimeout(function () { foco.focus(); }, 50);
  }
  function fecharModal() {
    $('modalFundo').classList.add('oculto');
    $('modal').innerHTML = '';
    document.body.style.overflow = '';
    if (aoFecharModal) { var f = aoFecharModal; aoFecharModal = null; f(); }
  }
  function modalAberto() { return !$('modalFundo').classList.contains('oculto'); }

  /* ---------- Exercício ---------- */

  function sugestoesExercicios() {
    var nomes = {};
    estado.atual.treinos.forEach(function (t) {
      t.exercicios.forEach(function (ex) { if (ex.exercicio) nomes[ex.exercicio] = true; });
    });
    return Object.keys(nomes).sort();
  }

  function abrirModalExercicio(indice) {
    var novo = indice < 0;
    var ex = novo ? {} : treinoAtual().exercicios[indice];
    var campo = function (id, rotulo, extra) {
      return '<div><label for="f_' + id + '">' + rotulo + '</label><input id="f_' + id + '" name="' + id +
        '" value="' + esc(ex[id] || '') + '" maxlength="200" ' + (extra || '') + '></div>';
    };
    abrirModal(
      '<h3>' + (novo ? 'Novo exercício' : 'Editar exercício') + '</h3>' +
      '<p class="sub" style="margin:0">Treino: ' + esc(treinoAtual().nome) + '</p>' +
      '<form id="formEx" autocomplete="off">' +
        campo('exercicio', 'Exercício *', 'required list="listaNomesEx" autofocus') +
        '<datalist id="listaNomesEx">' + sugestoesExercicios().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
        '<div class="linha-form">' +
          campo('series', 'Séries', 'inputmode="numeric" placeholder="4"') +
          campo('repeticoes', 'Repetições', 'placeholder="10-12"') +
          campo('carga', 'Carga', 'placeholder="20 kg"') +
          campo('descanso', 'Descanso', 'placeholder="60s"') +
        '</div>' +
        '<label for="f_observacao">Observação</label><textarea id="f_observacao" name="observacao" maxlength="500">' + esc(ex.observacao || '') + '</textarea>' +
        campo('video', 'Link do vídeo', 'type="url" inputmode="url" placeholder="https://…"') +
        '<div class="modal-acoes">' +
          '<button class="btn btn-fantasma" type="button" data-fechar>Cancelar</button>' +
          (novo ? '<button class="btn" type="submit" data-outro="1">Salvar e adicionar outro</button>' : '') +
          '<button class="btn btn-primario" type="submit">' + (novo ? 'Adicionar' : 'Aplicar') + '</button>' +
        '</div>' +
      '</form>'
    );
    var querOutro = false; // fallback para navegadores sem ev.submitter
    $('formEx').addEventListener('click', function (ev) {
      if (ev.target.closest('button[type="submit"]')) querOutro = !!ev.target.closest('[data-outro]');
    });
    $('formEx').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var dados = {};
      CAMPOS.forEach(function (c) { dados[c] = f.elements[c].value.trim(); });
      if (!dados.exercicio) { toast('Informe o nome do exercício.', 'erro'); return; }
      if (dados.video && !urlSegura(dados.video)) { toast('O link do vídeo deve começar com http:// ou https://', 'erro'); return; }
      var outro = ev.submitter ? !!ev.submitter.getAttribute('data-outro') : querOutro;
      if (novo) treinoAtual().exercicios.push(dados);
      else treinoAtual().exercicios[indice] = dados;
      fecharModal();
      alterou();
      if (outro) { toast('Exercício adicionado.', 'ok'); abrirModalExercicio(-1); }
    });
  }

  /* ---------- Aluno (novo / editar) ---------- */

  function abrirModalAluno(aluno) {
    var novo = !aluno;
    aluno = aluno || { nome: '', objetivo: '', observacoes: '', ativo: true };
    abrirModal(
      '<h3>' + (novo ? 'Novo aluno' : 'Editar aluno') + '</h3>' +
      (novo ? '<p class="sub" style="margin:0">O código de acesso é gerado automaticamente.</p>' : '') +
      '<form id="formAluno" autocomplete="off">' +
        '<label for="a_nome">Nome completo *</label><input id="a_nome" name="nome" required maxlength="100" autofocus value="' + esc(aluno.nome) + '">' +
        '<label for="a_obj">Objetivo</label><input id="a_obj" name="objetivo" maxlength="200" placeholder="Hipertrofia, emagrecimento…" value="' + esc(aluno.objetivo) + '">' +
        '<label for="a_obs">Observações</label><textarea id="a_obs" name="observacoes" maxlength="1000" placeholder="Lesões, restrições…">' + esc(aluno.observacoes) + '</textarea>' +
        '<label class="check"><input type="checkbox" name="ativo"' + (aluno.ativo ? ' checked' : '') + '> Ativo (consegue ver o treino)</label>' +
        '<div class="modal-acoes">' +
          '<button class="btn btn-fantasma" type="button" data-fechar>Cancelar</button>' +
          '<button class="btn btn-primario" type="submit">' + (novo ? 'Cadastrar' : 'Salvar dados') + '</button>' +
        '</div>' +
      '</form>'
    );
    $('formAluno').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var dados = {
        nome: f.elements.nome.value.trim().replace(/\s+/g, ' '),
        objetivo: f.elements.objetivo.value.trim(),
        observacoes: f.elements.observacoes.value.trim(),
        ativo: f.elements.ativo.checked
      };
      if (!dados.nome) { toast('Informe o nome.', 'erro'); return; }
      salvarAluno(novo ? '' : aluno.codigo, dados, true);
    });
  }

  function salvarAluno(codigo, dados, fecharAoSalvar) {
    return api('salvarAluno', { codigo: codigo, aluno: dados }, 'Salvando aluno…').then(function (res) {
      if (fecharAoSalvar) fecharModal();
      var salvo = res.aluno;
      var existente = estado.alunos.filter(function (a) { return a.codigo === salvo.codigo; })[0];
      if (existente) Object.assign(existente, salvo);
      else estado.alunos.push(Object.assign({ qtdTreinos: 0 }, salvo));
      renderLista();
      if (!codigo) {
        toast('Aluno cadastrado! Código: ' + salvo.codigo, 'ok');
        return abrirAluno(salvo.codigo);
      }
      if (estado.atual && estado.atual.aluno.codigo === salvo.codigo) {
        Object.assign(estado.atual.aluno, salvo);
        renderAluno();
      }
      toast('Dados do aluno salvos.', 'ok');
    }).catch(erro);
  }

  /* ---------- Copiar treino para outro aluno (no servidor) ---------- */

  function opcoesOutrosAlunos() {
    return estado.alunos
      .filter(function (a) { return a.codigo !== estado.atual.aluno.codigo; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); })
      .map(function (a) {
        return '<option value="' + esc(a.codigo) + '">' + esc(a.nome) + (a.ativo ? '' : ' (inativo)') + '</option>';
      }).join('');
  }

  function abrirModalCopiar() {
    if (sujo()) {
      if (!window.confirm('Para copiar, primeiro é preciso salvar as alterações deste aluno. Salvar agora?')) return;
      salvarTreinos().then(function (ok) { if (ok && !sujo()) abrirModalCopiar(); });
      return;
    }
    var opcoes = opcoesOutrosAlunos();
    if (!opcoes) { toast('Cadastre outro aluno primeiro.', 'erro'); return; }
    var t = treinoAtual();
    abrirModal(
      '<h3>Copiar para outro aluno</h3>' +
      '<form id="formCopiar">' +
        '<label for="c_dest">Aluno de destino</label><select id="c_dest" name="destino" required>' + opcoes + '</select>' +
        '<label>O que copiar</label>' +
        '<label class="check"><input type="radio" name="escopo" value="um" checked> Só o treino “' + esc(t.nome) + '”</label>' +
        '<label class="check"><input type="radio" name="escopo" value="todos"> Todos os treinos (' + estado.atual.treinos.length + ')</label>' +
        '<label>Como</label>' +
        '<label class="check"><input type="radio" name="modo" value="adicionar" checked> Adicionar aos treinos do destino</label>' +
        '<label class="check"><input type="radio" name="modo" value="substituir"> Substituir TODOS os treinos do destino</label>' +
        '<div class="modal-acoes">' +
          '<button class="btn btn-fantasma" type="button" data-fechar>Cancelar</button>' +
          '<button class="btn btn-primario" type="submit">Copiar</button>' +
        '</div>' +
      '</form>'
    );
    $('formCopiar').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var destino = f.elements.destino.value;
      var nomeDest = f.elements.destino.options[f.elements.destino.selectedIndex].text;
      var modo = f.elements.modo.value;
      if (modo === 'substituir' && !window.confirm('Isso APAGA todos os treinos atuais de ' + nomeDest + '. Continuar?')) return;
      api('copiarTreinos', {
        codigoOrigem: estado.atual.aluno.codigo,
        codigoDestino: destino,
        treinos: f.elements.escopo.value === 'um' ? [t.nome] : [],
        modo: modo
      }, 'Copiando…').then(function (res) {
        fecharModal();
        toast(res.quantidade + ' treino(s) copiado(s) para ' + res.destino + '.', 'ok');
        return carregarAlunos();
      }).catch(erro);
    });
  }

  /* ---------- Importar treinos de outro aluno (para a edição atual) ---------- */

  function abrirModalImportar() {
    var opcoes = opcoesOutrosAlunos();
    if (!opcoes) { toast('Não há outros alunos.', 'erro'); return; }
    abrirModal(
      '<h3>Importar de outro aluno</h3>' +
      '<p class="sub" style="margin:0">Os treinos escolhidos entram aqui; depois toque em Salvar.</p>' +
      '<form id="formImportar">' +
        '<label for="i_orig">Copiar de</label><select id="i_orig" name="origem"><option value="">Escolha…</option>' + opcoes + '</select>' +
        '<div id="i_lista"></div>' +
        '<div class="modal-acoes">' +
          '<button class="btn btn-fantasma" type="button" data-fechar>Cancelar</button>' +
          '<button class="btn btn-primario" type="submit" id="i_ok" disabled>Importar</button>' +
        '</div>' +
      '</form>'
    );
    var origemTreinos = [];
    $('i_orig').addEventListener('change', function (ev) {
      var cod = ev.target.value;
      origemTreinos = [];
      $('i_lista').innerHTML = '';
      $('i_ok').disabled = true;
      if (!cod) return;
      api('obterAluno', { codigo: cod }, 'Carregando…').then(function (res) {
        if (!modalAberto() || !$('i_lista')) return;
        origemTreinos = res.treinos || [];
        if (!origemTreinos.length) { $('i_lista').innerHTML = '<p class="sub">Esse aluno não tem treinos.</p>'; return; }
        $('i_lista').innerHTML = '<label>Treinos</label>' + origemTreinos.map(function (t, i) {
          return '<label class="check"><input type="checkbox" name="t" value="' + i + '" checked> ' +
            esc(t.nome) + ' <span class="sub">(' + t.exercicios.length + ')</span></label>';
        }).join('');
        $('i_ok').disabled = false;
      }).catch(erro);
    });
    $('formImportar').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var marcados = Array.prototype.slice.call(ev.target.querySelectorAll('input[name="t"]:checked'));
      if (!marcados.length) { toast('Marque pelo menos um treino.', 'erro'); return; }
      marcados.forEach(function (cb) {
        var t = origemTreinos[Number(cb.value)];
        var nome = nomeTreinoExiste(t.nome) ? nomeCopia(t.nome) : t.nome;
        estado.atual.treinos.push({ nome: nome, exercicios: clonar(t.exercicios) });
      });
      estado.abaAtiva = estado.atual.treinos.length - 1;
      fecharModal();
      alterou();
      toast(marcados.length + ' treino(s) importado(s). Toque em Salvar.', 'ok');
    });
  }

  /* =====================================================================
   * Eventos
   * ===================================================================== */

  $('formLogin').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var s = $('senha').value;
    if (s) entrar(s);
  });

  $('btnSair').addEventListener('click', function () {
    if (!confirmarDescarte()) return;
    sairSemPerguntar();
  });

  $('busca').addEventListener('input', renderLista);
  $('mostrarInativos').addEventListener('change', renderLista);
  $('btnRecarregar').addEventListener('click', function () { carregarAlunos().catch(erro); });
  $('btnNovoAluno').addEventListener('click', function () { abrirModalAluno(null); });

  $('listaAlunos').addEventListener('click', function (ev) {
    var b = ev.target.closest('.item-aluno');
    if (b) abrirAluno(b.getAttribute('data-codigo'));
  });

  $('btnVoltar').addEventListener('click', function () {
    if (!confirmarDescarte()) return;
    estado.atual = null;
    mostrarTela('lista');
    renderLista();
  });

  $('btnSalvar').addEventListener('click', salvarTreinos);
  $('btnDescartar').addEventListener('click', function () {
    if (!window.confirm('Descartar as alterações e voltar ao que está salvo?')) return;
    estado.atual.treinos = JSON.parse(estado.atual.original);
    renderTreinos();
  });

  // Ações dentro do card do aluno e da área de treinos (delegação)
  function delegar(ev) {
    var aba = ev.target.closest('[data-aba]');
    if (aba) { estado.abaAtiva = Number(aba.getAttribute('data-aba')); renderTreinos(); return; }
    var b = ev.target.closest('[data-acao]');
    if (!b || b.disabled) return;
    var fn = acoesTreino[b.getAttribute('data-acao')];
    if (fn) fn(Number(b.getAttribute('data-ex')));
  }
  $('cardAluno').addEventListener('click', delegar);
  $('abasTreino').addEventListener('click', delegar);
  $('areaTreino').addEventListener('click', delegar);

  $('modalFundo').addEventListener('click', function (ev) {
    if (ev.target === $('modalFundo') || ev.target.closest('[data-fechar]')) fecharModal();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && modalAberto()) fecharModal();
  });

  window.addEventListener('beforeunload', function (ev) {
    if (sujo()) { ev.preventDefault(); ev.returnValue = ''; return ''; }
  });

  /* =====================================================================
   * Modo demonstração (API_URL vazio): imita o Apps Script no navegador.
   * Os dados ficam no localStorage e a página do aluno também os enxerga.
   * ===================================================================== */

  function demoDb() {
    var db = null;
    try { db = JSON.parse(localStorage.getItem(CHAVE_DEMO) || 'null'); } catch (e) { db = null; }
    return db || {
      alunos: [
        { nome: 'Aluno Demonstração', codigo: 'demo', objetivo: 'Hipertrofia', observacoes: 'Beber bastante água.', ativo: true },
        { nome: 'Maria Souza', codigo: 'maria512', objetivo: 'Emagrecimento', observacoes: '', ativo: true }
      ],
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
  }
  function demoSalvar(db) { try { localStorage.setItem(CHAVE_DEMO, JSON.stringify(db)); } catch (e) { /* ignora */ } }

  function demoApi(d) {
    if (d.senha !== 'demo') return { ok: false, auth: true, erro: 'Senha incorreta. (No modo demonstração a senha é "demo".)' };
    var db = demoDb();
    var achar = function (c) {
      c = String(c || '').toLowerCase();
      return db.alunos.filter(function (a) { return a.codigo.toLowerCase() === c; })[0];
    };
    switch (d.acao) {
      case 'login': return { ok: true };
      case 'listarAlunos':
        return { ok: true, alunos: db.alunos.map(function (a) {
          return Object.assign({}, a, { qtdTreinos: (db.treinos[a.codigo] || []).length });
        }) };
      case 'obterAluno': {
        var a = achar(d.codigo);
        if (!a) return { ok: false, erro: 'Aluno não encontrado.' };
        return { ok: true, aluno: a, treinos: db.treinos[a.codigo] || [] };
      }
      case 'salvarAluno': {
        var atual = d.codigo ? achar(d.codigo) : null;
        if (d.codigo && !atual) return { ok: false, erro: 'Aluno não encontrado.' };
        var rep = db.alunos.some(function (x) { return norm(x.nome) === norm(d.aluno.nome) && x !== atual; });
        if (rep) return { ok: false, erro: 'Já existe um aluno com o nome "' + d.aluno.nome + '". Use um nome diferente (ex.: com sobrenome).' };
        var v = { nome: d.aluno.nome, objetivo: d.aluno.objetivo || '', observacoes: d.aluno.observacoes || '', ativo: d.aluno.ativo !== false };
        if (atual) { Object.assign(atual, v); v.codigo = atual.codigo; }
        else {
          var base = norm(v.nome.split(' ')[0]).replace(/[^a-z]/g, '').slice(0, 12) || 'aluno';
          do { v.codigo = base + (100 + Math.floor(Math.random() * 900)); } while (achar(v.codigo));
          db.alunos.push(v);
        }
        demoSalvar(db);
        return { ok: true, aluno: v };
      }
      case 'salvarTreinos': {
        var al = achar(d.codigo);
        if (!al) return { ok: false, erro: 'Aluno não encontrado.' };
        // igual ao servidor: treino sem exercício não é gravado
        db.treinos[al.codigo] = (d.treinos || []).filter(function (t) { return t.exercicios.length; });
        demoSalvar(db);
        return { ok: true, treinos: db.treinos[al.codigo] };
      }
      case 'copiarTreinos': {
        var o = achar(d.codigoOrigem), de = achar(d.codigoDestino);
        if (!o || !de) return { ok: false, erro: 'Aluno de origem ou destino não encontrado.' };
        var cop = (db.treinos[o.codigo] || []).filter(function (t) {
          return !d.treinos || !d.treinos.length || d.treinos.indexOf(t.nome) >= 0;
        });
        if (!cop.length) return { ok: false, erro: 'Nenhum treino para copiar.' };
        var res = d.modo === 'substituir' ? [] : (db.treinos[de.codigo] || []);
        cop.forEach(function (t) {
          var nome = t.nome;
          while (res.some(function (x) { return norm(x.nome) === norm(nome); })) nome += ' (cópia)';
          res.push({ nome: nome, exercicios: clonar(t.exercicios) });
        });
        db.treinos[de.codigo] = res;
        demoSalvar(db);
        return { ok: true, destino: de.nome, quantidade: cop.length };
      }
      default: return { ok: false, erro: 'Ação desconhecida.' };
    }
  }

  /* =====================================================================
   * Início
   * ===================================================================== */

  if (MODO_DEMO) {
    $('badgeDemo').classList.remove('oculto');
    $('dicaDemo').classList.remove('oculto');
  }
  if (CFG.NOME_ACADEMIA) document.title = 'Professor · ' + CFG.NOME_ACADEMIA;

  var salva = sessaoLer();
  if (salva) entrar(salva, true);
  else mostrarTela('login');
})();
