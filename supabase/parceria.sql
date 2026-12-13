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
