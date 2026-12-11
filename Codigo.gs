/**
 * Plataforma de Treinos — Google Apps Script (backend)
 *
 * Este arquivo fica colado no editor de script da planilha
 * (Extensões > Apps Script). No GitHub ele é só referência/backup.
 *
 * Abas usadas:
 *   Alunos:  Nome | Código | Objetivo | Observações | Ativo
 *   Treinos: Aluno | Treino | Ordem | Exercício | Séries | Repetições | Carga | Descanso | Observação | Vídeo
 *
 * GET  ?codigo=XXX        -> treino do aluno (página do aluno, sem senha)
 * POST { acao, senha, ...} -> ações do professor (sempre exigem senha)
 *
 * IMPORTANTE: depois de alterar este código, crie uma NOVA VERSÃO da implantação
 * (Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar).
 */

var ABA_ALUNOS = 'Alunos';
var ABA_TREINOS = 'Treinos';

var CABECALHO_ALUNOS = ['Nome', 'Código', 'Objetivo', 'Observações', 'Ativo'];
var CABECALHO_TREINOS = ['Aluno', 'Treino', 'Ordem', 'Exercício', 'Séries', 'Repetições',
  'Carga', 'Descanso', 'Observação', 'Vídeo'];

// Chave interna -> nome da coluna na planilha
var COLS_ALUNOS = { nome: 'Nome', codigo: 'Código', objetivo: 'Objetivo', observacoes: 'Observações', ativo: 'Ativo' };
var COLS_TREINOS = {
  aluno: 'Aluno', treino: 'Treino', ordem: 'Ordem', exercicio: 'Exercício', series: 'Séries',
  repeticoes: 'Repetições', carga: 'Carga', descanso: 'Descanso', observacao: 'Observação', video: 'Vídeo'
};
var CAMPOS_EXERCICIO = ['exercicio', 'series', 'repeticoes', 'carga', 'descanso', 'observacao', 'video'];

var LIMITE_TEXTO = 1000;
var LIMITE_TREINOS = 40;
var LIMITE_EXERCICIOS = 80;
var MAX_FALHAS_LOGIN = 20;      // tentativas erradas...
var JANELA_FALHAS_SEG = 600;    // ...em 10 minutos bloqueiam o login por 10 minutos


/* ===================================================================
 * GET — página do aluno
 * =================================================================== */

function doGet(e) {
  try {
    var codigo = String((e && e.parameter && e.parameter.codigo) || '').trim();
    if (!codigo) return json_({ ok: false, erro: 'Informe o código do aluno.' });

    var alunos = lerAlunos_();
    var aluno = buscarAlunoPorCodigo_(alunos, codigo);
    if (!aluno || !aluno.ativo) {
      return json_({ ok: false, erro: 'Código não encontrado ou aluno inativo.' });
    }
    return json_({
      ok: true,
      aluno: { nome: aluno.nome, objetivo: aluno.objetivo, observacoes: aluno.observacoes },
      treinos: lerTreinosDoAluno_(aluno.nome)
    });
  } catch (err) {
    return json_({ ok: false, erro: 'Erro no servidor: ' + mensagem_(err) });
  }
}


/* ===================================================================
 * POST — página do professor
 * Front envia Content-Type: text/plain;charset=utf-8 com JSON no corpo
 * (evita a requisição preflight de CORS, que o Apps Script não suporta).
 * =================================================================== */

function doPost(e) {
  var dados;
  try {
    dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, erro: 'Requisição inválida (JSON malformado).' });
  }

  try {
    var acao = String(dados.acao || '');
    var acoes = {
      login: function () { return { ok: true }; },
      listarAlunos: acaoListarAlunos_,
      obterAluno: acaoObterAluno_,
      salvarAluno: acaoSalvarAluno_,
      salvarTreinos: acaoSalvarTreinos_,
      copiarTreinos: acaoCopiarTreinos_
    };
    if (!acoes.hasOwnProperty(acao)) return json_({ ok: false, erro: 'Ação desconhecida: ' + acao });

    var auth = validarSenha_(dados.senha);
    if (!auth.ok) return json_(auth);

    return json_(acoes[acao](dados));
  } catch (err) {
    return json_({ ok: false, erro: mensagem_(err) });
  }
}


/* ---------------- Autenticação ---------------- */

function validarSenha_(senha) {
  var correta = PropertiesService.getScriptProperties().getProperty('SENHA_ADMIN');
  if (!correta) {
    return { ok: false, auth: true, erro: 'Senha do professor não configurada no script. Rode a função definirSenha().' };
  }
  var cache = CacheService.getScriptCache();
  var falhas = Number(cache.get('falhas_login') || 0);
  if (falhas >= MAX_FALHAS_LOGIN) {
    return { ok: false, auth: true, erro: 'Muitas tentativas erradas. Aguarde 10 minutos.' };
  }
  if (typeof senha !== 'string' || !comparar_(senha, correta)) {
    cache.put('falhas_login', String(falhas + 1), JANELA_FALHAS_SEG);
    Utilities.sleep(1200); // atrasa tentativas de adivinhação
    return { ok: false, auth: true, erro: 'Senha incorreta.' };
  }
  return { ok: true };
}

// Comparação em tempo constante (não "vaza" quantos caracteres batem).
function comparar_(a, b) {
  var ha = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, a, Utilities.Charset.UTF_8);
  var hb = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b, Utilities.Charset.UTF_8);
  var dif = 0;
  for (var i = 0; i < ha.length; i++) dif |= (ha[i] ^ hb[i]);
  return dif === 0;
}


/* ---------------- Ações ---------------- */

function acaoListarAlunos_() {
  var alunos = lerAlunos_();
  var contagem = {};
  lerLinhasTreinos_().forEach(function (l) {
    var k = norm_(l.aluno);
    contagem[k] = contagem[k] || {};
    contagem[k][l.treino] = true;
  });
  return {
    ok: true,
    alunos: alunos.map(function (a) {
      return {
        nome: a.nome, codigo: a.codigo, objetivo: a.objetivo, observacoes: a.observacoes, ativo: a.ativo,
        qtdTreinos: Object.keys(contagem[norm_(a.nome)] || {}).length
      };
    })
  };
}

function acaoObterAluno_(dados) {
  var aluno = buscarAlunoPorCodigo_(lerAlunos_(), dados.codigo);
  if (!aluno) return { ok: false, erro: 'Aluno não encontrado.' };
  return { ok: true, aluno: publicoAluno_(aluno), treinos: lerTreinosDoAluno_(aluno.nome) };
}

/**
 * dados.aluno = { nome, objetivo, observacoes, ativo }
 * dados.codigo = código do aluno a editar (vazio = cadastrar novo; código é gerado aqui)
 */
function acaoSalvarAluno_(dados) {
  var entrada = dados.aluno || {};
  var nome = limpar_(entrada.nome).replace(/\s+/g, ' ');
  if (!nome) return { ok: false, erro: 'Informe o nome do aluno.' };

  return comLock_(function () {
    var sh = aba_(ABA_ALUNOS);
    var mapa = mapaColunas_(sh, COLS_ALUNOS);
    var alunos = lerAlunos_();
    var codigoEdicao = limpar_(dados.codigo);
    var atual = codigoEdicao ? buscarAlunoPorCodigo_(alunos, codigoEdicao) : null;
    if (codigoEdicao && !atual) return { ok: false, erro: 'Aluno não encontrado.' };

    // Nome precisa ser único: a aba Treinos liga exercícios ao aluno pelo nome.
    var repetido = alunos.some(function (a) {
      return norm_(a.nome) === norm_(nome) && (!atual || a.linha !== atual.linha);
    });
    if (repetido) return { ok: false, erro: 'Já existe um aluno com o nome "' + nome + '". Use um nome diferente (ex.: com sobrenome).' };

    var valores = {
      nome: nome,
      objetivo: limpar_(entrada.objetivo),
      observacoes: limpar_(entrada.observacoes),
      ativo: entrada.ativo === false ? 'NÃO' : 'SIM'
    };

    if (atual) {
      // Grava só as 4 células editáveis (não mexe no código nem em outras colunas)
      Object.keys(valores).forEach(function (k) {
        sh.getRange(atual.linha, mapa[k] + 1).setValue(seguro_(valores[k]));
      });
      if (atual.nome !== nome) renomearAlunoNosTreinos_(atual.nome, nome);
      valores.codigo = atual.codigo;
    } else {
      valores.codigo = gerarCodigo_(nome, alunos);
      var nova = new Array(sh.getLastColumn()).fill('');
      Object.keys(valores).forEach(function (k) { nova[mapa[k]] = seguro_(valores[k]); });
      var r = sh.getLastRow() + 1;
      sh.getRange(r, 1, 1, nova.length).setNumberFormat('@').setValues([nova]);
    }
    SpreadsheetApp.flush();
    valores.ativo = valores.ativo === 'SIM';
    return { ok: true, aluno: valores };
  });
}

/**
 * dados.codigo = código do aluno
 * dados.treinos = [{ nome, exercicios: [{ exercicio, series, repeticoes, carga, descanso, observacao, video }] }]
 * Substitui TODAS as linhas desse aluno na aba Treinos.
 */
function acaoSalvarTreinos_(dados) {
  var treinos = validarTreinos_(dados.treinos);
  return comLock_(function () {
    var aluno = buscarAlunoPorCodigo_(lerAlunos_(), dados.codigo);
    if (!aluno) return { ok: false, erro: 'Aluno não encontrado.' };
    substituirTreinos_(aluno.nome, treinos);
    return { ok: true, treinos: lerTreinosDoAluno_(aluno.nome) };
  });
}

/**
 * dados.codigoOrigem, dados.codigoDestino
 * dados.treinos = ['A - Peito', ...] (opcional; vazio = todos)
 * dados.modo = 'adicionar' (padrão; nomes repetidos ganham " (cópia)") | 'substituir'
 */
function acaoCopiarTreinos_(dados) {
  return comLock_(function () {
    var alunos = lerAlunos_();
    var origem = buscarAlunoPorCodigo_(alunos, dados.codigoOrigem);
    var destino = buscarAlunoPorCodigo_(alunos, dados.codigoDestino);
    if (!origem || !destino) return { ok: false, erro: 'Aluno de origem ou destino não encontrado.' };
    if (origem.linha === destino.linha) return { ok: false, erro: 'Escolha um aluno de destino diferente.' };

    var filtro = Array.isArray(dados.treinos) && dados.treinos.length ? dados.treinos.map(String) : null;
    var copiados = lerTreinosDoAluno_(origem.nome).filter(function (t) {
      return !filtro || filtro.indexOf(t.nome) >= 0;
    });
    if (!copiados.length) return { ok: false, erro: 'Nenhum treino para copiar.' };

    var resultado;
    if (dados.modo === 'substituir') {
      resultado = copiados;
    } else {
      resultado = lerTreinosDoAluno_(destino.nome);
      var usados = resultado.map(function (t) { return norm_(t.nome); });
      copiados.forEach(function (t) {
        var nome = t.nome;
        while (usados.indexOf(norm_(nome)) >= 0) nome += ' (cópia)';
        usados.push(norm_(nome));
        resultado.push({ nome: nome, exercicios: t.exercicios });
      });
    }
    substituirTreinos_(destino.nome, validarTreinos_(resultado));
    return { ok: true, destino: destino.nome, quantidade: copiados.length };
  });
}


/* ---------------- Leitura ---------------- */

function lerAlunos_() {
  var sh = aba_(ABA_ALUNOS);
  var mapa = mapaColunas_(sh, COLS_ALUNOS);
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var vals = sh.getRange(2, 1, n, sh.getLastColumn()).getDisplayValues();
  var lista = [];
  vals.forEach(function (l, i) {
    var nome = String(l[mapa.nome]).trim();
    if (!nome) return;
    var ativo = norm_(l[mapa.ativo]);
    lista.push({
      linha: i + 2,
      nome: nome,
      codigo: String(l[mapa.codigo]).trim(),
      objetivo: String(l[mapa.objetivo]),
      observacoes: String(l[mapa.observacoes]),
      ativo: !(ativo === 'nao' || ativo === 'n' || ativo === 'false' || ativo === 'inativo')
    });
  });
  return lista;
}

function lerLinhasTreinos_() {
  var sh = aba_(ABA_TREINOS);
  var mapa = mapaColunas_(sh, COLS_TREINOS);
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var vals = sh.getRange(2, 1, n, sh.getLastColumn()).getDisplayValues();
  return vals.map(function (l, i) {
    var o = { linha: i + 2 };
    Object.keys(COLS_TREINOS).forEach(function (k) { o[k] = String(l[mapa[k]]).trim(); });
    return o;
  }).filter(function (o) { return o.aluno && o.exercicio; });
}

// Agrupa as linhas do aluno em treinos, na ordem em que aparecem; exercícios por "Ordem".
function lerTreinosDoAluno_(nomeAluno) {
  var alvo = norm_(nomeAluno);
  var treinos = [];
  var porNome = {};
  lerLinhasTreinos_().forEach(function (l) {
    if (norm_(l.aluno) !== alvo) return;
    var nomeTreino = l.treino || 'Treino';
    if (!porNome[nomeTreino]) {
      porNome[nomeTreino] = { nome: nomeTreino, exercicios: [] };
      treinos.push(porNome[nomeTreino]);
    }
    var ex = { _ordem: Number(String(l.ordem).replace(',', '.')), _linha: l.linha };
    CAMPOS_EXERCICIO.forEach(function (c) { ex[c] = l[c]; });
    porNome[nomeTreino].exercicios.push(ex);
  });
  treinos.forEach(function (t) {
    t.exercicios.sort(function (a, b) {
      var oa = isFinite(a._ordem) ? a._ordem : 1e9, ob = isFinite(b._ordem) ? b._ordem : 1e9;
      return oa - ob || a._linha - b._linha;
    });
    t.exercicios.forEach(function (ex) { delete ex._ordem; delete ex._linha; });
  });
  return treinos;
}


/* ---------------- Escrita ---------------- */

function substituirTreinos_(nomeAluno, treinos) {
  var sh = aba_(ABA_TREINOS);
  var mapa = mapaColunas_(sh, COLS_TREINOS);
  var nCols = sh.getLastColumn();
  var ultima = sh.getLastRow();
  var alvo = norm_(nomeAluno);

  // Linhas antigas deste aluno
  var antigas = [];
  if (ultima > 1) {
    sh.getRange(2, mapa.aluno + 1, ultima - 1, 1).getDisplayValues().forEach(function (l, i) {
      if (norm_(l[0]) === alvo) antigas.push(i + 2);
    });
  }

  // 1) Acrescenta as linhas novas no fim (antes de apagar, para nunca esvaziar a aba)
  var novas = [];
  treinos.forEach(function (t) {
    t.exercicios.forEach(function (ex, i) {
      var linha = new Array(nCols).fill('');
      linha[mapa.aluno] = seguro_(nomeAluno);
      linha[mapa.treino] = seguro_(t.nome);
      linha[mapa.ordem] = i + 1;
      CAMPOS_EXERCICIO.forEach(function (c) { linha[mapa[c]] = seguro_(ex[c]); });
      novas.push(linha);
    });
  });
  if (novas.length) {
    var faixa = sh.getRange(ultima + 1, 1, novas.length, nCols);
    faixa.setNumberFormat('@'); // texto puro: "10-12" não vira data
    sh.getRange(ultima + 1, mapa.ordem + 1, novas.length, 1).setNumberFormat('0');
    faixa.setValues(novas);
  }

  // 2) Remove as antigas, de baixo para cima, em blocos contíguos
  if (antigas.length) {
    var dadosRestantes = (ultima - 1) - antigas.length + novas.length;
    if (dadosRestantes === 0) {
      // Apagar todas as linhas de dados dá erro com cabeçalho congelado: só limpa.
      sh.getRange(2, 1, ultima - 1, nCols).clearContent();
    } else {
      var blocos = [];
      antigas.forEach(function (r) {
        var b = blocos[blocos.length - 1];
        if (b && b.fim === r - 1) b.fim = r; else blocos.push({ ini: r, fim: r });
      });
      for (var i = blocos.length - 1; i >= 0; i--) {
        sh.deleteRows(blocos[i].ini, blocos[i].fim - blocos[i].ini + 1);
      }
    }
  }
  SpreadsheetApp.flush();
}

function renomearAlunoNosTreinos_(nomeAntigo, nomeNovo) {
  var sh = aba_(ABA_TREINOS);
  var mapa = mapaColunas_(sh, COLS_TREINOS);
  var n = sh.getLastRow() - 1;
  if (n < 1) return;
  var faixa = sh.getRange(2, mapa.aluno + 1, n, 1);
  var vals = faixa.getValues();
  var alvo = norm_(nomeAntigo), mudou = false;
  vals.forEach(function (l) {
    if (norm_(l[0]) === alvo) { l[0] = seguro_(nomeNovo); mudou = true; }
  });
  if (mudou) faixa.setValues(vals);
}

function validarTreinos_(treinos) {
  if (!Array.isArray(treinos)) throw new Error('Lista de treinos inválida.');
  if (treinos.length > LIMITE_TREINOS) throw new Error('Máximo de ' + LIMITE_TREINOS + ' treinos por aluno.');
  var nomes = {};
  return treinos.map(function (t) {
    var nome = limpar_(t && t.nome);
    if (!nome) throw new Error('Há um treino sem nome.');
    if (nomes[norm_(nome)]) throw new Error('Nome de treino repetido: "' + nome + '".');
    nomes[norm_(nome)] = true;
    var exs = Array.isArray(t.exercicios) ? t.exercicios : [];
    if (exs.length > LIMITE_EXERCICIOS) throw new Error('Máximo de ' + LIMITE_EXERCICIOS + ' exercícios por treino.');
    return {
      nome: nome,
      exercicios: exs.map(function (ex) {
        var o = {};
        CAMPOS_EXERCICIO.forEach(function (c) { o[c] = limpar_(ex && ex[c]); });
        if (!o.exercicio) throw new Error('Há um exercício sem nome no treino "' + nome + '".');
        return o;
      })
    };
  });
}


/* ---------------- Código do aluno ---------------- */

// Primeiro nome (sem acentos, minúsculo) + 3 números, sem repetir.
function gerarCodigo_(nome, alunos) {
  var base = semAcentos_(nome.split(' ')[0]).toLowerCase().replace(/[^a-z]/g, '').slice(0, 12) || 'aluno';
  var usados = {};
  alunos.forEach(function (a) { usados[a.codigo.toLowerCase()] = true; });
  for (var t = 0; t < 500; t++) {
    var cod = base + String(Math.floor(100 + Math.random() * 900));
    if (!usados[cod]) return cod;
  }
  for (var n = 1000; ; n++) if (!usados[base + n]) return base + n;
}


/* ---------------- Utilitários ---------------- */

function aba_(nome) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Rode configurarPlanilha().');
  return sh;
}

// Descobre a posição de cada coluna pelo cabeçalho (ignora acento/maiúscula).
function mapaColunas_(sh, colunas) {
  var cab = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getDisplayValues()[0].map(norm_);
  var mapa = {};
  Object.keys(colunas).forEach(function (k) {
    var i = cab.indexOf(norm_(colunas[k]));
    if (i < 0) throw new Error('Coluna "' + colunas[k] + '" não encontrada na aba "' + sh.getName() + '".');
    mapa[k] = i;
  });
  return mapa;
}

function buscarAlunoPorCodigo_(alunos, codigo) {
  var c = String(codigo || '').trim().toLowerCase();
  if (!c) return null;
  for (var i = 0; i < alunos.length; i++) if (alunos[i].codigo.toLowerCase() === c) return alunos[i];
  return null;
}

function publicoAluno_(a) {
  return { nome: a.nome, codigo: a.codigo, objetivo: a.objetivo, observacoes: a.observacoes, ativo: a.ativo };
}

function comLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'A planilha está ocupada com outra gravação. Tente de novo.' };
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function limpar_(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, LIMITE_TEXTO);
}

// Evita que um texto começando com = + - @ vire fórmula na planilha.
function seguro_(v) {
  var s = String(v === null || v === undefined ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function semAcentos_(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function norm_(s) {
  return semAcentos_(String(s === null || s === undefined ? '' : s)).trim().toLowerCase();
}

function mensagem_(err) {
  return (err && err.message) ? err.message : String(err);
}


/* ===================================================================
 * Funções para rodar no editor / menu da planilha
 * =================================================================== */

/**
 * Cria as abas Alunos e Treinos (com cabeçalho) se não existirem.
 */
function configurarPlanilha() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [[ABA_ALUNOS, CABECALHO_ALUNOS], [ABA_TREINOS, CABECALHO_TREINOS]].forEach(function (par) {
    var sh = ss.getSheetByName(par[0]) || ss.insertSheet(par[0]);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, par[1].length).setValues([par[1]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
}

/**
 * Grava a senha do professor nas Propriedades do Script.
 * 1. Troque o texto abaixo pela senha desejada.
 * 2. Selecione "definirSenha" no editor e clique em Executar.
 * 3. APAGUE a senha daqui (volte para '') e salve.
 * Alternativa: Configurações do projeto (engrenagem) > Propriedades do script >
 *              adicionar propriedade SENHA_ADMIN com o valor da senha.
 */
function definirSenha() {
  var NOVA_SENHA = ''; // <- coloque a senha aqui só na hora de rodar, depois apague
  if (!NOVA_SENHA || NOVA_SENHA.length < 6) {
    throw new Error('Escreva uma senha com pelo menos 6 caracteres em NOVA_SENHA antes de executar.');
  }
  PropertiesService.getScriptProperties().setProperty('SENHA_ADMIN', NOVA_SENHA);
  Logger.log('Senha gravada. Agora apague o valor de NOVA_SENHA no código.');
}

// Menu na planilha: "Treinos > Definir senha do professor" (pede a senha numa caixinha).
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Treinos')
    .addItem('Configurar abas', 'configurarPlanilha')
    .addItem('Definir senha do professor', 'definirSenhaPeloMenu')
    .addToUi();
}

function definirSenhaPeloMenu() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Senha do professor', 'Digite a nova senha (mínimo 6 caracteres):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var s = r.getResponseText();
  if (!s || s.length < 6) { ui.alert('Senha muito curta. Nada foi alterado.'); return; }
  PropertiesService.getScriptProperties().setProperty('SENHA_ADMIN', s);
  ui.alert('Senha gravada com sucesso.');
}
