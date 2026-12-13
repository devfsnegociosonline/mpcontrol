// Camada de dados. Duas implementações com a mesma interface:
// - supabase: produção
// - demo: dados de exemplo guardados no navegador (para testar sem banco)
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { monthRange, addMonths, todayISO, vencimentoRecorrente } from './util.js';

const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

export const isDemo = () =>
  new URLSearchParams(location.search).has('demo') || !SUPABASE_URL || !SUPABASE_ANON_KEY;

export async function createDb() {
  return isDemo() ? createDemoDb() : createSupabaseDb();
}

function check({ data, error }) {
  if (error) throw new Error(traduzErro(error.message));
  return data;
}

function traduzErro(msg = '') {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(msg)) return 'E-mail ainda não confirmado.';
  if (/duplicate key/i.test(msg)) return 'Já existe um registro com esse nome.';
  if (/violates foreign key/i.test(msg)) return 'Este item está em uso e não pode ser apagado. Desative-o em vez disso.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sem conexão com a internet.';
  if (/does not exist|Could not find the table|schema cache/i.test(msg)) return 'o banco ainda não foi preparado. Rode o arquivo schema.sql no SQL Editor do Supabase.';
  if (/permission denied/i.test(msg)) return 'sem permissão no banco. Rode de novo o schema.sql no SQL Editor do Supabase.';
  return msg;
}

const limpaBusca = (t) => t.replace(/[%,()*\\]/g, ' ').trim();

async function createSupabaseDb() {
  const { createClient } = await import(SUPABASE_CDN);
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  return {
    demo: false,
    // ---- autenticação ----
    async session() { return check(await sb.auth.getSession()).session; },
    onAuth(cb) { sb.auth.onAuthStateChange((event, session) => cb(event, session)); },
    async signIn(email, password) { check(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async resetPassword(email) {
      check(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    },
    async updatePassword(password) { check(await sb.auth.updateUser({ password })); },

    // ---- cadastros ----
    async perfis() { return check(await sb.from('perfis').select('id,nome')); },
    async salvarMeuNome(id, nome) { check(await sb.from('perfis').update({ nome }).eq('id', id)); },
    async categorias() { return check(await sb.from('categorias').select('*').order('ordem').order('nome')); },
    async salvarCategoria(c) {
      const { id, ...rest } = c;
      return id ? check(await sb.from('categorias').update(rest).eq('id', id))
                : check(await sb.from('categorias').insert(rest));
    },
    async canais() { return check(await sb.from('canais').select('*').order('ordem').order('nome')); },
    async salvarCanal(c) {
      const { id, ...rest } = c;
      return id ? check(await sb.from('canais').update(rest).eq('id', id))
                : check(await sb.from('canais').insert(rest));
    },
    async recorrentes() { return check(await sb.from('recorrentes').select('*').order('descricao')); },
    async salvarRecorrente(r) {
      const { id, ...rest } = r;
      return id ? check(await sb.from('recorrentes').update(rest).eq('id', id).select().single())
                : check(await sb.from('recorrentes').insert(rest).select().single());
    },
    async apagarRecorrente(id) { check(await sb.from('recorrentes').delete().eq('id', id)); },
    async gerarRecorrentes(mesISO) { return check(await sb.rpc('gerar_recorrentes', { mes: mesISO })); },

    // ---- lançamentos ----
    async lancamentos(de, ate) {
      return check(await sb.from('lancamentos').select('*')
        .gte('vencimento', de).lte('vencimento', ate)
        .order('vencimento').order('id'));
    },
    async buscar({ texto, categoria_id, de, ate, status }) {
      let q = sb.from('lancamentos').select('*').order('vencimento', { ascending: false }).limit(500);
      const t = texto ? limpaBusca(texto) : '';
      if (t) q = q.or(`descricao.ilike.*${t}*,observacao.ilike.*${t}*`);
      if (categoria_id) q = q.eq('categoria_id', categoria_id);
      if (de) q = q.gte('vencimento', de);
      if (ate) q = q.lte('vencimento', ate);
      if (status === 'pago') q = q.eq('pago', true);
      if (status === 'aberto') q = q.eq('pago', false);
      return check(await q);
    },
    async salvarLancamento(l) {
      const { id, ...rest } = l;
      return id ? check(await sb.from('lancamentos').update(rest).eq('id', id).select().single())
                : check(await sb.from('lancamentos').insert(rest).select().single());
    },
    async apagarLancamento(id) { check(await sb.from('lancamentos').delete().eq('id', id)); },

    // ---- receitas ----
    async receitas(de, ate) {
      return check(await sb.from('receitas').select('*').gte('competencia', de).lte('competencia', ate));
    },
    async salvarReceita(canal_id, competencia, valor, observacao) {
      if (valor === null) {
        check(await sb.from('receitas').delete().eq('canal_id', canal_id).eq('competencia', competencia));
        return;
      }
      check(await sb.from('receitas').upsert({ canal_id, competencia, valor, observacao },
        { onConflict: 'canal_id,competencia' }));
    },

    // ---- parceria (produtos do sócio, acertos, aportes) ----
    async socioProdutos() { return check(await sb.from('socio_produtos').select('*').order('nome')); },
    async importarSocioProdutos(lista, desativarAusentes) {
      for (let i = 0; i < lista.length; i += 500) {
        check(await sb.from('socio_produtos').upsert(lista.slice(i, i + 500).map((p) => ({ ...p, ativo: true })), { onConflict: 'sku' }));
      }
      if (desativarAusentes && lista.length) {
        const skus = lista.map((p) => `"${p.sku.replace(/"/g, '')}"`).join(',');
        check(await sb.from('socio_produtos').update({ ativo: false }).not('sku', 'in', `(${skus})`).eq('ativo', true));
      }
    },
    async salvarSocioProduto(p) { const { id, ...rest } = p; check(await sb.from('socio_produtos').update(rest).eq('id', id)); },
    async acertos(de, ate) {
      return check(await sb.from('parceria_acertos').select('*').gte('competencia', de).lte('competencia', ate).order('competencia', { ascending: false }));
    },
    async salvarAcerto(a) {
      const { id, ...rest } = a;
      return check(await sb.from('parceria_acertos').upsert(rest, { onConflict: 'competencia' }).select().single());
    },
    async apagarAcerto(id) { check(await sb.from('parceria_acertos').delete().eq('id', id)); },
    async aportes() { return check(await sb.from('aportes').select('*').order('data').order('id')); },
    async salvarAporte(a) {
      const { id, ...rest } = a;
      return id ? check(await sb.from('aportes').update(rest).eq('id', id)) : check(await sb.from('aportes').insert(rest));
    },
    async apagarAporte(id) { check(await sb.from('aportes').delete().eq('id', id)); },

    // ---- comprovantes ----
    async enviarComprovante(file) {
      const ext = (file.name.split('.').pop() || 'arq').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${todayISO().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
      check(await sb.storage.from('comprovantes').upload(path, file, { contentType: file.type }));
      return path;
    },
    async linkComprovante(path) {
      return check(await sb.storage.from('comprovantes').createSignedUrl(path, 300)).signedUrl;
    },
    async apagarComprovante(path) { await sb.storage.from('comprovantes').remove([path]); },
  };
}

// =============================================================
// Modo demonstração
// =============================================================
function createDemoDb() {
  const KEY = 'sociocontrol-demo-v1';
  const USER = { id: 'demo-1', email: 'demo@mpcontrol' };
  let st = JSON.parse(localStorage.getItem(KEY) || 'null') || seed();
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const nextId = () => ++st.seq;
  let authCb = () => {};
  let logged = sessionStorage.getItem('sc-demo-logged') === '1';
  const ses = () => (logged ? { user: USER } : null);

  function seed() {
    const s = { seq: 100, perfis: [{ id: 'demo-1', nome: 'Você' }, { id: 'demo-2', nome: 'Sócio' }] };
    s.categorias = [
      { id: 1, nome: 'Sistemas/assinaturas', cor: '#2563eb', ativa: true, ordem: 1 },
      { id: 2, nome: 'Produtos/mercadoria', cor: '#059669', ativa: true, ordem: 2 },
      { id: 3, nome: 'Marketing', cor: '#d97706', ativa: true, ordem: 3 },
      { id: 4, nome: 'Impostos/taxas', cor: '#dc2626', ativa: true, ordem: 4 },
      { id: 5, nome: 'Extras/imprevistos', cor: '#7c3aed', ativa: true, ordem: 5 },
      { id: 6, nome: 'Pessoal/folha', cor: '#0891b2', ativa: true, ordem: 6 },
    ];
    s.canais = [
      { id: 1, nome: 'Mercado Livre', ativo: true, ordem: 1 },
      { id: 2, nome: 'Shopee', ativo: true, ordem: 2 },
      { id: 3, nome: 'Amazon', ativo: true, ordem: 3 },
    ];
    const ini = addMonths(todayISO().slice(0, 7), -3) + '-01';
    s.recorrentes = [
      { id: 1, descricao: 'ERP Bling', categoria_id: 1, valor: 185, dia_vencimento: 10, ativo: true, inicio: ini },
      { id: 2, descricao: 'Canva Pro', categoria_id: 1, valor: 34.9, dia_vencimento: 15, ativo: true, inicio: ini },
      { id: 3, descricao: 'Contador', categoria_id: 4, valor: 450, dia_vencimento: 5, ativo: true, inicio: ini },
      { id: 4, descricao: 'Salário funcionário', categoria_id: 6, valor: 2200, dia_vencimento: 1, tipo_data: 'util', dia_util: 5, antecipar: false, ativo: true, inicio: ini },
      { id: 5, descricao: 'Adiantamento funcionário', categoria_id: 6, valor: 880, dia_vencimento: 20, tipo_data: 'fixo', antecipar: true, ativo: true, inicio: ini },
    ];
    s.lancamentos = [];
    s.receitas = [];
    const hoje = todayISO();
    for (let k = -3; k <= 0; k++) {
      const ym = addMonths(hoje.slice(0, 7), k);
      const f = 1 + (k + 3) * 0.06;
      const add = (descricao, categoria_id, valor, dia, criado_por = 'demo-1') => {
        const venc = `${ym}-${String(dia).padStart(2, '0')}`;
        const pago = venc < hoje && !(k === 0 && dia > 20);
        s.lancamentos.push({
          id: ++s.seq, descricao, categoria_id, valor: Math.round(valor * f * 100) / 100, vencimento: venc,
          pago, data_pagamento: pago ? venc : null, observacao: null, comprovante: null, recorrente_id: null,
          criado_por, criado_em: venc + 'T12:00:00Z', atualizado_por: null, atualizado_em: null,
        });
      };
      add('Compra de estoque fornecedor A', 2, 6200, 8, 'demo-2');
      add('Compra de estoque fornecedor B', 2, 3100, 18);
      add('Anúncios Mercado Livre Ads', 3, 1450, 12, 'demo-2');
      add('Shopee Ads', 3, 680, 22);
      add('DAS Simples Nacional', 4, 1980, 20);
      if (k === -1) add('Conserto da impressora de etiquetas', 5, 320, 14, 'demo-2');
      s.receitas.push(
        { id: ++s.seq, canal_id: 1, competencia: `${ym}-01`, valor: Math.round(21500 * f), observacao: null },
        { id: ++s.seq, canal_id: 2, competencia: `${ym}-01`, valor: Math.round(8700 * f), observacao: null },
        { id: ++s.seq, canal_id: 3, competencia: `${ym}-01`, valor: Math.round(3200 * f), observacao: null },
      );
    }
    return s;
  }

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const upsertById = (arr, obj, defaults = {}) => {
    if (obj.id) {
      const i = arr.findIndex((x) => x.id === obj.id);
      arr[i] = { ...arr[i], ...obj };
      return arr[i];
    }
    const novo = { ...defaults, ...obj, id: nextId() };
    arr.push(novo);
    return novo;
  };
  const byVenc = (a, b) => a.vencimento.localeCompare(b.vencimento) || a.id - b.id;
  // dados de exemplo da parceria (criados na primeira vez que a tela é aberta)
  function parc() {
    if (st.socio_produtos) return;
    const p = (sku, nome, custo) => ({ id: nextId(), sku, nome, custo, ativo: true });
    st.socio_produtos = [
      p('CAP-VRS-CAR-PB-CAM', 'Capa Carretilha Perfil Baixo Camuflada VRS Fishing', 12.5),
      p('BOL-VRS-ISCA-G', 'Bolsa para Iscas Grande VRS Fishing', 48.9),
      p('ALI-VRS-PLAST-20', 'Alicate de Contenção Plástico 20cm VRS Fishing', 22.4),
      p('LUV-VRS-UV-M', 'Luva Proteção UV Tam. M VRS Fishing', 18.75),
      p('BON-VRS-CAM', 'Boné Camuflado VRS Fishing', 15.3),
    ];
    const ant = addMonths(todayISO().slice(0, 7), -1);
    st.acertos = [{ id: nextId(), competencia: `${ant}-01`, faturamento: 4380, custos_venda: 1120, custo_produtos: 1287.5,
      itens: [{ sku: 'CAP-VRS-CAR-PB-CAM', nome: 'Capa Carretilha Perfil Baixo Camuflada VRS Fishing', qtd: 40, custo: 12.5 },
        { sku: 'BOL-VRS-ISCA-G', nome: 'Bolsa para Iscas Grande VRS Fishing', qtd: 10, custo: 48.9 },
        { sku: 'ALI-VRS-PLAST-20', nome: 'Alicate de Contenção Plástico 20cm VRS Fishing', qtd: 11.6, custo: 22.4 }].map((x) => ({ ...x, qtd: Math.round(x.qtd) })),
      pct_usuario: 35, pct_socio: 35, pct_empresa: 30, status: 'aberto', pago_em: null, observacao: null }];
    st.acertos[0].custo_produtos = st.acertos[0].itens.reduce((t, x) => t + x.qtd * x.custo, 0);
    const d = (m, dia) => `${addMonths(todayISO().slice(0, 7), m)}-${dia}`;
    st.aportes = [
      { id: nextId(), data: d(-3, '05'), tipo: 'aporte', valor: 15000, finalidade: 'Compra do primeiro lote de importação' },
      { id: nextId(), data: d(-2, '12'), tipo: 'aporte', valor: 5000, finalidade: 'Capital de giro para anúncios' },
      { id: nextId(), data: d(-1, '10'), tipo: 'devolucao', valor: 2500, finalidade: 'Primeira devolução' },
    ];
    save();
  }

  return {
    demo: true,
    async session() { return ses(); },
    onAuth(cb) { authCb = cb; },
    async signIn() { logged = true; sessionStorage.setItem('sc-demo-logged', '1'); authCb('SIGNED_IN', ses()); },
    async signOut() { logged = false; sessionStorage.removeItem('sc-demo-logged'); authCb('SIGNED_OUT', null); },
    async resetPassword() {},
    async updatePassword() {},

    async perfis() { return clone(st.perfis); },
    async salvarMeuNome(id, nome) { st.perfis.find((p) => p.id === id).nome = nome; save(); },
    async categorias() { return clone(st.categorias).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)); },
    async salvarCategoria(c) {
      if (st.categorias.some((x) => x.nome === c.nome && x.id !== c.id)) throw new Error('Já existe um registro com esse nome.');
      upsertById(st.categorias, c, { cor: '#64748b', ativa: true, ordem: 99 }); save();
    },
    async canais() { return clone(st.canais).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)); },
    async salvarCanal(c) {
      if (st.canais.some((x) => x.nome === c.nome && x.id !== c.id)) throw new Error('Já existe um registro com esse nome.');
      upsertById(st.canais, c, { ativo: true, ordem: 99 }); save();
    },
    async recorrentes() { return clone(st.recorrentes); },
    async salvarRecorrente(r) {
      const x = upsertById(st.recorrentes, r, { ativo: true, inicio: todayISO().slice(0, 8) + '01' }); save(); return clone(x);
    },
    async apagarRecorrente(id) {
      st.recorrentes = st.recorrentes.filter((r) => r.id !== id);
      st.lancamentos.forEach((l) => { if (l.recorrente_id === id) l.recorrente_id = null; });
      save();
    },
    async gerarRecorrentes(mesISO) {
      const alvo = mesISO.slice(0, 7);
      let n = 0;
      for (const r of st.recorrentes) {
        if (!r.ativo || r.inicio.slice(0, 7) > alvo) continue;
        if (r.gerado_ate && r.gerado_ate.slice(0, 7) >= alvo) continue;
        let m = r.gerado_ate ? addMonths(r.gerado_ate.slice(0, 7), 1) : r.inicio.slice(0, 7);
        if (m < r.inicio.slice(0, 7)) m = r.inicio.slice(0, 7);
        for (; m <= alvo; m = addMonths(m, 1)) {
          if (st.lancamentos.some((l) => l.recorrente_id === r.id && l.vencimento.startsWith(m))) continue;
          const venc = vencimentoRecorrente(r, m);
          st.lancamentos.push({
            id: nextId(), descricao: r.descricao, categoria_id: r.categoria_id, valor: r.valor,
            vencimento: venc,
            pago: m < todayISO().slice(0, 7), data_pagamento: m < todayISO().slice(0, 7) ? venc : null,
            observacao: null, comprovante: null, recorrente_id: r.id,
            criado_por: null, criado_em: new Date().toISOString(), atualizado_por: null, atualizado_em: null,
          });
          n++;
        }
        r.gerado_ate = alvo + '-01';
      }
      if (n || st.recorrentes.length) save();
      return n;
    },

    async lancamentos(de, ate) {
      return clone(st.lancamentos.filter((l) => l.vencimento >= de && l.vencimento <= ate).sort(byVenc));
    },
    async buscar({ texto, categoria_id, de, ate, status }) {
      const t = (texto || '').toLowerCase().trim();
      return clone(st.lancamentos.filter((l) =>
        (!t || l.descricao.toLowerCase().includes(t) || (l.observacao || '').toLowerCase().includes(t)) &&
        (!categoria_id || l.categoria_id === Number(categoria_id)) &&
        (!de || l.vencimento >= de) && (!ate || l.vencimento <= ate) &&
        (!status || (status === 'pago') === l.pago)
      ).sort(byVenc).reverse());
    },
    async salvarLancamento(l) {
      const agora = new Date().toISOString();
      const extra = l.id ? { atualizado_por: USER.id, atualizado_em: agora } : {};
      const x = upsertById(st.lancamentos, { ...l, ...extra },
        { pago: false, criado_por: USER.id, criado_em: agora, comprovante: null, recorrente_id: null });
      save(); return clone(x);
    },
    async apagarLancamento(id) { st.lancamentos = st.lancamentos.filter((l) => l.id !== id); save(); },

    async receitas(de, ate) { return clone(st.receitas.filter((r) => r.competencia >= de && r.competencia <= ate)); },
    async salvarReceita(canal_id, competencia, valor, observacao) {
      const i = st.receitas.findIndex((r) => r.canal_id === canal_id && r.competencia === competencia);
      if (valor === null) { if (i >= 0) st.receitas.splice(i, 1); }
      else if (i >= 0) Object.assign(st.receitas[i], { valor, observacao });
      else st.receitas.push({ id: nextId(), canal_id, competencia, valor, observacao });
      save();
    },

    // ---- parceria ----
    async socioProdutos() { parc(); return clone(st.socio_produtos).sort((a, b) => a.nome.localeCompare(b.nome)); },
    async importarSocioProdutos(lista, desativarAusentes) {
      parc();
      const skus = new Set(lista.map((p) => p.sku));
      for (const p of lista) {
        const x = st.socio_produtos.find((y) => y.sku === p.sku);
        if (x) Object.assign(x, p, { ativo: true, atualizado_em: new Date().toISOString() });
        else st.socio_produtos.push({ id: nextId(), ativo: true, ...p });
      }
      if (desativarAusentes) st.socio_produtos.forEach((p) => { if (!skus.has(p.sku)) p.ativo = false; });
      save();
    },
    async salvarSocioProduto(p) { parc(); upsertById(st.socio_produtos, p); save(); },
    async acertos(de, ate) {
      parc();
      return clone(st.acertos.filter((a) => a.competencia >= de && a.competencia <= ate).sort((a, b) => b.competencia.localeCompare(a.competencia)));
    },
    async salvarAcerto(a) {
      parc();
      const i = st.acertos.findIndex((x) => x.competencia === a.competencia);
      const { id, ...rest } = a;
      if (i >= 0) Object.assign(st.acertos[i], rest, { atualizado_por: USER.id, atualizado_em: new Date().toISOString() });
      else st.acertos.push({ id: nextId(), status: 'aberto', pago_em: null, itens: [], criado_por: USER.id, criado_em: new Date().toISOString(), ...rest });
      save(); return clone(st.acertos.find((x) => x.competencia === a.competencia));
    },
    async apagarAcerto(id) { parc(); st.acertos = st.acertos.filter((a) => a.id !== id); save(); },
    async aportes() { parc(); return clone(st.aportes).sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id); },
    async salvarAporte(a) { parc(); upsertById(st.aportes, a, { criado_por: USER.id, criado_em: new Date().toISOString() }); save(); },
    async apagarAporte(id) { parc(); st.aportes = st.aportes.filter((a) => a.id !== id); save(); },

    async enviarComprovante(file) {
      return new Promise((res) => {
        const fr = new FileReader();
        fr.onload = () => res(file.size < 400_000 ? fr.result : 'demo-sem-arquivo');
        fr.readAsDataURL(file);
      });
    },
    async linkComprovante(path) { return path.startsWith('data:') ? path : null; },
    async apagarComprovante() {},
  };
}
