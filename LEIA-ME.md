# Plataforma de Treinos

App web (funciona no celular e no computador, dá para instalar como aplicativo) para o professor
montar e acompanhar os treinos dos alunos. **Um link só**: cada pessoa entra com usuário e senha e vê
apenas o que é dela.

- **Site:** arquivos estáticos (GitHub Pages ou qualquer hospedagem).
- **Banco, login e tempo real:** [Supabase](https://supabase.com) (plano gratuito é suficiente).

## Perfis de acesso

| Perfil | Quem é | O que vê e faz |
|---|---|---|
| **Administrador** | O dono (o primeiro login criado no Supabase) e quem ele promover | Tudo: todos os alunos e a equipe, cadastra pessoas escolhendo a função, muda a função (professor ↔ administrador), transfere alunos entre professores, configurações da academia e Telegram |
| **Professor** | Cadastrado por um administrador em **Equipe** | Só os alunos dele: cadastra alunos, monta treinos, vê histórico, avaliações e conversa com eles. Tem os próprios exercícios e treinos prontos (e usa os da academia) |
| **Aluno** | Cadastrado pelo professor ou pelo administrador | Só os próprios treinos, histórico, evolução e o chat com o professor dele |

**Cadastrar pessoa** (em **Equipe**): escolha a função — Administrador, Professor ou Aluno.
A tela **Equipe** lista administradores e professores (busca por nome, usuário, e-mail ou telefone;
filtros por função e situação). A tela **Alunos** continua separada, com busca e filtros (professor,
treinando agora, sem treinar há 7+ dias, sem treino montado, inativos).

O **dono** (primeiro administrador) é protegido: outros administradores não conseguem alterar,
rebaixar, trocar a senha nem excluir o dono.

Quando um aluno começa ou termina um treino, o **professor dele e o administrador** são avisados.
Mensagens do aluno vão para o professor dele.

## O que tem

**Professor (administrador)**
- Painel: quem está **treinando agora**, treinos do dia, frequência da semana, gráfico de 14 dias,
  alunos que **não treinam há 5+ dias** (com atalho para mensagem/WhatsApp) e atividade recente.
- **Notificação na hora** em que um aluno **começa** ou **termina** um treino (com duração, nota de
  esforço e comentário) e quando manda mensagem: alerta com som no app, notificação do navegador e,
  opcionalmente, **Telegram** (chega mesmo com o app fechado).
- Alunos: cadastrar (gera usuário e senha e já monta a mensagem para mandar pelo WhatsApp), editar,
  desativar/reativar acesso, redefinir senha, trocar usuário, excluir.
- **Treinos prontos** (Biblioteca › Treinos prontos): monte modelos (ex.: Divisão ABC, Iniciante) e
  aplique em vários alunos de uma vez. Cada aluno recebe uma **cópia**, que pode ser personalizada sem
  mexer no modelo. Também dá para começar um treino novo a partir de um pronto, ou salvar o treino de
  um aluno como pronto. Os do administrador são da academia (todos usam); os do professor são dele.
- Treinos (fichas A, B, C...): criar, editar, duplicar, reordenar, ocultar, excluir, copiar para outro
  aluno ou importar de outro aluno, imprimir. Cada exercício tem séries, repetições, carga, descanso,
  método (drop-set, bi-set...), observação e link de vídeo.
- **Biblioteca de exercícios** com grupo muscular, vídeo e dicas (preenche o treino automaticamente).
- Histórico de cada aluno: treinos feitos, duração, esforço, comentários, **cargas usadas** e mapa de frequência.
- **Avaliações físicas** (peso, % gordura, medidas, IMC) com a diferença em relação à anterior.
- **Chat** com cada aluno dentro do app e mensagem para todos os alunos de uma vez.

**Aluno**
- Vê só os próprios treinos, com vídeos e orientações, e o "próximo treino" sugerido.
- **Iniciar treino** (o professor é avisado), marcar série por série, **cronômetro de descanso**
  automático (com som e vibração), anotar a carga usada, finalizar com nota de esforço e comentário.
- Histórico, calendário do mês, semanas seguidas treinando, evolução das avaliações (gráfico de peso).
- Chat com o professor, notificações (treino novo/atualizado, mensagem), trocar a própria senha.

### Cargas, turmas e biblioteca (novidades)

- **Cargas e recordes:** ao concluir um treino, a carga de cada exercício é guardada sozinha. No próximo treino
  o campo já vem preenchido com a última carga. Recorde = maior carga já usada naquele exercício (a primeira
  vez nunca conta como recorde). O aluno vê tudo em **Evolução** e o professor na aba **Cargas** do aluno.
- **Turmas** (menu "Turmas" do professor/admin): crie, por exemplo, "Bombeiros" e adicione alunos. O professor
  só adiciona os próprios alunos; o admin adiciona qualquer um. Os integrantes veem na aba **Turma** quem treinou
  hoje/ontem, o que fizeram e os recordes. Cada aluno pode desligar "Aparecer nas atividades da turma".
- **Biblioteca de treinos prontos:** em **Modelos**, marque "Mostrar na biblioteca dos alunos" (ou use
  "Publicar p/ alunos"). O aluno acessa pela aba "Biblioteca" no Início, sem mexer no plano dele.
- **Abas personalizadas:** na aba Treinos do aluno, use o botão "Aba" para agrupar treinos (ex.: "Periodização",
  "Mobilidade"). Cada aba aparece como uma aba no Início do aluno, ao lado de "Meu treino" e "Biblioteca".
- **Editar e excluir:** o professor/admin pode criar, editar e excluir alunos, treinos, exercícios da biblioteca,
  treinos prontos, turmas, avaliações e a equipe. Também corrige ou exclui um **treino feito** no histórico do aluno
  (esforço e comentário) e uma **carga** na aba Cargas, com os recordes recalculados. Em **Abas**, cria uma aba
  escolhendo os treinos que entram nela e exclui uma aba (os treinos voltam para "Meu treino").
- **Atualização do banco:** rode de novo o arquivo `supabase/schema.sql` no SQL Editor do Supabase (é seguro repetir).

## Arquivos

| Arquivo | Para quê |
|---|---|
| `js/config.js` | **O único arquivo que você edita**: URL e chave do Supabase (o resto se configura pelo app) |
| `supabase/schema.sql` | Cria tabelas, segurança e notificações no Supabase (rodar uma vez) |
| `index.html` | A página única (login + app) |
| `js/api.js` | Comunicação com o Supabase (e o modo demonstração) |
| `js/app.js` | Login, menu, rotas, notificações, chat |
| `js/admin.js` / `js/aluno.js` | Telas do professor / do aluno |
| `css/estilo.css` | Visual |
| `manifest.webmanifest`, `sw.js`, `img/` | Instalar como aplicativo no celular |

---

## Testar agora, sem configurar nada (modo demonstração)

Com `SUPABASE_URL` vazio em `js/config.js`, o app roda com dados de exemplo salvos só no navegador.

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Professor: **admin / demo**. Aluno: **joao / demo** (também `maria`, `carlos`).
Abra o professor numa aba e o aluno em outra: quando o aluno tocar em **Iniciar treino**, o aviso aparece
na aba do professor.

---

## Configuração (uma vez só)

### 1. Criar o projeto no Supabase
1. Crie uma conta em supabase.com > **New project** (região *South America (São Paulo)*). Guarde a senha do banco.
2. **SQL Editor > New query**: cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
   (Pode rodar de novo no futuro sem perder dados.)

### 2. Ajustar o login
Em **Authentication > Sign In / Providers** (ou *Authentication > Settings*, dependendo da versão do painel):
- **Allow new users to sign up**: **DESLIGADO** (só você cria alunos, pelo app).
- **Confirm email**: **DESLIGADO**.

### 3. Criar o seu login de administrador
**Authentication > Users > Add user > Create new user**: seu e-mail e uma senha forte, marque
**Auto Confirm User**. O **primeiro** usuário criado vira administrador automaticamente.

> Se você já tinha criado usuários antes de rodar o `schema.sql`, garanta que o seu é admin rodando no SQL Editor:
> `update public.perfis set papel = 'admin' where email = 'seu@email.com';`

### 4. Ligar o site ao Supabase
Em **Project Settings > API** (ou **Connect**), copie:
- **Project URL** → `SUPABASE_URL`
- **anon / public key** (ou *publishable key*) → `SUPABASE_ANON_KEY`

e cole em `js/config.js`. Só isso: nome da academia, nome do professor e WhatsApp você ajusta
depois **pelo próprio app**, em **menu > Configurações**.

> Use **somente** a chave *anon/publishable*. A chave *service_role/secret* **nunca** pode ir para o site.
> A anon é pública por natureza: quem protege os dados são as regras de segurança do `schema.sql`.

### 5. Publicar
Faça commit/push e ative o **GitHub Pages** (Settings > Pages > Branch `main`, pasta `/root`).
O link fica `https://SEU-USUARIO.github.io/plataforma-treinos-franca/`.
Esse é o link para você **e** para os alunos.

### 6. Usar
1. Entre com seu e-mail e senha (você cai no painel de administrador).
2. **Alunos > Novo aluno**: o app sugere o usuário e gera uma senha; depois mostra a mensagem
   pronta para enviar no WhatsApp com link, usuário e senha.
3. Abra o aluno > **Novo treino**, monte e salve. Ele já vê no celular dele.
4. Toque no seu ícone (canto superior) > **Ativar notificações** para receber os alertas neste aparelho.
5. Em **menu > Configurações**, defina o nome da academia, o seu nome no chat e o seu WhatsApp.
   Em **menu > Meu perfil**, ajuste seu nome, telefone e senha.

O aluno também tem **Meu perfil**: pode editar nome, telefone, data de nascimento e trocar a senha.
Objetivo, observações, usuário de login e ativação continuam só com o professor.

O aluno entra só com o **usuário** (ex.: `joao.silva`), sem e-mail. Internamente o Supabase usa
`joao.silva@<DOMINIO_LOGIN>`; não mude `DOMINIO_LOGIN` depois de criar alunos.

---

## Notificações: como chegam até você

| Situação | Como você fica sabendo |
|---|---|
| App aberto (qualquer aba) | Alerta na tela com som + contador no sino |
| App aberto em segundo plano / minimizado | Notificação do sistema (depois de **Ativar notificações**) |
| App fechado | **Telegram** (opcional, abaixo) |
| Sempre | Fica registrado em **Avisos** e no painel |

### Avisos no Telegram (opcional, recomendado)
1. No Telegram, fale com **@BotFather** > `/newbot` > escolha um nome. Ele responde com o **token**.
2. Mande qualquer mensagem para o seu bot novo.
3. Abra no navegador `https://api.telegram.org/bot<TOKEN>/getUpdates` e copie o número em `"chat":{"id": ...}`.
4. No Supabase: **Database > Extensions** > ative **pg_net**.
5. No app: menu > **Configurações > Avisos no Telegram**: cole o token e o chat id e salve.

A partir daí, cada treino iniciado/concluído chega no seu Telegram na hora.

---

## Segurança
- Toda a proteção está no banco (Row Level Security): mesmo que alguém mexa no código do site,
  um aluno só consegue ler os próprios treinos, histórico, avaliações e conversa, e só consegue
  criar/atualizar os próprios registros de treino e mensagens.
- Criar, excluir, trocar usuário e redefinir senha de alunos são funções do banco que só o
  administrador consegue executar.
- Aluno desativado não vê mais os treinos nem consegue registrar treino ou mandar mensagem.
- Senhas são guardadas criptografadas pelo Supabase; nem o professor consegue vê-las (só redefinir).

## Dúvidas comuns
- **"Usuário ou senha incorretos" no meu login de admin:** confira se marcou *Auto Confirm User*.
- **"Seu login existe, mas não tem perfil":** rode o `schema.sql` de novo.
- **Notificação não aparece no iPhone:** é preciso abrir o site no Safari, **Compartilhar > Adicionar à
  Tela de Início** e ativar as notificações pelo app instalado (iOS 16.4+). O Telegram funciona sempre.
- **Mudei o site e o celular mostra a versão antiga:** feche e abra o app de novo.
