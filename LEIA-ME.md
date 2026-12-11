# Plataforma de Treinos

Site estático (GitHub Pages) + planilha Google como banco de dados, via Google Apps Script.

| Arquivo | Para quê |
|---|---|
| `index.html` + `js/aluno.js` | Página do aluno: digita o código (ou abre `…/?codigo=XXX`) e vê o treino |
| `admin.html` + `js/admin.js` | Página do professor: alunos e montagem de treinos (acesso por senha) |
| `css/estilo.css` | Estilo compartilhado (tema escuro, feito para celular) |
| `js/config.js` | `API_URL` e `NOME_ACADEMIA` — **o único arquivo que você edita** |
| `Codigo.gs` | Cópia do script que fica na planilha (no GitHub é só backup) |

A página do professor fica em `https://SEU-USUARIO.github.io/plataforma-treinos-franca/admin.html`.
Ela não é linkada em lugar nenhum da página do aluno.

## 1. Atualizar o script na planilha

1. Abra a planilha > **Extensões > Apps Script**.
2. Apague todo o conteúdo do `Código.gs` de lá e cole o conteúdo de `Codigo.gs` deste repositório. Salve (ícone de disquete).
3. Se as abas ainda não existem: selecione a função `configurarPlanilha` no topo e clique em **Executar**.

Os nomes das colunas precisam ser os do cabeçalho (`Nome, Código, Objetivo, Observações, Ativo` e
`Aluno, Treino, Ordem, Exercício, Séries, Repetições, Carga, Descanso, Observação, Vídeo`);
a ordem das colunas pode mudar, o script procura pelo nome.

## 2. Criar uma NOVA VERSÃO da implantação (obrigatório a cada mudança no script)

Sem isso, o site continua usando o código antigo.

1. No Apps Script: **Implantar > Gerenciar implantações**.
2. Clique no **lápis (editar)** da implantação existente.
3. Em **Versão**, escolha **Nova versão** > **Implantar**.
4. Confira: *Executar como* = **Eu**; *Quem pode acessar* = **Qualquer pessoa**.

Editando a implantação existente, a URL (`…/exec`) continua a mesma.
Se for a primeira vez: **Implantar > Nova implantação > App da Web**, com as mesmas opções,
e copie a URL `…/exec` para `API_URL` em `js/config.js`.

## 3. Definir a senha do professor

A senha fica só nas Propriedades do Script (chave `SENHA_ADMIN`), nunca no site. Escolha **uma** forma:

- **Pelo menu da planilha:** recarregue a planilha, vá em **Treinos > Definir senha do professor** e digite a senha.
- **Pelo editor:** em `definirSenha()`, escreva a senha em `NOVA_SENHA`, clique em **Executar**, depois **apague** a senha do código e salve.
- **Manualmente:** Apps Script > **Configurações do projeto** (engrenagem) > **Propriedades do script** > Adicionar: `SENHA_ADMIN` = sua senha.

Trocar a senha não exige nova versão. Após 20 senhas erradas em 10 minutos, o login fica bloqueado por 10 minutos.

## 4. Testar

**Sem planilha (modo demonstração):** deixe `API_URL: ''` em `js/config.js` e abra o site.
- Aluno: código `demo`.
- Professor (`admin.html`): senha `demo`. As alterações ficam salvas só no seu navegador
  e aparecem também na página do aluno, para você testar o fluxo inteiro.

Para abrir no computador sem publicar: na pasta do projeto rode `python3 -m http.server` e acesse
`http://localhost:8000` (abrir o arquivo direto com dois cliques pode bloquear alguns recursos).

**Com a planilha:** coloque a URL em `API_URL`, faça o push e, no site publicado:
1. Entre em `admin.html` com a senha, crie um aluno de teste e um treino, toque em **Salvar**.
2. Confira as linhas na aba **Treinos** da planilha.
3. Use **Copiar link + código** e abra o link no celular: o treino deve aparecer.
4. Desative o aluno de teste: o link deve passar a dizer "aluno inativo".

## Dicas de uso

- Nada vai para a planilha até tocar em **Salvar** (a barra inferior avisa "Alterações não salvas").
- Treino sem exercícios não é gravado.
- O nome do aluno precisa ser único (a aba Treinos liga os exercícios pelo nome). Ao renomear um aluno, a aba Treinos é atualizada junto.
- **Copiar p/ aluno** grava direto no outro aluno; **Importar** traz treinos de outro aluno para a tela atual (depois é só Salvar).
- Se o Google pedir autorização ao executar uma função pela primeira vez, aceite (é o seu próprio script).
