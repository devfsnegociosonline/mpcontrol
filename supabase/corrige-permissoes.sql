-- Permissões das tabelas para usuários logados
-- (projetos novos do Supabase não liberam isso automaticamente)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfis, public.categorias, public.canais,
  public.recorrentes, public.lancamentos, public.receitas to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.gerar_recorrentes(date) to authenticated;
