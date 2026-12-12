-- =====================================================================
-- Plataforma de Treinos — esquema do banco (Supabase / PostgreSQL)
--
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo
-- inteiro > Run. Pode rodar de novo sem perder dados (é idempotente).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

-- Um perfil por usuário de login (auth.users). papel = 'admin' ou 'aluno'.
create table if not exists public.perfis (
  id            uuid primary key references auth.users (id) on delete cascade,
  nome          text not null default '',
  usuario       text unique,
  email         text,
  papel         text not null default 'aluno' check (papel in ('admin', 'aluno')),
  telefone      text not null default '',
  nascimento    date,
  objetivo      text not null default '',
  observacoes   text not null default '',
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now()
);

-- Biblioteca de exercícios do professor (para montar treinos mais rápido).
create table if not exists public.biblioteca (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  grupo      text not null default '',
  video_url  text not null default '',
  instrucoes text not null default '',
  criado_em  timestamptz not null default now()
);

-- Ficha de treino (ex.: "A - Peito e Tríceps") de um aluno.
create table if not exists public.treinos (
  id            uuid primary key default gen_random_uuid(),
  aluno_id      uuid not null references public.perfis (id) on delete cascade,
  nome          text not null,
  descricao     text not null default '',
  ordem         int  not null default 0,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists treinos_aluno_idx on public.treinos (aluno_id, ordem);

create table if not exists public.treino_exercicios (
  id          uuid primary key default gen_random_uuid(),
  treino_id   uuid not null references public.treinos (id) on delete cascade,
  ordem       int  not null default 0,
  exercicio   text not null,
  series      text not null default '',
  repeticoes  text not null default '',
  carga       text not null default '',
  descanso    text not null default '',
  metodo      text not null default '',
  observacao  text not null default '',
  video_url   text not null default ''
);
create index if not exists treino_exercicios_treino_idx on public.treino_exercicios (treino_id, ordem);

-- Cada vez que o aluno toca em "Iniciar treino" nasce uma sessão.
create table if not exists public.sessoes (
  id           uuid primary key default gen_random_uuid(),
  aluno_id     uuid not null references public.perfis (id) on delete cascade,
  treino_id    uuid references public.treinos (id) on delete set null,
  treino_nome  text not null default '',
  status       text not null default 'em_andamento' check (status in ('em_andamento', 'concluido', 'cancelado')),
  iniciado_em  timestamptz not null default now(),
  concluido_em timestamptz,
  progresso    jsonb not null default '{}'::jsonb,
  esforco      int check (esforco between 1 and 10),
  comentario   text not null default ''
);
create index if not exists sessoes_aluno_idx on public.sessoes (aluno_id, iniciado_em desc);
create index if not exists sessoes_data_idx on public.sessoes (iniciado_em desc);

-- Chat: cada aluno tem uma conversa com o(s) administrador(es).
create table if not exists public.mensagens (
  id            uuid primary key default gen_random_uuid(),
  aluno_id      uuid not null references public.perfis (id) on delete cascade,
  remetente_id  uuid not null references public.perfis (id) on delete cascade,
  texto         text not null check (length(texto) between 1 and 4000),
  criado_em     timestamptz not null default now(),
  lida_em       timestamptz
);
create index if not exists mensagens_aluno_idx on public.mensagens (aluno_id, criado_em);

-- Avaliação física.
create table if not exists public.avaliacoes (
  id          uuid primary key default gen_random_uuid(),
  aluno_id    uuid not null references public.perfis (id) on delete cascade,
  data        date not null default current_date,
  peso        numeric(5,1),
  altura      numeric(4,2),
  gordura     numeric(4,1),
  cintura     numeric(5,1),
  quadril     numeric(5,1),
  peito       numeric(5,1),
  braco       numeric(5,1),
  coxa        numeric(5,1),
  observacoes text not null default '',
  criado_em   timestamptz not null default now()
);
create index if not exists avaliacoes_aluno_idx on public.avaliacoes (aluno_id, data desc);

-- Notificações (treino iniciado/concluído, mensagem nova...).
create table if not exists public.notificacoes (
  id              uuid primary key default gen_random_uuid(),
  destinatario_id uuid not null references public.perfis (id) on delete cascade,
  tipo            text not null,
  titulo          text not null,
  corpo           text not null default '',
  aluno_id        uuid references public.perfis (id) on delete cascade,
  lida            boolean not null default false,
  criado_em       timestamptz not null default now()
);
create index if not exists notificacoes_dest_idx on public.notificacoes (destinatario_id, criado_em desc);

-- Configuração opcional: aviso no Telegram (só o admin vê).
create table if not exists public.configuracoes (
  chave text primary key,
  valor text not null default ''
);

-- Configuração pública (nome da academia, do professor, WhatsApp): aparece até na tela de login.
create table if not exists public.config_publica (
  chave text primary key,
  valor text not null default ''
);


-- ---------------------------------------------------------------------
-- Professores (atualização: papéis admin / professor / aluno)
-- ---------------------------------------------------------------------
alter table public.perfis add column if not exists professor_id uuid references public.perfis (id) on delete set null;
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('admin', 'professor', 'aluno'));
create index if not exists perfis_professor_idx on public.perfis (professor_id);
-- exercício da biblioteca tem dono (professor). Sem dono = da academia (todos veem).
alter table public.biblioteca add column if not exists dono_id uuid references public.perfis (id) on delete set null default auth.uid();

-- Treinos prontos (modelos): o professor monta uma vez e aplica em quantos alunos quiser.
-- Igual à biblioteca: cada professor tem os seus; os do administrador (ou sem dono) são da academia.
create table if not exists public.modelos_treino (
  id            uuid primary key default gen_random_uuid(),
  dono_id       uuid references public.perfis (id) on delete set null default auth.uid(),
  nome          text not null,
  categoria     text not null default '',
  descricao     text not null default '',
  exercicios    jsonb not null default '[]'::jsonb,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

create or replace function public.eu_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

-- admin ou professor ativo
create or replace function public.eh_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'professor') and ativo);
$$;

-- Quem está logado pode gerenciar este aluno? (admin: todos; professor ativo: só os alunos dele)
create or replace function public.gerencia_aluno(p_aluno uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin() or exists (
    select 1 from public.perfis a join public.perfis eu on eu.id = auth.uid()
    where a.id = p_aluno and a.papel = 'aluno' and a.professor_id = auth.uid()
      and eu.papel = 'professor' and eu.ativo
  );
$$;

create or replace function public.meu_professor() returns uuid
language sql stable security definer set search_path = public as $$
  select professor_id from public.perfis where id = auth.uid();
$$;

-- O dono é o primeiro administrador: ninguém mais pode rebaixar, desativar, excluir ou trocar a senha dele.
create or replace function public.eh_dono(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p = (select id from public.perfis where papel = 'admin' order by criado_em, id limit 1);
$$;

create or replace function public.eh_perfil_admin(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = p and papel = 'admin');
$$;

-- Ao criar um usuário de login, cria o perfil. O PRIMEIRO usuário vira admin.
create or replace function public.ao_criar_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_papel text := 'aluno';
begin
  if not exists (select 1 from public.perfis where papel = 'admin') then
    v_papel := 'admin';
  end if;
  insert into public.perfis (id, nome, usuario, email, papel)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'usuario', ''), split_part(new.email, '@', 1) || '-' || substr(new.id::text, 1, 4)),
    new.email,
    v_papel
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_ao_criar_usuario on auth.users;
create trigger trg_ao_criar_usuario after insert on auth.users
  for each row execute function public.ao_criar_usuario();

-- Perfis que já existiam antes do gatilho (ex.: admin criado antes de rodar este script)
insert into public.perfis (id, nome, usuario, email, papel)
select u.id, split_part(u.email, '@', 1), split_part(u.email, '@', 1) || '-' || substr(u.id::text, 1, 4), u.email,
       case when not exists (select 1 from public.perfis where papel = 'admin')
                 and u.id = (select id from auth.users order by created_at limit 1)
            then 'admin' else 'aluno' end
from auth.users u
where not exists (select 1 from public.perfis p where p.id = u.id);

-- Alunos que já existiam ficam com o (primeiro) administrador como professor.
update public.perfis set professor_id = (select id from public.perfis where papel = 'admin' order by criado_em limit 1)
where papel = 'aluno' and professor_id is null;


-- ---------------------------------------------------------------------
-- Funções do administrador (gerenciar logins dos alunos)
-- O login do aluno é um "usuário" simples; por baixo vira um e-mail
-- interno  usuario@<dominio>  (o domínio vem de js/config.js).
-- ---------------------------------------------------------------------

-- Cria o login (auth.users + identidade). Uso interno das funções abaixo.
create or replace function public._criar_login(p_usuario text, p_senha text, p_email text, p_nome text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid := gen_random_uuid();
  v_usuario text := lower(trim(p_usuario));
  v_email text := lower(trim(p_email));
begin
  if v_usuario !~ '^[a-z0-9._-]{3,40}$' then
    raise exception 'Usuário inválido: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.';
  end if;
  if length(coalesce(p_senha, '')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome.'; end if;
  if exists (select 1 from public.perfis where lower(usuario) = v_usuario) then
    raise exception 'Já existe alguém com o usuário "%".', v_usuario;
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Já existe um login com o e-mail "%".', v_email;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nome', trim(p_nome), 'usuario', v_usuario),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());
  update public.perfis set nome = trim(p_nome), usuario = v_usuario, email = v_email where id = v_id;
  return v_id;
end;
$$;

drop function if exists public.admin_criar_aluno(text, text, text, text, text, text, text, date);
-- Admin ou professor cria aluno. Professor: o aluno é sempre dele. Admin: escolhe o professor (padrão: ele mesmo).
create or replace function public.admin_criar_aluno(
  p_usuario text, p_senha text, p_email text, p_nome text,
  p_telefone text default '', p_objetivo text default '', p_observacoes text default '',
  p_nascimento date default null, p_professor uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_prof uuid := auth.uid();
begin
  if not public.eh_equipe() then raise exception 'Apenas professores e administradores podem criar alunos.'; end if;
  if public.eh_admin() and p_professor is not null then
    if not exists (select 1 from public.perfis where id = p_professor and papel in ('admin', 'professor')) then
      raise exception 'Professor inválido.';
    end if;
    v_prof := p_professor;
  end if;
  v_id := public._criar_login(p_usuario, p_senha, p_email, p_nome);
  update public.perfis set
    papel = 'aluno', professor_id = v_prof,
    telefone = coalesce(p_telefone, ''), objetivo = coalesce(p_objetivo, ''),
    observacoes = coalesce(p_observacoes, ''), nascimento = p_nascimento
  where id = v_id;
  return v_id;
end;
$$;

drop function if exists public.admin_criar_professor(text, text, text, text, text);
-- Só o administrador cadastra membros da equipe: p_papel = 'professor' ou 'admin'.
create or replace function public.admin_criar_membro(
  p_usuario text, p_senha text, p_email text, p_nome text, p_telefone text default '', p_papel text default 'professor'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.eh_admin() then raise exception 'Apenas o administrador pode cadastrar a equipe.'; end if;
  if p_papel not in ('admin', 'professor') then raise exception 'Função inválida.'; end if;
  v_id := public._criar_login(p_usuario, p_senha, p_email, p_nome);
  update public.perfis set papel = p_papel, professor_id = null, telefone = coalesce(p_telefone, '') where id = v_id;
  return v_id;
end;
$$;

-- Muda a função de alguém da equipe (administrador <-> professor).
create or replace function public.admin_alterar_papel(p_id uuid, p_papel text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas o administrador.'; end if;
  if p_papel not in ('admin', 'professor') then raise exception 'Função inválida.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode mudar a sua própria função.'; end if;
  if public.eh_dono(p_id) then raise exception 'A função do dono não pode ser alterada.'; end if;
  if not exists (select 1 from public.perfis where id = p_id and papel in ('admin', 'professor')) then
    raise exception 'Só dá para mudar a função de administradores e professores.';
  end if;
  update public.perfis set papel = p_papel where id = p_id;
end;
$$;

create or replace function public.admin_redefinir_senha(p_aluno uuid, p_senha text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not (public.gerencia_aluno(p_aluno) or p_aluno = auth.uid()) then raise exception 'Sem permissão para alterar esta senha.'; end if;
  if length(coalesce(p_senha, '')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres.'; end if;
  if public.eh_dono(p_aluno) and p_aluno <> auth.uid() then
    raise exception 'Só o próprio dono pode trocar a senha dele.';
  end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = p_aluno;
end;
$$;

create or replace function public.admin_excluir_aluno(p_aluno uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.perfis where id = p_aluno and papel = 'aluno') then
    raise exception 'Aluno não encontrado.';
  end if;
  if not public.gerencia_aluno(p_aluno) then raise exception 'Sem permissão para excluir este aluno.'; end if;
  delete from auth.users where id = p_aluno;  -- apaga perfil, treinos, sessões... em cascata
end;
$$;

drop function if exists public.admin_excluir_professor(uuid, uuid);
-- Exclui alguém da equipe e passa os alunos e exercícios dele para outra pessoa da equipe.
create or replace function public.admin_excluir_membro(p_id uuid, p_destino uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_dest uuid := coalesce(p_destino, auth.uid());
begin
  if not public.eh_admin() then raise exception 'Apenas o administrador.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode excluir a si mesmo.'; end if;
  if public.eh_dono(p_id) then raise exception 'O dono não pode ser excluído.'; end if;
  if not exists (select 1 from public.perfis where id = p_id and papel in ('admin', 'professor')) then
    raise exception 'Pessoa da equipe não encontrada.';
  end if;
  if v_dest = p_id or not exists (select 1 from public.perfis where id = v_dest and papel in ('admin', 'professor')) then
    raise exception 'Escolha outra pessoa da equipe para receber os alunos.';
  end if;
  update public.perfis set professor_id = v_dest where professor_id = p_id;
  update public.biblioteca set dono_id = v_dest where dono_id = p_id;
  update public.modelos_treino set dono_id = v_dest where dono_id = p_id;
  delete from auth.users where id = p_id;
end;
$$;

-- Edita dados de um aluno (admin ou o professor dele) ou de alguém da equipe (só admin; o dono só ele mesmo).
-- p = { nome, telefone, nascimento, objetivo, observacoes, ativo, professor_id }  (só os que vierem)
create or replace function public.editar_perfil(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_alvo public.perfis;
begin
  select * into v_alvo from public.perfis where id = p_id;
  if not found then raise exception 'Cadastro não encontrado.'; end if;
  if public.eh_dono(p_id) and p_id <> auth.uid() then raise exception 'Os dados do dono só podem ser alterados por ele.'; end if;
  if not (public.gerencia_aluno(p_id) or p_id = auth.uid()) then raise exception 'Sem permissão.'; end if;
  if p ? 'nome' and coalesce(trim(p ->> 'nome'), '') = '' then raise exception 'Informe o nome.'; end if;

  update public.perfis set
    nome        = case when p ? 'nome' then left(trim(p ->> 'nome'), 120) else nome end,
    telefone    = case when p ? 'telefone' then left(coalesce(p ->> 'telefone', ''), 30) else telefone end,
    nascimento  = case when p ? 'nascimento' then nullif(p ->> 'nascimento', '')::date else nascimento end,
    objetivo    = case when p ? 'objetivo' then left(coalesce(p ->> 'objetivo', ''), 200) else objetivo end,
    observacoes = case when p ? 'observacoes' then left(coalesce(p ->> 'observacoes', ''), 2000) else observacoes end,
    ativo       = case when p ? 'ativo' and p_id <> auth.uid() then (p ->> 'ativo')::boolean else ativo end
  where id = p_id;

  if p ? 'professor_id' and v_alvo.papel = 'aluno' and public.eh_admin() then
    if not exists (select 1 from public.perfis where id = (p ->> 'professor_id')::uuid and papel in ('admin', 'professor')) then
      raise exception 'Professor inválido.';
    end if;
    update public.perfis set professor_id = (p ->> 'professor_id')::uuid where id = p_id;
  end if;
end;
$$;

-- Troca o usuário de login (e o e-mail interno) de um aluno ou professor.
create or replace function public.admin_alterar_usuario(p_aluno uuid, p_usuario text, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_usuario text := lower(trim(p_usuario));
  v_email text := lower(trim(p_email));
begin
  if not public.gerencia_aluno(p_aluno) then raise exception 'Sem permissão.'; end if;
  if v_usuario !~ '^[a-z0-9._-]{3,40}$' then raise exception 'Usuário inválido.'; end if;
  if exists (select 1 from public.perfis where lower(usuario) = v_usuario and id <> p_aluno) then
    raise exception 'Já existe alguém com o usuário "%".', v_usuario;
  end if;
  if public.eh_dono(p_aluno) then
    raise exception 'O login do dono é alterado no painel do Supabase.';
  end if;
  update auth.users set email = v_email, updated_at = now() where id = p_aluno;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_email)
    where user_id = p_aluno and provider = 'email';
  update public.perfis set usuario = v_usuario, email = v_email where id = p_aluno;
end;
$$;

-- Cada usuário (aluno ou admin) edita os próprios dados básicos.
-- Objetivo, observações e acesso continuam sendo só do professor.
create or replace function public.atualizar_meu_perfil(p_nome text, p_telefone text, p_nascimento date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.eu_ativo() then raise exception 'Sem permissão.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome.'; end if;
  update public.perfis set
    nome = left(trim(p_nome), 120), telefone = left(coalesce(trim(p_telefone), ''), 30), nascimento = p_nascimento
  where id = auth.uid();
end;
$$;

-- Salva uma ficha inteira (dados + exercícios) numa transação só.
-- p = { id?, aluno_id, nome, descricao, ordem, ativo, exercicios: [ {...}, ... ] }
create or replace function public.salvar_treino(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_aluno uuid;
  e jsonb;
  i int := 0;
begin
  v_aluno := coalesce((select aluno_id from public.treinos where id = v_id), nullif(p ->> 'aluno_id', '')::uuid);
  if v_aluno is null or not public.gerencia_aluno(v_aluno) then
    raise exception 'Sem permissão para editar os treinos deste aluno.';
  end if;
  if coalesce(trim(p ->> 'nome'), '') = '' then raise exception 'Informe o nome do treino.'; end if;

  if v_id is null then
    insert into public.treinos (aluno_id, nome, descricao, ordem, ativo)
    values ((p ->> 'aluno_id')::uuid, trim(p ->> 'nome'), coalesce(p ->> 'descricao', ''),
            coalesce((p ->> 'ordem')::int, 0), coalesce((p ->> 'ativo')::boolean, true))
    returning id into v_id;
  else
    update public.treinos set
      nome = trim(p ->> 'nome'), descricao = coalesce(p ->> 'descricao', ''),
      ordem = coalesce((p ->> 'ordem')::int, ordem), ativo = coalesce((p ->> 'ativo')::boolean, ativo),
      atualizado_em = now()
    where id = v_id;
    if not found then raise exception 'Treino não encontrado.'; end if;
    delete from public.treino_exercicios where treino_id = v_id;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p -> 'exercicios', '[]'::jsonb)) loop
    if coalesce(trim(e ->> 'exercicio'), '') = '' then continue; end if;
    i := i + 1;
    insert into public.treino_exercicios
      (treino_id, ordem, exercicio, series, repeticoes, carga, descanso, metodo, observacao, video_url)
    values (v_id, i, trim(e ->> 'exercicio'), coalesce(e ->> 'series', ''), coalesce(e ->> 'repeticoes', ''),
            coalesce(e ->> 'carga', ''), coalesce(e ->> 'descanso', ''), coalesce(e ->> 'metodo', ''),
            coalesce(e ->> 'observacao', ''), coalesce(e ->> 'video_url', ''));
  end loop;
  return v_id;
end;
$$;


-- ---------------------------------------------------------------------
-- Notificações automáticas
-- ---------------------------------------------------------------------

-- Envia aviso para o Telegram, se configurado (opcional; precisa da extensão pg_net).
create or replace function public.avisar_telegram(p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_token text;
  v_chat text;
begin
  select valor into v_token from public.configuracoes where chave = 'telegram_token';
  select valor into v_chat from public.configuracoes where chave = 'telegram_chat_id';
  if coalesce(v_token, '') = '' or coalesce(v_chat, '') = '' then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using 'https://api.telegram.org/bot' || v_token || '/sendMessage',
          jsonb_build_object('chat_id', v_chat, 'text', p_texto),
          '{"Content-Type":"application/json"}'::jsonb;
exception when others then
  -- pg_net não habilitado ou erro de rede: nunca impede o treino de começar
  raise warning 'Telegram: %', sqlerrm;
end;
$$;

drop function if exists public.notificar_admins(text, text, text, uuid);
-- Avisa o professor do aluno e o(s) administrador(es). O Telegram é o do administrador (vê tudo).
create or replace function public.notificar_equipe(p_tipo text, p_titulo text, p_corpo text, p_aluno uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notificacoes (destinatario_id, tipo, titulo, corpo, aluno_id)
  select distinct e.id, p_tipo, p_titulo, p_corpo, p_aluno from public.perfis e
  where e.ativo and (e.papel = 'admin' or e.id = (select professor_id from public.perfis where id = p_aluno));
  perform public.avisar_telegram(p_titulo || case when p_corpo <> '' then E'\n' || p_corpo else '' end);
end;
$$;

create or replace function public.ao_mudar_sessao() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_nome text;
  v_min int;
begin
  select nome into v_nome from public.perfis where id = new.aluno_id;
  if tg_op = 'INSERT' then
    perform public.notificar_equipe('treino_iniciado', v_nome || ' começou um treino',
      new.treino_nome || ' · ' || to_char(new.iniciado_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), new.aluno_id);
  elsif new.status = 'concluido' and old.status <> 'concluido' then
    v_min := greatest(1, round(extract(epoch from (coalesce(new.concluido_em, now()) - new.iniciado_em)) / 60));
    perform public.notificar_equipe('treino_concluido', v_nome || ' concluiu o treino',
      new.treino_nome || ' · ' || v_min || ' min' ||
      case when new.esforco is not null then ' · esforço ' || new.esforco || '/10' else '' end ||
      case when new.comentario <> '' then ' · "' || left(new.comentario, 140) || '"' else '' end, new.aluno_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sessao on public.sessoes;
create trigger trg_sessao after insert or update of status on public.sessoes
  for each row execute function public.ao_mudar_sessao();

create or replace function public.ao_nova_mensagem() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_nome text;
  v_prof uuid;
begin
  if new.remetente_id = new.aluno_id then
    -- mensagem do aluno: vai para o professor dele (ou para os admins, se ele não tiver professor ativo)
    select a.nome, p.id into v_nome, v_prof from public.perfis a
      left join public.perfis p on p.id = a.professor_id and p.ativo
    where a.id = new.aluno_id;
    insert into public.notificacoes (destinatario_id, tipo, titulo, corpo, aluno_id)
    select id, 'mensagem', 'Mensagem de ' || v_nome, left(new.texto, 200), new.aluno_id
    from public.perfis where (v_prof is not null and id = v_prof) or (v_prof is null and papel = 'admin' and ativo);
  else
    select nome into v_nome from public.perfis where id = new.remetente_id;
    insert into public.notificacoes (destinatario_id, tipo, titulo, corpo, aluno_id)
    values (new.aluno_id, 'mensagem', 'Nova mensagem de ' || coalesce(v_nome, 'seu professor'), left(new.texto, 200), new.aluno_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_mensagem on public.mensagens;
create trigger trg_mensagem after insert on public.mensagens
  for each row execute function public.ao_nova_mensagem();

create or replace function public.ao_mudar_treino() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- só avisa quando o conteúdo muda (não ao reordenar) e se o treino está visível
  if not new.ativo or (tg_op = 'UPDATE' and new.atualizado_em = old.atualizado_em) then return new; end if;
  insert into public.notificacoes (destinatario_id, tipo, titulo, corpo, aluno_id)
  values (new.aluno_id, 'treino_atualizado',
          case when tg_op = 'INSERT' then 'Novo treino disponível' else 'Seu treino foi atualizado' end,
          new.nome, new.aluno_id);
  return new;
end;
$$;

drop trigger if exists trg_treino on public.treinos;
create trigger trg_treino after insert or update on public.treinos
  for each row execute function public.ao_mudar_treino();

-- Marca como lidas as mensagens recebidas numa conversa.
create or replace function public.marcar_mensagens_lidas(p_aluno uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.gerencia_aluno(p_aluno) or (auth.uid() = p_aluno and public.eu_ativo())) then return; end if;
  update public.mensagens set lida_em = now()
  where aluno_id = p_aluno and lida_em is null and remetente_id <> auth.uid();
end;
$$;


-- ---------------------------------------------------------------------
-- Segurança (Row Level Security): aluno só enxerga o que é dele; professor, só os alunos dele
-- ---------------------------------------------------------------------

alter table public.perfis            enable row level security;
alter table public.biblioteca        enable row level security;
alter table public.modelos_treino    enable row level security;
alter table public.treinos           enable row level security;
alter table public.treino_exercicios enable row level security;
alter table public.sessoes           enable row level security;
alter table public.mensagens         enable row level security;
alter table public.avaliacoes        enable row level security;
alter table public.notificacoes      enable row level security;
alter table public.configuracoes     enable row level security;
alter table public.config_publica    enable row level security;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('perfis','biblioteca','modelos_treino','treinos','treino_exercicios','sessoes','mensagens','avaliacoes','notificacoes','configuracoes','config_publica')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- perfis: cada um lê o seu; o aluno lê o do professor dele; professor lê os alunos dele; admin lê todos.
-- Alterações de cadastro passam SEMPRE pelas funções (editar_perfil, atualizar_meu_perfil, admin_*),
-- que conferem as regras (ex.: ninguém mexe no dono). Não há permissão de alterar a tabela direto.
create policy perfis_ler on public.perfis for select
  using (id = auth.uid() or public.gerencia_aluno(id) or id = public.meu_professor() or public.eh_admin());

-- biblioteca: cada professor vê os seus + os da academia (do admin ou sem dono); edita só os seus. Admin: tudo.
create policy biblioteca_ler on public.biblioteca for select using (
  public.eh_equipe() and (public.eh_admin() or dono_id = auth.uid() or dono_id is null or public.eh_perfil_admin(dono_id))
);
create policy biblioteca_criar on public.biblioteca for insert with check (public.eh_equipe() and dono_id = auth.uid());
create policy biblioteca_editar on public.biblioteca for update
  using (public.eh_admin() or (public.eh_equipe() and dono_id = auth.uid()))
  with check (public.eh_admin() or dono_id = auth.uid());
create policy biblioteca_apagar on public.biblioteca for delete
  using (public.eh_admin() or (public.eh_equipe() and dono_id = auth.uid()));

-- treinos prontos: mesma regra da biblioteca
create policy modelos_ler on public.modelos_treino for select using (
  public.eh_equipe() and (public.eh_admin() or dono_id = auth.uid() or dono_id is null or public.eh_perfil_admin(dono_id))
);
create policy modelos_criar on public.modelos_treino for insert with check (public.eh_equipe() and dono_id = auth.uid());
create policy modelos_editar on public.modelos_treino for update
  using (public.eh_admin() or (public.eh_equipe() and dono_id = auth.uid()))
  with check (public.eh_admin() or dono_id = auth.uid());
create policy modelos_apagar on public.modelos_treino for delete
  using (public.eh_admin() or (public.eh_equipe() and dono_id = auth.uid()));

-- treinos: professor/admin de quem é o aluno; aluno ativo lê os próprios treinos ativos
create policy treinos_equipe on public.treinos for all
  using (public.gerencia_aluno(aluno_id)) with check (public.gerencia_aluno(aluno_id));
create policy treinos_aluno on public.treinos for select
  using (aluno_id = auth.uid() and ativo and public.eu_ativo());

create policy treino_ex_equipe on public.treino_exercicios for all
  using (exists (select 1 from public.treinos t where t.id = treino_id and public.gerencia_aluno(t.aluno_id)))
  with check (exists (select 1 from public.treinos t where t.id = treino_id and public.gerencia_aluno(t.aluno_id)));
create policy treino_ex_aluno on public.treino_exercicios for select using (
  public.eu_ativo() and exists (select 1 from public.treinos t where t.id = treino_id and t.aluno_id = auth.uid() and t.ativo)
);

-- sessões: professor/admin do aluno; aluno ativo cria/atualiza/lê as próprias
create policy sessoes_equipe on public.sessoes for all
  using (public.gerencia_aluno(aluno_id)) with check (public.gerencia_aluno(aluno_id));
create policy sessoes_aluno_ler on public.sessoes for select using (aluno_id = auth.uid());
create policy sessoes_aluno_criar on public.sessoes for insert
  with check (aluno_id = auth.uid() and public.eu_ativo() and status = 'em_andamento');
create policy sessoes_aluno_editar on public.sessoes for update
  using (aluno_id = auth.uid() and public.eu_ativo()) with check (aluno_id = auth.uid());

-- mensagens: conversa do aluno com o professor dele (admin vê todas)
create policy mensagens_equipe_ler on public.mensagens for select using (public.gerencia_aluno(aluno_id));
create policy mensagens_equipe_enviar on public.mensagens for insert
  with check (public.gerencia_aluno(aluno_id) and remetente_id = auth.uid());
create policy mensagens_admin_apagar on public.mensagens for delete using (public.eh_admin());
create policy mensagens_aluno_ler on public.mensagens for select using (aluno_id = auth.uid());
create policy mensagens_aluno_enviar on public.mensagens for insert
  with check (aluno_id = auth.uid() and remetente_id = auth.uid() and public.eu_ativo());

-- avaliações: professor/admin do aluno; aluno lê as próprias
create policy avaliacoes_equipe on public.avaliacoes for all
  using (public.gerencia_aluno(aluno_id)) with check (public.gerencia_aluno(aluno_id));
create policy avaliacoes_aluno on public.avaliacoes for select using (aluno_id = auth.uid());

-- notificações: cada um vê e marca as suas
create policy notif_ler on public.notificacoes for select using (destinatario_id = auth.uid());
create policy notif_editar on public.notificacoes for update using (destinatario_id = auth.uid()) with check (destinatario_id = auth.uid());
create policy notif_apagar on public.notificacoes for delete using (destinatario_id = auth.uid());

-- configurações: só admin
create policy config_admin on public.configuracoes for all using (public.eh_admin()) with check (public.eh_admin());

-- configuração pública: qualquer um lê (tela de login), só admin altera
create policy config_publica_ler on public.config_publica for select using (true);
create policy config_publica_admin on public.config_publica for all using (public.eh_admin()) with check (public.eh_admin());
grant select on public.config_publica to anon, authenticated;

-- Funções administrativas: só usuários logados podem chamar (e elas conferem quem pode o quê)
revoke execute on function public._criar_login(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.notificar_equipe(text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.admin_criar_aluno(text, text, text, text, text, text, text, date, uuid) from public, anon;
revoke execute on function public.admin_criar_membro(text, text, text, text, text, text) from public, anon;
revoke execute on function public.admin_alterar_papel(uuid, text) from public, anon;
revoke execute on function public.admin_excluir_membro(uuid, uuid) from public, anon;
revoke execute on function public.editar_perfil(uuid, jsonb) from public, anon;
grant execute on function public.admin_criar_aluno(text, text, text, text, text, text, text, date, uuid) to authenticated;
grant execute on function public.admin_criar_membro(text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_alterar_papel(uuid, text) to authenticated;
grant execute on function public.admin_excluir_membro(uuid, uuid) to authenticated;
grant execute on function public.editar_perfil(uuid, jsonb) to authenticated;
revoke execute on function public.admin_redefinir_senha(uuid, text) from public, anon;
revoke execute on function public.admin_excluir_aluno(uuid) from public, anon;
revoke execute on function public.admin_alterar_usuario(uuid, text, text) from public, anon;
revoke execute on function public.salvar_treino(jsonb) from public, anon;
revoke execute on function public.atualizar_meu_perfil(text, text, date) from public, anon;
grant execute on function public.atualizar_meu_perfil(text, text, date) to authenticated;
revoke execute on function public.avisar_telegram(text) from public, anon, authenticated;
grant execute on function public.admin_redefinir_senha(uuid, text) to authenticated;
grant execute on function public.admin_excluir_aluno(uuid) to authenticated;
grant execute on function public.admin_alterar_usuario(uuid, text, text) to authenticated;
grant execute on function public.salvar_treino(jsonb) to authenticated;


-- ---------------------------------------------------------------------
-- Permissões de acesso às tabelas (projetos novos do Supabase não liberam
-- as tabelas automaticamente). Quem filtra O QUE cada um vê são as regras acima.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.perfis to authenticated;
revoke insert, update, delete on public.perfis from authenticated, anon;
grant select, insert, update, delete on
  public.biblioteca, public.modelos_treino, public.treinos, public.treino_exercicios, public.sessoes,
  public.mensagens, public.avaliacoes, public.notificacoes, public.configuracoes, public.config_publica
  to authenticated;
grant select on public.config_publica to anon;
grant execute on function public.eh_admin() to authenticated;
grant execute on function public.eu_ativo() to authenticated;
grant execute on function public.eh_equipe() to authenticated;
grant execute on function public.gerencia_aluno(uuid) to authenticated;
grant execute on function public.meu_professor() to authenticated;
grant execute on function public.eh_perfil_admin(uuid) to authenticated;
grant execute on function public.eh_dono(uuid) to authenticated;
grant execute on function public.marcar_mensagens_lidas(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Tempo real (chat, notificações e "quem está treinando agora")
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['mensagens', 'notificacoes', 'sessoes'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- Treinos prontos de exemplo (só entram se ainda não houver nenhum).
-- São da academia: todos da equipe veem; o administrador pode editar ou apagar.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.modelos_treino) then return; end if;
  insert into public.modelos_treino (dono_id, nome, categoria, descricao, exercicios) values
  (null, 'Full body - iniciante', 'Iniciante', 'Corpo todo, 2 a 3x por semana. Aquecer 5 min na esteira.',
   '[{"exercicio":"Leg press 45°","series":"3","repeticoes":"12-15","descanso":"60s"},
     {"exercicio":"Supino reto com barra","series":"3","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Puxada frontal","series":"3","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Desenvolvimento com halteres","series":"3","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Mesa flexora","series":"3","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Prancha","series":"3","repeticoes":"30s","descanso":"30s"}]'::jsonb),
  (null, 'A - Peito, ombro e tríceps', 'Divisão ABC', '',
   '[{"exercicio":"Supino reto com barra","series":"4","repeticoes":"8-10","descanso":"90s"},
     {"exercicio":"Supino inclinado com halteres","series":"3","repeticoes":"10-12","descanso":"60s"},
     {"exercicio":"Crucifixo na máquina","series":"3","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Elevação lateral","series":"3","repeticoes":"12-15","descanso":"45s"},
     {"exercicio":"Tríceps corda","series":"3","repeticoes":"12","descanso":"45s"}]'::jsonb),
  (null, 'B - Costas e bíceps', 'Divisão ABC', '',
   '[{"exercicio":"Puxada frontal","series":"4","repeticoes":"10","descanso":"60s"},
     {"exercicio":"Remada baixa","series":"3","repeticoes":"10-12","descanso":"60s"},
     {"exercicio":"Remada curvada","series":"3","repeticoes":"10","descanso":"60s"},
     {"exercicio":"Rosca direta","series":"3","repeticoes":"12","descanso":"45s"},
     {"exercicio":"Rosca martelo","series":"3","repeticoes":"12","descanso":"45s"}]'::jsonb),
  (null, 'C - Pernas', 'Divisão ABC', '',
   '[{"exercicio":"Agachamento livre","series":"4","repeticoes":"8-10","descanso":"90s"},
     {"exercicio":"Leg press 45°","series":"4","repeticoes":"12","descanso":"60s"},
     {"exercicio":"Cadeira extensora","series":"3","repeticoes":"15","descanso":"45s"},
     {"exercicio":"Mesa flexora","series":"3","repeticoes":"12","descanso":"45s"},
     {"exercicio":"Panturrilha em pé","series":"4","repeticoes":"20","descanso":"30s"}]'::jsonb);
end $$;
