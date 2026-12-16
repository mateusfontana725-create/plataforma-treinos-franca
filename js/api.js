/*
 * Camada de dados. Duas implementações com a MESMA interface:
 *   - Supabase (quando js/config.js tem SUPABASE_URL e SUPABASE_ANON_KEY)
 *   - Demonstração (dados só no navegador, para testar sem configurar nada)
 * As telas (app.js, admin.js, aluno.js) só conversam com window.API.
 */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var URL_SB = String(CFG.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  var CHAVE_SB = String(CFG.SUPABASE_ANON_KEY || '').trim();
  var DOMINIO = String(CFG.DOMINIO_LOGIN || 'alunos.treinosfranca.app').trim().toLowerCase();
  var MODO_DEMO = !(URL_SB && CHAVE_SB);

  var CAMPOS_EX = ['exercicio', 'series', 'repeticoes', 'carga', 'descanso', 'metodo', 'observacao', 'video_url', 'tipo', 'junto', 'distancia', 'duracao', 'ritmo', 'estilo'];

  /* Modalidades de treino: cada uma tem os seus campos.
   * campos: o que aparece no formulário (campo do banco, rótulo, exemplo)
   * texto:  ordem das colunas no texto colado (separado por ;)
   * biblioteca: usa a biblioteca de exercícios (musculação e funcional)  | cargaSessao: o aluno informa a carga que usou */
  var MODALIDADES = {
    musculacao: { nome: 'Musculação', item: 'Exercício', itens: 'exercícios', ph: 'Nome do exercício (busca na biblioteca)', biblioteca: true, cargaSessao: true, extras: ['tipo', 'junto', 'metodo'],
      campos: [['series', 'Séries', '4'], ['repeticoes', 'Reps ou tempo', '10-12 ou 40s'], ['carga', 'Carga', '20 kg'], ['descanso', 'Descanso', '60s']],
      texto: ['exercicio', 'series', 'repeticoes', 'carga', 'descanso', 'observacao', 'junto'],
      cabecalho: 'Exercício; Séries; Repetições; Carga; Descanso; Observação; Bi-set',
      exemplo: 'Supino reto; 4; 10; 20kg; 60s; Descer devagar; sim\nCrucifixo; 3; 12; 8kg; 60s; ;\nPrancha; 3; 40s; ; 30s',
      regra: 'Repetições: número ou faixa (8-12); para exercício por tempo escreva a unidade (40s). Carga com unidade (20kg). Bi-set: "sim" se for feito junto com o exercício da linha seguinte.' },
    corrida: { nome: 'Corrida', item: 'Etapa', itens: 'etapas', ph: 'Etapa (ex.: Aquecimento, Tiros, Trote leve)', biblioteca: false, cargaSessao: false, extras: [],
      campos: [['series', 'Repetições', '8'], ['distancia', 'Distância', '400 m'], ['duracao', 'Tempo', '10 min'], ['ritmo', 'Ritmo', '5:30/km'], ['descanso', 'Recuperação', '1 min']],
      texto: ['exercicio', 'series', 'distancia', 'duracao', 'ritmo', 'descanso', 'observacao'],
      cabecalho: 'Etapa; Repetições; Distância; Tempo; Ritmo; Recuperação; Observação',
      exemplo: 'Aquecimento; 1; ; 10min; 6:30/km; ;\nTiros; 8; 400m; ; 4:30/km; 1min; Forte\nDesaquecimento; 1; ; 5min; ; ;',
      regra: 'Repetições = quantas vezes repete a etapa (tiros). Distância com unidade (400m, 5km). Ritmo ex.: 5:30/km.' },
    natacao: { nome: 'Natação', item: 'Etapa', itens: 'etapas', ph: 'Etapa (ex.: Aquecimento, Série principal)', biblioteca: false, cargaSessao: false, extras: [],
      campos: [['series', 'Repetições', '4'], ['distancia', 'Distância', '100 m'], ['estilo', 'Estilo', 'Crawl'], ['ritmo', 'Ritmo / tempo', '1:50/100m'], ['descanso', 'Descanso', '30s']],
      texto: ['exercicio', 'series', 'distancia', 'estilo', 'ritmo', 'descanso', 'observacao'],
      cabecalho: 'Etapa; Repetições; Distância; Estilo; Ritmo; Descanso; Observação',
      exemplo: 'Aquecimento; 1; 200m; Crawl; ; ;\nSérie principal; 8; 100m; Crawl; 1:50/100m; 20s; Respirar a cada 3\nSolto; 1; 100m; Costas; ; ;',
      regra: 'Estilo: crawl, costas, peito, borboleta ou medley. Distância em metros (100m).' },
    funcional: { nome: 'Funcional', item: 'Exercício', itens: 'exercícios', ph: 'Nome do exercício (busca na biblioteca)', biblioteca: true, cargaSessao: true, extras: ['junto', 'metodo'],
      campos: [['series', 'Voltas / séries', '3'], ['repeticoes', 'Repetições', '15'], ['duracao', 'Duração', '30s'], ['carga', 'Carga', '12 kg'], ['descanso', 'Descanso', '20s']],
      texto: ['exercicio', 'series', 'repeticoes', 'duracao', 'carga', 'descanso', 'observacao'],
      cabecalho: 'Exercício; Séries; Repetições; Duração; Carga; Descanso; Observação',
      exemplo: 'Burpee; 4; 10; ; ; 20s;\nPrancha; 4; ; 40s; ; 20s;\nKettlebell swing; 4; 15; ; 12kg; 20s; Quadril firme',
      regra: 'Use Repetições OU Duração (40s) em cada exercício.' },
    ciclismo: { nome: 'Ciclismo', item: 'Etapa', itens: 'etapas', ph: 'Etapa (ex.: Aquecimento, Subida, Giro leve)', biblioteca: false, cargaSessao: false, extras: [],
      campos: [['series', 'Repetições', '5'], ['duracao', 'Tempo', '30 min'], ['distancia', 'Distância', '10 km'], ['ritmo', 'Cadência / velocidade', '80 rpm'], ['descanso', 'Recuperação', '2 min']],
      texto: ['exercicio', 'series', 'duracao', 'distancia', 'ritmo', 'descanso', 'observacao'],
      cabecalho: 'Etapa; Repetições; Tempo; Distância; Cadência; Recuperação; Observação',
      exemplo: 'Aquecimento; 1; 10min; ; 80rpm; ;\nSubida; 5; 3min; ; 60rpm; 2min; Em pé\nGiro leve; 1; 10min; ; 90rpm; ;',
      regra: 'Cadência em rpm ou velocidade em km/h.' },
    livre: { nome: 'Outro (alongamento, mobilidade...)', curto: 'Outro', item: 'Atividade', itens: 'atividades', ph: 'Atividade (ex.: Alongamento de posterior)', biblioteca: false, cargaSessao: false, extras: [],
      campos: [['series', 'Séries', '2'], ['duracao', 'Duração', '30s']],
      texto: ['exercicio', 'series', 'duracao', 'observacao'],
      cabecalho: 'Atividade; Séries; Duração; Observação',
      exemplo: 'Alongamento de posterior; 2; 30s;\nMobilidade de quadril; 2; 45s; Devagar\nRespiração; 1; 3min;',
      regra: 'Serve para alongamento, mobilidade, yoga, caminhada, aquecimento...' }
  };
  var ORDEM_MODALIDADES = ['musculacao', 'corrida', 'natacao', 'funcional', 'ciclismo', 'livre'];
  var ALIAS_MODALIDADE = { musculacao: ['musculacao', 'academia', 'treino', 'forca', 'hipertrofia'], corrida: ['corrida', 'running', 'run'], natacao: ['natacao', 'piscina', 'nado'],
    funcional: ['funcional', 'circuito', 'crossfit', 'hiit'], ciclismo: ['ciclismo', 'bike', 'pedal', 'bicicleta'], livre: ['livre', 'outro', 'outros', 'alongamento', 'mobilidade', 'yoga', 'caminhada'] };
  window.MODALIDADES = MODALIDADES; window.ORDEM_MODALIDADES = ORDEM_MODALIDADES; window.ALIAS_MODALIDADE = ALIAS_MODALIDADE;
  function semAcentoG(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function nomeDaModalidade(id) { var M = MODALIDADES[id] || MODALIDADES.musculacao; return M.curto || M.nome; }
  // Fila de um treino: mesma aba + mesma modalidade. Treino sem aba fica na aba principal ("Meu treino").
  window.grupoDoTreino = function (t) {
    var aba = String((t && t.aba) || '').trim(), mod = MODALIDADES[t && t.modalidade] ? t.modalidade : 'musculacao';
    return { chave: semAcentoG(aba) + '|' + mod, aba: aba, mod: mod, rotulo: nomeDaModalidade(mod) + (aba ? ' · ' + aba : '') };
  };
  window.nomeDaModalidade = nomeDaModalidade;
  var CAMPOS_AV = ['data', 'peso', 'altura', 'gordura', 'cintura', 'quadril', 'peito', 'braco', 'coxa', 'observacoes'];

  function emailDoUsuario(u) {
    u = String(u || '').trim().toLowerCase();
    return u.indexOf('@') >= 0 ? u : u + '@' + DOMINIO;
  }
  function agoraISO() { return new Date().toISOString(); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function ordenarExercicios(t) {
    t.exercicios = (t.exercicios || t.treino_exercicios || []).slice().sort(function (a, b) { return a.ordem - b.ordem; });
    delete t.treino_exercicios;
    return t;
  }
  // Mesma regra do banco: agrupa "Supino  Reto" e "supino reto"; a carga vale pelo primeiro número digitado.
  function chaveExercicio(n) {
    return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function numeroDaCarga(t) {
    var m = String(t || '').slice(0, 40).match(/(\d{1,6}(?:[.,]\d{1,2})?)/);
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  function numOuNulo(v) {
    if (v === '' || v === null || v === undefined) return null;
    var n = Number(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function limparTeste(t) {
    var nome = String(t.teste || '').trim().slice(0, 80);
    var v = numOuNulo(t.valor);
    if (!nome) throw new Error('Escolha ou escreva o nome do teste.');
    if (v === null || v < 0) throw new Error('Informe o resultado do teste.');
    return { teste: nome, tipo: ['reps', 'tempo', 'metros', 'cm'].indexOf(t.tipo) >= 0 ? t.tipo : 'reps', valor: v,
      data: t.data || new Date().toISOString().slice(0, 10), observacoes: String(t.observacoes || '').slice(0, 500) };
  }
  function limparAvaliacao(a) {
    var o = {};
    CAMPOS_AV.forEach(function (c) {
      if (c === 'data') o.data = a.data || new Date().toISOString().slice(0, 10);
      else if (c === 'observacoes') o.observacoes = String(a.observacoes || '');
      else o[c] = numOuNulo(a[c]);
    });
    return o;
  }

  /* ================================================================
   * Supabase
   * ================================================================ */
  function criarApiSupabase() {
    var sb = null;
    var perfil = null;
    var ouvintes = [];
    var canal = null;

    function ok(res) {
      if (res.error) {
        var m = res.error.message || String(res.error);
        if (/Invalid login credentials/i.test(m)) m = 'Usuário ou senha incorretos. Professor: use o e-mail completo cadastrado no Supabase.';
        else if (/Email not confirmed/i.test(m)) m = 'Login ainda não confirmado. No Supabase, em Authentication > Users, confirme o usuário (ou recrie marcando "Auto Confirm User").';
        else if (/JWT expired|invalid JWT/i.test(m)) m = 'Sua sessão expirou. Entre novamente.';
        else if (/Failed to fetch|NetworkError/i.test(m)) m = 'Sem conexão com o servidor. Verifique sua internet.';
        throw new Error(m);
      }
      return res.data;
    }

    function carregarBiblioteca() {
      return new Promise(function (resolve, reject) {
        if (window.supabase && window.supabase.createClient) return resolve();
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
        s.onload = function () { resolve(); };
        s.onerror = function () { reject(new Error('Não foi possível carregar a biblioteca do Supabase. Verifique sua internet.')); };
        document.head.appendChild(s);
      });
    }

    function carregarPerfil(uid) {
      return sb.from('perfis').select('*').eq('id', uid).maybeSingle().then(ok).then(function (p) {
        if (!p) throw new Error('Seu login existe, mas não tem perfil. Rode o arquivo supabase/schema.sql no Supabase.');
        perfil = p;
        conectarTempoReal();
        return p;
      });
    }

    function emitir(ev) { ouvintes.forEach(function (fn) { try { fn(ev); } catch (e) { console.error(e); } }); }

    function conectarTempoReal() {
      if (canal) sb.removeChannel(canal);
      canal = sb.channel('app-' + perfil.id);
      ['mensagens', 'sessoes'].forEach(function (tabela) {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, function (p) {
          emitir({ tabela: tabela, evento: p.eventType, novo: p.new, antigo: p.old });
        });
      });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'notificacoes', filter: 'destinatario_id=eq.' + perfil.id }, function (p) {
        emitir({ tabela: 'notificacoes', evento: p.eventType, novo: p.new, antigo: p.old });
      });
      canal.subscribe();
    }

    var api = {
      demo: false,

      iniciar: function () {
        return carregarBiblioteca().then(function () {
          sb = window.supabase.createClient(URL_SB, CHAVE_SB, {
            auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tf-auth' }
          });
          sb.auth.onAuthStateChange(function (evento) {
            if (evento === 'SIGNED_OUT') { perfil = null; emitir({ tabela: 'auth', evento: 'SAIU' }); }
          });
          return sb.auth.getSession();
        }).then(function (r) {
          var s = r.data && r.data.session;
          return s ? carregarPerfil(s.user.id) : null;
        });
      },
      perfil: function () { return perfil; },

      entrar: function (usuario, senha) {
        return sb.auth.signInWithPassword({ email: emailDoUsuario(usuario), password: senha })
          .then(ok).then(function (d) { return carregarPerfil(d.user.id); });
      },
      sair: function () {
        if (canal) { sb.removeChannel(canal); canal = null; }
        perfil = null;
        return sb.auth.signOut();
      },
      trocarMinhaSenha: function (nova) {
        return sb.auth.updateUser({ password: nova }).then(ok);
      },
      assinar: function (fn) {
        ouvintes.push(fn);
        return function () { ouvintes = ouvintes.filter(function (f) { return f !== fn; }); };
      },

      /* ---- Alunos ---- */
      listarAlunos: function () {
        return sb.from('perfis').select('*').eq('papel', 'aluno').eq('pendente', false).order('nome').then(ok);
      },
      obterPerfil: function (id) {
        return sb.from('perfis').select('*').eq('id', id).maybeSingle().then(ok);
      },
      /* ---- Autocadastro (pedir acesso pelo link) ---- */
      solicitarAcesso: function (d) {
        return sb.rpc('solicitar_acesso', {
          p_usuario: d.usuario, p_senha: d.senha, p_email: emailDoUsuario(d.usuario), p_nome: d.nome,
          p_telefone: d.telefone || '', p_tipo: d.tipo === 'professor' ? 'professor' : 'aluno'
        }).then(ok);
      },
      listarSolicitacoes: function () {
        return sb.from('perfis').select('*').eq('pendente', true).order('pedido_em').then(ok);
      },
      aprovarSolicitacao: function (id, papel, professorId) {
        return sb.rpc('aprovar_solicitacao', { p_id: id, p_papel: papel, p_professor: professorId || null }).then(ok);
      },
      recusarSolicitacao: function (id) {
        return sb.rpc('recusar_solicitacao', { p_id: id }).then(ok);
      },
      criarAluno: function (d) {
        return sb.rpc('admin_criar_aluno', {
          p_usuario: d.usuario, p_senha: d.senha, p_email: emailDoUsuario(d.usuario), p_nome: d.nome,
          p_telefone: d.telefone || '', p_objetivo: d.objetivo || '', p_observacoes: d.observacoes || '',
          p_nascimento: d.nascimento || null, p_professor: d.professor_id || null
        }).then(ok);
      },
      criarMembro: function (d) {
        return sb.rpc('admin_criar_membro', {
          p_usuario: d.usuario, p_senha: d.senha, p_email: emailDoUsuario(d.usuario), p_nome: d.nome,
          p_telefone: d.telefone || '', p_papel: d.papel === 'admin' ? 'admin' : 'professor'
        }).then(ok);
      },
      alterarPapel: function (id, papel) {
        return sb.rpc('admin_alterar_papel', { p_id: id, p_papel: papel }).then(ok);
      },
      listarProfessores: function () {
        return sb.from('perfis').select('*').in('papel', ['admin', 'professor']).order('nome').then(ok);
      },
      excluirMembro: function (id, destino) {
        return sb.rpc('admin_excluir_membro', { p_id: id, p_destino: destino || null }).then(ok);
      },
      atualizarAluno: function (id, d) {
        var campos = {};
        ['nome', 'telefone', 'objetivo', 'observacoes', 'ativo', 'nascimento', 'professor_id'].forEach(function (c) {
          if (c in d) campos[c] = d[c] === undefined ? null : d[c];
        });
        if (!campos.professor_id) delete campos.professor_id;
        var p = sb.rpc('editar_perfil', { p_id: id, p: campos }).then(ok);
        if (d.usuario) {
          p = p.then(function () {
            return sb.rpc('admin_alterar_usuario', { p_aluno: id, p_usuario: d.usuario, p_email: emailDoUsuario(d.usuario) }).then(ok);
          });
        }
        return p;
      },
      redefinirSenha: function (id, senha) {
        return sb.rpc('admin_redefinir_senha', { p_aluno: id, p_senha: senha }).then(ok);
      },
      excluirAluno: function (id) {
        return sb.rpc('admin_excluir_aluno', { p_aluno: id }).then(ok);
      },

      /* ---- Treinos ---- */
      listarTreinos: function (alunoId) {
        return sb.from('treinos').select('*, treino_exercicios(*)').eq('aluno_id', alunoId)
          .order('ordem').order('criado_em').then(ok).then(function (l) { return l.map(ordenarExercicios); });
      },
      obterTreino: function (id) {
        return sb.from('treinos').select('*, treino_exercicios(*)').eq('id', id).maybeSingle().then(ok)
          .then(function (t) { return t ? ordenarExercicios(t) : null; });
      },
      salvarTreino: function (t) {
        var p = {
          id: t.id || null, aluno_id: t.aluno_id, nome: t.nome, descricao: t.descricao || '', aba: String(t.aba || '').trim().slice(0, 40), modalidade: t.modalidade || 'musculacao',
          ordem: t.ordem || 0, ativo: t.ativo !== false,
          exercicios: (t.exercicios || []).map(function (e) {
            var o = {}; CAMPOS_EX.forEach(function (c) { o[c] = String(e[c] || ''); }); return o;
          })
        };
        return sb.rpc('salvar_treino', { p: p }).then(ok).then(function (id) {
          if (p.modalidade === 'musculacao') return id;
          // o banco precisa estar atualizado (schema.sql) para guardar categoria, distância, tempo e ritmo
          return sb.from('treinos').select('modalidade').eq('id', id).maybeSingle().then(ok).then(function (r) {
            if (r && r.modalidade !== p.modalidade) throw new Error('O banco de dados está desatualizado e não guardou a categoria nem a distância/tempo/ritmo. Rode o arquivo supabase/schema.sql no SQL Editor do Supabase e salve o treino de novo.');
            return id;
          });
        });
      },
      excluirTreino: function (id) {
        return sb.from('treinos').delete().eq('id', id).then(ok);
      },
      // Organização das abas do aluno: não conta como "treino atualizado", então o aluno não recebe aviso.
      renomearAba: function (alunoId, de, para) {
        return sb.from('treinos').update({ aba: String(para || '').trim().slice(0, 40) }).eq('aluno_id', alunoId).eq('aba', de).then(ok);
      },
      definirAba: function (treinoId, aba) {
        return sb.from('treinos').update({ aba: String(aba || '').trim().slice(0, 40) }).eq('id', treinoId).then(ok);
      },
      reordenarTreinos: function (ids) {
        return Promise.all(ids.map(function (id, i) {
          return sb.from('treinos').update({ ordem: i + 1 }).eq('id', id).then(ok);
        }));
      },

      listarAbas: function () {
        return sb.from('treinos').select('aba').neq('aba', '').limit(3000).then(ok).then(function (l) {
          return l.map(function (x) { return x.aba; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort();
        });
      },
      /* ---- Treinos prontos (modelos) ---- */
      listarModelos: function () {
        return sb.from('modelos_treino').select('*').order('categoria').order('nome').then(ok);
      },
      salvarModelo: function (m) {
        var d = {
          nome: String(m.nome || '').trim(), categoria: m.categoria || '', descricao: m.descricao || '', publico: !!m.publico, modalidade: MODALIDADES[m.modalidade] ? m.modalidade : 'musculacao', atualizado_em: new Date().toISOString(),
          exercicios: (m.exercicios || []).map(function (e) { var o = {}; CAMPOS_EX.forEach(function (c) { if (e[c]) o[c] = String(e[c]); }); return o; })
        };
        if (!d.nome) return Promise.reject(new Error('Informe o nome do treino.'));
        return (m.id ? sb.from('modelos_treino').update(d).eq('id', m.id).select('id') : sb.from('modelos_treino').insert(d).select('id'))
          .then(ok).then(function (r) {
            if (!r || !r.length) throw new Error('Sem permissão: este treino pronto é da academia, só o administrador altera.');
            return r[0].id;
          });
      },
      excluirModelo: function (id) {
        return sb.from('modelos_treino').delete().eq('id', id).then(ok);
      },

      /* ---- Biblioteca ---- */
      nomesExerciciosUsados: function () {
        return sb.from('treino_exercicios').select('exercicio').limit(2000).then(ok).then(function (l) {
          return l.map(function (x) { return x.exercicio; });
        });
      },
      listarBiblioteca: function () {
        return sb.from('biblioteca').select('*').order('grupo').order('nome').then(ok);
      },
      salvarBiblioteca: function (item) {
        var d = { nome: item.nome, grupo: item.grupo || '', video_url: item.video_url || '', instrucoes: item.instrucoes || '' };
        return (item.id ? sb.from('biblioteca').update(d).eq('id', item.id) : sb.from('biblioteca').insert(d)).then(ok);
      },
      excluirBiblioteca: function (id) {
        return sb.from('biblioteca').delete().eq('id', id).then(ok);
      },

      /* ---- Sessões ---- */
      iniciarSessao: function (treino) {
        return sb.from('sessoes').insert({
          aluno_id: perfil.id, treino_id: treino.id, treino_nome: treino.nome, status: 'em_andamento'
        }).select().single().then(ok);
      },
      obterSessao: function (id) {
        return sb.from('sessoes').select('*').eq('id', id).maybeSingle().then(ok);
      },
      salvarProgresso: function (id, progresso) {
        return sb.from('sessoes').update({ progresso: progresso }).eq('id', id).then(ok);
      },
      finalizarSessao: function (id, d) {
        var campos = { status: d.status || 'concluido', concluido_em: agoraISO() };
        if (d.esforco) campos.esforco = d.esforco;
        if (d.comentario) campos.comentario = d.comentario;
        if (d.progresso) campos.progresso = d.progresso;
        return sb.from('sessoes').update(campos).eq('id', id).then(ok);
      },
      listarSessoes: function (f) {
        f = f || {};
        var q = sb.from('sessoes').select('*').order('iniciado_em', { ascending: false }).limit(f.limite || 300);
        if (f.alunoId) q = q.eq('aluno_id', f.alunoId);
        if (f.desde) q = q.gte('iniciado_em', f.desde);
        if (f.status) q = q.eq('status', f.status);
        return q.then(ok);
      },

      /* ---- Acompanhamento dos alunos (equipe) ---- */
      dadosAcompanhamento: function () {
        var desde = new Date(Date.now() - 62 * 86400000).toISOString();
        return Promise.all([
          sb.from('perfis').select('*').eq('papel', 'aluno').eq('pendente', false).order('nome').then(ok),
          sb.from('sessoes').select('id,aluno_id,treino_id,treino_nome,status,iniciado_em,concluido_em,esforco').gte('iniciado_em', desde).order('iniciado_em', { ascending: false }).limit(1000).then(ok),
          sb.rpc('ultimos_treinos').then(ok),
          sb.from('treinos').select('id,aluno_id,nome,ativo').then(ok),
          sb.from('avaliacoes').select('aluno_id,data,peso,gordura,cintura').order('data', { ascending: false }).limit(2000).then(ok)
        ]).then(function (r) {
          var ultimos = {};
          (r[2] || []).forEach(function (x) { ultimos[x.aluno_id] = x.ultimo; });
          return { alunos: r[0], sessoes: r[1], ultimos: ultimos, treinos: r[3], avaliacoes: r[4] };
        });
      },
      verificarInatividade: function (dias) {
        return sb.rpc('gerar_alertas_inatividade', { p_dias: dias }).then(ok);
      },

      /* ---- Pagamentos ---- */
      listarFinanceiro: function () {
        return Promise.all([
          sb.from('perfis').select('*').eq('papel', 'aluno').eq('pendente', false).order('nome').then(ok),
          sb.from('pagamentos').select('*').order('pago_em', { ascending: false }).limit(1000).then(ok)
        ]).then(function (r) { return { alunos: r[0], pagamentos: r[1] }; });
      },
      listarPagamentos: function (alunoId) {
        return sb.from('pagamentos').select('*').eq('aluno_id', alunoId).order('pago_em', { ascending: false }).limit(100).then(ok);
      },
      registrarPagamento: function (d) {
        return sb.rpc('registrar_pagamento', { p_aluno: d.aluno_id, p_valor: d.valor === '' || d.valor === undefined ? null : d.valor, p_pago_em: d.pago_em || null, p_valido_ate: d.valido_ate, p_obs: d.observacao || '' }).then(ok);
      },
      ajustarFinanceiro: function (alunoId, d) {
        return sb.rpc('ajustar_financeiro', { p_aluno: alunoId, p_pago_ate: d.pago_ate || null, p_valor_mensal: d.valor_mensal === '' || d.valor_mensal === undefined ? null : d.valor_mensal }).then(ok);
      },
      excluirPagamento: function (id) { return sb.rpc('excluir_pagamento', { p_id: id }).then(ok); },
      salvarPix: function (d) { return sb.rpc('salvar_pix', { p_chave: d.chave || '', p_obs: d.obs || '' }).then(ok); },
      meuPagamento: function () { return sb.rpc('meu_pagamento').then(ok); },
      lembrarPagamento: function () { return sb.rpc('lembrar_pagamento').then(ok); },

      /* ---- Mensagens ---- */
      listarMensagens: function (alunoId) {
        return sb.from('mensagens').select('*').eq('aluno_id', alunoId).order('criado_em').limit(500).then(ok);
      },
      enviarMensagem: function (alunoId, texto) {
        return sb.from('mensagens').insert({ aluno_id: alunoId, remetente_id: perfil.id, texto: texto }).select().single().then(ok);
      },
      marcarLidas: function (alunoId) {
        return sb.rpc('marcar_mensagens_lidas', { p_aluno: alunoId }).then(ok);
      },
      resumoConversas: function () {
        return sb.from('mensagens').select('*').order('criado_em', { ascending: false }).limit(1000).then(ok);
      },

      /* ---- Avaliações ---- */
      listarAvaliacoes: function (alunoId) {
        return sb.from('avaliacoes').select('*').eq('aluno_id', alunoId).order('data', { ascending: false }).then(ok);
      },
      salvarAvaliacao: function (a) {
        var d = limparAvaliacao(a);
        if (a.id) return sb.from('avaliacoes').update(d).eq('id', a.id).then(ok);
        d.aluno_id = a.aluno_id;
        return sb.from('avaliacoes').insert(d).then(ok);
      },
      excluirAvaliacao: function (id) {
        return sb.from('avaliacoes').delete().eq('id', id).then(ok);
      },

      /* ---- Testes físicos ---- */
      listarTestes: function (alunoId) {
        return sb.from('testes_fisicos').select('*').eq('aluno_id', alunoId).order('data', { ascending: false }).order('criado_em', { ascending: false }).then(ok);
      },
      salvarTeste: function (t) {
        var d = limparTeste(t);
        if (t.id) return sb.from('testes_fisicos').update(d).eq('id', t.id).then(ok);
        d.aluno_id = t.aluno_id;
        return sb.from('testes_fisicos').insert(d).then(ok);
      },
      excluirTeste: function (id) {
        return sb.from('testes_fisicos').delete().eq('id', id).then(ok);
      },

      /* ---- Notificações ---- */
      listarNotificacoes: function (limite) {
        return sb.from('notificacoes').select('*').eq('destinatario_id', perfil.id)
          .order('criado_em', { ascending: false }).limit(limite || 100).then(ok);
      },
      marcarNotificacoesLidas: function (ids) {
        var q = sb.from('notificacoes').update({ lida: true }).eq('destinatario_id', perfil.id).eq('lida', false);
        if (ids) q = q.in('id', ids);
        return q.then(ok);
      },
      limparNotificacoes: function () {
        return sb.from('notificacoes').delete().eq('destinatario_id', perfil.id).eq('lida', true).then(ok);
      },

      /* ---- Cargas e recordes ---- */
      listarRegistrosCarga: function (alunoId) {
        return sb.from('registros_carga').select('*').eq('aluno_id', alunoId)
          .order('feito_em', { ascending: false }).limit(3000).then(ok);
      },
      recordesDaSessao: function (sessaoId) {
        return sb.from('registros_carga').select('exercicio, carga_txt, carga_kg').eq('sessao_id', sessaoId).eq('recorde', true).then(ok);
      },
      // Correção feita pelo professor: o banco recalcula os recordes do exercício.
      editarRegistroCarga: function (id, carga) {
        return sb.rpc('editar_registro_carga', { p_id: id, p_carga: carga }).then(ok);
      },
      excluirRegistroCarga: function (id) {
        return sb.rpc('excluir_registro_carga', { p_id: id }).then(ok);
      },
      // Histórico: a equipe corrige o esforço, ou exclui um treino feito (cargas e feed saem junto).
      editarSessao: function (id, d) {
        var campos = { esforco: d.esforco ? Number(d.esforco) : null };   // o comentário é do aluno: a equipe não altera
        return sb.from('sessoes').update(campos).eq('id', id).then(ok);
      },
      excluirSessao: function (id) {
        return sb.from('sessoes').delete().eq('id', id).then(ok);
      },

      /* ---- Treinos da biblioteca, para o aluno escolher ---- */
      listarProntosAluno: function () {
        return sb.from('modelos_treino').select('*').eq('publico', true).order('categoria').order('nome').then(ok);
      },
      obterProntoAluno: function (id) {
        return sb.from('modelos_treino').select('*').eq('id', id).eq('publico', true).maybeSingle().then(ok);
      },
      iniciarSessaoPronto: function (modelo) {
        return sb.from('sessoes').insert({
          aluno_id: perfil.id, treino_id: null, modelo_id: modelo.id, treino_nome: modelo.nome, status: 'em_andamento'
        }).select().single().then(ok);
      },

      /* ---- Turmas e atividades ---- */
      listarGrupos: function () {
        return sb.from('grupos').select('*, grupo_membros(count)').order('nome').then(ok).then(function (l) {
          return l.map(function (g) {
            g.qtd_membros = (g.grupo_membros && g.grupo_membros[0] && g.grupo_membros[0].count) || 0;
            delete g.grupo_membros;
            return g;
          });
        });
      },
      salvarGrupo: function (g) {
        var d = { nome: String(g.nome || '').trim(), descricao: String(g.descricao || '').trim() };
        if (!d.nome) return Promise.reject(new Error('Informe o nome da turma.'));
        return (g.id ? sb.from('grupos').update(d).eq('id', g.id).select('id') : sb.from('grupos').insert(d).select('id'))
          .then(ok).then(function (r) {
            if (!r || !r.length) throw new Error('Sem permissão para alterar esta turma.');
            return r[0].id;
          });
      },
      excluirGrupo: function (id) { return sb.from('grupos').delete().eq('id', id).then(ok); },
      listarMembrosGrupo: function (id) { return sb.rpc('membros_grupo', { p_grupo: id }).then(ok); },
      adicionarAoGrupo: function (grupoId, alunoIds) {
        if (!alunoIds.length) return Promise.resolve();
        return sb.from('grupo_membros').upsert(alunoIds.map(function (a) { return { grupo_id: grupoId, aluno_id: a }; }),
          { onConflict: 'grupo_id,aluno_id', ignoreDuplicates: true }).then(ok);
      },
      removerDoGrupo: function (grupoId, alunoId) {
        return sb.from('grupo_membros').delete().eq('grupo_id', grupoId).eq('aluno_id', alunoId).then(ok);
      },
      listarMensagensGrupo: function (id, limite) { return sb.rpc('mensagens_do_grupo', { p_grupo: id, p_limite: limite || 200 }).then(ok); },
      enviarMensagemGrupo: function (id, texto) { return sb.rpc('enviar_mensagem_grupo', { p_grupo: id, p_texto: texto }).then(ok); },
      feedGrupo: function (id, limite) { return sb.rpc('feed_grupo', { p_grupo: id, p_limite: limite || 80 }).then(ok); },
      feedComunidade: function (limite) { return sb.rpc('feed_comunidade', { p_limite: limite || 80 }).then(ok); },
      definirCompartilhamento: function (ativo) {
        return sb.rpc('atualizar_compartilhamento', { p_ativo: !!ativo }).then(ok).then(function () { perfil.compartilha_atividade = !!ativo; });
      },

      /* ---- Configurações (Telegram) ---- */
      obterConfigPublica: function () {
        return sb.from('config_publica').select('*').then(ok).then(function (l) {
          var o = {}; l.forEach(function (r) { o[r.chave] = r.valor; }); return o;
        });
      },
      salvarConfigPublica: function (o) {
        var linhas = Object.keys(o).map(function (k) { return { chave: k, valor: String(o[k] || '') }; });
        return sb.from('config_publica').upsert(linhas).then(ok);
      },
      atualizarMeuPerfil: function (d) {
        return sb.rpc('atualizar_meu_perfil', { p_nome: d.nome, p_telefone: d.telefone || '', p_nascimento: d.nascimento || null })
          .then(ok).then(function () { perfil.nome = d.nome; perfil.telefone = d.telefone || ''; perfil.nascimento = d.nascimento || null; });
      },

      obterConfig: function () {
        return sb.from('configuracoes').select('*').then(ok).then(function (l) {
          var o = {}; l.forEach(function (r) { o[r.chave] = r.valor; }); return o;
        });
      },
      salvarConfig: function (o) {
        var linhas = Object.keys(o).map(function (k) { return { chave: k, valor: String(o[k] || '') }; });
        return sb.from('configuracoes').upsert(linhas).then(ok);
      }
    };
    return api;
  }

  /* ================================================================
   * Demonstração (localStorage) — imita o banco, gatilhos e tempo real
   * ================================================================ */
  function criarApiDemo() {
    var CHAVE_DB = 'tf_demo_db_v2';
    var CHAVE_SESSAO = 'tf_demo_login';
    var perfil = null;
    var ouvintes = [];
    var foto = {};

    function diasAtras(d, h) {
      var x = new Date(); x.setDate(x.getDate() - d); x.setHours(h || 18, 10, 0, 0); return x.toISOString();
    }
    function semente() {
      var admin = 'a0000000-0000-4000-8000-000000000001';
      var joao = 'a0000000-0000-4000-8000-000000000002';
      var maria = 'a0000000-0000-4000-8000-000000000003';
      var carlos = 'a0000000-0000-4000-8000-000000000004';
      var carla = 'a0000000-0000-4000-8000-000000000005';
      var tA = uuid(), tB = uuid(), tC = uuid(), tM = uuid();
      function ex(tid, ordem, nome, s, r, c, d, extra) {
        return Object.assign({ id: uuid(), treino_id: tid, ordem: ordem, exercicio: nome, series: s, repeticoes: r,
          carga: c, descanso: d, metodo: '', observacao: '', video_url: '' }, extra || {});
      }
      var db = {
        senhas: {}, perfis: [
          { id: admin, nome: 'Dono da Academia', usuario: 'admin', email: 'admin@demo', papel: 'admin', telefone: '', nascimento: null, objetivo: '', observacoes: '', ativo: true, criado_em: diasAtras(90), professor_id: null },
          { id: carla, nome: 'Carla Mendes', usuario: 'carla', email: emailDoUsuario('carla'), papel: 'professor', telefone: '(16) 99999-0005', nascimento: null, objetivo: '', observacoes: '', ativo: true, criado_em: diasAtras(80), professor_id: null },
          { id: joao, professor_id: admin, nome: 'João Silva', usuario: 'joao', email: emailDoUsuario('joao'), papel: 'aluno', telefone: '(16) 99999-0001', nascimento: '1995-04-12', objetivo: 'Hipertrofia', observacoes: 'Dor leve no ombro direito: evitar desenvolvimento atrás da nuca.', ativo: true, criado_em: diasAtras(60) },
          { id: maria, professor_id: carla, nome: 'Maria Souza', usuario: 'maria', email: emailDoUsuario('maria'), papel: 'aluno', telefone: '(16) 99999-0002', nascimento: '1990-09-30', objetivo: 'Emagrecimento', observacoes: '', ativo: true, criado_em: diasAtras(40) },
          { id: carlos, professor_id: admin, nome: 'Carlos Lima', usuario: 'carlos', email: emailDoUsuario('carlos'), papel: 'aluno', telefone: '', nascimento: null, objetivo: 'Condicionamento', observacoes: '', ativo: true, criado_em: diasAtras(30) }
        ],
        treinos: [
          { id: tA, aluno_id: joao, nome: 'A - Peito e Tríceps', descricao: 'Aquecer 10 min na esteira antes.', ordem: 1, ativo: true, criado_em: diasAtras(50), atualizado_em: diasAtras(10) },
          { id: tB, aluno_id: joao, nome: 'B - Costas e Bíceps', descricao: '', ordem: 2, ativo: true, criado_em: diasAtras(50), atualizado_em: diasAtras(10) },
          { id: tC, aluno_id: joao, nome: 'C - Pernas', descricao: 'Alongar posterior ao final.', ordem: 3, ativo: true, criado_em: diasAtras(50), atualizado_em: diasAtras(10) },
          { id: tM, aluno_id: maria, nome: 'Full body', descricao: 'Circuito, pouco descanso.', ordem: 1, ativo: true, criado_em: diasAtras(30), atualizado_em: diasAtras(30) }
        ],
        treino_exercicios: [
          ex(tA, 1, 'Supino reto com barra', '4', '10-12', '20 kg cada lado', '60s', { video_url: 'https://www.youtube.com/results?search_query=supino+reto+execu%C3%A7%C3%A3o' }),
          ex(tA, 2, 'Supino inclinado com halteres', '3', '12', '16 kg', '60s'),
          ex(tA, 3, 'Crucifixo na máquina', '3', '15', '35 kg', '45s', { observacao: 'Segurar 1s no final do movimento' }),
          ex(tA, 4, 'Tríceps corda', '4', '12', '25 kg', '45s', { metodo: 'Drop-set na última série' }),
          ex(tA, 5, 'Tríceps francês', '3', '12', '10 kg', '45s'),
          ex(tB, 1, 'Puxada frontal', '4', '10', '45 kg', '60s'),
          ex(tB, 2, 'Remada baixa', '4', '10', '40 kg', '60s'),
          ex(tB, 3, 'Rosca direta', '3', '12', '12 kg', '45s'),
          ex(tB, 4, 'Rosca martelo', '3', '12', '10 kg', '45s'),
          ex(tC, 1, 'Agachamento livre', '4', '8-10', '40 kg', '90s'),
          ex(tC, 2, 'Leg press 45°', '4', '12', '120 kg', '60s'),
          ex(tC, 3, 'Cadeira extensora', '3', '15', '35 kg', '45s'),
          ex(tC, 4, 'Panturrilha em pé', '4', '20', '', '30s'),
          ex(tM, 1, 'Agachamento com halter', '3', '15', '10 kg', '30s'),
          ex(tM, 2, 'Remada curvada', '3', '15', '8 kg', '30s'),
          ex(tM, 3, 'Prancha', '3', '40s', '', '30s')
        ],
        biblioteca: [
          ['Supino reto com barra', 'Peito'], ['Supino inclinado com halteres', 'Peito'], ['Crucifixo na máquina', 'Peito'],
          ['Puxada frontal', 'Costas'], ['Remada baixa', 'Costas'], ['Remada curvada', 'Costas'],
          ['Agachamento livre', 'Pernas'], ['Leg press 45°', 'Pernas'], ['Cadeira extensora', 'Pernas'], ['Mesa flexora', 'Pernas'],
          ['Panturrilha em pé', 'Pernas'], ['Desenvolvimento com halteres', 'Ombros'], ['Elevação lateral', 'Ombros'],
          ['Rosca direta', 'Bíceps'], ['Rosca martelo', 'Bíceps'], ['Tríceps corda', 'Tríceps'], ['Tríceps francês', 'Tríceps'],
          ['Prancha', 'Abdômen'], ['Abdominal supra', 'Abdômen']
        ].map(function (p) { return { id: uuid(), nome: p[0], grupo: p[1], video_url: '', instrucoes: '', criado_em: agoraISO(), dono_id: null }; })
          .concat([{ id: uuid(), nome: 'Circuito funcional da Carla', grupo: 'Funcional', video_url: '', instrucoes: 'Exercício só da Carla', criado_em: agoraISO(), dono_id: carla }]),
        modelos_treino: [
          ['Full body - iniciante', 'Iniciante', [['Leg press 45°', '3', '12-15'], ['Supino reto com barra', '3', '12'], ['Puxada frontal', '3', '12'], ['Desenvolvimento com halteres', '3', '12'], ['Prancha', '3', '30s']]],
          ['A - Peito, ombro e tríceps', 'Divisão ABC', [['Supino reto com barra', '4', '8-10'], ['Supino inclinado com halteres', '3', '10-12'], ['Elevação lateral', '3', '12-15'], ['Tríceps corda', '3', '12']]],
          ['B - Costas e bíceps', 'Divisão ABC', [['Puxada frontal', '4', '10'], ['Remada baixa', '3', '10-12'], ['Rosca direta', '3', '12']]],
          ['C - Pernas', 'Divisão ABC', [['Agachamento livre', '4', '8-10'], ['Leg press 45°', '4', '12'], ['Cadeira extensora', '3', '15'], ['Panturrilha em pé', '4', '20']]]
        ].map(function (m) {
          return { id: uuid(), dono_id: null, nome: m[0], categoria: m[1], descricao: '', criado_em: agoraISO(), atualizado_em: agoraISO(),
            exercicios: m[2].map(function (e) { return { exercicio: e[0], series: e[1], repeticoes: e[2], descanso: '60s' }; }) };
        }).concat([{ id: uuid(), dono_id: carla, nome: 'Funcional da Carla', categoria: 'Funcional', descricao: 'Circuito, 3 voltas', criado_em: agoraISO(), atualizado_em: agoraISO(),
          exercicios: [{ exercicio: 'Agachamento com halter', series: '3', repeticoes: '15' }, { exercicio: 'Prancha', series: '3', repeticoes: '40s' }] }]),
        sessoes: [], mensagens: [], avaliacoes: [], notificacoes: [], configuracoes: {}, config_publica: {}
      };
      db.senhas[carla] = 'demo';
      db.senhas[admin] = 'demo'; db.senhas[joao] = 'demo'; db.senhas[maria] = 'demo'; db.senhas[carlos] = 'demo';
      // Histórico de exemplo
      [[1, tA], [3, tB], [5, tC], [8, tA], [10, tB]].forEach(function (p) {
        var t = db.treinos.filter(function (x) { return x.id === p[1]; })[0];
        var ini = diasAtras(p[0], 18), fim = new Date(new Date(ini).getTime() + 52 * 60000).toISOString();
        db.sessoes.push({ id: uuid(), aluno_id: joao, treino_id: t.id, treino_nome: t.nome, status: 'concluido', iniciado_em: ini, concluido_em: fim, progresso: {}, esforco: 7 + (p[0] % 3), comentario: '' });
      });
      [[2, tM], [9, tM]].forEach(function (p) {
        var ini = diasAtras(p[0], 7), fim = new Date(new Date(ini).getTime() + 38 * 60000).toISOString();
        db.sessoes.push({ id: uuid(), aluno_id: maria, treino_id: tM, treino_nome: 'Full body', status: 'concluido', iniciado_em: ini, concluido_em: fim, progresso: {}, esforco: 6, comentario: 'Cansei bastante na prancha' });
      });
      db.mensagens.push(
        { id: uuid(), aluno_id: joao, remetente_id: admin, texto: 'Fala João! Montei seu treino novo, qualquer dúvida me chama aqui.', criado_em: diasAtras(2, 9), lida_em: diasAtras(2, 10) },
        { id: uuid(), aluno_id: joao, remetente_id: joao, texto: 'Valeu professor! Posso aumentar a carga do supino?', criado_em: diasAtras(1, 20), lida_em: null },
        { id: uuid(), aluno_id: maria, remetente_id: maria, texto: 'Carla, posso trocar a prancha por abdominal?', criado_em: diasAtras(1, 8), lida_em: null }
      );
      db.avaliacoes.push(
        { id: uuid(), aluno_id: joao, data: diasAtras(55).slice(0, 10), peso: 82.4, altura: 1.78, gordura: 21.5, cintura: 90, quadril: 100, peito: 101, braco: 35, coxa: 58, observacoes: 'Avaliação inicial', criado_em: diasAtras(55) },
        { id: uuid(), aluno_id: joao, data: diasAtras(10).slice(0, 10), peso: 80.1, altura: 1.78, gordura: 19.2, cintura: 87, quadril: 99, peito: 102, braco: 36, coxa: 59, observacoes: '', criado_em: diasAtras(10) }
      );
      return db;
    }

    // Acrescenta o que as versões novas precisam (turmas, cargas, biblioteca) em bancos de demonstração antigos.
    function completar(db) {
      db.grupos = db.grupos || []; db.grupo_membros = db.grupo_membros || [];
      db.registros_carga = db.registros_carga || []; db.atividades = db.atividades || [];
      db.perfis.forEach(function (p) { if (p.compartilha_atividade === undefined) p.compartilha_atividade = true; });
      db.treinos.forEach(function (t) { if (t.aba === undefined) t.aba = ''; });
      db.sessoes.forEach(function (x) { if (x.modelo_id === undefined) x.modelo_id = null; });
      db.modelos_treino = db.modelos_treino || [];
      db.modelos_treino.forEach(function (m) { if (m.publico === undefined) m.publico = false; });
      db.treinos.forEach(function (t) { if (!t.modalidade) t.modalidade = 'musculacao'; });
      db.modelos_treino.forEach(function (m) {
        if (m.modalidade) return;
        var c = String(m.categoria || '').toLowerCase();
        m.modalidade = c === 'corrida' ? 'corrida' : c === 'funcional' ? 'funcional' : c === 'alongamento' ? 'livre' : 'musculacao';
        if (m.modalidade === 'corrida' || m.modalidade === 'livre') {      // tempo vai para o campo "Tempo/Duração"
          (m.exercicios || []).forEach(function (e) { if (e.repeticoes && !e.duracao) { e.duracao = e.repeticoes; delete e.repeticoes; } });
        }
      });
      if (!db.modelos_treino.some(function (m) { return m.publico; })) {
        [['Corrida leve - 30 minutos', 'Corrida', 'Ritmo em que dá para conversar. Hidrate-se antes e depois.',
          [['Caminhada de aquecimento', '1', '5 min'], ['Corrida leve', '1', '20 min'], ['Caminhada para desacelerar', '1', '5 min']]],
         ['Circuito funcional - 20 minutos', 'Funcional', '4 séries de 40 repetições em cada exercício, com 20s de descanso.',
          [['Agachamento livre', '4', '40'], ['Flexão de braço', '4', '40'], ['Burpee', '4', '40'], ['Afundo alternado', '4', '40'], ['Prancha', '4', '40s']]],
         ['Alongamento completo', 'Alongamento', 'Segure cada posição sem dor, respirando fundo.',
          [['Alongamento de posterior de coxa', '2', '30s'], ['Alongamento de quadríceps', '2', '30s'], ['Alongamento de peitoral', '2', '30s'], ['Posição da criança', '1', '60s']]]
        ].forEach(function (m) {
          db.modelos_treino.push({ id: uuid(), dono_id: null, nome: m[0], categoria: m[1], descricao: m[2], publico: true, criado_em: agoraISO(), atualizado_em: agoraISO(),
            exercicios: m[3].map(function (e) { return { exercicio: e[0], series: e[1], repeticoes: e[2] }; }) });
        });
      }
      // Exemplo para a demonstração: cargas, recordes, uma turma e atividades (só no banco de exemplo original)
      var joao = 'a0000000-0000-4000-8000-000000000002', maria = 'a0000000-0000-4000-8000-000000000003', carlos = 'a0000000-0000-4000-8000-000000000004';
      var admin = 'a0000000-0000-4000-8000-000000000001';
      if (!db.grupos.length && !db.atividades.length && perfilPorId(db, joao) && perfilPorId(db, maria) && perfilPorId(db, carlos)) {
        function primeiro(tid) { return db.treino_exercicios.filter(function (e) { return e.treino_id === tid; }).sort(function (a, b) { return a.ordem - b.ordem; })[0]; }
        var cargas = [[8, '30 kg'], [1, '35 kg'], [10, '40 kg'], [3, '45 kg'], [5, '40 kg']];
        db.sessoes.filter(function (x) { return x.aluno_id === joao && x.status === 'concluido'; }).forEach(function (x) {
          var ex = x.treino_id && primeiro(x.treino_id);
          var dias = Math.round((Date.now() - new Date(x.iniciado_em)) / 86400000);
          var c = cargas.filter(function (k) { return k[0] === dias || k[0] === dias + 1 || k[0] === dias - 1; })[0];
          if (ex && c) { var pr = {}; pr[ex.id] = { nome: ex.exercicio, carga: c[1], series: [true, true, true], feito: true }; x.progresso = pr; }
        });
        var agora = Date.now();
        db.sessoes.push(
          { id: uuid(), aluno_id: maria, treino_id: null, modelo_id: null, treino_nome: 'Full body', status: 'concluido', iniciado_em: new Date(agora - 4 * 3600000).toISOString(),
            concluido_em: new Date(agora - 3.2 * 3600000).toISOString(), progresso: { m1: { nome: 'Agachamento com halter', carga: '12 kg', series: [true, true, true], feito: true } }, esforco: 7, comentario: '' },
          { id: uuid(), aluno_id: carlos, treino_id: null, modelo_id: null, treino_nome: 'Corrida leve - 30 minutos', status: 'concluido', iniciado_em: new Date(agora - 2 * 3600000).toISOString(),
            concluido_em: new Date(agora - 1.4 * 3600000).toISOString(), progresso: {}, esforco: 6, comentario: '' },
          { id: uuid(), aluno_id: carlos, treino_id: null, modelo_id: null, treino_nome: 'Circuito funcional - 20 minutos', status: 'concluido', iniciado_em: diasAtras(1, 6),
            concluido_em: new Date(new Date(diasAtras(1, 6)).getTime() + 25 * 60000).toISOString(), progresso: {}, esforco: 8, comentario: '' });
        db.sessoes.filter(function (x) { return x.status === 'concluido'; })
          .sort(function (a, b) { return a.iniciado_em.localeCompare(b.iniciado_em); })
          .forEach(function (x) { registrarConclusao(db, x); });
        var g = { id: uuid(), nome: 'Bombeiros', descricao: 'Turma do quartel: treinos em grupo e desafios da semana.', dono_id: admin, criado_em: agoraISO() };
        db.grupos.push(g);
        [joao, maria, carlos].forEach(function (a) { db.grupo_membros.push({ grupo_id: g.id, aluno_id: a, entrou_em: agoraISO() }); });
      }
      db.v3 = true;
    }
    // Refaz a marca de recorde de um exercício em ordem cronológica (igual à função recalcular_recordes do banco).
    function recalcularRecordes(db, alunoId, chave) {
      var melhor = null;
      db.registros_carga.filter(function (r) { return r.aluno_id === alunoId && r.chave === chave; })
        .sort(function (a, b) { return a.feito_em < b.feito_em ? -1 : a.feito_em > b.feito_em ? 1 : 0; })
        .forEach(function (r) {
          r.recorde = r.carga_kg !== null && melhor !== null && r.carga_kg > melhor;
          if (r.carga_kg !== null && (melhor === null || r.carga_kg > melhor)) melhor = r.carga_kg;
        });
    }
    // Espelha o gatilho do banco: grava as cargas do treino concluído, marca recordes e cria o item do feed.
    function registrarConclusao(db, s) {
      db.registros_carga = db.registros_carga.filter(function (r) { return r.sessao_id !== s.id; });
      var pr = s.progresso && typeof s.progresso === 'object' ? s.progresso : {};
      var quando = s.concluido_em || s.iniciado_em, feitos = 0;
      Object.keys(pr).forEach(function (k) {
        var v = pr[k] || {};
        if (v.feito) feitos++;
        var n = String(v.nome || '').trim(), c = String(v.carga || '').trim().slice(0, 60);
        if (!n || !c) return;
        var fez = v.feito || (Array.isArray(v.series) && v.series.indexOf(true) >= 0);
        if (!fez) return;
        var kg = numeroDaCarga(c), chave = chaveExercicio(n);
        var antes = null;
        db.registros_carga.forEach(function (r) {
          if (r.aluno_id === s.aluno_id && r.chave === chave && r.carga_kg !== null && r.feito_em < quando && (antes === null || r.carga_kg > antes)) antes = r.carga_kg;
        });
        db.registros_carga.push({ id: uuid(), aluno_id: s.aluno_id, sessao_id: s.id, exercicio: n.slice(0, 200), chave: chave, carga_txt: c, carga_kg: kg,
          recorde: kg !== null && antes !== null && kg > antes, feito_em: quando });
      });
      if (db.atividades.some(function (a) { return a.sessao_id === s.id; })) return;
      db.atividades.push({ id: uuid(), aluno_id: s.aluno_id, sessao_id: s.id, titulo: String(s.treino_nome || '').slice(0, 120),
        duracao_min: Math.max(1, Math.round((new Date(quando) - new Date(s.iniciado_em)) / 60000)), exercicios: feitos,
        recordes: db.registros_carga.filter(function (r) { return r.sessao_id === s.id && r.recorde; }).slice(0, 5).map(function (r) { return { exercicio: r.exercicio, carga: r.carga_txt }; }),
        criado_em: quando });
    }

    function ler() {
      var db = null;
      try { db = JSON.parse(localStorage.getItem(CHAVE_DB) || 'null'); } catch (e) { db = null; }
      if (!db || !db.perfis) db = semente();
      if (!db.v3) { completar(db); gravar(db, true); }
      return db;
    }
    function gravar(db, silencioso) {
      try { localStorage.setItem(CHAVE_DB, JSON.stringify(db)); } catch (e) { /* cheio / privado */ }
      if (!silencioso) detectarMudancas(db);
    }
    function emitir(ev) { ouvintes.forEach(function (fn) { try { fn(ev); } catch (e) { console.error(e); } }); }
    function visivel(tabela, r) {
      if (!perfil) return false;
      if (tabela === 'notificacoes') return r.destinatario_id === perfil.id;
      return podeVerAluno(r.aluno_id);
    }
    // Compara com a última "foto" e emite eventos como o tempo real do Supabase faria.
    function detectarMudancas(db) {
      ['mensagens', 'sessoes', 'notificacoes'].forEach(function (t) {
        var antes = foto[t] || {}, agora = {};
        db[t].forEach(function (r) {
          var s = JSON.stringify(r); agora[r.id] = s;
          if (!antes[r.id]) { if (foto[t] && visivel(t, r)) emitir({ tabela: t, evento: 'INSERT', novo: r }); }
          else if (antes[r.id] !== s && visivel(t, r)) emitir({ tabela: t, evento: 'UPDATE', novo: r });
        });
        Object.keys(antes).forEach(function (id) {
          if (!agora[id]) emitir({ tabela: t, evento: 'DELETE', antigo: { id: id } });
        });
        foto[t] = agora;
      });
    }
    window.addEventListener('storage', function (e) { if (e.key === CHAVE_DB) detectarMudancas(ler()); });

    function atraso(v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 120); }); }
    function falha(msg) { return Promise.reject(new Error(msg)); }
    function copia(v) { return JSON.parse(JSON.stringify(v)); }
    function exigirAdmin() { if (!perfil || perfil.papel !== 'admin') throw new Error('Apenas o administrador.'); }
    function ehEquipe() { return !!perfil && (perfil.papel === 'admin' || perfil.papel === 'professor'); }
    function exigirEquipe() { if (!ehEquipe()) throw new Error('Apenas professores e administradores.'); }
    // admin: todos; professor: só os alunos dele
    function gerencia(alunoId) {
      if (!perfil) return false;
      if (perfil.papel === 'admin') return true;
      if (perfil.papel !== 'professor') return false;
      var a = perfilPorId(ler(), alunoId);
      return !!a && a.papel === 'aluno' && a.professor_id === perfil.id;
    }
    // O dono é o primeiro administrador: só ele mesmo mexe no cadastro dele.
    function eDono(db, id) {
      var admins = db.perfis.filter(function (p) { return p.papel === 'admin'; })
        .sort(function (a, b) { return a.criado_em.localeCompare(b.criado_em) || a.id.localeCompare(b.id); });
      return !!admins[0] && admins[0].id === id;
    }
    function exigirGerencia(alunoId) { if (!gerencia(alunoId)) throw new Error('Sem permissão para este aluno.'); }
    function perfilPorId(db, id) { return db.perfis.filter(function (p) { return p.id === id; })[0]; }
    function notificarEquipe(db, tipo, titulo, corpo, alunoId, soProfessor) {
      var aluno = perfilPorId(db, alunoId) || {};
      var prof = perfilPorId(db, aluno.professor_id);
      var temProf = prof && prof.ativo;
      db.perfis.forEach(function (p) {
        var alvo = p.ativo && ((p.papel === 'admin' && !(soProfessor && temProf)) || p.id === aluno.professor_id);
        if (alvo) db.notificacoes.push({ id: uuid(), destinatario_id: p.id, tipo: tipo, titulo: titulo, corpo: corpo, aluno_id: alunoId, lida: false, criado_em: agoraISO() });
      });
    }
    function notificarAluno(db, alunoId, tipo, titulo, corpo) {
      db.notificacoes.push({ id: uuid(), destinatario_id: alunoId, tipo: tipo, titulo: titulo, corpo: corpo, aluno_id: alunoId, lida: false, criado_em: agoraISO() });
    }
    function hhmm(iso) {
      var d = new Date(iso);
      return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    function treinoCompleto(db, t) {
      var c = copia(t);
      c.exercicios = db.treino_exercicios.filter(function (e) { return e.treino_id === t.id; })
        .sort(function (a, b) { return a.ordem - b.ordem; }).map(copia);
      return c;
    }
    function podeVerAluno(alunoId) { return !!perfil && (perfil.id === alunoId || gerencia(alunoId)); }
    function gerenciaGrupo(g) { return !!perfil && (perfil.papel === 'admin' || (ehEquipe() && g.dono_id === perfil.id)); }
    function gruposVisiveis(db) {
      return (db.grupos || []).filter(function (g) {
        return perfil.papel === 'admin' || g.dono_id === perfil.id ||
          db.grupo_membros.some(function (m) { return m.grupo_id === g.id && m.aluno_id === perfil.id; });
      });
    }
    function exigirAcessoGrupo(db, id) {
      if (!gruposVisiveis(db).some(function (g) { return g.id === id; })) throw new Error('Sem acesso a esta turma.');
    }
    // Quem desligou o compartilhamento só aparece para si mesmo.
    function montarFeed(db, filtro, limite) {
      return db.atividades.filter(function (a) {
        var p = perfilPorId(db, a.aluno_id);
        return p && p.ativo && (p.compartilha_atividade !== false || a.aluno_id === perfil.id) && filtro(a);
      }).sort(function (a, b) { return b.criado_em.localeCompare(a.criado_em); }).slice(0, Math.min(limite || 80, 300)).map(function (a) {
        return { id: a.id, aluno_id: a.aluno_id, aluno_nome: perfilPorId(db, a.aluno_id).nome, titulo: a.titulo, duracao_min: a.duracao_min,
          exercicios: a.exercicios, recordes: a.recordes, criado_em: a.criado_em };
      });
    }

    // "envolve" executa a função com o banco e grava se ela mudou algo
    function exec(fn, mudou) {
      try {
        var db = ler();
        var r = fn(db);
        if (mudou) gravar(db);
        return atraso(r === undefined ? null : copia(r));
      } catch (e) { return Promise.reject(e); }
    }

    var api = {
      demo: true,
      iniciar: function () {
        var id = null;
        try { id = sessionStorage.getItem(CHAVE_SESSAO); } catch (e) { /* ignora */ }
        var db = ler();
        detectarMudancas(db);
        // biblioteca: todo exercício já usado em treino (musculação/funcional) passa a existir nela, com o último vídeo
        try {
          var modDe = {}; db.treinos.forEach(function (t) { modDe[t.id] = t.modalidade || 'musculacao'; });
          var chaves = {}; db.biblioteca.forEach(function (b) { chaves[semAcentoG(b.nome)] = b; });
          var dono = (db.perfis.filter(function (x) { return x.papel === 'admin'; })[0] || {}).id || null, mudou = false;
          (db.treino_exercicios || []).forEach(function (x) {
            var nome = String(x.exercicio || '').trim(), k = semAcentoG(nome);
            if (!k || (modDe[x.treino_id] !== 'musculacao' && modDe[x.treino_id] !== 'funcional')) return;
            var b = chaves[k];
            if (!b) { b = { id: uuid(), nome: nome, grupo: '', video_url: x.video_url || '', instrucoes: '', criado_em: agoraISO(), dono_id: dono }; db.biblioteca.push(b); chaves[k] = b; mudou = true; }
            else if (!b.video_url && x.video_url) { b.video_url = x.video_url; mudou = true; }
          });
          if (mudou) gravar(db);
        } catch (e) { /* migração opcional */ }
        var p = id && perfilPorId(db, id);
        perfil = p ? copia(p) : null;
        return atraso(perfil);
      },
      perfil: function () { return perfil; },
      entrar: function (usuario, senha) {
        var db = ler();
        var u = String(usuario || '').trim().toLowerCase();
        var p = db.perfis.filter(function (x) { return x.usuario === u || x.email === u || x.email === emailDoUsuario(u); })[0];
        if (!p || db.senhas[p.id] !== senha) {
          return atraso().then(function () {
            return falha(u.indexOf('@') >= 0
              ? 'O app está em MODO DEMONSTRAÇÃO: o Supabase ainda não foi configurado em js/config.js, então logins do Supabase não funcionam aqui.'
              : 'Usuário ou senha incorretos.');
          });
        }
        perfil = copia(p);
        try { sessionStorage.setItem(CHAVE_SESSAO, p.id); } catch (e) { /* ignora */ }
        return atraso(perfil);
      },
      sair: function () {
        perfil = null;
        try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) { /* ignora */ }
        return atraso();
      },
      trocarMinhaSenha: function (nova) {
        return exec(function (db) { db.senhas[perfil.id] = nova; }, true);
      },
      assinar: function (fn) {
        ouvintes.push(fn);
        return function () { ouvintes = ouvintes.filter(function (f) { return f !== fn; }); };
      },
      resetarDemo: function () { localStorage.removeItem(CHAVE_DB); },

      listarAlunos: function () {
        return exec(function (db) {
          exigirEquipe();
          return db.perfis.filter(function (p) { return p.papel === 'aluno' && !p.pendente && gerencia(p.id); }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
        });
      },
      obterPerfil: function (id) {
        return exec(function (db) {
          var eu = perfilPorId(db, perfil.id) || {};
          if (!(podeVerAluno(id) || id === eu.professor_id)) return null;
          return perfilPorId(db, id) || null;
        });
      },
      listarProfessores: function () {
        return exec(function (db) {
          exigirAdmin();
          return db.perfis.filter(function (p) { return p.papel === 'admin' || p.papel === 'professor'; })
            .sort(function (a, b) { return a.nome.localeCompare(b.nome); });
        });
      },
      solicitarAcesso: function (d) {
        return exec(function (db) {
          if ((db.config_publica || {}).permitir_cadastro === 'nao') throw new Error('O cadastro pelo link está desativado. Fale com o administrador.');
          var u = String(d.usuario || '').trim().toLowerCase();
          if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Usuário inválido: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.');
          if (String(d.senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          if (!String(d.nome || '').trim()) throw new Error('Informe o nome.');
          if (db.perfis.some(function (p) { return p.usuario === u; })) throw new Error('Já existe alguém com o usuário "' + u + '".');
          var tipo = d.tipo === 'professor' ? 'professor' : 'aluno', id = uuid();
          db.perfis.push({ id: id, nome: d.nome.trim(), usuario: u, email: emailDoUsuario(u), papel: 'aluno', telefone: String(d.telefone || '').slice(0, 30),
            nascimento: null, objetivo: '', observacoes: '', ativo: false, pendente: true, tipo_pedido: tipo, pedido_em: agoraISO(), criado_em: agoraISO(), professor_id: null });
          db.senhas[id] = d.senha;
          db.perfis.filter(function (p) { return p.papel === 'admin' && p.ativo; }).forEach(function (a) {
            db.notificacoes.push({ id: uuid(), destinatario_id: a.id, tipo: 'solicitacao_acesso', titulo: 'Nova solicitação de acesso', corpo: d.nome.trim() + ' quer entrar como ' + tipo, aluno_id: null, lida: false, criado_em: agoraISO() });
          });
        }, true);
      },
      listarSolicitacoes: function () {
        return exec(function (db) {
          exigirAdmin();
          return db.perfis.filter(function (p) { return p.pendente; }).sort(function (a, b) { return String(a.pedido_em).localeCompare(String(b.pedido_em)); });
        });
      },
      aprovarSolicitacao: function (id, papel, professorId) {
        return exec(function (db) {
          exigirAdmin();
          var p = perfilPorId(db, id);
          if (!p || !p.pendente) throw new Error('Solicitação não encontrada.');
          if (['aluno', 'professor', 'admin'].indexOf(papel) < 0) throw new Error('Função inválida.');
          p.pendente = false; p.ativo = true; p.papel = papel; p.tipo_pedido = '';
          p.professor_id = papel === 'aluno' ? (professorId || perfil.id) : null;
        }, true);
      },
      recusarSolicitacao: function (id) {
        return exec(function (db) {
          exigirAdmin();
          var p = perfilPorId(db, id);
          if (!p || !p.pendente) throw new Error('Solicitação não encontrada.');
          db.perfis = db.perfis.filter(function (x) { return x.id !== id; });
          delete db.senhas[id];
        }, true);
      },
      criarMembro: function (d) {
        return exec(function (db) {
          exigirAdmin();
          var papel = d.papel === 'admin' ? 'admin' : 'professor';
          var u = String(d.usuario || '').trim().toLowerCase();
          if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Usuário inválido.');
          if (String(d.senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          if (!String(d.nome || '').trim()) throw new Error('Informe o nome.');
          if (db.perfis.some(function (p) { return p.usuario === u; })) throw new Error('Já existe alguém com o usuário "' + u + '".');
          var id = uuid();
          db.perfis.push({ id: id, nome: d.nome.trim(), usuario: u, email: emailDoUsuario(u), papel: papel, telefone: d.telefone || '',
            nascimento: null, objetivo: '', observacoes: '', ativo: true, criado_em: agoraISO(), professor_id: null });
          db.senhas[id] = d.senha;
          return id;
        }, true);
      },
      alterarPapel: function (id, papel) {
        return exec(function (db) {
          exigirAdmin();
          if (papel !== 'admin' && papel !== 'professor') throw new Error('Função inválida.');
          if (id === perfil.id) throw new Error('Você não pode mudar a sua própria função.');
          if (eDono(db, id)) throw new Error('A função do dono não pode ser alterada.');
          var p = perfilPorId(db, id);
          if (!p || p.papel === 'aluno') throw new Error('Só dá para mudar a função de administradores e professores.');
          p.papel = papel;
        }, true);
      },
      excluirMembro: function (id, destino) {
        return exec(function (db) {
          exigirAdmin();
          if (id === perfil.id) throw new Error('Você não pode excluir a si mesmo.');
          if (eDono(db, id)) throw new Error('O dono não pode ser excluído.');
          var p = perfilPorId(db, id);
          if (!p || p.papel === 'aluno') throw new Error('Pessoa da equipe não encontrada.');
          destino = destino || perfil.id;
          if (destino === id) throw new Error('Escolha outra pessoa da equipe para receber os alunos.');
          db.perfis.forEach(function (a) { if (a.professor_id === id) a.professor_id = destino; });
          db.biblioteca.forEach(function (b) { if (b.dono_id === id) b.dono_id = destino; });
          (db.modelos_treino || []).forEach(function (m) { if (m.dono_id === id) m.dono_id = destino; });
          (db.grupos || []).forEach(function (g) { if (g.dono_id === id) g.dono_id = destino; });
          db.perfis = db.perfis.filter(function (x) { return x.id !== id; });
          db.notificacoes = db.notificacoes.filter(function (n) { return n.destinatario_id !== id; });
          delete db.senhas[id];
        }, true);
      },
      criarAluno: function (d) {
        return exec(function (db) {
          exigirEquipe();
          var u = String(d.usuario || '').trim().toLowerCase();
          if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Usuário inválido: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.');
          if (String(d.senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          if (!String(d.nome || '').trim()) throw new Error('Informe o nome do aluno.');
          if (db.perfis.some(function (p) { return p.usuario === u; })) throw new Error('Já existe alguém com o usuário "' + u + '".');
          var id = uuid();
          var prof = perfil.papel === 'admin' && d.professor_id ? d.professor_id : perfil.id;
          db.perfis.push({ id: id, professor_id: prof, nome: d.nome.trim(), usuario: u, email: emailDoUsuario(u), papel: 'aluno', telefone: d.telefone || '',
            nascimento: d.nascimento || null, objetivo: d.objetivo || '', observacoes: d.observacoes || '', ativo: true, criado_em: agoraISO() });
          db.senhas[id] = d.senha;
          return id;
        }, true);
      },
      atualizarAluno: function (id, d) {
        return exec(function (db) {
          var p = perfilPorId(db, id);
          if (!p) throw new Error('Cadastro não encontrado.');
          if (eDono(db, id) && id !== perfil.id) throw new Error('Os dados do dono só podem ser alterados por ele.');
          if (!(gerencia(id) || id === perfil.id)) throw new Error('Sem permissão.');
          ['nome', 'telefone', 'objetivo', 'observacoes', 'nascimento'].forEach(function (c) { if (c in d) p[c] = d[c]; });
          if ('ativo' in d && id !== perfil.id) p.ativo = d.ativo;
          if (d.professor_id && perfil.papel === 'admin' && p.papel === 'aluno') p.professor_id = d.professor_id;
          if (id === perfil.id) perfil.nome = p.nome;
          if (d.usuario) {
            var u = String(d.usuario).trim().toLowerCase();
            if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Usuário inválido.');
            if (db.perfis.some(function (x) { return x.usuario === u && x.id !== id; })) throw new Error('Já existe um aluno com o usuário "' + u + '".');
            p.usuario = u; p.email = emailDoUsuario(u);
          }
        }, true);
      },
      redefinirSenha: function (id, senha) {
        return exec(function (db) {
          if (!(gerencia(id) || id === perfil.id)) throw new Error('Sem permissão.');
          if (eDono(db, id) && id !== perfil.id) throw new Error('Só o próprio dono pode trocar a senha dele.');
          if (String(senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
          db.senhas[id] = senha;
        }, true);
      },
      excluirAluno: function (id) {
        return exec(function (db) {
          exigirGerencia(id);
          var treinos = db.treinos.filter(function (t) { return t.aluno_id === id; }).map(function (t) { return t.id; });
          db.perfis = db.perfis.filter(function (p) { return p.id !== id; });
          db.treinos = db.treinos.filter(function (t) { return t.aluno_id !== id; });
          db.treino_exercicios = db.treino_exercicios.filter(function (e) { return treinos.indexOf(e.treino_id) < 0; });
          ['sessoes', 'mensagens', 'avaliacoes', 'testes_fisicos', 'grupo_membros', 'registros_carga', 'atividades'].forEach(function (t) { db[t] = (db[t] || []).filter(function (r) { return r.aluno_id !== id; }); });
          db.notificacoes = db.notificacoes.filter(function (n) { return n.aluno_id !== id && n.destinatario_id !== id; });
          delete db.senhas[id];
        }, true);
      },

      listarTreinos: function (alunoId) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) return [];
          var aluno = perfilPorId(db, alunoId);
          return db.treinos.filter(function (t) {
            return t.aluno_id === alunoId && (gerencia(alunoId) || (t.ativo && aluno && aluno.ativo));
          }).sort(function (a, b) { return a.ordem - b.ordem || a.criado_em.localeCompare(b.criado_em); })
            .map(function (t) { return treinoCompleto(db, t); });
        });
      },
      obterTreino: function (id) {
        return exec(function (db) {
          var t = db.treinos.filter(function (x) { return x.id === id; })[0];
          if (!t || !podeVerAluno(t.aluno_id) || (!gerencia(t.aluno_id) && !t.ativo)) return null;
          return treinoCompleto(db, t);
        });
      },
      salvarTreino: function (t) {
        return exec(function (db) {
          var reg = t.id && db.treinos.filter(function (x) { return x.id === t.id; })[0];
          exigirGerencia(reg ? reg.aluno_id : t.aluno_id);
          if (!String(t.nome || '').trim()) throw new Error('Informe o nome do treino.');
          var novo = !reg;
          if (!reg) {
            reg = { id: uuid(), aluno_id: t.aluno_id, criado_em: agoraISO() };
            db.treinos.push(reg);
          }
          reg.nome = t.nome.trim(); reg.descricao = t.descricao || ''; reg.ordem = t.ordem || 0; reg.aba = String(t.aba || '').trim().slice(0, 40);
          reg.modalidade = MODALIDADES[t.modalidade] ? t.modalidade : 'musculacao';
          reg.ativo = t.ativo !== false; reg.atualizado_em = agoraISO();
          db.treino_exercicios = db.treino_exercicios.filter(function (e) { return e.treino_id !== reg.id; });
          var i = 0;
          (t.exercicios || []).forEach(function (e) {
            if (!String(e.exercicio || '').trim()) return;
            var o = { id: uuid(), treino_id: reg.id, ordem: ++i };
            CAMPOS_EX.forEach(function (c) { o[c] = String(e[c] || '').trim(); });
            db.treino_exercicios.push(o);
          });
          if (reg.ativo) notificarAluno(db, reg.aluno_id, 'treino_atualizado', novo ? 'Novo treino disponível' : 'Seu treino foi atualizado', reg.nome);
          return reg.id;
        }, true);
      },
      excluirTreino: function (id) {
        return exec(function (db) {
          var t = db.treinos.filter(function (x) { return x.id === id; })[0];
          exigirGerencia(t && t.aluno_id);
          db.treinos = db.treinos.filter(function (t) { return t.id !== id; });
          db.treino_exercicios = db.treino_exercicios.filter(function (e) { return e.treino_id !== id; });
          db.sessoes.forEach(function (s) { if (s.treino_id === id) s.treino_id = null; });
        }, true);
      },
      renomearAba: function (alunoId, de, para) {
        return exec(function (db) {
          exigirGerencia(alunoId);
          db.treinos.forEach(function (t) { if (t.aluno_id === alunoId && t.aba === de) t.aba = String(para || '').trim().slice(0, 40); });
        }, true);
      },
      definirAba: function (treinoId, aba) {
        return exec(function (db) {
          var t = db.treinos.filter(function (x) { return x.id === treinoId; })[0];
          exigirGerencia(t && t.aluno_id);
          t.aba = String(aba || '').trim().slice(0, 40);
        }, true);
      },
      reordenarTreinos: function (ids) {
        return exec(function (db) {
          ids.forEach(function (id, i) { db.treinos.forEach(function (t) { if (t.id === id && gerencia(t.aluno_id)) t.ordem = i + 1; }); });
        }, true);
      },

      listarAbas: function () {
        return exec(function (db) {
          return db.treinos.map(function (x) { return x.aba; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort();
        });
      },
      listarModelos: function () {
        return exec(function (db) {
          exigirEquipe();
          return (db.modelos_treino || []).filter(function (m) {
            var dono = perfilPorId(db, m.dono_id);
            return perfil.papel === 'admin' || !m.dono_id || m.dono_id === perfil.id || (dono && dono.papel === 'admin');
          }).sort(function (a, b) { return a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome); })
            .map(function (m) { return JSON.parse(JSON.stringify(m)); });
        });
      },
      salvarModelo: function (m) {
        return exec(function (db) {
          exigirEquipe();
          if (!String(m.nome || '').trim()) throw new Error('Informe o nome do treino.');
          db.modelos_treino = db.modelos_treino || [];
          var reg = m.id && db.modelos_treino.filter(function (x) { return x.id === m.id; })[0];
          if (reg && perfil.papel !== 'admin' && reg.dono_id !== perfil.id) throw new Error('Sem permissão: este treino pronto é da academia, só o administrador altera.');
          if (!reg) { reg = { id: uuid(), criado_em: agoraISO(), dono_id: perfil.id }; db.modelos_treino.push(reg); }
          reg.nome = m.nome.trim(); reg.categoria = m.categoria || ''; reg.descricao = m.descricao || ''; reg.publico = !!m.publico; reg.atualizado_em = agoraISO();
          reg.modalidade = MODALIDADES[m.modalidade] ? m.modalidade : 'musculacao';
          reg.exercicios = (m.exercicios || []).map(function (e) { var o = {}; CAMPOS_EX.forEach(function (c) { if (e[c]) o[c] = String(e[c]); }); return o; });
          return reg.id;
        }, true);
      },
      excluirModelo: function (id) {
        return exec(function (db) {
          exigirEquipe();
          db.modelos_treino = (db.modelos_treino || []).filter(function (x) { return x.id !== id || !(perfil.papel === 'admin' || x.dono_id === perfil.id); });
        }, true);
      },

      nomesExerciciosUsados: function () {
        return exec(function (db) { return db.treino_exercicios.map(function (x) { return x.exercicio; }); });
      },
      listarBiblioteca: function () {
        return exec(function (db) {
          exigirEquipe();
          return db.biblioteca.filter(function (b) {
            var dono = perfilPorId(db, b.dono_id);
            return perfil.papel === 'admin' || !b.dono_id || b.dono_id === perfil.id || (dono && dono.papel === 'admin');
          }).sort(function (a, b) { return a.grupo.localeCompare(b.grupo) || a.nome.localeCompare(b.nome); });
        });
      },
      salvarBiblioteca: function (item) {
        return exec(function (db) {
          exigirEquipe();
          if (!String(item.nome || '').trim()) throw new Error('Informe o nome do exercício.');
          var reg = item.id && db.biblioteca.filter(function (x) { return x.id === item.id; })[0];
          if (reg && perfil.papel !== 'admin' && reg.dono_id !== perfil.id) throw new Error('Este exercício é da academia: só o administrador altera.');
          if (!reg) { reg = { id: uuid(), criado_em: agoraISO(), dono_id: perfil.id }; db.biblioteca.push(reg); }
          reg.nome = item.nome.trim(); reg.grupo = item.grupo || ''; reg.video_url = item.video_url || ''; reg.instrucoes = item.instrucoes || '';
        }, true);
      },
      excluirBiblioteca: function (id) {
        return exec(function (db) {
          exigirEquipe();
          db.biblioteca = db.biblioteca.filter(function (x) { return x.id !== id || !(perfil.papel === 'admin' || x.dono_id === perfil.id); });
        }, true);
      },

      iniciarSessao: function (treino) {
        return exec(function (db) {
          var s = { id: uuid(), aluno_id: perfil.id, treino_id: treino.id, treino_nome: treino.nome, status: 'em_andamento',
            iniciado_em: agoraISO(), concluido_em: null, progresso: {}, esforco: null, comentario: '' };
          db.sessoes.push(s);
          notificarEquipe(db, 'treino_iniciado', perfil.nome + ' começou um treino', treino.nome + ' · ' + hhmm(s.iniciado_em), perfil.id);
          return s;
        }, true);
      },
      iniciarSessaoPronto: function (modelo) {
        return exec(function (db) {
          var s = { id: uuid(), aluno_id: perfil.id, treino_id: null, modelo_id: modelo.id, treino_nome: modelo.nome, status: 'em_andamento',
            iniciado_em: agoraISO(), concluido_em: null, progresso: {}, esforco: null, comentario: '' };
          db.sessoes.push(s);
          notificarEquipe(db, 'treino_iniciado', perfil.nome + ' começou um treino', modelo.nome + ' · ' + hhmm(s.iniciado_em), perfil.id);
          return s;
        }, true);
      },
      obterSessao: function (id) {
        return exec(function (db) {
          var s = db.sessoes.filter(function (x) { return x.id === id; })[0];
          return s && podeVerAluno(s.aluno_id) ? s : null;
        });
      },
      salvarProgresso: function (id, progresso) {
        return exec(function (db) {
          db.sessoes.forEach(function (s) { if (s.id === id && podeVerAluno(s.aluno_id)) s.progresso = progresso; });
        }, true);
      },
      finalizarSessao: function (id, d) {
        return exec(function (db) {
          var s = db.sessoes.filter(function (x) { return x.id === id; })[0];
          if (!s || !podeVerAluno(s.aluno_id)) throw new Error('Sessão não encontrada.');
          var antes = s.status;
          s.status = d.status || 'concluido'; s.concluido_em = agoraISO();
          if (d.esforco) s.esforco = d.esforco;
          if (d.comentario) s.comentario = d.comentario;
          if (d.progresso) s.progresso = d.progresso;
          if (s.status === 'concluido' && antes !== 'concluido') {
            var min = Math.max(1, Math.round((new Date(s.concluido_em) - new Date(s.iniciado_em)) / 60000));
            var nome = (perfilPorId(db, s.aluno_id) || {}).nome || 'Aluno';
            notificarEquipe(db, 'treino_concluido', nome + ' concluiu o treino',
              s.treino_nome + ' · ' + min + ' min' + (s.esforco ? ' · esforço ' + s.esforco + '/10' : '') + (s.comentario ? ' · "' + s.comentario.slice(0, 140) + '"' : ''), s.aluno_id);
            registrarConclusao(db, s);
          }
        }, true);
      },
      listarSessoes: function (f) {
        f = f || {};
        return exec(function (db) {
          return db.sessoes.filter(function (s) {
            if (!podeVerAluno(s.aluno_id)) return false;
            if (f.alunoId && s.aluno_id !== f.alunoId) return false;
            if (f.desde && s.iniciado_em < f.desde) return false;
            if (f.status && s.status !== f.status) return false;
            return true;
          }).sort(function (a, b) { return b.iniciado_em.localeCompare(a.iniciado_em); }).slice(0, f.limite || 300);
        });
      },

      dadosAcompanhamento: function () {
        return exec(function (db) {
          exigirEquipe();
          var alunos = db.perfis.filter(function (p) { return p.papel === 'aluno' && !p.pendente && gerencia(p.id); });
          var ids = {}; alunos.forEach(function (a) { ids[a.id] = true; });
          var desde = new Date(Date.now() - 62 * 86400000).toISOString(), ultimos = {};
          db.sessoes.forEach(function (s) {
            if (!ids[s.aluno_id] || s.status === 'cancelado') return;
            if (!ultimos[s.aluno_id] || s.iniciado_em > ultimos[s.aluno_id]) ultimos[s.aluno_id] = s.iniciado_em;
          });
          return {
            alunos: alunos,
            sessoes: db.sessoes.filter(function (s) { return ids[s.aluno_id] && s.iniciado_em >= desde; }).sort(function (a, b) { return b.iniciado_em.localeCompare(a.iniciado_em); }),
            ultimos: ultimos,
            treinos: db.treinos.filter(function (t) { return ids[t.aluno_id]; }).map(function (t) { return { id: t.id, aluno_id: t.aluno_id, nome: t.nome, ativo: t.ativo !== false }; }),
            avaliacoes: db.avaliacoes.filter(function (a) { return ids[a.aluno_id]; }).sort(function (a, b) { return b.data.localeCompare(a.data); })
          };
        });
      },
      // Cria um aviso (uma vez por período de inatividade) para o professor e o administrador.
      verificarInatividade: function (dias) {
        return exec(function (db) {
          exigirEquipe();
          dias = Math.max(1, Number(dias) || 7);
          var n = 0, agora = new Date();
          db.perfis.forEach(function (a) {
            if (a.papel !== 'aluno' || !a.ativo || a.pendente || !gerencia(a.id)) return;
            var ult = null;
            db.sessoes.forEach(function (s) { if (s.aluno_id === a.id && s.status !== 'cancelado' && (!ult || s.iniciado_em > ult)) ult = s.iniciado_em; });
            var base = ult || a.criado_em;
            if (!base || Math.floor((agora - new Date(base)) / 86400000) < dias) return;
            var jaAvisou = db.notificacoes.some(function (x) { return x.tipo === 'inatividade' && x.aluno_id === a.id && x.criado_em > base; });
            if (jaAvisou) return;
            var d = Math.floor((agora - new Date(base)) / 86400000);
            notificarEquipe(db, 'inatividade', a.nome + ' está sem treinar', ult ? 'Último treino há ' + d + ' dias.' : 'Ainda não registrou nenhum treino (' + d + ' dias desde o cadastro).', a.id);
            n++;
          });
          return n;
        }, true);
      },

      /* ---- Pagamentos ---- */
      listarFinanceiro: function () {
        return exec(function (db) {
          exigirEquipe();
          var alunos = db.perfis.filter(function (p) { return p.papel === 'aluno' && !p.pendente && gerencia(p.id); }), ids = {};
          alunos.forEach(function (a) { ids[a.id] = true; });
          return { alunos: alunos, pagamentos: (db.pagamentos || []).filter(function (x) { return ids[x.aluno_id]; }).sort(function (a, b) { return b.pago_em.localeCompare(a.pago_em); }) };
        });
      },
      listarPagamentos: function (alunoId) {
        return exec(function (db) {
          if (!(alunoId === perfil.id || gerencia(alunoId))) return [];
          return (db.pagamentos || []).filter(function (x) { return x.aluno_id === alunoId; }).sort(function (a, b) { return b.pago_em.localeCompare(a.pago_em); });
        });
      },
      registrarPagamento: function (d) {
        return exec(function (db) {
          exigirEquipe(); exigirGerencia(d.aluno_id);
          if (!d.valido_ate) throw new Error('Informe a data de validade.');
          db.pagamentos = db.pagamentos || [];
          var v = d.valor === '' || d.valor === undefined || d.valor === null ? null : Number(d.valor);
          db.pagamentos.push({ id: uuid(), aluno_id: d.aluno_id, valor: v, pago_em: d.pago_em || new Date().toISOString().slice(0, 10), valido_ate: d.valido_ate, observacao: String(d.observacao || '').slice(0, 300), registrado_por: perfil.id, criado_em: agoraISO() });
          perfilPorId(db, d.aluno_id).pago_ate = d.valido_ate;
          notificarAluno(db, d.aluno_id, 'pagamento', 'Pagamento confirmado ✅', 'Seu treino está liberado até ' + d.valido_ate.split('-').reverse().join('/') + '.');
        }, true);
      },
      ajustarFinanceiro: function (alunoId, d) {
        return exec(function (db) {
          exigirEquipe(); exigirGerencia(alunoId);
          var a = perfilPorId(db, alunoId);
          a.pago_ate = d.pago_ate || null;
          a.valor_mensal = d.valor_mensal === '' || d.valor_mensal === undefined || d.valor_mensal === null ? null : Number(d.valor_mensal);
        }, true);
      },
      excluirPagamento: function (id) {
        return exec(function (db) {
          exigirEquipe();
          var p = (db.pagamentos || []).filter(function (x) { return x.id === id; })[0];
          if (!p) return;
          exigirGerencia(p.aluno_id);
          db.pagamentos = db.pagamentos.filter(function (x) { return x.id !== id; });
          var resto = db.pagamentos.filter(function (x) { return x.aluno_id === p.aluno_id; }).map(function (x) { return x.valido_ate; }).sort();
          perfilPorId(db, p.aluno_id).pago_ate = resto.length ? resto[resto.length - 1] : null;
        }, true);
      },
      salvarPix: function (d) {
        return exec(function (db) {
          exigirEquipe();
          var p = perfilPorId(db, perfil.id);
          p.pix_chave = String(d.chave || '').trim().slice(0, 200); p.pix_obs = String(d.obs || '').trim().slice(0, 500);
        }, true);
      },
      meuPagamento: function () {
        return exec(function (db) {
          var eu = perfilPorId(db, perfil.id) || {};
          var rec = perfilPorId(db, eu.professor_id);
          if (!rec || !rec.pix_chave) rec = db.perfis.filter(function (x) { return x.papel === 'admin' && x.ativo && x.pix_chave; })[0] || {};
          return { pago_ate: eu.pago_ate || null, valor_mensal: eu.valor_mensal === undefined ? null : eu.valor_mensal, pix_chave: rec.pix_chave || '', pix_obs: rec.pix_obs || '', recebedor: rec.nome || '',
            historico: (db.pagamentos || []).filter(function (x) { return x.aluno_id === perfil.id; }).sort(function (a, b) { return b.pago_em.localeCompare(a.pago_em); }).slice(0, 12) };
        });
      },
      lembrarPagamento: function () {
        return exec(function (db) {
          var eu = perfilPorId(db, perfil.id);
          if (!eu || eu.papel !== 'aluno' || !eu.pago_ate) return;
          var d = Math.round((new Date(eu.pago_ate + 'T12:00:00') - new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00')) / 86400000);
          if (d > 3) return;
          var corte = new Date(Date.now() - 4 * 86400000).toISOString();
          if (db.notificacoes.some(function (n) { return n.destinatario_id === perfil.id && n.tipo === 'pagamento_lembrete' && n.criado_em > corte; })) return;
          notificarAluno(db, perfil.id, 'pagamento_lembrete', d < 0 ? 'Mensalidade vencida' : d === 0 ? 'Sua mensalidade vence hoje' : 'Sua mensalidade vence em ' + d + ' dia(s)', 'Veja o PIX e a validade na aba Pagamento.');
        }, true);
      },

      listarMensagens: function (alunoId) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) return [];
          return db.mensagens.filter(function (m) { return m.aluno_id === alunoId; }).sort(function (a, b) { return a.criado_em.localeCompare(b.criado_em); });
        });
      },
      enviarMensagem: function (alunoId, texto) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) throw new Error('Sem permissão.');
          texto = String(texto || '').trim();
          if (!texto) throw new Error('Mensagem vazia.');
          var m = { id: uuid(), aluno_id: alunoId, remetente_id: perfil.id, texto: texto.slice(0, 4000), criado_em: agoraISO(), lida_em: null };
          db.mensagens.push(m);
          if (perfil.id === alunoId) notificarEquipe(db, 'mensagem', 'Mensagem de ' + perfil.nome, texto.slice(0, 200), alunoId, true);
          else notificarAluno(db, alunoId, 'mensagem', 'Nova mensagem de ' + perfil.nome, texto.slice(0, 200));
          return m;
        }, true);
      },
      marcarLidas: function (alunoId) {
        return exec(function (db) {
          db.mensagens.forEach(function (m) {
            if (m.aluno_id === alunoId && !m.lida_em && m.remetente_id !== perfil.id && podeVerAluno(alunoId)) m.lida_em = agoraISO();
          });
        }, true);
      },
      resumoConversas: function () {
        return exec(function (db) {
          return db.mensagens.filter(function (m) { return podeVerAluno(m.aluno_id); })
            .sort(function (a, b) { return b.criado_em.localeCompare(a.criado_em); });
        });
      },

      listarAvaliacoes: function (alunoId) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) return [];
          return db.avaliacoes.filter(function (a) { return a.aluno_id === alunoId; }).sort(function (a, b) { return b.data.localeCompare(a.data); });
        });
      },
      salvarAvaliacao: function (a) {
        return exec(function (db) {
          var antiga = a.id && db.avaliacoes.filter(function (x) { return x.id === a.id; })[0];
          exigirGerencia(antiga ? antiga.aluno_id : a.aluno_id);
          var d = limparAvaliacao(a);
          var reg = a.id && db.avaliacoes.filter(function (x) { return x.id === a.id; })[0];
          if (!reg) { reg = { id: uuid(), aluno_id: a.aluno_id, criado_em: agoraISO() }; db.avaliacoes.push(reg); }
          Object.assign(reg, d);
        }, true);
      },
      excluirAvaliacao: function (id) {
        return exec(function (db) {
          db.avaliacoes = db.avaliacoes.filter(function (x) { return x.id !== id || !gerencia(x.aluno_id); });
        }, true);
      },

      listarTestes: function (alunoId) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) return [];
          return (db.testes_fisicos || []).filter(function (t) { return t.aluno_id === alunoId; })
            .sort(function (a, b) { return b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em); });
        });
      },
      salvarTeste: function (t) {
        return exec(function (db) {
          db.testes_fisicos = db.testes_fisicos || [];
          var reg = t.id && db.testes_fisicos.filter(function (x) { return x.id === t.id; })[0];
          var alunoId = reg ? reg.aluno_id : t.aluno_id;
          if (!podeVerAluno(alunoId)) throw new Error('Sem permissão.');
          var d = limparTeste(t);
          if (!reg) { reg = { id: uuid(), aluno_id: alunoId, criado_em: agoraISO() }; db.testes_fisicos.push(reg); }
          Object.assign(reg, d);
        }, true);
      },
      excluirTeste: function (id) {
        return exec(function (db) {
          db.testes_fisicos = (db.testes_fisicos || []).filter(function (x) { return x.id !== id || !podeVerAluno(x.aluno_id); });
        }, true);
      },

      listarNotificacoes: function (limite) {
        return exec(function (db) {
          return db.notificacoes.filter(function (n) { return n.destinatario_id === perfil.id; })
            .sort(function (a, b) { return b.criado_em.localeCompare(a.criado_em); }).slice(0, limite || 100);
        });
      },
      marcarNotificacoesLidas: function (ids) {
        return exec(function (db) {
          db.notificacoes.forEach(function (n) {
            if (n.destinatario_id === perfil.id && (!ids || ids.indexOf(n.id) >= 0)) n.lida = true;
          });
        }, true);
      },
      limparNotificacoes: function () {
        return exec(function (db) {
          db.notificacoes = db.notificacoes.filter(function (n) { return !(n.destinatario_id === perfil.id && n.lida); });
        }, true);
      },

      /* ---- Cargas e recordes ---- */
      listarRegistrosCarga: function (alunoId) {
        return exec(function (db) {
          if (!podeVerAluno(alunoId)) return [];
          return db.registros_carga.filter(function (r) { return r.aluno_id === alunoId; }).sort(function (a, b) { return b.feito_em.localeCompare(a.feito_em); });
        });
      },
      recordesDaSessao: function (sessaoId) {
        return exec(function (db) {
          return db.registros_carga.filter(function (r) { return r.sessao_id === sessaoId && r.recorde && podeVerAluno(r.aluno_id); });
        });
      },
      editarRegistroCarga: function (id, carga) {
        return exec(function (db) {
          var r = db.registros_carga.filter(function (x) { return x.id === id; })[0];
          exigirGerencia(r && r.aluno_id);
          var c = String(carga || '').trim().slice(0, 60);
          if (!c) throw new Error('Informe a carga.');
          r.carga_txt = c; r.carga_kg = numeroDaCarga(c);
          recalcularRecordes(db, r.aluno_id, r.chave);
        }, true);
      },
      excluirRegistroCarga: function (id) {
        return exec(function (db) {
          var r = db.registros_carga.filter(function (x) { return x.id === id; })[0];
          exigirGerencia(r && r.aluno_id);
          db.registros_carga = db.registros_carga.filter(function (x) { return x.id !== id; });
          recalcularRecordes(db, r.aluno_id, r.chave);
        }, true);
      },
      editarSessao: function (id, d) {
        return exec(function (db) {
          var s = db.sessoes.filter(function (x) { return x.id === id; })[0];
          exigirGerencia(s && s.aluno_id);
          s.esforco = d.esforco ? Number(d.esforco) : null;
        }, true);
      },
      excluirSessao: function (id) {
        return exec(function (db) {
          var s = db.sessoes.filter(function (x) { return x.id === id; })[0];
          exigirGerencia(s && s.aluno_id);
          db.sessoes = db.sessoes.filter(function (x) { return x.id !== id; });
          db.registros_carga = db.registros_carga.filter(function (x) { return x.sessao_id !== id; });
          db.atividades = db.atividades.filter(function (x) { return x.sessao_id !== id; });
        }, true);
      },

      /* ---- Treinos da biblioteca, para o aluno escolher ---- */
      listarProntosAluno: function () {
        return exec(function (db) {
          var eu = perfilPorId(db, perfil.id) || {};
          return db.modelos_treino.filter(function (m) {
            var dono = perfilPorId(db, m.dono_id);
            return m.publico && (!m.dono_id || (dono && dono.papel === 'admin') || m.dono_id === eu.professor_id);
          }).sort(function (a, b) { return a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome); });
        });
      },
      obterProntoAluno: function (id) {
        return api.listarProntosAluno().then(function (l) { return l.filter(function (m) { return m.id === id; })[0] || null; });
      },

      /* ---- Turmas e atividades ---- */
      listarGrupos: function () {
        return exec(function (db) {
          return gruposVisiveis(db).map(function (g) {
            return Object.assign({}, g, { qtd_membros: db.grupo_membros.filter(function (m) { return m.grupo_id === g.id; }).length });
          }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
        });
      },
      salvarGrupo: function (g) {
        return exec(function (db) {
          exigirEquipe();
          var nome = String(g.nome || '').trim();
          if (!nome) throw new Error('Informe o nome da turma.');
          var reg = g.id && db.grupos.filter(function (x) { return x.id === g.id; })[0];
          if (reg && !gerenciaGrupo(reg)) throw new Error('Sem permissão para alterar esta turma.');
          if (!reg) { reg = { id: uuid(), dono_id: perfil.id, criado_em: agoraISO() }; db.grupos.push(reg); }
          reg.nome = nome.slice(0, 60); reg.descricao = String(g.descricao || '').trim().slice(0, 300);
          return reg.id;
        }, true);
      },
      excluirGrupo: function (id) {
        return exec(function (db) {
          var g = db.grupos.filter(function (x) { return x.id === id; })[0];
          if (!g || !gerenciaGrupo(g)) return;
          db.grupos = db.grupos.filter(function (x) { return x.id !== id; });
          db.grupo_membros = db.grupo_membros.filter(function (m) { return m.grupo_id !== id; });
        }, true);
      },
      listarMembrosGrupo: function (id) {
        return exec(function (db) {
          exigirAcessoGrupo(db, id);
          return db.grupo_membros.filter(function (m) { return m.grupo_id === id; }).map(function (m) { return perfilPorId(db, m.aluno_id); })
            .filter(function (p) { return p && p.ativo; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); })
            .map(function (p) {
              var mostra = p.compartilha_atividade !== false || p.id === perfil.id;
              var ult = mostra ? db.atividades.filter(function (a) { return a.aluno_id === p.id; }).map(function (a) { return a.criado_em; }).sort().pop() : null;
              return { id: p.id, nome: p.nome, compartilha: p.compartilha_atividade !== false, ultimo_treino: ult || null };
            });
        });
      },
      adicionarAoGrupo: function (grupoId, alunoIds) {
        return exec(function (db) {
          var g = db.grupos.filter(function (x) { return x.id === grupoId; })[0];
          if (!g || !gerenciaGrupo(g)) throw new Error('Sem permissão para alterar esta turma.');
          alunoIds.forEach(function (a) {
            var p = perfilPorId(db, a);
            if (!p || p.papel !== 'aluno' || !(perfil.papel === 'admin' || gerencia(a))) throw new Error('Sem permissão para incluir este aluno.');
          });
          alunoIds.forEach(function (a) {
            if (!db.grupo_membros.some(function (m) { return m.grupo_id === grupoId && m.aluno_id === a; })) db.grupo_membros.push({ grupo_id: grupoId, aluno_id: a, entrou_em: agoraISO() });
          });
        }, true);
      },
      removerDoGrupo: function (grupoId, alunoId) {
        return exec(function (db) {
          var g = db.grupos.filter(function (x) { return x.id === grupoId; })[0];
          if (!g || !gerenciaGrupo(g)) return;
          db.grupo_membros = db.grupo_membros.filter(function (m) { return !(m.grupo_id === grupoId && m.aluno_id === alunoId); });
        }, true);
      },
      listarMensagensGrupo: function (id, limite) {
        return exec(function (db) {
          exigirAcessoGrupo(db, id);
          return (db.mensagens_grupo || []).filter(function (m) { return m.grupo_id === id; }).sort(function (a, b) { return a.criado_em < b.criado_em ? -1 : 1; })
            .slice(-(limite || 200)).map(function (m) { var p = perfilPorId(db, m.remetente_id); return { id: m.id, remetente_id: m.remetente_id, remetente_nome: p ? p.nome : 'Alguém', texto: m.texto, criado_em: m.criado_em }; });
        });
      },
      enviarMensagemGrupo: function (id, texto) {
        return exec(function (db) {
          exigirAcessoGrupo(db, id);
          texto = String(texto || '').trim().slice(0, 2000);
          if (!texto) throw new Error('Escreva uma mensagem.');
          db.mensagens_grupo = db.mensagens_grupo || [];
          var m = { id: uuid(), grupo_id: id, remetente_id: perfil.id, texto: texto, criado_em: agoraISO() };
          db.mensagens_grupo.push(m);
          return m.id;
        }, true);
      },
      feedGrupo: function (id, limite) {
        return exec(function (db) {
          exigirAcessoGrupo(db, id);
          var membros = db.grupo_membros.filter(function (m) { return m.grupo_id === id; }).map(function (m) { return m.aluno_id; });
          return montarFeed(db, function (a) { return membros.indexOf(a.aluno_id) >= 0; }, limite);
        });
      },
      feedComunidade: function (limite) {
        return exec(function (db) {
          var ids = gruposVisiveis(db).map(function (g) { return g.id; });
          var membros = db.grupo_membros.filter(function (m) { return ids.indexOf(m.grupo_id) >= 0; }).map(function (m) { return m.aluno_id; });
          return montarFeed(db, function (a) { return a.aluno_id === perfil.id || membros.indexOf(a.aluno_id) >= 0; }, limite);
        });
      },
      definirCompartilhamento: function (ativo) {
        return exec(function (db) {
          perfilPorId(db, perfil.id).compartilha_atividade = !!ativo;
          perfil.compartilha_atividade = !!ativo;
        }, true);
      },

      obterConfigPublica: function () { return exec(function (db) { return db.config_publica || {}; }); },
      salvarConfigPublica: function (o) {
        return exec(function (db) { exigirAdmin(); db.config_publica = Object.assign(db.config_publica || {}, o); }, true);
      },
      atualizarMeuPerfil: function (d) {
        return exec(function (db) {
          if (!String(d.nome || '').trim()) throw new Error('Informe o nome.');
          var p = perfilPorId(db, perfil.id);
          p.nome = d.nome.trim(); p.telefone = d.telefone || ''; p.nascimento = d.nascimento || null;
          perfil.nome = p.nome; perfil.telefone = p.telefone; perfil.nascimento = p.nascimento;
        }, true);
      },
      obterConfig: function () { return exec(function (db) { exigirAdmin(); return db.configuracoes || {}; }); },
      salvarConfig: function (o) {
        return exec(function (db) { exigirAdmin(); db.configuracoes = Object.assign(db.configuracoes || {}, o); }, true);
      }
    };
    return api;
  }

  window.API = MODO_DEMO ? criarApiDemo() : criarApiSupabase();
  window.API.emailDoUsuario = emailDoUsuario;
  window.API.chaveExercicio = chaveExercicio;
  window.API.numeroDaCarga = numeroDaCarga;
})();
