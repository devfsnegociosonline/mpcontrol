-- =============================================================
-- Dias úteis nos gastos recorrentes (2026-12-12)
-- Rode no Supabase: SQL Editor > New query > colar tudo > Run.
-- Pode rodar mais de uma vez sem problema.
-- =============================================================

-- Permissões das tabelas (mesmo conteúdo de corrige-permissoes.sql)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfis, public.categorias, public.canais,
  public.recorrentes, public.lancamentos, public.receitas to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.gerar_recorrentes(date) to authenticated;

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
