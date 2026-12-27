-- =============================================================
-- mpcontrol: função usada pela rotina que mantém o Supabase ativo.
-- Faz uma leitura real no banco (conta como uso) e devolve só "1",
-- sem expor nenhum dado. Pode rodar mais de uma vez sem problema.
-- =============================================================
create or replace function public.ping()
returns int language sql security definer set search_path = public as $$
  select coalesce((select 1 from public.canais limit 1), 1);
$$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
