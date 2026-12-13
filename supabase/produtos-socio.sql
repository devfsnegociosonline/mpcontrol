-- =============================================================
-- mpcontrol: produtos que o sócio colocou na empresa
-- Cada planilha importada vira uma entrada; o custo fica guardado
-- em cada item da entrada (mudança de custo não altera o passado).
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema.
-- =============================================================
create table if not exists public.socio_entradas (
  id bigint generated always as identity primary key,
  data date not null,
  observacao text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now()
);

create table if not exists public.socio_entrada_itens (
  id bigint generated always as identity primary key,
  entrada_id bigint not null references public.socio_entradas(id) on delete cascade,
  sku text not null,
  nome text not null,
  quantidade int not null check (quantidade > 0),
  custo numeric(12,2) not null check (custo >= 0)
);
create index if not exists socio_entrada_itens_entrada on public.socio_entrada_itens(entrada_id);
create index if not exists socio_entrada_itens_sku on public.socio_entrada_itens(sku);

alter table public.socio_entradas      enable row level security;
alter table public.socio_entrada_itens enable row level security;
do $$
declare t text;
begin
  foreach t in array array['socio_entradas','socio_entrada_itens'] loop
    execute format('drop policy if exists socios_tudo on public.%I', t);
    execute format('create policy socios_tudo on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

grant select, insert, update, delete on public.socio_entradas, public.socio_entrada_itens to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.socio_entradas, public.socio_entrada_itens from anon;
