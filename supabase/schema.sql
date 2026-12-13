-- =============================================================
-- mpcontrol: estrutura do banco (Supabase / Postgres)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema.
-- =============================================================

-- ---------- Perfis (nome de cada sócio) ----------
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- perfis para usuários que já existiam antes deste script
insert into public.perfis (id, nome)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- ---------- Categorias de despesa ----------
create table if not exists public.categorias (
  id bigint generated always as identity primary key,
  nome text not null unique,
  cor text not null default '#64748b',
  ativa boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

insert into public.categorias (nome, cor, ordem) values
  ('Sistemas/assinaturas', '#2563eb', 1),
  ('Produtos/mercadoria',  '#059669', 2),
  ('Marketing',            '#d97706', 3),
  ('Impostos/taxas',       '#dc2626', 4),
  ('Extras/imprevistos',   '#7c3aed', 5)
on conflict (nome) do nothing;

-- ---------- Canais de receita ----------
create table if not exists public.canais (
  id bigint generated always as identity primary key,
  nome text not null unique,
  ativo boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

insert into public.canais (nome, ordem) values
  ('Mercado Livre', 1),
  ('Shopee', 2),
  ('Amazon', 3)
on conflict (nome) do nothing;

-- ---------- Gastos recorrentes (modelos gerados todo mês) ----------
create table if not exists public.recorrentes (
  id bigint generated always as identity primary key,
  descricao text not null,
  categoria_id bigint not null references public.categorias(id),
  valor numeric(12,2) not null check (valor >= 0),
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  ativo boolean not null default true,
  inicio date not null default date_trunc('month', current_date)::date,
  gerado_ate date,                      -- último mês já lançado (dia 1)
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now()
);

-- ---------- Lançamentos de despesa ----------
alter table public.recorrentes add column if not exists gerado_ate date;

create table if not exists public.lancamentos (
  id bigint generated always as identity primary key,
  descricao text not null,
  categoria_id bigint not null references public.categorias(id),
  valor numeric(12,2) not null check (valor >= 0),
  vencimento date not null,
  pago boolean not null default false,
  data_pagamento date,
  observacao text,
  comprovante text,                     -- caminho no Storage (bucket "comprovantes")
  recorrente_id bigint references public.recorrentes(id) on delete set null,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz
);

create index if not exists lancamentos_vencimento_idx on public.lancamentos (vencimento);
create index if not exists lancamentos_categoria_idx on public.lancamentos (categoria_id);
-- impede gerar a mesma recorrência duas vezes no mesmo mês
create unique index if not exists lancamentos_recorrente_mes_uk
  on public.lancamentos (recorrente_id, (date_trunc('month', vencimento::timestamp)))
  where recorrente_id is not null;

-- registra quem alterou e quando
create or replace function public.marcar_atualizacao()
returns trigger language plpgsql as $$
begin
  new.atualizado_por := auth.uid();
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists lancamentos_atualizacao on public.lancamentos;
create trigger lancamentos_atualizacao before update on public.lancamentos
  for each row execute function public.marcar_atualizacao();

-- ---------- Receitas (um valor por canal por mês) ----------
create table if not exists public.receitas (
  id bigint generated always as identity primary key,
  canal_id bigint not null references public.canais(id),
  competencia date not null check (extract(day from competencia) = 1), -- sempre dia 1 do mês
  valor numeric(12,2) not null check (valor >= 0),
  observacao text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz,
  unique (canal_id, competencia)
);

drop trigger if exists receitas_atualizacao on public.receitas;
create trigger receitas_atualizacao before update on public.receitas
  for each row execute function public.marcar_atualizacao();

-- ---------- Gera as recorrências até um mês ----------
-- Cada recorrência é lançada uma única vez por mês. Se um lançamento
-- gerado for excluído, ele não volta (gerado_ate guarda o progresso).
create or replace function public.gerar_recorrentes(mes date)
returns int language plpgsql security invoker set search_path = public as $$
declare
  alvo date := date_trunc('month', mes)::date;
  r record;
  m date;
  ultimo_dia int;
  n int;
  qtd int := 0;
begin
  for r in
    select * from recorrentes
    where ativo
      and date_trunc('month', inicio)::date <= alvo
      and (gerado_ate is null or gerado_ate < alvo)
    for update
  loop
    m := greatest(date_trunc('month', r.inicio)::date,
                  coalesce((r.gerado_ate + interval '1 month')::date, date_trunc('month', r.inicio)::date));
    while m <= alvo loop
      ultimo_dia := extract(day from (m + interval '1 month - 1 day'))::int;
      insert into lancamentos (descricao, categoria_id, valor, vencimento, recorrente_id)
      values (r.descricao, r.categoria_id, r.valor, m + (least(r.dia_vencimento, ultimo_dia) - 1), r.id)
      on conflict do nothing;
      get diagnostics n = row_count;
      qtd := qtd + n;
      m := (m + interval '1 month')::date;
    end loop;
    update recorrentes set gerado_ate = alvo where id = r.id;
  end loop;
  return qtd;
end $$;

-- =============================================================
-- Segurança (RLS): só usuários logados acessam os dados.
-- Os cadastros públicos ficam DESLIGADOS no painel do Supabase,
-- então só os sócios convidados conseguem entrar.
-- =============================================================
alter table public.perfis      enable row level security;
alter table public.categorias  enable row level security;
alter table public.canais      enable row level security;
alter table public.recorrentes enable row level security;
alter table public.lancamentos enable row level security;
alter table public.receitas    enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categorias','canais','recorrentes','lancamentos','receitas'] loop
    execute format('drop policy if exists socios_tudo on public.%I', t);
    execute format('create policy socios_tudo on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (true);
drop policy if exists perfis_editar_proprio on public.perfis;
create policy perfis_editar_proprio on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Permissões das tabelas para usuários logados
-- (projetos novos do Supabase não liberam isso automaticamente)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfis, public.categorias, public.canais,
  public.recorrentes, public.lancamentos, public.receitas to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- visitantes sem login não têm acesso a nada
revoke all on public.perfis, public.categorias, public.canais, public.recorrentes,
  public.lancamentos, public.receitas from anon;
revoke execute on function public.gerar_recorrentes(date) from anon, public;
grant execute on function public.gerar_recorrentes(date) to authenticated;

-- =============================================================
-- Comprovantes (Storage): bucket privado
-- =============================================================
insert into storage.buckets (id, name, public)
values ('comprovantes', 'comprovantes', false)
on conflict (id) do nothing;

drop policy if exists comprovantes_ler on storage.objects;
create policy comprovantes_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes');
drop policy if exists comprovantes_enviar on storage.objects;
create policy comprovantes_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes');
drop policy if exists comprovantes_apagar on storage.objects;
create policy comprovantes_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'comprovantes');

-- =============================================================
-- Dias úteis nos gastos recorrentes (ver também dias-uteis.sql)
-- =============================================================
-- Novas opções no recorrente
alter table public.recorrentes add column if not exists tipo_data text not null default 'fixo';
alter table public.recorrentes add column if not exists dia_util int;
alter table public.recorrentes add column if not exists antecipar boolean not null default false;
alter table public.recorrentes drop constraint if exists recorrentes_tipo_data_check;
alter table public.recorrentes add constraint recorrentes_tipo_data_check check (tipo_data in ('fixo', 'util'));
alter table public.recorrentes drop constraint if exists recorrentes_dia_util_check;
alter table public.recorrentes add constraint recorrentes_dia_util_check check (dia_util is null or dia_util between 1 and 22);

-- Sábado conta como dia útil? (igual a SABADO_UTIL em js/util.js)
create or replace function public.sabado_e_dia_util()
returns boolean language sql immutable as $$ select false $$;

-- Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher)
create or replace function public.pascoa(ano int)
returns date language plpgsql immutable as $$
declare a int; b int; c int; d int; e int; f int; g int; h int; i int; k int; l int; m int;
begin
  a := ano % 19; b := ano / 100; c := ano % 100; d := b / 4; e := b % 4;
  f := (b + 8) / 25; g := (b - f + 1) / 3; h := (19 * a + b - d - g + 15) % 30;
  i := c / 4; k := c % 4; l := (32 + 2 * e + 2 * i - h - k) % 7; m := (a + 11 * h + 22 * l) / 451;
  return make_date(ano, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
end $$;

-- Feriados nacionais + Carnaval e Corpus Christi (dias sem expediente bancário)
create or replace function public.eh_feriado(d date)
returns boolean language plpgsql immutable as $$
declare ano int := extract(year from d)::int; p date := public.pascoa(ano); md text := to_char(d, 'MM-DD');
begin
  if md in ('01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25') then return true; end if;
  if md = '11-20' and ano >= 2024 then return true; end if;
  return d in (p - 48, p - 47, p - 2, p + 60);
end $$;

create or replace function public.eh_dia_util(d date)
returns boolean language sql immutable as $$
  select extract(dow from d) <> 0
     and (extract(dow from d) <> 6 or public.sabado_e_dia_util())
     and not public.eh_feriado(d)
$$;

-- n-ésimo dia útil do mês (se o mês tiver menos, usa o último dia útil)
create or replace function public.nesimo_dia_util(mes date, n int)
returns date language plpgsql immutable as $$
declare d date := date_trunc('month', mes)::date; fim date := (date_trunc('month', mes) + interval '1 month - 1 day')::date;
        cont int := 0; ultimo date := d;
begin
  while d <= fim loop
    if public.eh_dia_util(d) then cont := cont + 1; ultimo := d; if cont = n then return d; end if; end if;
    d := d + 1;
  end loop;
  return ultimo;
end $$;

-- Vencimento de um recorrente em um mês
create or replace function public.vencimento_recorrente(r public.recorrentes, mes date)
returns date language plpgsql stable as $$
declare m date := date_trunc('month', mes)::date; ultimo_dia int; v date; ant date;
begin
  if r.tipo_data = 'util' then return public.nesimo_dia_util(m, coalesce(r.dia_util, 5)); end if;
  ultimo_dia := extract(day from (m + interval '1 month - 1 day'))::int;
  v := m + (least(r.dia_vencimento, ultimo_dia) - 1);
  if r.antecipar and not public.eh_dia_util(v) then
    ant := v;
    while not public.eh_dia_util(ant) loop ant := ant - 1; end loop;
    if date_trunc('month', ant) = date_trunc('month', v) then v := ant; end if;
  end if;
  return v;
end $$;

-- Geração mensal dos recorrentes, agora usando o vencimento calculado
create or replace function public.gerar_recorrentes(mes date)
returns int language plpgsql security invoker set search_path = public as $$
declare
  alvo date := date_trunc('month', mes)::date;
  r recorrentes%rowtype;
  m date;
  n int;
  qtd int := 0;
begin
  for r in
    select * from recorrentes
    where ativo
      and date_trunc('month', inicio)::date <= alvo
      and (gerado_ate is null or gerado_ate < alvo)
    for update
  loop
    m := greatest(date_trunc('month', r.inicio)::date,
                  coalesce((r.gerado_ate + interval '1 month')::date, date_trunc('month', r.inicio)::date));
    while m <= alvo loop
      insert into lancamentos (descricao, categoria_id, valor, vencimento, recorrente_id)
      values (r.descricao, r.categoria_id, r.valor, public.vencimento_recorrente(r, m), r.id)
      on conflict do nothing;
      get diagnostics n = row_count;
      qtd := qtd + n;
      m := (m + interval '1 month')::date;
    end loop;
    update recorrentes set gerado_ate = alvo where id = r.id;
  end loop;
  return qtd;
end $$;

revoke execute on function public.gerar_recorrentes(date) from anon, public;
grant execute on function public.gerar_recorrentes(date) to authenticated;
grant execute on function public.sabado_e_dia_util(), public.pascoa(int), public.eh_feriado(date),
  public.eh_dia_util(date), public.nesimo_dia_util(date, int), public.vencimento_recorrente(public.recorrentes, date) to authenticated;

-- =============================================================
-- mpcontrol: módulo Parceria (produtos do sócio, acertos, aportes)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema.
-- =============================================================

-- ---------- Produtos do sócio (vêm da planilha do UpSeller) ----------
create table if not exists public.socio_produtos (
  id bigint generated always as identity primary key,
  sku text not null unique,
  nome text not null,
  custo numeric(12,2) not null default 0 check (custo >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz
);

drop trigger if exists socio_produtos_atualizacao on public.socio_produtos;
create trigger socio_produtos_atualizacao before update on public.socio_produtos
  for each row execute function public.marcar_atualizacao();

-- ---------- Acerto mensal da parceria ----------
-- Guarda os números do mês. Mudar o custo de um produto depois
-- não altera acertos já feitos.
create table if not exists public.parceria_acertos (
  id bigint generated always as identity primary key,
  competencia date not null unique check (extract(day from competencia) = 1),
  faturamento numeric(12,2) not null default 0 check (faturamento >= 0),
  custos_venda numeric(12,2) not null default 0 check (custos_venda >= 0),  -- taxas do canal, frete, impostos da venda
  custo_produtos numeric(12,2) not null default 0 check (custo_produtos >= 0), -- volta 100% ao sócio
  itens jsonb not null default '[]'::jsonb,  -- [{sku, nome, qtd, custo}]
  pct_usuario numeric(5,2) not null default 35,
  pct_socio numeric(5,2) not null default 35,
  pct_empresa numeric(5,2) not null default 30,
  status text not null default 'aberto' check (status in ('aberto', 'pago')),
  pago_em date,
  observacao text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz,
  check (pct_usuario + pct_socio + pct_empresa = 100)
);

drop trigger if exists parceria_acertos_atualizacao on public.parceria_acertos;
create trigger parceria_acertos_atualizacao before update on public.parceria_acertos
  for each row execute function public.marcar_atualizacao();

-- ---------- Aportes do sócio e devoluções (fora do DRE) ----------
create table if not exists public.aportes (
  id bigint generated always as identity primary key,
  data date not null,
  tipo text not null check (tipo in ('aporte', 'devolucao')),
  valor numeric(12,2) not null check (valor > 0),
  finalidade text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz
);

drop trigger if exists aportes_atualizacao on public.aportes;
create trigger aportes_atualizacao before update on public.aportes
  for each row execute function public.marcar_atualizacao();

-- ---------- Segurança: só usuários logados ----------
alter table public.socio_produtos   enable row level security;
alter table public.parceria_acertos enable row level security;
alter table public.aportes          enable row level security;

do $$
declare t text;
begin
  foreach t in array array['socio_produtos','parceria_acertos','aportes'] loop
    execute format('drop policy if exists socios_tudo on public.%I', t);
    execute format('create policy socios_tudo on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

grant select, insert, update, delete on public.socio_produtos, public.parceria_acertos, public.aportes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.socio_produtos, public.parceria_acertos, public.aportes from anon;
