-- =====================================================================
-- GESTÃO DE SEGURANÇA — estrutura do banco de dados (Supabase / PostgreSQL)
-- Preparado para a próxima fase. Ainda NÃO está ligado ao aplicativo.
-- Como usar: Supabase → SQL Editor → colar este arquivo → Run.
-- Cada empresa só enxerga os próprios dados (Row Level Security).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Empresas e usuários ----------
create table empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null references empresas(id) on delete cascade,
  nome text not null,
  cargo text,
  papel text not null default 'operador' check (papel in ('administrador', 'supervisor', 'operador', 'consulta')),
  criado_em timestamptz not null default now()
);

create or replace function minha_empresa() returns uuid
language sql stable security definer set search_path = public as $$
  select empresa_id from perfis where user_id = auth.uid()
$$;

create table configuracoes (
  empresa_id uuid primary key references empresas(id) on delete cascade,
  nome_sistema text not null default 'Gestão de Segurança',
  cnv_alerta_dias int[] not null default '{90,60,30}',
  ferias_alerta_dias int not null default 60,
  ferias_controle_desde date,
  aso_alerta_dias int not null default 30,
  reciclagem_alerta_dias int not null default 60,
  calcular_extras boolean not null default true,
  jornada_padrao_id uuid,
  nft_config jsonb not null default '{"nome":"NFT/NTF","descricao":"","tipos":["A definir"],"situacoes":["Registrado","Em análise","Concluído"]}',
  exibicao jsonb not null default '{"pageSize":10,"density":"normal","showActivities":true,"showHoursChart":true}'
);

create table jornadas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  nome text not null,
  ref_minutos int not null check (ref_minutos between 60 and 1200)
);

-- ---------- Postos ----------
create table postos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  codigo text not null,
  centro_custo text check (centro_custo ~ '^[0-9]*$'),   -- identificação numérica, não é valor financeiro
  nome text not null,
  cliente text, endereco text, cidade text,
  situacao text not null default 'Ativo' check (situacao in ('Ativo', 'Inativo')),
  observacoes text,
  unique (empresa_id, codigo),
  unique (empresa_id, nome)
);

create table uniformes_posto (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  posto_id uuid not null references postos(id) on delete cascade,
  peca text not null,
  tamanho text not null,
  quantidade int check (quantidade >= 0),
  observacoes text,
  unique (posto_id, peca, tamanho)
);

-- ---------- Funcionários ----------
create table funcionarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  cadastro int not null,
  matricula text not null,
  nome text not null,
  cpf text, telefone text, email text,
  cargo text not null,
  posto_id uuid references postos(id) on delete set null,
  jornada_id uuid references jornadas(id) on delete set null,
  admissao date not null,
  situacao text not null default 'Ativo' check (situacao in ('Ativo', 'Afastado', 'Desligado')),
  afast_motivo text, afast_inicio date, afast_fim date,
  arquivado boolean not null default false,
  desligamento date,
  aso_numero text, aso_emissao date, aso_validade date,
  reciclagem_numero text, reciclagem_realizacao date, reciclagem_validade date,
  observacoes text,
  criado_em timestamptz not null default now(),
  unique (empresa_id, matricula),
  unique (empresa_id, cadastro)
);
create unique index funcionarios_cpf_unico on funcionarios (empresa_id, cpf) where cpf is not null and cpf <> '';

create table funcionario_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  data date not null default current_date,
  texto text not null
);

-- ---------- Escalas e ponto ----------
create table escalas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  posto_id uuid not null references postos(id),
  data date not null,
  entrada time not null,
  saida time not null,
  intervalo_min int not null default 0,
  status text not null default 'Confirmada' check (status in ('Confirmada', 'Pendente')),
  observacoes text
);
create index escalas_data on escalas (empresa_id, data);

create table registros_ponto (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  data date not null,
  entrada time not null,
  saida time,
  intervalos jsonb not null default '[]',   -- [{"inicio":"12:00","fim":"13:00"}]
  origem text not null default 'Manual',
  observacoes text,
  editado_em timestamptz
);
create index registros_data on registros_ponto (empresa_id, data);

-- ---------- Férias, CNV, NFT/NTF ----------
create table ferias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  aquisitivo_inicio date not null,
  inicio date not null,
  retorno date not null,
  dias int not null check (dias between 5 and 30),
  observacoes text,
  criado_em date not null default current_date
);

create table cnvs (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  numero text not null,
  emissao date not null,
  validade date not null check (validade > emissao),
  situacao text not null default 'Regular' check (situacao in ('Regular', 'Em renovação', 'Cancelada')),
  observacoes text,
  unique (empresa_id, numero)
);

create table cnv_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  cnv_id uuid not null references cnvs(id) on delete cascade,
  data date not null default current_date,
  texto text not null
);

create table nft_registros (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  numero text not null,
  data date not null,
  hora time not null,
  tipo text, status text,
  descricao text not null,
  observacoes text,
  historico jsonb not null default '[]',
  unique (empresa_id, numero)
);

-- ---------- Atividades e notificações lidas ----------
create table atividades (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  user_id uuid references auth.users(id),
  momento timestamptz not null default now(),
  tipo text not null,
  texto text not null
);

create table notificacoes_lidas (
  empresa_id uuid not null references empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  lida_em timestamptz not null default now(),
  primary key (user_id, chave)
);

-- ---------- Segurança: cada empresa vê apenas os próprios dados ----------
do $$
declare t text;
begin
  foreach t in array array['configuracoes','jornadas','postos','uniformes_posto','funcionarios','funcionario_historico','escalas','registros_ponto','ferias','cnvs','cnv_historico','nft_registros','atividades','notificacoes_lidas']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "empresa_%s" on %I for all using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa())', t, t);
  end loop;
end $$;

alter table empresas enable row level security;
create policy "ver_minha_empresa" on empresas for select using (id = minha_empresa());
alter table perfis enable row level security;
create policy "perfis_da_empresa" on perfis for select using (empresa_id = minha_empresa());
create policy "meu_perfil" on perfis for update using (user_id = auth.uid());
