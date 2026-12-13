-- =============================================================
-- mpcontrol: aportes do sócio e acertos (devoluções)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema. Não entra no DRE.
-- =============================================================
create table if not exists public.aportes (
  id bigint generated always as identity primary key,
  data date not null,
  tipo text not null check (tipo in ('aporte', 'devolucao')),  -- devolucao = acerto (empresa devolveu ao sócio)
  valor numeric(12,2) not null check (valor > 0),
  descricao text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz
);

drop trigger if exists aportes_atualizacao on public.aportes;
create trigger aportes_atualizacao before update on public.aportes
  for each row execute function public.marcar_atualizacao();

alter table public.aportes enable row level security;
drop policy if exists socios_tudo on public.aportes;
create policy socios_tudo on public.aportes for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.aportes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.aportes from anon;
