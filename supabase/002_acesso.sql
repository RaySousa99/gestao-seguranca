-- =====================================================================
-- GESTÃO DE SEGURANÇA — 002: empresa, convites e permissões por papel
-- Rode DEPOIS do schema.sql (Supabase → SQL Editor → colar → Run).
-- Pode ser executado mais de uma vez sem problema.
-- =====================================================================

-- ---------- Papel do usuário logado ----------
create or replace function meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from perfis where user_id = auth.uid()
$$;

create or replace function pode_editar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(meu_papel() in ('administrador', 'supervisor', 'operador'), false)
$$;

create or replace function pode_configurar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(meu_papel() in ('administrador', 'supervisor'), false)
$$;

-- ---------- Convites ----------
create table if not exists convites (
  codigo text primary key,
  empresa_id uuid not null references empresas(id) on delete cascade,
  papel text not null default 'operador' check (papel in ('administrador', 'supervisor', 'operador', 'consulta')),
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  usado_por uuid references auth.users(id) on delete set null,
  usado_em timestamptz
);
alter table convites enable row level security;
drop policy if exists "convites_admin" on convites;
create policy "convites_admin" on convites for all
  using (empresa_id = minha_empresa() and meu_papel() = 'administrador')
  with check (empresa_id = minha_empresa() and meu_papel() = 'administrador');

-- Cria a empresa e torna o usuário logado o administrador
create or replace function criar_empresa(p_empresa text, p_nome text, p_cargo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_empresa uuid;
begin
  if auth.uid() is null then raise exception 'Faça login para criar a empresa.'; end if;
  if exists (select 1 from perfis where user_id = auth.uid()) then raise exception 'Este usuário já pertence a uma empresa.'; end if;
  if coalesce(trim(p_empresa), '') = '' or coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome da empresa e o seu nome.'; end if;
  insert into empresas (nome) values (trim(p_empresa)) returning id into v_empresa;
  insert into perfis (user_id, empresa_id, nome, cargo, papel) values (auth.uid(), v_empresa, trim(p_nome), p_cargo, 'administrador');
  insert into configuracoes (empresa_id, ferias_controle_desde) values (v_empresa, (current_date - interval '2 years')::date);
  return v_empresa;
end $$;

-- Gera um código de convite (somente administrador)
create or replace function gerar_convite(p_papel text default 'operador')
returns text language plpgsql security definer set search_path = public as $$
declare v_codigo text;
begin
  if meu_papel() is distinct from 'administrador' then raise exception 'Somente o administrador pode convidar usuários.'; end if;
  if p_papel not in ('administrador', 'supervisor', 'operador', 'consulta') then raise exception 'Papel inválido.'; end if;
  v_codigo := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into convites (codigo, empresa_id, papel, criado_por) values (v_codigo, minha_empresa(), p_papel, auth.uid());
  return v_codigo;
end $$;

-- Usuário novo entra na empresa com o código recebido
create or replace function aceitar_convite(p_codigo text, p_nome text, p_cargo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v convites%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login para usar o convite.'; end if;
  if exists (select 1 from perfis where user_id = auth.uid()) then raise exception 'Este usuário já pertence a uma empresa.'; end if;
  select * into v from convites where codigo = upper(trim(p_codigo)) for update;
  if not found then raise exception 'Código de convite não encontrado.'; end if;
  if v.usado_por is not null then raise exception 'Este código de convite já foi utilizado.'; end if;
  if v.criado_em < now() - interval '7 days' then raise exception 'Este código de convite expirou. Peça um novo ao administrador.'; end if;
  insert into perfis (user_id, empresa_id, nome, cargo, papel) values (auth.uid(), v.empresa_id, trim(p_nome), p_cargo, v.papel);
  update convites set usado_por = auth.uid(), usado_em = now() where codigo = v.codigo;
  return v.empresa_id;
end $$;

grant execute on function meu_papel(), pode_editar(), pode_configurar(), criar_empresa(text, text, text), gerar_convite(text), aceitar_convite(text, text, text) to authenticated;

-- ---------- Permissões por papel ----------
-- consulta: só lê | operador/supervisor/administrador: cadastram | supervisor/administrador: configurações
do $$
declare t text;
begin
  foreach t in array array['postos','uniformes_posto','funcionarios','funcionario_historico','escalas','registros_ponto','ferias','cnvs','cnv_historico','nft_registros','atividades']
  loop
    execute format('drop policy if exists "empresa_%s" on %I', t, t);
    execute format('drop policy if exists "ler_%s" on %I', t, t);
    execute format('drop policy if exists "editar_%s" on %I', t, t);
    execute format('create policy "ler_%s" on %I for select using (empresa_id = minha_empresa())', t, t);
    execute format('create policy "editar_%s" on %I for all using (empresa_id = minha_empresa() and pode_editar()) with check (empresa_id = minha_empresa() and pode_editar())', t, t);
  end loop;
  foreach t in array array['configuracoes','jornadas']
  loop
    execute format('drop policy if exists "empresa_%s" on %I', t, t);
    execute format('drop policy if exists "ler_%s" on %I', t, t);
    execute format('drop policy if exists "editar_%s" on %I', t, t);
    execute format('create policy "ler_%s" on %I for select using (empresa_id = minha_empresa())', t, t);
    execute format('create policy "editar_%s" on %I for all using (empresa_id = minha_empresa() and pode_configurar()) with check (empresa_id = minha_empresa() and pode_configurar())', t, t);
  end loop;
end $$;

-- Notificações lidas: cada usuário marca as suas, qualquer papel
drop policy if exists "empresa_notificacoes_lidas" on notificacoes_lidas;
drop policy if exists "minhas_notificacoes" on notificacoes_lidas;
create policy "minhas_notificacoes" on notificacoes_lidas for all
  using (user_id = auth.uid() and empresa_id = minha_empresa())
  with check (user_id = auth.uid() and empresa_id = minha_empresa());

-- Empresa: administrador pode renomear
drop policy if exists "admin_renomeia_empresa" on empresas;
create policy "admin_renomeia_empresa" on empresas for update
  using (id = minha_empresa() and meu_papel() = 'administrador') with check (id = minha_empresa());

-- Perfis: cada um edita o próprio nome/cargo; administrador gerencia os da empresa
drop policy if exists "meu_perfil" on perfis;
drop policy if exists "admin_gerencia_perfis" on perfis;
drop policy if exists "admin_remove_perfis" on perfis;
create policy "meu_perfil" on perfis for update using (user_id = auth.uid()) with check (user_id = auth.uid() and empresa_id = minha_empresa());
create policy "admin_gerencia_perfis" on perfis for update using (empresa_id = minha_empresa() and meu_papel() = 'administrador') with check (empresa_id = minha_empresa());
create policy "admin_remove_perfis" on perfis for delete using (empresa_id = minha_empresa() and meu_papel() = 'administrador' and user_id <> auth.uid());

-- Impede que um usuário comum altere o próprio papel ou troque de empresa
create or replace function proteger_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.papel is distinct from old.papel or new.empresa_id is distinct from old.empresa_id)
     and coalesce(meu_papel(), '') <> 'administrador' then
    raise exception 'Somente o administrador pode alterar papéis.';
  end if;
  if new.empresa_id is distinct from old.empresa_id then raise exception 'Não é permitido trocar de empresa.'; end if;
  if old.user_id = auth.uid() and new.papel <> 'administrador' and old.papel = 'administrador'
     and not exists (select 1 from perfis where empresa_id = old.empresa_id and papel = 'administrador' and user_id <> old.user_id) then
    raise exception 'A empresa precisa de pelo menos um administrador.';
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_perfil on perfis;
create trigger trg_proteger_perfil before update on perfis for each row execute function proteger_perfil();
