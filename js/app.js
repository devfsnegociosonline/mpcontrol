// mpcontrol: interface
import { createDb } from './db.js';
import { enhance } from './ui.js';
import {
  money, parseMoney, moneyField, todayISO, currentYM, addMonths, monthRange, monthName, monthShort,
  fmtDate, fmtDay, fmtDateTime, daysBetween, esc, sum, pct, MESES_CURTOS,
} from './util.js';

const S = {
  db: null, user: null,
  perfis: [], categorias: [], canais: [],
  mes: currentYM(), ano: currentYM().slice(0, 4),
  aba: 'despesas', filtro: 'todos', dreModo: 'mensal',
  busca: { texto: '', categoria_id: '', status: '', de: '', ate: '' },
};

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---------- Ícones ----------
const svg = (d, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const nav = (d) => `<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  // ícones do menu: traço fino arredondado com preenchimento suave (duotone)
  painel: nav('<rect x="3" y="3" width="7.5" height="9" rx="2.2" class="fill"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2.2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2.2" class="fill"/><rect x="3" y="15" width="7.5" height="6" rx="2.2"/>'),
  lanc: nav('<path d="M5.5 3h13a1.5 1.5 0 0 1 1.5 1.5V21l-3-2-2.5 2-2.5-2-2.5 2-2.5-2-3 2V4.5A1.5 1.5 0 0 1 5.5 3z" class="fill"/><path d="M8.5 8.5h7M8.5 12.5h7"/>'),
  dre: nav('<path d="M12 3a9 9 0 1 0 9 9h-9z" class="fill"/><path d="M15 2.6A9 9 0 0 1 21.4 9H15z"/>'),
  busca: nav('<circle cx="10.5" cy="10.5" r="6.5" class="fill"/><path d="m15.5 15.5 5 5"/>'),
  ajustes: nav('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.6" class="fill"/><circle cx="9" cy="17" r="2.6" class="fill"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>', 'stroke-width="3"'),
  prev: svg('<path d="m15 18-6-6 6-6"/>'),
  next: svg('<path d="m9 18 6-6-6-6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.5"'),
  sol: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  lua: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  clip: svg('<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  repete: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
};

const ROTAS = [
  { id: 'painel', nome: 'Painel', icon: I.painel },
  { id: 'lancamentos', nome: 'Lançamentos', icon: I.lanc },
  { id: 'dre', nome: 'DRE', icon: I.dre },
  { id: 'busca', nome: 'Busca', icon: I.busca },
  { id: 'ajustes', nome: 'Ajustes', icon: I.ajustes },
];

// ---------- Tema ----------
function aplicaTema(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('sc-tema', t);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = t === 'dark' ? '#121e30' : '#ffffff';
  $$('[data-act="tema"]').forEach((b) => {
    b.innerHTML = t === 'dark' ? I.sol : I.lua;
    b.title = t === 'dark' ? 'Modo claro' : 'Modo escuro';
    b.setAttribute('aria-label', b.title);
  });
}
const temaAtual = () => document.documentElement.dataset.theme || 'light';

// ---------- Avisos ----------
let toastTimer;
function toast(msg) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}
const falha = (e) => { console.error(e); toast(e.message || 'Algo deu errado.'); };

// ---------- Diálogos ----------
function abrirDialogo(titulo, corpo, rodape, { onSubmit } = {}) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form novalidate>
    <div class="dlg-head"><h2>${titulo}</h2><button type="button" class="btn ghost icon" data-fechar aria-label="Fechar">${I.x}</button></div>
    <div class="dlg-body">${corpo}</div>
    <div class="dlg-foot">${rodape}</div></form>`;
  document.body.append(d);
  const fechar = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
  $$('[data-fechar]', d).forEach((b) => b.addEventListener('click', fechar));
  d.addEventListener('click', (e) => { if (e.target === d) fechar(); });
  const form = $('form', d);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    const btn = $('button[type="submit"]', d);
    if (btn) btn.disabled = true;
    try { if ((await onSubmit(form, d)) !== false) fechar(); } catch (err) { falha(err); }
    finally { if (btn) btn.disabled = false; }
  });
  $$('.money-input input', d).forEach(ligaCampoValor);
  enhance(d);
  d.showModal();
  return { d, fechar };
}

function confirmar(msg, { ok = 'Confirmar', perigo = false } = {}) {
  return new Promise((resolve) => {
    let resp = false;
    const { d } = abrirDialogo('Confirmar', `<p>${msg}</p>`,
      `<button type="button" class="btn" data-fechar>Cancelar</button>
       <button type="submit" class="btn ${perigo ? 'danger' : 'primary'}">${ok}</button>`,
      { onSubmit: () => { resp = true; } });
    d.addEventListener('close', () => resolve(resp));
  });
}

function ligaCampoValor(inp) {
  inp.addEventListener('blur', () => {
    const v = parseMoney(inp.value);
    if (!Number.isNaN(v)) inp.value = moneyField(v);
  });
}

// ---------- Utilidades de dados ----------
const cat = (id) => S.categorias.find((c) => c.id === id) || { nome: '—', cor: '#94a3b8' };
const nomePerfil = (id) => S.perfis.find((p) => p.id === id)?.nome || 'alguém';
const meuPerfil = () => S.perfis.find((p) => p.id === S.user?.id);

async function carregarBase() {
  [S.perfis, S.categorias, S.canais] = await Promise.all([S.db.perfis(), S.db.categorias(), S.db.canais()]);
}

const gerados = new Set();
async function garantirRecorrentes(ym) {
  const limite = addMonths(currentYM(), 1);
  const alvo = ym > limite ? limite : ym;
  if (gerados.has(alvo)) return;
  try { await S.db.gerarRecorrentes(alvo + '-01'); gerados.add(alvo); } catch (e) { console.warn(e); }
}

// ---------- Componentes ----------
function seletorMes(ym, act = 'mes') {
  return `<div class="month-switch">
    <button data-act="${act}" data-d="-1" aria-label="Mês anterior">${I.prev}</button>
    <span>${monthName(ym)}</span>
    <button data-act="${act}" data-d="1" aria-label="Próximo mês">${I.next}</button></div>`;
}

function statusBadge(l) {
  if (l.pago) return `<span>Pago em ${fmtDay(l.data_pagamento || l.vencimento)}</span>`;
  const dias = daysBetween(todayISO(), l.vencimento);
  if (dias < 0) return `<span class="badge late">Vencido há ${-dias} ${dias === -1 ? 'dia' : 'dias'}</span>`;
  if (dias === 0) return `<span class="badge soon">Vence hoje</span>`;
  if (dias <= 3) return `<span class="badge soon">Vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}</span>`;
  return '';
}

function blocoDia(l, mostraAno) {
  const atrasado = !l.pago && l.vencimento < todayISO();
  const mes = MESES_CURTOS[Number(l.vencimento.slice(5, 7)) - 1];
  return `<div class="day ${atrasado ? 'late' : ''}" title="Vencimento ${fmtDate(l.vencimento)}"><b>${l.vencimento.slice(8, 10)}</b><span>${mes}${mostraAno ? '/' + l.vencimento.slice(2, 4) : ''}</span></div>`;
}

function itemLancamento(l, { mostraAno = false } = {}) {
  const c = cat(l.categoria_id);
  const mini = (ic) => ic.replace('<svg', '<svg width="14" height="14"');
  const tag = `<span class="tag"><i class="dot" style="background:${esc(c.cor)}"></i>${esc(c.nome)}</span>`;
  const icones = `${l.recorrente_id ? `<span class="ico" title="Recorrente" aria-label="Recorrente">${mini(I.repete)}</span>` : ''}${l.comprovante ? `<span class="ico" title="Tem comprovante" aria-label="Tem comprovante">${mini(I.clip)}</span>` : ''}`;
  const status = statusBadge(l) || '<span class="muted">No prazo</span>';
  return `<div class="item ${l.pago ? 'paid' : ''}" data-act="editar" data-id="${l.id}">
    ${blocoDia(l, mostraAno)}
    <div class="main">
      <div class="desc">${esc(l.descricao)}${icones ? `<span class="icons">${icones}</span>` : ''}</div>
      <div class="meta">${tag}${statusBadge(l)}</div>
    </div>
    <div class="col col-cat">${tag}</div>
    <div class="col col-status">${status}</div>
    <div class="amount">${money(l.valor)}</div>
    <button class="check ${l.pago ? 'on' : ''}" data-act="pagar" data-id="${l.id}"
      aria-label="${l.pago ? 'Desmarcar pago' : 'Marcar como pago'}" title="${l.pago ? 'Pago' : 'Marcar como pago'}">${I.check}</button>
  </div>`;
}
const CABECALHO_LISTA = '<div class="list-head"><span>Venc.</span><span>Descrição</span><span>Categoria</span><span>Situação</span><span class="r">Valor</span><span class="r">Pago</span></div>';

// ---------- Estrutura da página ----------
function telaApp() {
  const nav = ROTAS.map((r) => `<a href="#/${r.id}" data-rota="${r.id}">${r.icon}<span>${r.nome}</span></a>`).join('');
  $('#app').innerHTML = `<div class="app">
    <nav class="sidenav" aria-label="Menu">
      <a class="brand" href="#/painel"><img src="assets/mark.svg" alt=""><span>mpcontrol</span></a>
      ${nav}
      <div class="spacer"></div>
      <div class="side-foot"><span>${esc(meuPerfil()?.nome || '')}</span><button class="btn ghost icon" data-act="tema"></button></div>
    </nav>
    <div>
      <header class="topbar">
        <a class="brand" href="#/painel"><img src="assets/mark.svg" alt=""><span>mpcontrol</span></a>
        <button class="btn ghost icon" data-act="tema"></button>
      </header>
      <main id="view"></main>
    </div>
    <nav class="bottomnav" aria-label="Menu">${nav}</nav>
  </div>`;
  aplicaTema(temaAtual());
}

const ULTIMO_EMAIL = 'mpc-ultimo-email';
const IC_ENTRAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>';
const IC_SETA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';

function telaLogin(msg = '', etapa = msg ? 'form' : 'inicio', emailPre = '') {
  const ultimo = localStorage.getItem(ULTIMO_EMAIL) || '';
  const demo = S.db.demo ? '<div class="banner">Modo demonstração: os dados ficam só neste navegador.</div>' : '';
  let corpo;
  if (etapa === 'inicio') {
    corpo = `${demo}<h2 class="login-tit">Acesse sua conta</h2>
      ${ultimo ? `<button class="acc-btn" type="button" data-login="ultimo">
          <span class="acc-ava">${esc(ultimo[0].toUpperCase())}</span>
          <span class="acc-txt"><b>${esc(ultimo)}</b><span class="selo">Último acesso</span></span>
          <span class="acc-ico">${IC_SETA}</span></button>` : ''}
      <button class="btn ${ultimo ? '' : 'primary'} big login-email" type="button" data-login="email">${IC_ENTRAR}<span>${ultimo ? 'Entrar com outro e-mail' : 'Entrar com e-mail'}</span></button>`;
  } else {
    corpo = `${demo}<button class="login-voltar" type="button" data-login="voltar">${I.prev} Voltar</button>
    <form id="login">
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <div class="field"><label for="email">E-mail</label><input class="input" id="email" type="email" autocomplete="username" value="${esc(emailPre)}" ${S.db.demo ? '' : 'required'}></div>
      <div class="field"><div class="label-row"><label for="senha">Senha</label>${S.db.demo ? '' : '<a href="#" id="esqueci" class="esqueci">Esqueci a senha</a>'}</div>
        <input class="input" id="senha" type="password" autocomplete="current-password" ${S.db.demo ? '' : 'required'}></div>
      <button class="btn primary big login-email" type="submit"><span>Entrar</span>${IC_SETA}</button>
    </form>`;
  }
  $('#app').innerHTML = `<div class="login">
    <div class="login-band"><div class="brand"><img src="assets/mark.svg" alt=""><span>mpcontrol</span></div></div>
    <div class="card">${corpo}</div></div>`;

  $('[data-login="ultimo"]')?.addEventListener('click', () => { telaLogin('', 'form', ultimo); $('#senha').focus(); });
  $('[data-login="email"]')?.addEventListener('click', () => { telaLogin('', 'form', ''); $('#email').focus(); });
  $('[data-login="voltar"]')?.addEventListener('click', () => telaLogin('', 'inicio'));
  $('#login')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#login button[type="submit"]');
    const email = $('#email').value.trim();
    btn.disabled = true; btn.textContent = 'Entrando...';
    try {
      await S.db.signIn(email, $('#senha').value);
      if (email) localStorage.setItem(ULTIMO_EMAIL, email);
    } catch (err) { telaLogin(err.message, 'form', email); }
  });
  $('#esqueci')?.addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    if (!email) return telaLogin('Digite seu e-mail e clique de novo em "Esqueci a senha".', 'form');
    try { await S.db.resetPassword(email); toast('Enviamos um link para seu e-mail.'); } catch (err) { telaLogin(err.message, 'form', email); }
  });
}

// ---------- Roteamento ----------
const rotaAtual = () => (location.hash.replace('#/', '') || 'painel').split('?')[0];
let renderSeq = 0;

async function render() {
  if (!S.user) return;
  let rota = rotaAtual();
  if (rota === 'receitas') { S.aba = 'receitas'; rota = 'lancamentos'; history.replaceState(null, '', '#/lancamentos'); }
  if (!VIEWS[rota]) rota = 'painel';
  $$('[data-rota]').forEach((a) => a.classList.toggle('active', a.dataset.rota === rota));
  const view = $('#view');
  const seq = ++renderSeq;
  if (!view.innerHTML) view.innerHTML = '<div class="loading">Carregando...</div>';
  try {
    const html = await VIEWS[rota]();
    if (seq !== renderSeq) return;
    view.innerHTML = (S.db.demo ? BANNER_DEMO : '') + html;
    AFTER[rota]?.();
    enhance(view);
  } catch (e) {
    if (seq !== renderSeq) return;
    view.innerHTML = `<div class="card"><p class="err">Não foi possível carregar: ${esc(e.message)}</p><button class="btn" data-act="recarregar">Tentar de novo</button></div>`;
  }
}

// =============================================================
// Telas
// =============================================================
const VIEWS = {};
const BANNER_DEMO = '<div class="banner">Modo demonstração: os dados ficam só neste navegador.</div>';
const AFTER = {};

// ---------- Painel ----------
VIEWS.painel = async () => {
  const ym = S.mes, ant = addMonths(ym, -1);
  await garantirRecorrentes(ym);
  const [lanc, rec] = await Promise.all([
    S.db.lancamentos(monthRange(ant).de, monthRange(ym).ate),
    S.db.receitas(`${ant}-01`, `${ym}-01`),
  ]);
  const doMes = lanc.filter((l) => l.vencimento.startsWith(ym));
  const doAnt = lanc.filter((l) => l.vencimento.startsWith(ant));
  const total = sum(doMes, (l) => l.valor);
  const totalAnt = sum(doAnt, (l) => l.valor);
  const pago = sum(doMes.filter((l) => l.pago), (l) => l.valor);
  const abertos = doMes.filter((l) => !l.pago);
  const hoje = todayISO();
  const vencidos = abertos.filter((l) => l.vencimento < hoje);
  const receita = sum(rec.filter((r) => r.competencia.startsWith(ym)), (r) => r.valor);
  const resultado = receita - total;

  let comp = `Sem gastos em ${monthName(ant).split(' ')[0]} para comparar`;
  if (totalAnt > 0) {
    const d = (total - totalAnt) / totalAnt * 100;
    const txt = `${Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
    comp = Math.abs(d) < 0.05 ? `Igual a ${monthShort(ant)} (${money(totalAnt)})`
      : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${txt}</span> em relação a ${monthName(ant).split(' ')[0]} (${money(totalAnt)})`;
  }

  const porCat = new Map();
  doMes.forEach((l) => porCat.set(l.categoria_id, (porCat.get(l.categoria_id) || 0) + Number(l.valor)));
  const linhas = [...porCat.entries()].sort((a, b) => b[1] - a[1]);
  const max = linhas[0]?.[1] || 1;
  const barras = linhas.length ? linhas.map(([id, v]) => {
    const c = cat(id);
    return `<div class="bar-row"><div class="top"><span class="tag" style="color:var(--text)"><i class="dot" style="background:${esc(c.cor)}"></i>${esc(c.nome)}</span>
      <span><span class="money">${money(v)}</span><span class="pct">${pct(v, total)}</span></span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.max(2, v / max * 100)}%;background:${esc(c.cor)}"></div></div></div>`;
  }).join('') : '<div class="empty">Nenhum gasto lançado neste mês.</div>';

  const proximos = abertos.slice(0, 6);
  const valVenc = sum(vencidos, (l) => l.valor);
  const valAberto = total - pago - valVenc;
  const [reais, cents] = money(total).split(',');
  const parte = (v) => (total ? v / total * 100 : 0);
  const nomeMes = monthName(ym).split(' ')[0];
  return `<div class="dash-top"><section class="statement">
      <div class="st-top"><h1>Painel</h1>${seletorMes(ym)}</div>
      <div class="st-total"><div class="st-label">Gasto em ${nomeMes}</div>
        <div class="st-value">${reais},${cents}</div>
        <div class="st-comp">${comp}</div></div>
      <div class="split" role="img" aria-label="Pago ${money(pago)}, a pagar ${money(valAberto)}, vencido ${money(valVenc)}">
        ${pago ? `<i class="s-pago" style="flex:${parte(pago)}"></i>` : ''}${valAberto ? `<i class="s-aberto" style="flex:${parte(valAberto)}"></i>` : ''}${valVenc ? `<i class="s-venc" style="flex:${parte(valVenc)}"></i>` : ''}
      </div>
      <dl class="split-legend">
        <div><dt><i class="s-pago"></i>Pago</dt><dd>${money(pago)}<small>${doMes.length - abertos.length} de ${doMes.length} contas</small></dd></div>
        <div><dt><i class="s-aberto"></i>A pagar</dt><dd>${money(valAberto)}<small>${abertos.length - vencidos.length} no prazo</small></dd></div>
        <div><dt><i class="s-venc"></i>Vencido</dt><dd>${money(valVenc)}<small>${vencidos.length} ${vencidos.length === 1 ? 'conta' : 'contas'}</small></dd></div>
      </dl>
    </section>
    <section class="figures">
      <div><div class="f-label">Receitas</div><div class="f-value">${receita ? money(receita) : '—'}</div>
        <div class="f-sub">${receita ? 'vendas do mês' : '<a href="#/receitas">Lançar</a>'}</div></div>
      <div><div class="f-label">Resultado</div><div class="f-value ${receita ? cor(resultado) : ''}">${receita ? money(resultado) : '—'}</div>
        <div class="f-sub">${receita ? `margem de ${pct(resultado, receita)} sobre as vendas` : 'receitas menos gastos'}</div></div>
    </section></div>
    <div class="grid2">
      <section><div class="panel-head"><h2>Para onde foi o dinheiro</h2></div><div class="bars">${barras}</div></section>
      <section><div class="panel-head"><h2>Contas em aberto</h2>${abertos.length > proximos.length ? `<a href="#/lancamentos" data-act="ver-abertos">Ver todas (${abertos.length})</a>` : ''}</div>
        ${proximos.length ? `<div class="list flat">${proximos.map((l) => itemLancamento(l)).join('')}</div>`
          : '<div class="empty">Tudo pago neste mês.</div>'}
      </section>
    </div>`;
};

// ---------- Lançamentos ----------
const cabecalho = (titulo, sub, acoes = '') => `<div class="page-head"><div><h1>${titulo}</h1>${sub ? `<p class="page-sub">${sub}</p>` : ''}</div>${acoes ? `<div class="page-actions">${acoes}</div>` : ''}</div>`;

VIEWS.lancamentos = async () => {
  const ym = S.mes;
  const abas = `<div class="seg" role="tablist">
      <button class="${S.aba === 'despesas' ? 'on' : ''}" data-act="aba" data-v="despesas">Despesas</button>
      <button class="${S.aba === 'receitas' ? 'on' : ''}" data-act="aba" data-v="receitas">Receitas</button></div>`;
  const acoes = seletorMes(ym) + (S.aba === 'despesas' ? `<button class="btn primary" data-act="novo">${I.plus} Novo lançamento</button>` : '');
  const sub = S.aba === 'despesas' ? 'Contas do mês, com vencimento e pagamento' : 'Total vendido em cada canal no mês';
  const head = cabecalho('Lançamentos', sub, acoes);
  if (S.aba === 'receitas') return head + `<div class="toolbar">${abas}</div>` + await htmlReceitas(ym);

  await garantirRecorrentes(ym);
  const { de, ate } = monthRange(ym);
  const todos = await S.db.lancamentos(de, ate);
  const lista = todos.filter((l) => S.filtro === 'todos' || (S.filtro === 'pagos' ? l.pago : !l.pago));
  const chip = (v, t, n) => `<button class="chip ${S.filtro === v ? 'on' : ''}" data-act="filtro" data-v="${v}">${t} <b>${n}</b></button>`;
  const abertos = todos.filter((l) => !l.pago);
  return head + `<div class="toolbar">${abas}<div class="chips">
      ${chip('todos', 'Todos', todos.length)}${chip('abertos', 'A pagar', abertos.length)}${chip('pagos', 'Pagos', todos.length - abertos.length)}</div></div>
    <div class="list table">${lista.length ? CABECALHO_LISTA + lista.map((l) => itemLancamento(l)).join('') : '<div class="empty">Nenhum lançamento aqui. Use "Novo lançamento" para começar.</div>'}
      ${lista.length ? `<div class="list-foot"><span>${lista.length} ${lista.length === 1 ? 'lançamento' : 'lançamentos'}</span><span class="num">${money(sum(lista, (l) => l.valor))}</span></div>` : ''}
    </div>`;
};

async function htmlReceitas(ym) {
  const ant = addMonths(ym, -1);
  const ini = addMonths(ym, -5);
  const rec = await S.db.receitas(`${ini}-01`, `${ym}-01`);
  const valorDe = (id, m = ym) => rec.find((r) => r.canal_id === id && r.competencia.startsWith(m))?.valor;
  const canais = S.canais.filter((c) => c.ativo || valorDe(c.id) != null);
  const totalAnt = sum(rec.filter((r) => r.competencia.startsWith(ant)), (r) => r.valor);
  if (!canais.length) return `<div class="card empty">Nenhum canal de venda cadastrado. <a href="#/ajustes" data-act="ajustes-aba" data-v="canais">Cadastrar canais</a></div>`;
  const meses = Array.from({ length: 6 }, (_, k) => addMonths(ini, k));
  const totais = meses.map((m) => ({ m, v: sum(rec.filter((r) => r.competencia.startsWith(m)), (r) => r.valor) }));
  const maior = Math.max(...totais.map((t) => t.v), 1);
  const historico = `<section class="card rec-hist-card">
      <div class="sec-head"><div><h2>Últimos 6 meses</h2><p class="page-sub">Total vendido por mês, somando todos os canais.</p></div></div>
      <div class="rec-hist" data-max="${Math.max(...totais.filter((t) => t.m !== ym).map((t) => t.v), 0)}">${totais.map((t) => `<div class="rh-col ${t.m === ym ? 'on' : ''}" data-v="${t.v}" ${t.m === ym ? 'id="rh-atual"' : ''}>
        <span class="rh-v">${t.v ? money(t.v).replace(/,\d\d$/, '') : '—'}</span>
        <div class="rh-bar"><i style="height:${Math.round(t.v / maior * 100)}%"></i></div>
        <span class="rh-m">${monthShort(t.m)}</span></div>`).join('')}</div>
    </section>`;
  return `<form class="rec-layout" id="form-receitas" data-ant="${totalAnt}"><div class="rec-main">
    <section class="card">
      <div class="sec-head"><div><h2>Vendas por canal</h2><p class="page-sub">Deixe em branco o canal que não teve venda.</p></div>
        <a class="btn ghost" href="#/ajustes" data-act="ajustes-aba" data-v="canais">Gerenciar canais</a></div>
      <div class="rec-grid">
      ${canais.map((c) => {
        const a = valorDe(c.id, ant);
        return `<div class="rec-item"><label for="rc-${c.id}">${esc(c.nome)}</label>
          <div class="money-input"><span>R$</span><input class="input" id="rc-${c.id}" data-canal="${c.id}" data-nome="${esc(c.nome)}" inputmode="decimal" placeholder="0,00" value="${moneyField(valorDe(c.id))}"></div>
          <span class="rec-hint">${a != null ? `${monthName(ant).split(' ')[0]}: ${money(a)}` : `Sem venda em ${monthName(ant).split(' ')[0]}`}</span></div>`;
      }).join('')}
      </div>
    </section>
    ${historico}</div>
    <aside class="card rec-resumo">
      <div class="f-label">Total vendido em ${monthName(ym).split(' ')[0]}</div>
      <div class="rec-total" id="rc-total">R$ 0,00</div>
      <div class="f-sub" id="rc-comp"></div>
      <div class="rec-dist" id="rc-dist"></div>
      <button class="btn primary" type="submit" style="width:100%">Salvar receitas</button>
    </aside>
  </form>`;
}
AFTER.lancamentos = () => {
  const f = $('#form-receitas');
  if (!f) return;
  const inputs = $$('input[data-canal]', f);
  inputs.forEach(ligaCampoValor);
  const cores = ['#1e9bff', '#1fd6a0', '#7c5cff', '#f59f00', '#ef5da8', '#14b8a6', '#64748b'];
  const atualizaTotal = () => {
    const vals = inputs.map((i) => ({ nome: i.dataset.nome, v: parseMoney(i.value) || 0 }));
    const total = sum(vals, (x) => x.v);
    const ant = Number(f.dataset.ant) || 0;
    $('#rc-total').textContent = money(total);
    const hist = $('.rec-hist'); const at = $('#rh-atual');
    if (hist && at) {
      const mx = Math.max(Number(hist.dataset.max) || 0, total, 1);
      $$('.rh-col', hist).forEach((c) => {
        const v = c === at ? total : Number(c.dataset.v) || 0;
        $('.rh-bar i', c).style.height = `${Math.round(v / mx * 100)}%`;
      });
      $('.rh-v', at).textContent = total ? money(total).replace(/,\d\d$/, '') : '—';
    }
    $('#rc-comp').innerHTML = ant ? (() => { const d = (total - ant) / ant * 100; return `<span class="${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span> em relação ao mês anterior (${money(ant)})`; })() : 'Sem vendas no mês anterior para comparar';
    $('#rc-dist').innerHTML = total ? `<div class="split">${vals.filter((x) => x.v).map((x, k) => `<i style="flex:${x.v};background:${cores[vals.indexOf(x) % cores.length]}"></i>`).join('')}</div>
      <ul class="rec-legend">${vals.map((x, k) => `<li><span><i class="dot" style="background:${cores[k % cores.length]}"></i>${esc(x.nome)}</span><b>${pct(x.v, total) || '0%'}</b></li>`).join('')}</ul>` : '<p class="muted small">Digite os valores para ver a participação de cada canal.</p>';
  };
  atualizaTotal();
  f.addEventListener('input', atualizaTotal);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type="submit"]', f); btn.disabled = true;
    try {
      for (const i of inputs) {
        const v = parseMoney(i.value);
        if (i.value.trim() && (Number.isNaN(v) || v < 0)) throw new Error('Valor inválido em ' + $(`label[for="${i.id}"]`).textContent);
        await S.db.salvarReceita(Number(i.dataset.canal), `${S.mes}-01`, i.value.trim() ? v : null, null);
      }
      toast('Receitas salvas.');
      render();
    } catch (err) { falha(err); btn.disabled = false; }
  });
};

// ---------- DRE ----------
VIEWS.dre = async () => {
  const modo = S.dreModo;
  const head = cabecalho('DRE', modo === 'mensal' ? 'Resultado do mês: receitas menos despesas' : `Resultado de ${S.ano}, mês a mês`, `
      <div class="seg"><button class="${modo === 'mensal' ? 'on' : ''}" data-act="dre-modo" data-v="mensal">Mensal</button>
        <button class="${modo === 'anual' ? 'on' : ''}" data-act="dre-modo" data-v="anual">Anual</button></div>
      ${modo === 'mensal' ? seletorMes(S.mes) : `<div class="month-switch"><button data-act="ano" data-d="-1" aria-label="Ano anterior">${I.prev}</button><span>${S.ano}</span><button data-act="ano" data-d="1" aria-label="Próximo ano">${I.next}</button></div>`}`);
  const nota = '<p class="muted small">Despesas pela data de vencimento (pagas e a pagar). Receitas pelo mês informado em Lançamentos › Receitas.</p>';

  if (modo === 'mensal') {
    const ym = S.mes, ant = addMonths(ym, -1);
    await garantirRecorrentes(ym);
    const [lanc, rec] = await Promise.all([
      S.db.lancamentos(monthRange(ant).de, monthRange(ym).ate),
      S.db.receitas(`${ant}-01`, `${ym}-01`),
    ]);
    const cols = [ym, ant];
    const dados = montaDre(lanc, rec, cols);
    const r0 = dados.receita[ym];
    const linha = (cls, nome, vals, mostraPct = true) => `<tr class="${cls}"><td>${nome}</td>
      <td class="v">${money(vals[ym])}</td><td class="pct">${mostraPct ? pct(vals[ym], r0) : ''}</td><td class="v muted">${money(vals[ant])}</td></tr>`;
    return head + `<div class="table-scroll"><table class="dre">
      <thead><tr><th>Conta</th><th>${monthShort(ym)}</th><th>% receita</th><th>${monthShort(ant)}</th></tr></thead><tbody>
      ${linha('group', 'Receita bruta', dados.receita, false)}
      ${dados.canais.map((c) => linha('sub', esc(c.nome), c.vals)).join('')}
      ${linha('group', '(−) Custos e despesas', dados.custo)}
      ${dados.cats.map((c) => linha('sub', `<span class="tag" style="color:inherit"><i class="dot" style="background:${esc(c.cor)}"></i>${esc(c.nome)}</span>`, c.vals)).join('')}
      <tr class="total"><td>(=) Resultado</td><td class="v ${cor(dados.resultado[ym])}">${money(dados.resultado[ym])}</td>
        <td class="pct">${r0 ? 'margem ' + pct(dados.resultado[ym], r0) : ''}</td><td class="v ${cor(dados.resultado[ant])}">${money(dados.resultado[ant])}</td></tr>
      </tbody></table></div>${nota}`;
  }

  const ano = S.ano;
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
  await garantirRecorrentes(currentYM() < meses[11] ? currentYM() : meses[11]);
  const [lanc, rec] = await Promise.all([S.db.lancamentos(`${ano}-01-01`, `${ano}-12-31`), S.db.receitas(`${ano}-01-01`, `${ano}-12-01`)]);
  const dados = montaDre(lanc, rec, meses);
  const tot = (vals) => sum(meses, (m) => vals[m]);
  const cel = (v) => `<td class="v">${v ? moneyField(v) : '<span class="muted">–</span>'}</td>`;
  const linha = (cls, nome, vals) => `<tr class="${cls}"><td>${nome}</td>${meses.map((m) => cel(vals[m])).join('')}<td class="v"><b>${moneyField(tot(vals))}</b></td></tr>`;
  const recTot = tot(dados.receita), resTot = tot(dados.resultado);
  return head + `<div class="table-scroll"><table class="dre">
    <thead><tr><th>Conta (R$)</th>${MESES_CURTOS.map((m) => `<th>${m}</th>`).join('')}<th>Total ${ano}</th></tr></thead><tbody>
    ${linha('group', 'Receita bruta', dados.receita)}
    ${dados.canais.map((c) => linha('sub', esc(c.nome), c.vals)).join('')}
    ${linha('group', '(−) Custos e despesas', dados.custo)}
    ${dados.cats.map((c) => linha('sub', esc(c.nome), c.vals)).join('')}
    <tr class="total"><td>(=) Resultado</td>${meses.map((m) => {
      const v = dados.resultado[m];
      return `<td class="v ${cor(v)}">${v ? moneyField(v) : '<span class="muted">–</span>'}</td>`;
    }).join('')}<td class="v ${cor(resTot)}">${moneyField(resTot)}</td></tr>
    </tbody></table></div>
    <p class="small" style="margin-top:12px">${recTot ? `Margem no ano: <b class="${cor(resTot)}">${pct(resTot, recTot)}</b>` : ''}</p>${nota}`;
};
const cor = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

function montaDre(lanc, rec, meses) {
  const zero = () => Object.fromEntries(meses.map((m) => [m, 0]));
  const receita = zero(), custo = zero();
  const canais = new Map(), cats = new Map();
  for (const r of rec) {
    const m = r.competencia.slice(0, 7);
    if (!(m in receita)) continue;
    receita[m] += Number(r.valor);
    if (!canais.has(r.canal_id)) canais.set(r.canal_id, zero());
    canais.get(r.canal_id)[m] += Number(r.valor);
  }
  for (const l of lanc) {
    const m = l.vencimento.slice(0, 7);
    if (!(m in custo)) continue;
    custo[m] += Number(l.valor);
    if (!cats.has(l.categoria_id)) cats.set(l.categoria_id, zero());
    cats.get(l.categoria_id)[m] += Number(l.valor);
  }
  const resultado = Object.fromEntries(meses.map((m) => [m, receita[m] - custo[m]]));
  const ordemCanal = (id) => S.canais.findIndex((c) => c.id === id);
  const ordemCat = (id) => S.categorias.findIndex((c) => c.id === id);
  return {
    receita, custo, resultado,
    canais: [...canais.entries()].sort((a, b) => ordemCanal(a[0]) - ordemCanal(b[0]))
      .map(([id, vals]) => ({ nome: S.canais.find((c) => c.id === id)?.nome || '—', vals })),
    cats: [...cats.entries()].sort((a, b) => ordemCat(a[0]) - ordemCat(b[0]))
      .map(([id, vals]) => ({ ...cat(id), vals })),
  };
}

// ---------- Busca ----------
VIEWS.busca = async () => {
  const b = S.busca;
  const opts = S.categorias.map((c) => `<option value="${c.id}" data-cor="${esc(c.cor)}" ${String(b.categoria_id) === String(c.id) ? 'selected' : ''}>${esc(c.nome)}${c.ativa ? '' : ' (inativa)'}</option>`).join('');
  return `${cabecalho('Busca', 'Encontre qualquer lançamento por texto, categoria, período ou situação')}
    <form class="card filters" id="form-busca" style="margin-bottom:16px">
      <div class="field f-texto"><label for="b-texto">Descrição ou observação</label>
        <input class="input" id="b-texto" name="texto" type="search" placeholder="Ex.: Bling, frete, DAS..." value="${esc(b.texto)}"></div>
      <div class="field"><label for="b-cat">Categoria</label><select class="input" id="b-cat" name="categoria_id"><option value="">Todas</option>${opts}</select></div>
      <div class="field"><label for="b-status">Situação</label><select class="input" id="b-status" name="status">
        <option value="">Todas</option><option value="aberto" ${b.status === 'aberto' ? 'selected' : ''}>A pagar</option><option value="pago" ${b.status === 'pago' ? 'selected' : ''}>Pagas</option></select></div>
      <div class="field"><label for="b-de">Vencimento de</label><input class="input" id="b-de" name="de" type="date" value="${b.de}"></div>
      <div class="field"><label for="b-ate">Até</label><input class="input" id="b-ate" name="ate" type="date" value="${b.ate}"></div>
    </form>
    <div id="b-res"><div class="loading">Buscando...</div></div>`;
};
AFTER.busca = () => {
  const f = $('#form-busca');
  let t;
  const buscar = async () => {
    Object.assign(S.busca, Object.fromEntries(new FormData(f)));
    const res = $('#b-res');
    try {
      const lista = await S.db.buscar(S.busca);
      if (!document.body.contains(res)) return;
      res.innerHTML = `<div class="list table">${lista.length ? CABECALHO_LISTA + lista.map((l) => itemLancamento(l, { mostraAno: true })).join('') : '<div class="empty">Nada encontrado.</div>'}
        ${lista.length ? `<div class="list-foot"><span>${lista.length}${lista.length === 500 ? '+' : ''} resultados</span><span class="num">${money(sum(lista, (l) => l.valor))}</span></div>` : ''}</div>`;
    } catch (e) { res.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
  f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 300); });
  f.addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
  buscar();
};

// ---------- Ajustes ----------
const SECOES_AJUSTES = [
  { id: 'recorrentes', nome: 'Gastos recorrentes', desc: 'Assinaturas e contas fixas' },
  { id: 'categorias', nome: 'Categorias', desc: 'Tipos de despesa' },
  { id: 'canais', nome: 'Canais de venda', desc: 'Onde entram as receitas' },
  { id: 'conta', nome: 'Minha conta', desc: 'Nome, tema e acesso' },
];

VIEWS.ajustes = async () => {
  const aba = S.ajustesAba || 'recorrentes';
  const nav = `<nav class="settings-nav" aria-label="Seções de ajustes">${SECOES_AJUSTES.map((x) =>
    `<button class="${x.id === aba ? 'on' : ''}" data-act="ajustes-aba" data-v="${x.id}"><b>${x.nome}</b><span>${x.desc}</span></button>`).join('')}</nav>`;
  let corpo = '';

  if (aba === 'recorrentes') {
    const rec = await S.db.recorrentes();
    const ativos = rec.filter((r) => r.ativo);
    corpo = `<div class="sec-head"><div><h2>Gastos recorrentes</h2><p class="page-sub">Entram sozinhos nos lançamentos de cada mês. ${ativos.length ? `${ativos.length} ${ativos.length === 1 ? 'ativo' : 'ativos'}, somando ${money(sum(ativos, (r) => r.valor))} por mês.` : ''}</p></div>
        <button class="btn primary" data-act="novo-rec">${I.plus} Novo recorrente</button></div>
      ${rec.length ? `<div class="grid-table">
        <div class="gt-head gt-rec"><span>Descrição</span><span>Categoria</span><span>Vencimento</span><span>Situação</span><span class="r">Valor mensal</span></div>
        ${rec.map((r) => `<div class="gt-row gt-rec ${r.ativo ? '' : 'off'}" data-act="editar-rec" data-id="${r.id}">
          <span class="gt-main">${esc(r.descricao)}</span>
          <span class="tag"><i class="dot" style="background:${esc(cat(r.categoria_id).cor)}"></i>${esc(cat(r.categoria_id).nome)}</span>
          <span class="muted">Todo dia ${r.dia_vencimento}</span>
          <span>${r.ativo ? '<span class="badge ok">Ativo</span>' : '<span class="badge soon">Pausado</span>'}</span>
          <span class="r amount">${money(r.valor)}</span></div>`).join('')}
      </div>` : '<div class="empty">Nenhum gasto recorrente ainda. Cadastre assinaturas como ERP, contador e ferramentas.</div>'}`;
  }

  if (aba === 'categorias' || aba === 'canais') {
    const ehCat = aba === 'categorias';
    const itens = ehCat ? S.categorias : S.canais;
    corpo = `<div class="sec-head"><div><h2>${ehCat ? 'Categorias de despesa' : 'Canais de venda'}</h2>
        <p class="page-sub">${ehCat ? 'Altere nome e cor quando quiser. Desative em vez de apagar, para manter o histórico.' : 'Marketplaces, e-commerce e outros canais. Cada um vira uma linha nas receitas.'}</p></div></div>
      <div class="grid-table" id="lista-${ehCat ? 'cats' : 'canais'}">
        <div class="gt-head gt-edit ${ehCat ? '' : 'no-color'}">${ehCat ? '<span>Cor</span>' : ''}<span>Nome</span><span class="r">Ativo</span></div>
        ${itens.map((c) => {
          const ativo = ehCat ? c.ativa : c.ativo;
          return `<div class="gt-row gt-edit ${ehCat ? '' : 'no-color'} ${ativo ? '' : 'off'}" data-${ehCat ? 'cat' : 'canal'}="${c.id}">
            ${ehCat ? `<input type="color" class="swatch" value="${esc(c.cor)}" data-campo="cor" aria-label="Cor de ${esc(c.nome)}">` : ''}
            <input class="input inline" value="${esc(c.nome)}" data-campo="nome" aria-label="Nome">
            <label class="switch r" title="${ativo ? 'Ativo' : 'Inativo'}"><input type="checkbox" data-campo="${ehCat ? 'ativa' : 'ativo'}" ${ativo ? 'checked' : ''}><i></i></label></div>`;
        }).join('')}
        <form class="gt-row gt-add" id="add-${ehCat ? 'cat' : 'canal'}">
          <input class="input inline" name="nome" placeholder="${ehCat ? 'Nova categoria' : 'Novo canal (ex.: Loja própria)'}" required>
          <button class="btn" type="submit">${I.plus} Adicionar</button></form>
      </div>`;
  }

  if (aba === 'conta') {
    const eu = meuPerfil();
    corpo = `<div class="sec-head"><div><h2>Minha conta</h2><p class="page-sub">${esc(S.user.email || '')}</p></div>
        <button class="btn danger" data-act="sair">Sair</button></div>
      <div class="set-block">
        <div class="set-label"><b>Seu nome</b><span>Aparece em "Lançado por" nos lançamentos.</span></div>
        <form id="form-nome" class="add-row" style="margin:0"><input class="input" name="nome" value="${esc(eu?.nome || '')}" placeholder="Seu nome" aria-label="Seu nome" required>
          <button class="btn" type="submit">Salvar</button></form>
      </div>
      <div class="set-block">
        <div class="set-label"><b>Aparência</b><span>Tema claro ou escuro neste aparelho.</span></div>
        <div class="seg"><button class="${temaAtual() === 'light' ? 'on' : ''}" data-act="tema-set" data-v="light">${I.sol} Claro</button>
          <button class="${temaAtual() === 'dark' ? 'on' : ''}" data-act="tema-set" data-v="dark">${I.lua} Escuro</button></div>
      </div>
      <div class="set-block">
        <div class="set-label"><b>Instalar no celular</b><span>Abre como aplicativo, sem loja.</span></div>
        <p class="small" style="margin:0"><b>Android (Chrome):</b> menu ⋮ › Instalar app.<br><b>iPhone (Safari):</b> Compartilhar › Adicionar à Tela de Início.</p>
      </div>`;
  }

  return cabecalho('Ajustes', 'Cadastros e preferências do sistema') + `<div class="settings">${nav}<section class="card settings-panel">${corpo}</section></div>`;
};
AFTER.ajustes = () => {
  $('.settings-nav .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const salvaLinha = async (row, tipo) => {
    const id = Number(row.dataset[tipo]);
    const nome = $('[data-campo="nome"]', row).value.trim();
    if (!nome) return toast('O nome não pode ficar vazio.');
    try {
      if (tipo === 'cat') {
        await S.db.salvarCategoria({ id, nome, cor: $('[data-campo="cor"]', row).value, ativa: $('[data-campo="ativa"]', row).checked });
      } else {
        await S.db.salvarCanal({ id, nome, ativo: $('[data-campo="ativo"]', row).checked });
      }
      await carregarBase();
      row.classList.toggle('off', !$('input[type="checkbox"]', row).checked);
      toast('Salvo.');
    } catch (e) { falha(e); }
  };
  $$('#lista-cats .gt-row[data-cat]').forEach((r) => r.addEventListener('change', () => salvaLinha(r, 'cat')));
  $$('#lista-canais .gt-row[data-canal]').forEach((r) => r.addEventListener('change', () => salvaLinha(r, 'canal')));
  const add = (sel, fn) => $(sel)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = e.target.nome.value.trim();
    if (!nome) return;
    try { await fn(nome); await carregarBase(); toast('Adicionado.'); render(); } catch (err) { falha(err); }
  });
  const cores = ['#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5', '#0d9488', '#9333ea', '#ca8a04'];
  add('#add-cat', (nome) => S.db.salvarCategoria({ nome, cor: cores[S.categorias.length % cores.length], ordem: S.categorias.length + 1 }));
  add('#add-canal', (nome) => S.db.salvarCanal({ nome, ordem: S.canais.length + 1 }));
  $('#form-nome')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await S.db.salvarMeuNome(S.user.id, e.target.nome.value.trim()); await carregarBase(); toast('Nome salvo.'); } catch (err) { falha(err); }
  });
};

// =============================================================
// Formulários (diálogos)
// =============================================================
function opcoesCategoria(selId) {
  return S.categorias.filter((c) => c.ativa || c.id === selId)
    .map((c) => `<option value="${c.id}" data-cor="${esc(c.cor)}" ${c.id === selId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
}

async function formLancamento(l = null) {
  const novo = !l;
  const vencPadrao = S.mes === currentYM() ? todayISO() : `${S.mes}-10`;
  l = l || { descricao: '', categoria_id: S.categorias.find((c) => c.ativa)?.id, valor: '', vencimento: vencPadrao, pago: false, data_pagamento: null, observacao: '' };
  let audit = '';
  if (!novo) {
    audit = l.criado_por ? `Lançado por ${esc(nomePerfil(l.criado_por))} em ${fmtDateTime(l.criado_em)}` : `Gerado automaticamente em ${fmtDateTime(l.criado_em)}`;
    if (l.atualizado_em) audit += ` · Alterado por ${esc(nomePerfil(l.atualizado_por))} em ${fmtDateTime(l.atualizado_em)}`;
  }
  const corpo = `
    ${audit ? `<p class="audit">${audit}</p>` : ''}
    ${l.recorrente_id ? '<div class="banner" style="margin-bottom:12px">Gasto recorrente: mudanças aqui valem só para este mês. Para mudar os próximos meses, use Ajustes › Gastos recorrentes.</div>' : ''}
    <div class="field"><label for="f-desc">Descrição</label><input class="input" id="f-desc" name="descricao" value="${esc(l.descricao)}" placeholder="Ex.: Assinatura Bling" required></div>
    <div class="field"><label for="f-cat">Categoria</label><select class="input" id="f-cat" name="categoria_id">${opcoesCategoria(l.categoria_id)}</select></div>
    <div class="row2">
      <div class="field"><label for="f-valor">Valor</label><div class="money-input"><span>R$</span><input class="input" id="f-valor" name="valor" inputmode="decimal" placeholder="0,00" value="${moneyField(l.valor)}" required></div></div>
      <div class="field"><label for="f-venc">Vencimento</label><input class="input" id="f-venc" name="vencimento" type="date" value="${l.vencimento}" required></div>
    </div>
    <label class="toggle"><input type="checkbox" name="pago" id="f-pago" ${l.pago ? 'checked' : ''}> Já está pago</label>
    <div class="field" id="f-pag-wrap" ${l.pago ? '' : 'hidden'}><label for="f-pag">Data do pagamento</label><input class="input" id="f-pag" name="data_pagamento" type="date" value="${l.data_pagamento || todayISO()}"></div>
    <div class="field"><label for="f-obs">Observação</label><textarea class="input" id="f-obs" name="observacao" placeholder="Opcional">${esc(l.observacao || '')}</textarea></div>
    <div class="field"><span class="label-text">Comprovante</span>
      ${l.comprovante ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn" id="f-ver">${I.clip} Ver comprovante</button>
        <label class="toggle" style="margin:0"><input type="checkbox" name="remover_comp"> <span class="small">Remover</span></label></div>`
        : '<input class="input" type="file" name="arquivo" accept="image/*,application/pdf">'}
    </div>
    ${novo ? `<label class="toggle"><input type="checkbox" name="repetir"> ${I.repete.replace('<svg', '<svg width="18" height="18"')} Repetir todo mês (assinatura/conta fixa)</label>` : ''}`;
  const rodape = `${novo ? '' : '<button type="button" class="btn danger left" id="f-excluir">Excluir</button>'}
    <button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Salvar</button>`;

  const { d, fechar } = abrirDialogo(novo ? 'Novo lançamento' : 'Editar lançamento', corpo, rodape, {
    onSubmit: async (f) => {
      const fd = new FormData(f);
      const descricao = fd.get('descricao').trim();
      const valor = parseMoney(fd.get('valor'));
      const vencimento = fd.get('vencimento');
      if (!descricao) { toast('Preencha a descrição.'); return false; }
      if (Number.isNaN(valor) || valor <= 0) { toast('Informe um valor válido.'); return false; }
      if (!vencimento) { toast('Informe o vencimento.'); return false; }
      const pago = fd.get('pago') === 'on';
      const dados = {
        id: l.id, descricao, valor, vencimento, pago,
        categoria_id: Number(fd.get('categoria_id')),
        data_pagamento: pago ? (fd.get('data_pagamento') || todayISO()) : null,
        observacao: fd.get('observacao').trim() || null,
      };
      const arq = fd.get('arquivo');
      if (arq && arq.size) {
        if (arq.size > 10 * 1024 * 1024) { toast('Arquivo muito grande (máx. 10 MB).'); return false; }
        dados.comprovante = await S.db.enviarComprovante(arq);
      }
      if (fd.get('remover_comp') === 'on') { await S.db.apagarComprovante(l.comprovante); dados.comprovante = null; }
      if (fd.get('repetir') === 'on') {
        const mes = vencimento.slice(0, 7) + '-01';
        const r = await S.db.salvarRecorrente({ descricao, categoria_id: dados.categoria_id, valor, dia_vencimento: Number(vencimento.slice(8)), inicio: mes, gerado_ate: mes });
        dados.recorrente_id = r.id;
      }
      if (novo) delete dados.id;
      await S.db.salvarLancamento(dados);
      toast(novo ? 'Lançamento criado.' : 'Alterações salvas.');
      render();
    },
  });
  $('#f-pago', d).addEventListener('change', (e) => { $('#f-pag-wrap', d).hidden = !e.target.checked; });
  $('#f-ver', d)?.addEventListener('click', async () => {
    const w = window.open('', '_blank');
    try { const url = await S.db.linkComprovante(l.comprovante); if (url) w.location = url; else { w.close(); toast('Comprovante indisponível no modo demonstração.'); } }
    catch (e) { w.close(); falha(e); }
  });
  $('#f-excluir', d)?.addEventListener('click', async () => {
    if (!(await confirmar(`Excluir "${esc(l.descricao)}" (${money(l.valor)})? Isso não pode ser desfeito.`, { ok: 'Excluir', perigo: true }))) return;
    try {
      await S.db.apagarLancamento(l.id);
      if (l.comprovante) await S.db.apagarComprovante(l.comprovante);
      fechar(); toast('Lançamento excluído.'); render();
    } catch (e) { falha(e); }
  });
  if (novo) setTimeout(() => $('#f-desc', d).focus(), 50);
}

async function alternarPago(l) {
  if (l.pago) {
    if (!(await confirmar(`Desmarcar "${esc(l.descricao)}" como pago?`, { ok: 'Desmarcar' }))) return;
    try { await S.db.salvarLancamento({ id: l.id, pago: false, data_pagamento: null }); toast('Marcado como a pagar.'); render(); } catch (e) { falha(e); }
    return;
  }
  abrirDialogo('Marcar como pago', `
    <p style="margin-top:0"><b>${esc(l.descricao)}</b><br><span class="muted">${money(l.valor)} · vence ${fmtDate(l.vencimento)}</span></p>
    <div class="field"><label for="p-data">Data do pagamento</label><input class="input" id="p-data" name="data" type="date" value="${todayISO()}" required></div>
    <div class="field"><label for="p-obs">Observação</label><textarea class="input" id="p-obs" name="obs" placeholder="Opcional (ex.: pago no Pix da empresa)">${esc(l.observacao || '')}</textarea></div>`,
    '<button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Confirmar pagamento</button>',
    {
      onSubmit: async (f) => {
        const fd = new FormData(f);
        await S.db.salvarLancamento({ id: l.id, pago: true, data_pagamento: fd.get('data') || todayISO(), observacao: fd.get('obs').trim() || null });
        toast('Pagamento registrado.');
        render();
      },
    });
}

async function formRecorrente(r = null) {
  const novo = !r;
  r = r || { descricao: '', categoria_id: S.categorias.find((c) => c.ativa)?.id, valor: '', dia_vencimento: 10, ativo: true };
  const corpo = `
    <div class="field"><label for="r-desc">Descrição</label><input class="input" id="r-desc" name="descricao" value="${esc(r.descricao)}" placeholder="Ex.: ERP Bling" required></div>
    <div class="field"><label for="r-cat">Categoria</label><select class="input" id="r-cat" name="categoria_id">${opcoesCategoria(r.categoria_id)}</select></div>
    <div class="row2">
      <div class="field"><label for="r-valor">Valor mensal</label><div class="money-input"><span>R$</span><input class="input" id="r-valor" name="valor" inputmode="decimal" value="${moneyField(r.valor)}" placeholder="0,00" required></div></div>
      <div class="field"><label for="r-dia">Dia do vencimento</label><input class="input" id="r-dia" name="dia" type="number" min="1" max="31" value="${r.dia_vencimento}" required></div>
    </div>
    ${novo ? `<div class="field"><label for="r-inicio">Começa em</label><select class="input" id="r-inicio" name="inicio">
        <option value="${currentYM()}">${monthName(currentYM())}</option><option value="${addMonths(currentYM(), 1)}">${monthName(addMonths(currentYM(), 1))}</option></select></div>`
      : `<label class="toggle"><input type="checkbox" name="ativo" ${r.ativo ? 'checked' : ''}> Ativo (desmarque para pausar)</label>`}
    <p class="muted small">Mudanças valem para os próximos meses. Lançamentos já criados não mudam.</p>`;
  const rodape = `${novo ? '' : '<button type="button" class="btn danger left" id="r-excluir">Excluir</button>'}
    <button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Salvar</button>`;
  const { d, fechar } = abrirDialogo(novo ? 'Novo gasto recorrente' : 'Editar recorrente', corpo, rodape, {
    onSubmit: async (f) => {
      const fd = new FormData(f);
      const valor = parseMoney(fd.get('valor'));
      const dia = Number(fd.get('dia'));
      const descricao = fd.get('descricao').trim();
      if (!descricao) { toast('Preencha a descrição.'); return false; }
      if (Number.isNaN(valor) || valor <= 0) { toast('Informe um valor válido.'); return false; }
      if (!(dia >= 1 && dia <= 31)) { toast('Dia deve ser de 1 a 31.'); return false; }
      const dados = { id: r.id, descricao, valor, dia_vencimento: dia, categoria_id: Number(fd.get('categoria_id')) };
      if (novo) {
        delete dados.id;
        dados.inicio = fd.get('inicio') + '-01';
      } else {
        dados.ativo = fd.get('ativo') === 'on';
        // ao reativar, não lança os meses em que ficou pausado
        if (dados.ativo && !r.ativo) {
          const mesAnterior = addMonths(currentYM(), -1) + '-01';
          if (!r.gerado_ate || r.gerado_ate < mesAnterior) dados.gerado_ate = mesAnterior;
        }
      }
      await S.db.salvarRecorrente(dados);
      gerados.clear();
      toast('Recorrente salvo.');
      render();
    },
  });
  $('#r-excluir', d)?.addEventListener('click', async () => {
    if (!(await confirmar(`Excluir o recorrente "${esc(r.descricao)}"? Os lançamentos já criados continuam.`, { ok: 'Excluir', perigo: true }))) return;
    try { await S.db.apagarRecorrente(r.id); fechar(); toast('Recorrente excluído.'); render(); } catch (e) { falha(e); }
  });
}

// =============================================================
// Ações (cliques)
// =============================================================
async function acharLancamento(id) {
  // procura no mês exibido; se não achar (ex.: busca), consulta direto
  const { de, ate } = monthRange(S.mes);
  let l = (await S.db.lancamentos(de, ate)).find((x) => x.id === id);
  if (!l) l = (await S.db.buscar({})).find((x) => x.id === id);
  return l;
}

const ACOES = {
  async mes(el) { S.mes = addMonths(S.mes, Number(el.dataset.d)); render(); },
  async ano(el) { S.ano = String(Number(S.ano) + Number(el.dataset.d)); render(); },
  async aba(el) { S.aba = el.dataset.v; render(); },
  async filtro(el) { S.filtro = el.dataset.v; render(); },
  async 'dre-modo'(el) { S.dreModo = el.dataset.v; if (el.dataset.v === 'anual') S.ano = S.mes.slice(0, 4); render(); },
  async 'ver-abertos'() { S.aba = 'despesas'; S.filtro = 'abertos'; },
  async novo() { formLancamento(); },
  async editar(el) { const l = await acharLancamento(Number(el.dataset.id)); if (l) formLancamento(l); },
  async pagar(el) { const l = await acharLancamento(Number(el.dataset.id)); if (l) alternarPago(l); },
  async 'novo-rec'() { formRecorrente(); },
  async 'editar-rec'(el) { const r = (await S.db.recorrentes()).find((x) => x.id === Number(el.dataset.id)); if (r) formRecorrente(r); },
  async tema() { aplicaTema(temaAtual() === 'dark' ? 'light' : 'dark'); },
  async 'ajustes-aba'(el) { S.ajustesAba = el.dataset.v; if (rotaAtual() === 'ajustes') render(); },
  async 'tema-set'(el) { aplicaTema(el.dataset.v); render(); },
  async 'tema-btn'() { aplicaTema(temaAtual() === 'dark' ? 'light' : 'dark'); render(); },
  async sair() { await S.db.signOut(); },
  async recarregar() { render(); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !ACOES[el.dataset.act]) return;
  if (el.tagName !== 'A') e.preventDefault();
  e.stopPropagation();
  ACOES[el.dataset.act](el).catch(falha);
});

// =============================================================
// Início
// =============================================================
async function entrar(session) {
  if (S.user) return;
  S.user = session.user;
  await carregarBase();
  if (!meuPerfil() && !S.db.demo) S.perfis.push({ id: S.user.id, nome: S.user.email });
  telaApp();
  await garantirRecorrentes(currentYM());
  render();
}

function erroAoEntrar(e) {
  console.error(e);
  S.user = null;
  telaLogin('Login feito, mas não foi possível carregar os dados: ' + (e.message || e));
}

function pedirNovaSenha() {
  abrirDialogo('Criar nova senha',
    '<div class="field"><label for="ns">Nova senha</label><input class="input" id="ns" name="senha" type="password" minlength="8" autocomplete="new-password" required></div><p class="muted small">Mínimo de 8 caracteres.</p>',
    '<button type="submit" class="btn primary">Salvar senha</button>',
    {
      onSubmit: async (f) => {
        const s = f.senha.value;
        if (s.length < 8) { toast('Use pelo menos 8 caracteres.'); return false; }
        await S.db.updatePassword(s);
        toast('Senha alterada.');
      },
    });
}

async function iniciar() {
  aplicaTema(localStorage.getItem('sc-tema') || 'light');
  try {
    S.db = await createDb();
  } catch (e) {
    $('#app').innerHTML = `<div class="login"><div class="card"><p class="err">Não foi possível conectar. Verifique a internet e recarregue a página.</p></div></div>`;
    return;
  }
  S.db.onAuth((evento, session) => {
    if (evento === 'PASSWORD_RECOVERY') { pedirNovaSenha(); return; }
    // setTimeout: evita chamar o banco de dentro do aviso de login (recomendação do Supabase)
    if (evento === 'SIGNED_IN' && session && !S.user) setTimeout(() => entrar(session).catch(erroAoEntrar), 0);
    if (evento === 'SIGNED_OUT') { S.user = null; gerados.clear(); telaLogin(); }
  });
  const session = await S.db.session();
  if (session) await entrar(session).catch(erroAoEntrar); else telaLogin();
  window.addEventListener('hashchange', render);
}

iniciar();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
