// mpcontrol: interface
import { createDb } from './db.js';
import { enhance } from './ui.js';
import {
  money, parseMoney, moneyField, todayISO, currentYM, addMonths, monthRange, monthName, monthShort,
  fmtDate, fmtDay, fmtDateTime, daysBetween, esc, sum, pct, MESES_CURTOS,
  vencimentoRecorrente, descreverVencimento,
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
  parceria: nav('<circle cx="8.5" cy="8" r="3.5" class="fill"/><circle cx="16.5" cy="9.5" r="2.8"/><path d="M2.5 20c.6-3.6 3-5.6 6-5.6s5.4 2 6 5.6z" class="fill"/><path d="M15.5 14.6c2.8-.3 5.2 1.4 6 5.4h-4.3"/>'),
  upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>', 'stroke-width="3"'),
  prev: svg('<path d="m15 18-6-6 6-6"/>'),
  next: svg('<path d="m9 18 6-6-6-6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.5"'),
  sol: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  lua: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  sair: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  clip: svg('<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  repete: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
};

const ROTAS = [
  { id: 'painel', nome: 'Painel', icon: I.painel },
  { id: 'lancamentos', nome: 'Lançamentos', icon: I.lanc },
  { id: 'dre', nome: 'DRE', icon: I.dre },
  { id: 'parceria', nome: 'Parceria', icon: I.parceria },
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
      <a class="brand" href="#/painel">${logo()}</a>
      ${nav}
      <div class="spacer"></div>
      <div class="side-foot"><span class="side-user">${esc(meuPerfil()?.nome || '')}</span><button class="btn ghost icon" data-act="tema"></button><button class="btn ghost icon" data-act="sair" title="Sair" aria-label="Sair">${I.sair}</button></div>
    </nav>
    <div>
      <header class="topbar">
        <a class="brand" href="#/painel">${logo()}</a>
        <div class="top-acts"><button class="btn ghost icon" data-act="tema"></button><button class="btn ghost icon" data-act="sair" title="Sair" aria-label="Sair">${I.sair}</button></div>
      </header>
      <main id="view"></main>
    </div>
    <nav class="bottomnav" aria-label="Menu">${nav}</nav>
  </div>`;
  aplicaTema(temaAtual());
}

// Logo: símbolo "ca" + mpcontrol em contornos (ids únicos por cópia na página)
let logoN = 0;
const logo = () => { const id = `mpg${++logoN}`; return `<svg class="logo-full" xmlns="http://www.w3.org/2000/svg" viewBox="0 -1043 9609 1350" role="img" aria-label="mpcontrol"><defs><linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="841" y2="0"><stop offset="0" stop-color="#00CFE3"/><stop offset="1" stop-color="#0BDDA7"/></linearGradient><linearGradient id="${id}t" gradientUnits="userSpaceOnUse" x1="55" y1="0" x2="4966" y2="0"><stop offset="0" stop-color="#00CFE3"/><stop offset="1" stop-color="#0BDDA7"/></linearGradient></defs><path fill="url(#${id}s)" fill-rule="evenodd" transform="translate(0 -1042.9) scale(3.1765)" d="M218.6 424.9 C218.6 424.8 214.3 424.7 209.2 424.5 C198.6 424.3 196.4 424.2 189.7 423.5 C181.1 422.6 173.1 421.2 164.3 419.1 C162.2 418.7 160.0 418.1 159.3 418.0 C158.7 417.8 157.0 417.4 155.7 417.0 C154.3 416.6 152.6 416.2 152.0 416.0 C151.4 415.9 150.4 415.6 149.8 415.4 C149.3 415.2 146.6 414.3 143.8 413.4 C141.1 412.4 138.0 411.4 137.0 411.0 C136.0 410.6 134.8 410.2 134.3 410.0 C133.2 409.6 131.4 408.9 130.2 408.4 C129.6 408.1 128.9 407.8 128.5 407.7 C121.3 404.8 103.8 395.8 98.1 392.0 C97.3 391.4 96.6 391.0 96.5 391.0 C96.4 391.0 94.5 389.8 92.3 388.2 C90.1 386.7 88.0 385.3 87.7 385.2 C86.7 384.5 79.2 378.9 77.2 377.2 C76.1 376.3 74.5 375.0 73.7 374.4 C68.8 370.4 57.2 359.3 52.1 353.7 C38.3 338.4 26.0 319.1 17.5 299.5 C17.3 298.9 16.9 298.1 16.7 297.7 C16.5 297.2 16.0 296.0 15.6 295.0 C15.2 294.0 14.7 292.7 14.5 292.1 C14.2 291.5 14.0 290.9 14.0 290.7 C14.0 290.4 13.8 289.9 13.5 289.4 C13.3 288.9 12.9 288.0 12.7 287.3 C11.9 285.0 10.0 279.1 9.5 277.3 C9.2 276.3 8.8 275.1 8.6 274.5 C8.4 273.9 8.1 273.0 8.0 272.3 C7.8 271.3 7.1 268.6 5.7 263.0 C5.5 262.4 5.0 259.7 4.5 257.2 C4.1 254.6 3.5 251.9 3.3 251.1 C3.2 250.3 3.0 249.2 3.0 248.6 C3.0 248.0 2.8 246.4 2.5 245.2 C2.3 243.9 2.0 241.7 1.9 240.3 C1.7 239.0 1.6 237.4 1.5 236.8 C1.1 233.5 0.9 230.2 0.5 219.4 C0.4 217.2 0.3 215.3 0.3 215.0 C0.3 214.5 0.5 205.3 0.8 196.7 C0.9 194.0 1.2 190.7 1.3 189.3 C1.5 188.0 1.6 186.6 1.6 186.3 C1.6 182.8 4.0 166.0 5.5 158.5 C6.7 152.8 8.6 145.0 9.5 141.8 C11.7 134.3 14.8 125.0 15.6 123.4 C15.8 123.0 16.0 122.5 16.0 122.3 C16.0 122.1 16.2 121.5 16.5 120.9 C16.7 120.3 17.3 119.0 17.7 118.0 C18.1 117.0 18.8 115.3 19.2 114.3 C19.7 113.3 20.3 112.0 20.5 111.5 C20.8 111.0 22.0 108.4 23.3 105.8 C34.4 83.3 48.8 64.7 67.3 49.1 C67.8 48.7 68.5 48.0 69.0 47.6 C73.1 44.1 84.5 36.1 91.2 32.1 C97.7 28.2 108.2 22.9 113.8 20.5 C114.6 20.2 115.6 19.8 116.1 19.5 C116.6 19.2 117.3 19.0 117.5 19.0 C117.7 19.0 118.4 18.8 118.9 18.5 C120.6 17.7 122.1 17.1 122.8 16.9 C123.2 16.8 124.3 16.4 125.3 16.0 C126.3 15.6 127.6 15.2 128.2 15.0 C129.1 14.7 129.9 14.5 132.7 13.5 C133.3 13.3 134.7 12.8 135.8 12.5 C136.9 12.2 138.2 11.8 138.7 11.6 C141.6 10.6 155.0 7.4 160.8 6.3 C162.8 6.0 165.2 5.5 166.2 5.3 C168.8 4.8 181.6 3.1 184.5 2.8 C186.0 2.7 187.5 2.6 188.0 2.5 C195.1 1.6 218.3 1.1 230.0 1.5 C239.0 1.9 242.6 2.1 247.3 2.5 C248.0 2.6 249.6 2.7 251.0 2.8 C254.8 3.1 267.7 4.7 271.3 5.3 C272.3 5.5 273.9 5.7 274.8 5.8 C275.8 6.0 277.5 6.3 278.7 6.5 C279.9 6.8 282.2 7.2 283.8 7.5 C291.3 8.8 301.8 11.4 310.8 14.1 C316.5 15.8 317.5 16.1 318.6 16.5 C319.2 16.8 319.9 17.0 320.3 17.0 C320.6 17.0 321.1 17.2 321.5 17.5 C321.8 17.8 322.4 18.0 322.7 18.0 C323.0 18.0 323.8 18.2 324.4 18.5 C325.0 18.7 326.2 19.2 327.0 19.5 C327.8 19.8 328.9 20.3 329.5 20.5 C330.1 20.7 331.2 21.2 332.0 21.5 C336.5 23.2 349.2 29.5 354.0 32.4 C361.6 37.0 365.7 39.9 372.1 45.3 C379.0 51.1 386.1 59.1 390.2 65.6 C390.9 66.8 391.8 68.1 392.1 68.6 C392.6 69.4 396.4 77.0 397.5 79.5 C398.3 81.2 400.6 88.5 401.2 91.1 C402.2 95.8 402.9 100.2 403.1 103.2 C403.4 107.0 403.4 119.1 403.2 123.2 C402.6 131.9 400.2 142.8 397.5 149.2 C395.9 152.9 395.8 153.1 394.5 155.6 C391.5 161.2 385.3 168.0 380.2 171.3 C378.0 172.6 372.7 175.0 369.8 175.9 C360.1 178.9 351.2 178.9 341.2 176.0 C339.9 175.6 338.5 175.2 338.0 175.1 C337.5 175.0 336.9 174.7 336.5 174.5 C336.1 174.2 335.7 174.0 335.4 174.0 C334.7 174.0 328.0 170.7 324.8 168.7 C316.2 163.4 307.1 154.5 302.8 147.2 C301.9 145.7 299.0 139.8 298.7 138.7 C296.9 133.4 296.6 130.9 296.6 121.0 C296.7 113.0 296.9 106.0 297.5 98.7 C297.6 98.0 297.7 95.9 297.8 93.8 C297.9 91.8 298.2 89.0 298.3 87.5 C298.5 86.0 298.6 84.6 298.6 84.3 C298.6 84.1 298.7 82.6 298.8 81.0 C298.9 79.4 299.1 77.2 299.2 76.0 C299.3 74.8 299.4 73.2 299.5 72.5 C299.5 71.8 299.7 69.8 299.8 68.2 C300.0 65.3 300.1 64.0 300.6 59.5 C300.8 56.8 300.7 55.3 300.2 51.0 C299.9 49.2 298.9 45.5 298.2 44.1 C297.5 42.7 295.5 40.4 294.6 39.9 C292.8 38.8 290.2 39.5 288.1 41.7 C286.3 43.6 283.3 49.1 281.5 54.0 C281.2 54.8 280.7 56.0 280.5 56.6 C280.2 57.2 280.0 57.9 280.0 58.2 C280.0 58.4 279.8 59.1 279.5 59.7 C279.0 61.1 278.4 62.7 277.8 64.8 C277.2 67.0 277.2 67.0 274.8 75.5 C274.6 76.4 274.0 78.7 273.7 80.5 C273.3 82.3 272.8 84.6 272.7 85.5 C272.5 86.4 272.2 88.3 272.1 89.8 C271.9 92.7 271.0 94.4 269.8 94.6 C268.7 94.8 265.7 93.2 263.5 91.3 C262.4 90.4 258.6 86.8 255.0 83.4 C248.2 76.8 243.5 72.7 238.5 68.8 C235.6 66.5 231.4 63.5 230.3 62.8 C230.0 62.6 227.6 61.3 225.1 59.7 C222.6 58.2 220.2 56.8 219.9 56.6 C218.7 56.0 210.5 51.9 209.5 51.5 C206.2 50.0 204.9 49.5 202.3 48.5 C201.5 48.2 200.5 47.8 200.0 47.6 C198.6 47.1 192.6 45.1 190.3 44.5 C189.1 44.2 187.5 43.7 186.7 43.5 C185.8 43.3 184.3 42.8 183.2 42.5 C182.1 42.2 180.7 41.8 180.2 41.7 C179.2 41.4 176.9 40.8 171.3 39.5 C170.1 39.2 168.7 39.0 168.1 39.0 C167.5 39.0 166.6 38.8 166.1 38.7 C164.7 38.1 158.5 38.2 155.7 38.8 C148.7 40.3 142.2 45.4 137.1 53.3 C135.8 55.2 132.8 61.2 131.5 64.2 C131.3 64.7 130.8 65.7 130.5 66.4 C130.2 67.1 130.0 67.9 130.0 68.3 C130.0 68.6 129.8 69.1 129.5 69.5 C129.2 69.8 129.0 70.5 129.0 70.9 C129.0 71.3 128.8 72.1 128.5 72.7 C127.8 74.5 126.4 79.7 125.5 84.0 C125.2 85.4 124.8 87.1 124.7 87.8 C124.3 89.2 123.4 94.7 123.2 96.5 C122.0 105.3 121.4 110.5 121.2 113.5 C121.1 115.0 120.9 117.2 120.8 118.5 C120.7 119.8 120.6 122.4 120.5 124.3 C120.3 128.8 120.3 153.2 120.5 157.2 C120.9 165.8 121.3 170.4 121.5 172.3 C121.5 172.8 121.7 174.3 121.8 175.7 C121.9 177.0 122.2 179.4 122.4 181.0 C122.5 182.6 122.8 185.3 123.0 187.0 C123.2 188.7 123.5 190.6 123.7 191.1 C123.9 191.7 124.0 192.6 124.0 193.2 C124.0 195.5 126.8 209.5 128.6 215.8 C129.4 219.0 132.0 226.8 132.6 227.9 C133.9 230.4 134.4 231.3 135.0 232.3 C136.1 234.3 141.9 246.0 142.7 248.0 C143.0 249.0 143.5 250.1 143.6 250.5 C145.7 255.4 147.8 262.7 149.2 269.8 C150.7 277.2 150.9 281.9 150.5 292.5 C150.3 297.5 150.3 303.2 150.5 309.0 C150.6 311.5 150.7 313.9 150.7 314.3 C150.7 315.4 151.6 324.8 151.8 326.6 C151.9 327.4 152.1 328.6 152.1 329.2 C152.5 332.6 154.2 342.1 155.0 345.5 C155.9 349.4 156.4 351.4 157.0 353.5 C157.4 354.8 157.8 356.4 158.0 357.0 C158.3 358.1 158.4 358.6 160.0 362.7 C160.4 363.7 160.8 364.9 161.0 365.4 C161.1 365.8 161.4 366.5 161.6 366.9 C161.8 367.2 162.5 368.6 163.2 370.0 C165.6 374.7 166.4 376.0 168.7 378.2 C170.6 380.0 171.7 380.7 174.0 381.5 C176.7 382.4 184.5 383.2 184.9 382.6 C185.0 382.5 184.4 381.5 183.6 380.4 C180.8 376.8 178.3 372.0 177.8 369.5 C177.5 367.9 178.1 368.0 180.0 369.6 C180.8 370.3 183.0 372.0 184.8 373.5 C186.7 374.9 189.2 377.0 190.5 378.0 C191.8 379.0 193.7 380.5 194.7 381.3 L196.6 382.7 L202.1 382.8 C205.7 382.8 207.7 382.7 207.7 382.5 C207.7 382.3 205.6 380.1 203.0 377.5 C198.4 372.9 195.7 369.9 195.7 369.3 C195.7 368.8 196.9 369.0 197.3 369.5 C197.6 369.8 197.9 370.0 198.0 370.0 C198.3 370.0 201.2 371.7 204.0 373.4 C204.7 373.8 219.3 381.0 220.5 381.5 C221.0 381.8 222.1 382.2 222.8 382.6 C224.0 383.1 225.0 383.2 230.3 383.1 C234.1 383.1 236.5 382.9 236.7 382.7 C237.0 382.5 236.3 382.0 234.3 381.0 C232.8 380.2 231.0 379.4 230.5 379.0 C230.0 378.7 228.6 378.0 227.5 377.4 C226.4 376.8 224.1 375.4 222.4 374.4 C220.7 373.3 219.1 372.3 218.7 372.2 C215.1 370.0 206.3 363.7 201.5 359.6 C196.0 355.0 188.7 346.9 186.2 342.7 C183.8 338.4 182.5 335.0 181.8 331.3 C181.4 329.1 181.5 328.8 181.9 328.2 C182.2 327.9 182.6 327.7 182.8 327.7 C183.3 327.7 184.8 328.8 187.7 331.4 C189.1 332.6 190.6 333.9 191.2 334.4 C191.7 334.8 193.5 336.2 195.2 337.5 C196.8 338.8 199.2 340.6 200.5 341.5 C204.3 344.2 210.1 348.0 210.2 348.0 C210.2 348.0 211.0 348.4 211.8 349.0 C212.6 349.6 213.3 350.0 213.5 350.0 C213.6 350.0 214.2 350.4 214.9 350.9 C215.6 351.3 216.5 351.9 216.8 352.0 C217.2 352.2 218.4 352.9 219.5 353.5 C221.4 354.6 233.3 360.6 235.5 361.5 C236.0 361.8 237.5 362.4 238.8 363.0 C240.0 363.5 241.1 364.0 241.3 364.0 C241.5 364.0 242.0 364.2 242.6 364.5 C243.1 364.7 244.1 365.2 244.9 365.5 C245.7 365.8 246.9 366.2 247.7 366.5 C251.2 367.8 253.6 368.7 254.8 369.0 C255.4 369.2 256.3 369.4 256.8 369.6 C266.2 372.8 280.6 375.8 292.0 377.1 C298.6 377.9 298.7 377.9 308.2 378.2 C316.6 378.4 317.1 378.4 327.7 377.0 C329.9 376.7 332.2 376.3 335.3 375.5 C339.0 374.6 339.8 374.5 341.3 374.8 C344.9 375.5 347.1 378.5 347.1 382.4 C347.1 384.1 346.9 384.9 346.2 385.9 C345.5 387.1 342.9 389.2 341.0 390.1 C340.4 390.4 339.8 390.8 337.8 392.0 C337.1 392.5 336.3 393.0 336.0 393.1 C335.7 393.2 334.6 393.9 333.5 394.5 C331.6 395.6 317.6 402.6 315.5 403.5 C314.9 403.7 314.1 404.1 313.7 404.3 C313.2 404.4 312.2 404.9 311.3 405.3 C310.5 405.6 309.2 406.2 308.3 406.5 C307.5 406.8 306.4 407.3 305.8 407.5 C305.3 407.8 303.9 408.3 302.8 408.6 C301.7 409.0 300.0 409.6 299.0 410.0 C298.0 410.4 296.7 410.8 296.2 411.0 C294.9 411.4 293.1 412.0 291.7 412.5 C291.1 412.8 290.4 413.0 290.2 413.0 C289.9 413.0 288.3 413.4 286.6 414.0 C283.8 414.8 282.4 415.2 277.5 416.5 C273.7 417.5 265.6 419.3 259.5 420.5 C255.1 421.3 244.9 422.8 241.0 423.2 C239.8 423.3 238.5 423.4 238.0 423.5 C234.9 423.8 227.5 424.3 222.8 424.5 C221.4 424.5 219.9 424.7 219.5 424.8 C219.1 424.9 218.7 424.9 218.6 424.9 Z M543.6 422.9 C543.6 422.8 538.5 422.7 532.3 422.6 C526.2 422.6 520.3 422.5 519.3 422.3 C518.3 422.2 516.6 422.0 515.5 421.9 C511.4 421.5 505.3 420.4 500.3 419.2 C494.1 417.6 487.3 415.5 485.4 414.4 C485.0 414.2 484.6 414.0 484.4 414.0 C483.9 414.0 476.3 410.5 474.3 409.3 C467.5 405.4 464.2 403.2 460.3 400.2 C457.0 397.6 455.9 396.6 450.3 390.9 C443.4 384.0 439.1 378.3 433.8 369.2 C433.2 368.2 429.0 359.7 428.5 358.5 C428.3 357.9 427.9 357.1 427.7 356.7 C426.7 354.2 424.6 348.5 424.0 346.5 C423.8 345.9 423.4 344.4 423.0 343.2 C421.7 338.4 420.2 332.1 419.8 329.1 C419.6 327.6 419.7 327.2 420.2 326.6 C420.5 326.3 421.0 326.0 421.2 326.0 C421.5 326.0 422.2 325.8 422.7 325.5 C423.4 325.1 424.6 325.0 426.6 325.0 C430.6 325.0 432.1 325.6 435.7 329.3 C438.3 331.9 439.6 333.5 444.0 339.0 C446.7 342.5 458.2 353.7 462.3 357.1 C467.9 361.6 473.4 365.2 478.0 367.3 C478.8 367.7 479.8 368.2 480.1 368.4 C481.4 369.1 486.9 370.7 489.4 371.2 C492.7 371.8 495.5 371.3 497.0 370.0 C497.9 369.2 498.0 368.8 498.0 367.3 C498.0 365.8 497.5 364.1 496.6 362.7 C496.5 362.4 496.2 361.8 496.0 361.3 C495.6 360.5 491.8 355.4 486.5 348.7 C482.3 343.3 475.2 334.0 473.2 331.2 C462.5 316.0 457.9 308.0 455.7 301.0 C454.7 297.7 455.7 292.3 458.2 287.3 C459.6 284.7 460.6 283.2 465.2 277.2 C467.4 274.3 469.5 271.5 469.8 271.0 C473.1 266.7 480.3 258.1 489.0 248.1 C496.3 239.8 514.9 221.7 521.2 216.8 C522.1 216.1 525.5 213.4 528.7 210.8 C536.1 204.9 542.1 200.3 547.1 196.7 C549.3 195.1 551.8 193.3 552.8 192.6 L554.5 191.3 L555.2 192.1 C555.7 192.5 556.0 192.9 556.0 193.1 C556.0 193.2 557.1 195.2 558.4 197.4 C564.2 207.2 572.9 216.8 582.7 224.6 C585.6 226.9 591.3 231.0 591.6 231.0 C591.7 231.0 592.3 231.5 593.0 232.0 C593.7 232.5 594.3 233.0 594.4 233.0 C594.5 233.0 595.5 233.6 596.6 234.3 C597.7 235.1 599.0 235.8 599.4 236.0 C599.8 236.2 601.1 236.9 602.2 237.5 C604.3 238.7 615.1 244.1 617.8 245.3 C618.8 245.7 619.9 246.2 620.5 246.5 C621.1 246.7 622.2 247.2 623.0 247.5 C623.8 247.8 624.8 248.2 625.1 248.4 C626.3 249.0 635.9 252.2 639.8 253.3 C653.0 257.0 664.4 258.7 674.7 258.7 C684.7 258.7 688.5 257.0 684.2 254.3 C681.3 252.4 681.2 252.3 680.7 252.1 C679.5 251.6 676.3 248.9 674.0 246.4 C671.7 244.1 669.0 240.2 669.0 239.3 C669.0 239.2 668.8 238.6 668.5 238.1 C667.0 235.0 666.7 231.6 666.8 219.5 C666.9 208.4 666.6 204.2 665.0 198.7 C664.6 197.3 664.2 195.6 664.0 195.0 C663.9 194.4 663.5 193.2 663.2 192.5 C660.4 185.7 660.4 185.7 651.8 174.6 C648.5 170.4 647.6 168.0 647.6 163.2 C647.5 155.4 649.0 152.8 659.0 142.5 C661.0 140.5 663.2 137.9 664.1 136.7 C667.1 132.3 669.6 125.7 670.2 120.7 C670.3 119.5 670.5 118.2 670.5 117.8 C670.7 116.9 670.7 108.1 670.5 106.5 C670.4 105.8 670.3 102.6 670.1 99.4 C670.0 94.8 670.0 93.2 670.5 90.9 C671.6 85.1 673.9 81.1 678.9 76.0 C682.5 72.3 682.9 71.4 681.5 69.8 C679.3 67.1 672.0 65.5 662.0 65.5 C657.5 65.5 650.7 66.0 647.8 66.5 C647.5 66.6 646.0 66.8 644.7 67.0 C642.3 67.3 641.3 67.5 636.7 68.5 C633.4 69.3 628.1 70.8 626.4 71.5 C625.8 71.8 625.1 72.0 624.9 72.0 C624.6 72.0 623.7 72.3 622.8 72.7 C621.9 73.1 620.8 73.5 620.3 73.7 C619.9 73.9 619.1 74.3 618.5 74.5 C617.3 75.0 612.7 77.3 612.0 77.7 C601.9 83.5 596.6 87.3 586.7 96.0 C585.7 96.8 583.8 98.4 582.5 99.5 C581.2 100.6 580.1 101.5 580.0 101.6 C579.9 101.8 578.0 103.4 575.8 105.3 C566.0 113.9 559.3 121.4 554.8 128.8 C554.6 129.2 553.6 131.0 552.7 132.8 C551.2 135.8 550.7 136.4 548.2 138.5 C545.7 140.7 539.7 145.3 538.2 146.2 C537.4 146.7 530.5 150.9 529.7 151.3 C527.6 152.6 520.1 156.0 519.6 156.0 C519.3 156.0 518.9 156.2 518.5 156.4 C517.8 156.9 509.6 159.6 506.2 160.5 C496.7 162.9 485.4 163.9 475.0 163.2 C471.5 163.0 465.5 161.5 463.1 160.4 C458.7 158.3 457.5 157.6 455.3 156.0 C451.4 153.0 448.3 149.2 446.0 144.5 C444.2 140.8 444.2 140.6 443.5 138.5 C443.2 137.4 442.7 135.9 442.5 135.2 C442.2 134.4 442.0 133.5 442.0 133.1 C442.0 132.8 441.8 131.7 441.5 130.7 C441.3 129.7 441.0 127.9 440.9 126.8 C440.8 125.7 440.6 124.3 440.5 123.7 C440.1 121.7 440.1 120.7 439.8 114.5 C439.7 111.2 439.6 106.9 439.7 105.0 C439.7 103.1 439.7 101.2 439.7 100.8 C439.7 99.3 440.4 92.4 440.7 90.7 C441.7 85.0 442.8 80.4 443.5 78.7 C443.8 78.1 444.0 77.4 444.0 77.2 C444.0 76.9 444.2 76.1 444.5 75.4 C444.8 74.7 445.2 73.9 445.3 73.5 C447.6 67.5 451.1 61.5 456.0 54.8 C458.0 52.1 463.3 46.4 466.2 43.8 C467.6 42.6 469.0 41.4 469.2 41.2 C469.5 40.8 469.9 40.6 473.5 37.7 C476.0 35.8 482.1 31.7 483.3 31.1 C483.6 31.0 484.1 30.7 484.3 30.5 C485.9 29.2 502.4 21.0 503.4 21.0 C503.6 21.0 504.1 20.8 504.6 20.5 C505.1 20.3 506.2 19.8 507.0 19.5 C507.8 19.2 508.9 18.7 509.4 18.5 C510.0 18.2 510.6 18.0 510.9 18.0 C511.2 18.0 511.8 17.8 512.3 17.5 C512.8 17.3 515.3 16.4 518.0 15.5 C522.6 14.1 523.9 13.7 527.8 12.6 C531.0 11.6 536.4 10.3 539.9 9.5 C541.2 9.2 543.3 8.8 544.6 8.5 C548.7 7.6 552.2 7.0 561.0 5.5 C566.1 4.6 571.9 3.9 582.2 2.8 C583.3 2.7 584.6 2.6 585.2 2.5 C587.1 2.3 590.9 2.0 593.7 1.8 C597.7 1.6 601.5 1.4 604.0 1.2 C610.6 0.7 632.2 0.5 642.8 0.8 C653.9 1.2 665.6 2.2 675.8 3.7 C680.4 4.4 681.4 4.5 686.5 5.5 C691.7 6.6 700.7 8.7 703.4 9.7 C704.0 9.9 706.1 10.5 708.0 11.2 C709.9 11.8 712.3 12.6 713.3 13.0 C714.3 13.4 715.6 13.8 716.0 14.0 C716.5 14.1 717.2 14.4 717.5 14.6 C717.9 14.8 718.7 15.1 719.3 15.4 C724.4 17.5 732.5 21.8 737.5 25.0 C746.9 30.9 758.8 42.3 765.1 51.3 C767.1 54.1 769.8 58.3 770.8 60.0 C772.0 62.1 776.7 71.6 777.5 73.3 C777.8 74.2 778.3 75.3 778.5 75.8 C778.7 76.4 779.2 77.5 779.5 78.2 C780.8 81.8 781.1 82.6 781.5 83.6 C781.8 84.2 782.0 84.9 782.0 85.2 C782.0 85.4 782.2 86.1 782.5 86.7 C782.9 87.8 783.1 88.5 784.4 93.2 C785.5 96.9 786.7 101.8 787.5 105.3 C788.9 112.4 789.8 117.3 790.2 120.2 C790.3 121.1 790.5 122.5 790.7 123.3 C791.0 124.7 791.7 131.4 792.2 136.2 C792.3 137.3 792.4 138.5 792.5 139.0 C792.6 140.1 793.0 144.6 793.2 147.8 C793.3 149.3 793.4 151.6 793.5 153.0 C794.2 162.6 794.4 175.2 794.4 244.2 C794.5 280.5 794.6 311.1 794.8 312.2 C795.2 316.2 796.5 321.9 797.5 324.3 C797.8 324.9 798.0 325.5 798.0 325.7 C798.0 326.4 801.1 332.5 802.6 334.8 C804.8 338.2 806.6 340.4 810.5 344.2 C813.5 347.2 815.1 348.6 821.3 354.0 C828.8 360.4 832.2 363.9 834.8 367.8 C837.5 371.9 839.6 377.0 840.2 381.2 C840.3 382.1 840.5 383.1 840.6 383.5 C841.0 385.7 840.9 392.0 840.4 394.0 C838.5 402.4 833.3 408.5 824.0 413.0 C819.0 415.5 818.4 415.8 816.0 416.5 C812.2 417.7 811.4 417.9 809.5 418.4 C808.4 418.7 806.9 419.1 806.2 419.3 C804.6 419.7 799.0 420.7 797.2 420.9 C796.4 421.0 794.3 421.2 792.5 421.5 C789.4 421.9 785.2 422.3 780.7 422.5 C778.6 422.6 757.6 422.6 755.3 422.5 C745.0 422.1 731.7 420.0 723.3 417.5 C720.0 416.5 715.3 414.8 714.4 414.4 C714.1 414.2 713.3 413.8 712.6 413.5 C709.8 412.3 708.7 411.8 705.6 409.9 C699.2 406.2 693.1 401.1 687.9 395.0 C682.0 388.2 679.4 385.8 675.6 384.0 C673.7 383.0 673.3 382.9 669.9 383.0 C662.4 383.0 658.1 384.8 642.5 394.1 C637.7 396.9 632.9 399.8 631.7 400.5 C629.6 401.6 619.5 406.6 617.5 407.5 C616.9 407.7 615.8 408.3 614.8 408.7 C613.9 409.1 612.9 409.5 612.6 409.7 C612.3 409.9 611.7 410.0 611.4 410.0 C611.1 410.0 610.5 410.2 610.2 410.5 C609.8 410.8 609.2 411.0 608.8 411.0 C608.4 411.0 608.0 411.2 607.8 411.4 C607.6 411.6 606.9 411.8 606.3 412.0 C605.2 412.3 604.5 412.5 601.7 413.5 C601.0 413.7 599.5 414.2 598.3 414.5 C597.1 414.8 595.6 415.3 594.8 415.5 C593.1 416.0 590.6 416.7 588.8 417.0 C588.1 417.1 586.1 417.6 584.5 417.9 C580.4 418.9 570.0 420.6 566.7 420.9 C565.7 421.0 563.6 421.2 562.2 421.4 C560.7 421.5 559.1 421.7 558.5 421.8 C557.3 422.0 550.3 422.4 547.2 422.5 C545.9 422.5 544.6 422.7 544.3 422.8 C544.0 422.9 543.7 422.9 543.6 422.9 Z M143.2 137.1 C141.7 136.9 138.7 135.1 137.8 133.7 C136.3 131.5 136.0 130.5 135.9 128.1 C135.9 124.4 137.6 121.5 141.0 119.7 C143.1 118.6 147.3 118.6 149.2 119.7 C152.8 121.7 154.2 124.1 154.1 128.2 C154.1 131.2 153.5 132.8 151.6 134.5 C149.3 136.7 146.8 137.4 143.2 137.1 Z"/><path fill="currentColor" transform="translate(3048.8 0) scale(1.3210)" d="M55 0V-546H195V-413L180 -435Q192 -498 238.0 -528.0Q284 -558 348 -558Q416 -558 467.5 -523.5Q519 -489 532 -431L489 -427Q516 -494 566.0 -526.0Q616 -558 683 -558Q742 -558 787.5 -532.0Q833 -506 859.0 -459.5Q885 -413 885 -351V0H735V-319Q735 -351 723.5 -374.0Q712 -397 691.0 -410.0Q670 -423 640 -423Q611 -423 589.5 -410.0Q568 -397 556.5 -374.0Q545 -351 545 -319V0H395V-319Q395 -351 383.5 -374.0Q372 -397 351.0 -410.0Q330 -423 300 -423Q271 -423 249.5 -410.0Q228 -397 216.5 -374.0Q205 -351 205 -319V0ZM964 200V-546H1104V-442L1091 -472Q1118 -513 1164.5 -535.5Q1211 -558 1271 -558Q1349 -558 1412.0 -520.0Q1475 -482 1512.0 -417.5Q1549 -353 1549 -273Q1549 -194 1512.5 -129.0Q1476 -64 1413.0 -26.0Q1350 12 1270 12Q1214 12 1166.5 -8.5Q1119 -29 1090 -69L1114 -100V200ZM1252 -123Q1294 -123 1326.0 -142.0Q1358 -161 1376.0 -195.0Q1394 -229 1394 -273Q1394 -317 1376.0 -350.5Q1358 -384 1326.0 -403.5Q1294 -423 1252 -423Q1212 -423 1180.5 -404.0Q1149 -385 1131.5 -351.0Q1114 -317 1114 -273Q1114 -229 1131.5 -195.0Q1149 -161 1180.5 -142.0Q1212 -123 1252 -123ZM1885 12Q1803 12 1737.5 -25.5Q1672 -63 1633.5 -128.0Q1595 -193 1595 -274Q1595 -355 1633.0 -419.5Q1671 -484 1737.0 -521.0Q1803 -558 1885 -558Q1946 -558 1998.0 -537.0Q2050 -516 2087.0 -478.5Q2124 -441 2140 -390L2010 -334Q1996 -375 1962.5 -399.0Q1929 -423 1885 -423Q1846 -423 1815.5 -404.0Q1785 -385 1767.5 -351.0Q1750 -317 1750 -273Q1750 -229 1767.5 -195.0Q1785 -161 1815.5 -142.0Q1846 -123 1885 -123Q1930 -123 1963.0 -147.0Q1996 -171 2010 -212L2140 -155Q2125 -107 2088.0 -69.0Q2051 -31 1999.0 -9.5Q1947 12 1885 12ZM2479 12Q2398 12 2331.5 -25.0Q2265 -62 2225.5 -126.5Q2186 -191 2186 -273Q2186 -356 2225.5 -420.0Q2265 -484 2331.5 -521.0Q2398 -558 2479 -558Q2560 -558 2626.0 -521.0Q2692 -484 2731.5 -420.0Q2771 -356 2771 -273Q2771 -191 2731.5 -126.5Q2692 -62 2626.0 -25.0Q2560 12 2479 12ZM2479 -123Q2520 -123 2550.5 -142.0Q2581 -161 2598.5 -195.0Q2616 -229 2616 -273Q2616 -317 2598.5 -350.5Q2581 -384 2550.5 -403.5Q2520 -423 2479 -423Q2438 -423 2407.0 -403.5Q2376 -384 2358.5 -350.5Q2341 -317 2341 -273Q2341 -229 2358.5 -195.0Q2376 -161 2407.0 -142.0Q2438 -123 2479 -123ZM2839 0V-546H2979V-438L2971 -462Q2990 -511 3032.5 -534.5Q3075 -558 3132 -558Q3194 -558 3240.5 -532.0Q3287 -506 3313.0 -459.5Q3339 -413 3339 -351V0H3189V-319Q3189 -351 3176.5 -374.0Q3164 -397 3141.5 -410.0Q3119 -423 3089 -423Q3060 -423 3037.0 -410.0Q3014 -397 3001.5 -374.0Q2989 -351 2989 -319V0ZM3681 6Q3582 6 3527.5 -47.5Q3473 -101 3473 -197V-416H3381V-546H3386Q3428 -546 3450.5 -567.0Q3473 -588 3473 -630V-670H3623V-546H3751V-416H3623V-207Q3623 -179 3633.0 -160.5Q3643 -142 3664.0 -133.0Q3685 -124 3716 -124Q3723 -124 3732.0 -125.0Q3741 -126 3751 -127V0Q3736 2 3717.0 4.0Q3698 6 3681 6ZM3819 0V-546H3959V-415L3949 -434Q3967 -503 4008.5 -527.5Q4050 -552 4107 -552H4139V-422H4092Q4037 -422 4003.0 -388.5Q3969 -355 3969 -294V0ZM4456 12Q4375 12 4308.5 -25.0Q4242 -62 4202.5 -126.5Q4163 -191 4163 -273Q4163 -356 4202.5 -420.0Q4242 -484 4308.5 -521.0Q4375 -558 4456 -558Q4537 -558 4603.0 -521.0Q4669 -484 4708.5 -420.0Q4748 -356 4748 -273Q4748 -191 4708.5 -126.5Q4669 -62 4603.0 -25.0Q4537 12 4456 12ZM4456 -123Q4497 -123 4527.5 -142.0Q4558 -161 4575.5 -195.0Q4593 -229 4593 -273Q4593 -317 4575.5 -350.5Q4558 -384 4527.5 -403.5Q4497 -423 4456 -423Q4415 -423 4384.0 -403.5Q4353 -384 4335.5 -350.5Q4318 -317 4318 -273Q4318 -229 4335.5 -195.0Q4353 -161 4384.0 -142.0Q4415 -123 4456 -123ZM4816 0V-757H4966V0Z"/></svg>`; };

const ULTIMO_EMAIL = 'mpc-ultimo-email';
const IC_ENTRAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>';
const IC_SETA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';

function telaLogin(msg = '', etapa = 'form', emailPre = '') {
  const ultimo = localStorage.getItem(ULTIMO_EMAIL) || '';
  const email0 = emailPre || ultimo;
  const demo = S.db.demo ? '<div class="banner">Modo demonstração: os dados ficam só neste navegador.</div>' : '';
  const corpo = `${demo}
    <form id="login" class="login-form">
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <div class="field fl"><input class="input" id="email" type="email" autocomplete="username" placeholder=" " value="${esc(email0)}" ${S.db.demo ? '' : 'required'}><label for="email">E-mail</label>${ultimo ? `<span class="selo" id="selo-ultimo"${email0 === ultimo ? '' : ' hidden'}>Último acesso</span>` : ''}</div>
      <div class="field fl"><input class="input" id="senha" type="password" autocomplete="current-password" placeholder=" " ${S.db.demo ? '' : 'required'}><label for="senha">Senha</label></div>
      <div class="login-acoes">
        ${S.db.demo ? '<span></span>' : '<span class="login-ajuda">Esqueceu a senha? <a href="#" id="esqueci" class="esqueci">Recuperar</a></span>'}
        <button class="btn login-entrar" type="submit">${IC_ENTRAR}<span>Entrar</span></button>
      </div>
    </form>`;
  $('#app').innerHTML = `<div class="login">
    <img class="login-mark" src="assets/mercadao-marca.svg" alt="" aria-hidden="true">
    <div class="login-wrap">
      <div class="login-band"><div class="brand">${logo()}</div></div>
      <div class="card">${corpo}</div>
    </div>
    <p class="login-foot">© ${new Date().getFullYear()} Mercadão da Pesca</p></div>`;

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => (email0 ? $('#senha') : $('#email'))?.focus(), 0);
  $('#email')?.addEventListener('input', (e) => { const sl = $('#selo-ultimo'); if (sl) sl.hidden = e.target.value.trim() !== ultimo; });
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
  const [lanc, rec, acs] = await Promise.all([
    S.db.lancamentos(monthRange(ant).de, monthRange(ym).ate),
    S.db.receitas(`${ant}-01`, `${ym}-01`),
    S.db.acertos(`${ym}-01`, `${ym}-01`).catch(() => []),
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
  const repasse = sum(acs, (a) => calcAcerto(a).repasseDre);
  const resultado = receita - total - repasse;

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
  const nota = '<p class="muted small">Despesas pela data de vencimento (pagas e a pagar). Receitas pelo mês informado em Lançamentos › Receitas. Repasses da parceria pelo acerto do mês (Parceria › Acertos).</p>';

  if (modo === 'mensal') {
    const ym = S.mes, ant = addMonths(ym, -1);
    await garantirRecorrentes(ym);
    const [lanc, rec, acs] = await Promise.all([
      S.db.lancamentos(monthRange(ant).de, monthRange(ym).ate),
      S.db.receitas(`${ant}-01`, `${ym}-01`),
      S.db.acertos(`${ant}-01`, `${ym}-01`).catch(() => []),
    ]);
    const cols = [ym, ant];
    const dados = montaDre(lanc, rec, cols, acs);
    const r0 = dados.receita[ym];
    const linha = (cls, nome, vals, mostraPct = true) => `<tr class="${cls}"><td>${nome}</td>
      <td class="v">${money(vals[ym])}</td><td class="pct">${mostraPct ? pct(vals[ym], r0) : ''}</td><td class="v muted">${money(vals[ant])}</td></tr>`;
    return head + `<div class="table-scroll"><table class="dre">
      <thead><tr><th>Conta</th><th>${monthShort(ym)}</th><th>% receita</th><th>${monthShort(ant)}</th></tr></thead><tbody>
      ${linha('group', 'Receita bruta', dados.receita, false)}
      ${dados.canais.map((c) => linha('sub', esc(c.nome), c.vals)).join('')}
      ${linha('group', '(−) Custos e despesas', dados.custo)}
      ${dados.cats.map((c) => linha('sub', `<span class="tag" style="color:inherit"><i class="dot" style="background:${esc(c.cor)}"></i>${esc(c.nome)}</span>`, c.vals)).join('')}
      ${dados.parceria ? linha('group', '(−) Repasses da parceria', dados.parceria.total) + dados.parceria.linhas.map((x) => linha('sub', x.nome, x.vals)).join('') : ''}
      <tr class="total"><td>(=) Resultado</td><td class="v ${cor(dados.resultado[ym])}">${money(dados.resultado[ym])}</td>
        <td class="pct">${r0 ? 'margem ' + pct(dados.resultado[ym], r0) : ''}</td><td class="v ${cor(dados.resultado[ant])}">${money(dados.resultado[ant])}</td></tr>
      </tbody></table></div>${nota}`;
  }

  const ano = S.ano;
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
  await garantirRecorrentes(currentYM() < meses[11] ? currentYM() : meses[11]);
  const [lanc, rec, acs] = await Promise.all([S.db.lancamentos(`${ano}-01-01`, `${ano}-12-31`), S.db.receitas(`${ano}-01-01`, `${ano}-12-01`), S.db.acertos(`${ano}-01-01`, `${ano}-12-01`).catch(() => [])]);
  const dados = montaDre(lanc, rec, meses, acs);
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
    ${dados.parceria ? linha('group', '(−) Repasses da parceria', dados.parceria.total) + dados.parceria.linhas.map((x) => linha('sub', x.nome, x.vals)).join('') : ''}
    <tr class="total"><td>(=) Resultado</td>${meses.map((m) => {
      const v = dados.resultado[m];
      return `<td class="v ${cor(v)}">${v ? moneyField(v) : '<span class="muted">–</span>'}</td>`;
    }).join('')}<td class="v ${cor(resTot)}">${moneyField(resTot)}</td></tr>
    </tbody></table></div>
    <p class="small" style="margin-top:12px">${recTot ? `Margem no ano: <b class="${cor(resTot)}">${pct(resTot, recTot)}</b>` : ''}</p>${nota}`;
};
const cor = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

function montaDre(lanc, rec, meses, acertos = []) {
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
  // acertos da parceria: custo dos produtos + parte dos dois sócios saem do resultado
  let parceria = null;
  const acs = acertos.filter((a) => a.competencia.slice(0, 7) in receita);
  if (acs.length) {
    const tot = zero(), cus = zero(), soc = zero(), usu = zero();
    for (const a of acs) {
      const m = a.competencia.slice(0, 7), c = calcAcerto(a);
      tot[m] += c.repasseDre; cus[m] += c.custo; soc[m] += c.socio; usu[m] += c.usuario;
    }
    parceria = { total: tot, linhas: [
      { nome: `Custo dos produtos do ${PARC.socio}`, vals: cus },
      { nome: `Lucro do ${PARC.socio}`, vals: soc },
      { nome: nomeUsuario() === 'Você' ? 'Seu lucro' : `Lucro de ${esc(nomeUsuario())}`, vals: usu },
    ] };
  }
  const resultado = Object.fromEntries(meses.map((m) => [m, receita[m] - custo[m] - (parceria ? parceria.total[m] : 0)]));
  const ordemCanal = (id) => S.canais.findIndex((c) => c.id === id);
  const ordemCat = (id) => S.categorias.findIndex((c) => c.id === id);
  return {
    receita, custo, resultado, parceria,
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

// ---------- Parceria (produtos do sócio, acertos e aportes) ----------
const PARC = { socio: 'Lucas', categoria: 'Lucas Vares' };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const nomeUsuario = () => S.perfis.find((p) => !new RegExp(PARC.socio, 'i').test(p.nome || ''))?.nome || 'Você';

// lucro = faturamento − custos de venda − custo dos produtos; divisão pelos percentuais do acerto
function calcAcerto(a) {
  const custo = r2(a.custo_produtos);
  const lucro = r2(Number(a.faturamento) - Number(a.custos_venda) - custo);
  const socio = r2(lucro * Number(a.pct_socio) / 100);
  const usuario = r2(lucro * Number(a.pct_usuario) / 100);
  const empresa = r2(lucro - socio - usuario);
  return { custo, lucro, socio, usuario, empresa, repasseSocio: r2(custo + socio), repasseDre: r2(custo + socio + usuario) };
}

VIEWS.parceria = async () => {
  const aba = S.parcAba || 'acertos';
  const abas = `<div class="seg" role="tablist">
      <button class="${aba === 'acertos' ? 'on' : ''}" data-act="parc-aba" data-v="acertos">Acertos</button>
      <button class="${aba === 'produtos' ? 'on' : ''}" data-act="parc-aba" data-v="produtos">Produtos do ${PARC.socio}</button>
      <button class="${aba === 'aportes' ? 'on' : ''}" data-act="parc-aba" data-v="aportes">Aportes</button></div>`;

  if (aba === 'produtos') {
    const prods = await S.db.socioProdutos();
    const ativos = prods.filter((p) => p.ativo);
    const head = cabecalho('Parceria', `Produtos do ${PARC.socio}: o custo de compra volta 100% para ele`,
      `<button class="btn primary" data-act="parc-importar">${I.upload} Importar planilha do UpSeller</button>`);
    return head + `<div class="toolbar">${abas}</div>
      <section class="card">
        <div class="sec-head"><div><h2>${ativos.length} ${ativos.length === 1 ? 'produto' : 'produtos'} do ${PARC.socio}</h2>
          <p class="page-sub">Vêm da planilha de produtos do UpSeller, categoria "${esc(PARC.categoria)}". Mudou algum custo? Suba a planilha de novo.</p></div>
          ${prods.length ? '<input class="input" id="pp-filtro" type="search" placeholder="Buscar SKU ou nome" style="max-width:260px">' : ''}</div>
        ${prods.length ? `<div class="grid-table" id="pp-lista">
          <div class="gt-head gt-prod"><span>SKU</span><span>Produto</span><span class="r">Custo de compra</span><span class="r">Situação</span></div>
          ${prods.map((p) => `<div class="gt-row gt-prod ${p.ativo ? '' : 'off'}" data-act="parc-prod" data-id="${p.id}" data-busca="${esc(normalizaTexto(p.sku + ' ' + p.nome))}">
            <span class="muted mono-sku">${esc(p.sku)}</span><span class="gt-main">${esc(p.nome)}</span>
            <span class="r amount">${money(p.custo)}</span>
            <span class="r">${p.ativo ? '<span class="badge ok">Ativo</span>' : '<span class="badge soon">Fora da planilha</span>'}</span></div>`).join('')}
        </div>` : `<div class="empty">Nenhum produto ainda. Exporte a lista de produtos no UpSeller (Produtos › Exportar) e clique em "Importar planilha do UpSeller".</div>`}
      </section>`;
  }

  if (aba === 'aportes') {
    const lista = await S.db.aportes();
    let saldo = 0;
    const comSaldo = lista.map((a) => { saldo = r2(saldo + (a.tipo === 'aporte' ? 1 : -1) * a.valor); return { ...a, saldo }; });
    const aportado = sum(lista.filter((a) => a.tipo === 'aporte'), (a) => a.valor);
    const devolvido = sum(lista.filter((a) => a.tipo === 'devolucao'), (a) => a.valor);
    const head = cabecalho('Parceria', `Dinheiro que o ${PARC.socio} colocou na empresa e o que já foi devolvido. Não entra no DRE.`,
      `<button class="btn" data-act="parc-aporte" data-tipo="devolucao">Registrar devolução</button>
       <button class="btn primary" data-act="parc-aporte" data-tipo="aporte">${I.plus} Registrar aporte</button>`);
    return head + `<div class="toolbar">${abas}</div>
      <div class="kpis">
        <div class="kpi destaque"><div class="f-label">Saldo a devolver ao ${PARC.socio}</div><div class="kpi-v">${money(saldo)}</div>
          <div class="f-sub">${aportado ? `${pct(devolvido, aportado) || '0%'} já devolvido` : 'Nenhum aporte registrado'}</div></div>
        <div class="kpi"><div class="f-label">Total aportado</div><div class="kpi-v">${money(aportado)}</div><div class="f-sub">${plural(lista.filter((a) => a.tipo === 'aporte').length, 'entrada', 'entradas')}</div></div>
        <div class="kpi"><div class="f-label">Total devolvido</div><div class="kpi-v">${money(devolvido)}</div><div class="f-sub">${plural(lista.filter((a) => a.tipo === 'devolucao').length, 'devolução', 'devoluções')}</div></div>
      </div>
      <section class="card">
        <div class="sec-head"><div><h2>Extrato</h2><p class="page-sub">Do mais recente para o mais antigo. O saldo mostra quanto faltava devolver depois de cada movimento.</p></div></div>
        ${lista.length ? `<div class="grid-table">
          <div class="gt-head gt-aporte"><span>Data</span><span>Movimento</span><span class="r">Valor</span><span class="r">Saldo</span></div>
          ${comSaldo.slice().reverse().map((a) => `<div class="gt-row gt-aporte" data-act="parc-aporte" data-id="${a.id}">
            <span class="muted">${fmtDate(a.data)}</span>
            <span class="ap-mov"><b>${a.tipo === 'aporte' ? 'Aporte' : 'Devolução'}</b>${a.finalidade ? `<small>${esc(a.finalidade)}</small>` : ''}</span>
            <span class="r amount ${a.tipo === 'aporte' ? 'pos' : ''}">${a.tipo === 'aporte' ? '+' : '−'} ${money(a.valor)}</span>
            <span class="r muted">${money(a.saldo)}</span></div>`).join('')}
        </div>` : '<div class="empty">Nenhum movimento ainda. Use "Registrar aporte" quando o sócio colocar dinheiro na empresa.</div>'}
      </section>`;
  }

  // acertos
  const ano = S.ano;
  const acertos = await S.db.acertos(`${ano}-01-01`, `${ano}-12-01`);
  const calc = acertos.map((a) => ({ a, c: calcAcerto(a) }));
  const aPagar = calc.filter((x) => x.a.status !== 'pago');
  const nomeU = nomeUsuario();
  const head = cabecalho('Parceria', `Acerto mensal dos produtos do ${PARC.socio}: custo volta para ele e o lucro é dividido`,
    `<div class="month-switch"><button data-act="ano" data-d="-1" aria-label="Ano anterior">${I.prev}</button><span>${ano}</span><button data-act="ano" data-d="1" aria-label="Próximo ano">${I.next}</button></div>
     <button class="btn primary" data-act="parc-acerto">${I.plus} Novo acerto</button>`);
  return head + `<div class="toolbar">${abas}</div>
    <div class="kpis">
      <div class="kpi destaque"><div class="f-label">A pagar ao ${PARC.socio}</div><div class="kpi-v">${money(sum(aPagar, (x) => x.c.repasseSocio))}</div>
        <div class="f-sub">${aPagar.length ? `${aPagar.length} ${aPagar.length === 1 ? 'acerto em aberto' : 'acertos em aberto'}` : 'Tudo acertado'}</div></div>
      <div class="kpi"><div class="f-label">Lucro da parceria em ${ano}</div><div class="kpi-v ${cor(sum(calc, (x) => x.c.lucro))}">${money(sum(calc, (x) => x.c.lucro))}</div>
        <div class="f-sub">vendido ${money(sum(acertos, (a) => a.faturamento))}</div></div>
      <div class="kpi"><div class="f-label">Fica na empresa em ${ano}</div><div class="kpi-v">${money(sum(calc, (x) => x.c.empresa))}</div>
        <div class="f-sub">${PARC.socio} ${money(sum(calc, (x) => x.c.socio))} · ${esc(nomeU)} ${money(sum(calc, (x) => x.c.usuario))}</div></div>
    </div>
    <section class="card">
      ${calc.length ? `<div class="grid-table">
        <div class="gt-head gt-acerto"><span>Mês</span><span class="r">Vendido</span><span class="r">Lucro</span><span class="r">${PARC.socio} recebe</span><span class="r">${esc(nomeU)}</span><span class="r">Empresa</span><span class="r">Situação</span></div>
        ${calc.map(({ a, c }) => `<div class="gt-row gt-acerto" data-act="parc-acerto" data-id="${a.id}">
          <span class="gt-main">${monthName(a.competencia.slice(0, 7))}</span>
          <span class="r" data-l="Vendido">${money(a.faturamento)}</span>
          <span class="r ${cor(c.lucro)}" data-l="Lucro">${money(c.lucro)}</span>
          <span class="r amount" data-l="${PARC.socio} recebe">${money(c.repasseSocio)}</span>
          <span class="r" data-l="${esc(nomeU)}">${money(c.usuario)}</span>
          <span class="r" data-l="Empresa">${money(c.empresa)}</span>
          <span class="r">${a.status === 'pago' ? `<span class="badge ok">Pago ${a.pago_em ? fmtDay(a.pago_em) : ''}</span>` : '<span class="badge soon">A pagar</span>'}</span></div>`).join('')}
      </div>` : `<div class="empty">Nenhum acerto em ${ano}. No fim do mês, clique em "Novo acerto" e informe o que foi vendido dos produtos do ${PARC.socio}.</div>`}
      <p class="muted small" style="margin:12px 0 0">${PARC.socio} recebe = custo dos produtos + a parte dele no lucro. No DRE, o acerto entra como "(−) Repasses da parceria" (custo + parte dos dois sócios), e o resultado fica só com a parte da empresa.</p>
    </section>`;
};
AFTER.parceria = () => {
  const f = $('#pp-filtro');
  if (f) f.addEventListener('input', () => {
    const t = normalizaTexto(f.value);
    $$('#pp-lista .gt-row').forEach((r) => { r.hidden = t && !r.dataset.busca.includes(t); });
  });
};
const normalizaTexto = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

async function formImportarProdutos() {
  const { lerPlanilha, mapearColunas, numeroPlanilha, normaliza } = await import('./planilha.js');
  const atuais = await S.db.socioProdutos();
  let lista = null;
  const catSalva = localStorage.getItem('sc-parc-cat') || PARC.categoria;
  const { d } = abrirDialogo('Importar produtos do UpSeller', `
    <p class="muted small" style="margin-top:0">No UpSeller: Produtos › Exportar (planilha .xlsx). O mpcontrol lê SKU, Título, Categorias e Custo de Compra.</p>
    <div class="field"><label for="im-cat">Categoria dos produtos do ${PARC.socio}</label><input class="input" id="im-cat" name="categoria" value="${esc(catSalva)}"></div>
    <div class="field"><label for="im-arq">Planilha</label><input class="input" id="im-arq" type="file" accept=".xlsx,.csv" required></div>
    <div id="im-previa"></div>
    <label class="toggle"><input type="checkbox" name="desativar" checked> Marcar como "fora da planilha" os produtos que não vierem nela</label>`,
    '<button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary" id="im-ok" disabled>Importar</button>',
    {
      onSubmit: async (form) => {
        if (!lista?.length) { toast('Escolha a planilha primeiro.'); return false; }
        localStorage.setItem('sc-parc-cat', form.categoria.value.trim());
        await S.db.importarSocioProdutos(lista, form.desativar.checked);
        toast(`${lista.length} produtos importados.`);
        render();
      },
    });
  let linhas = null;
  const montar = () => {
    const prev = $('#im-previa', d);
    lista = null; $('#im-ok', d).disabled = true;
    if (!linhas) { prev.innerHTML = ''; return; }
    const mapa = mapearColunas(linhas, { sku: ['sku'], nome: ['titulo', 'nome do produto', 'nome'], custo: ['custo de compra', 'custo'], cat: ['categorias', 'categoria'] });
    if (!mapa || mapa.idx.sku < 0 || mapa.idx.custo < 0) { prev.innerHTML = '<p class="err">Não encontrei as colunas SKU e Custo de Compra nesta planilha.</p>'; return; }
    const cat = normaliza($('#im-cat', d).value);
    const { idx } = mapa;
    let outras = 0, semCusto = 0;
    const vistos = new Map();
    for (const l of linhas.slice(mapa.linha + 1)) {
      const sku = (l[idx.sku] || '').trim();
      if (!sku) continue;
      if (idx.cat >= 0 && cat && !normaliza(l[idx.cat]).split(/[;,|]/).map((x) => x.trim()).includes(cat)) { outras++; continue; }
      const custo = numeroPlanilha(l[idx.custo]);
      if (Number.isNaN(custo)) semCusto++;
      vistos.set(sku, { sku, nome: (idx.nome >= 0 ? l[idx.nome] : '') || sku, custo: Number.isNaN(custo) ? 0 : r2(custo) });
    }
    lista = [...vistos.values()];
    const porSku = new Map(atuais.map((p) => [p.sku, p]));
    const novos = lista.filter((p) => !porSku.has(p.sku));
    const mudou = lista.filter((p) => porSku.has(p.sku) && Number(porSku.get(p.sku).custo) !== p.custo);
    const saem = atuais.filter((p) => p.ativo && !vistos.has(p.sku));
    if (!lista.length) { prev.innerHTML = `<p class="err">Nenhum produto da categoria "${esc($('#im-cat', d).value)}" nesta planilha.</p>`; return; }
    prev.innerHTML = `<div class="im-res">
      <p><b>${lista.length} produtos do ${PARC.socio}</b> encontrados${outras ? `, ${outras} de outras categorias ignorados` : ''}${idx.cat < 0 ? ' (a planilha não tem coluna Categorias: todos serão importados)' : ''}.</p>
      <ul>
        <li>${novos.length} ${novos.length === 1 ? 'novo' : 'novos'}</li>
        <li>${mudou.length} com custo diferente${mudou.length ? `: ${mudou.slice(0, 4).map((p) => `${esc(p.sku)} ${money(porSku.get(p.sku).custo)} → ${money(p.custo)}`).join('; ')}${mudou.length > 4 ? '…' : ''}` : ''}</li>
        ${saem.length ? `<li>${saem.length} cadastrados que não estão na planilha</li>` : ''}
        ${semCusto ? `<li class="neg">${semCusto} sem custo de compra (entram com R$ 0,00)</li>` : ''}
      </ul></div>`;
    $('#im-ok', d).disabled = false;
  };
  $('#im-arq', d).addEventListener('change', async (e) => {
    const file = e.target.files[0];
    linhas = null;
    if (file) {
      try { linhas = await lerPlanilha(file); } catch (err) { $('#im-previa', d).innerHTML = `<p class="err">${esc(err.message)}</p>`; return; }
    }
    montar();
  });
  $('#im-cat', d).addEventListener('input', montar);
}

async function formProdutoSocio(id) {
  const p = (await S.db.socioProdutos()).find((x) => x.id === id);
  if (!p) return;
  abrirDialogo('Produto do ' + PARC.socio, `
    <p style="margin-top:0"><b>${esc(p.nome)}</b><br><span class="muted small">SKU ${esc(p.sku)}</span></p>
    <div class="field"><label for="pp-custo">Custo de compra</label><div class="money-input"><span>R$</span><input class="input" id="pp-custo" name="custo" inputmode="decimal" value="${moneyField(p.custo)}"></div></div>
    <label class="toggle"><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}> Ativo</label>
    <p class="muted small">O custo também é atualizado quando você importa a planilha de novo. Acertos já feitos não mudam.</p>`,
    '<button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Salvar</button>',
    {
      onSubmit: async (f) => {
        const custo = parseMoney(f.custo.value);
        if (Number.isNaN(custo) || custo < 0) { toast('Informe um custo válido.'); return false; }
        await S.db.salvarSocioProduto({ id, custo, ativo: f.ativo.checked });
        toast('Produto salvo.'); render();
      },
    });
}

async function formAcerto(id) {
  const prods = await S.db.socioProdutos();
  const existentes = await S.db.acertos('2000-01-01', '2999-12-01');
  let a = id ? existentes.find((x) => x.id === id) : null;
  const novo = !a;
  if (novo) {
    let ym = addMonths(currentYM(), -1);
    if (existentes.some((x) => x.competencia.startsWith(ym))) ym = currentYM();
    a = { competencia: `${ym}-01`, faturamento: '', custos_venda: '', custo_produtos: 0, itens: [], pct_usuario: 35, pct_socio: 35, pct_empresa: 30, status: 'aberto', pago_em: null, observacao: '' };
  }
  let itens = (a.itens || []).map((x) => ({ ...x }));
  const nomeU = nomeUsuario();
  const mesesOpc = Array.from({ length: 14 }, (_, k) => addMonths(currentYM(), 1 - k));
  const opcProd = prods.filter((p) => p.ativo).map((p) => `<option value="${esc(p.sku)}">${esc(p.nome)} · ${money(p.custo)}</option>`).join('');
  const corpo = `
    <div class="row2">
      <div class="field"><label for="ac-mes">Mês</label>${novo ? `<select class="input" id="ac-mes" name="mes">${mesesOpc.map((m) => `<option value="${m}" ${a.competencia.startsWith(m) ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select>`
        : `<input class="input" value="${monthName(a.competencia.slice(0, 7))}" disabled><input type="hidden" name="mes" value="${a.competencia.slice(0, 7)}">`}</div>
      <div class="field"><label for="ac-fat">Vendido (faturamento)</label><div class="money-input"><span>R$</span><input class="input" id="ac-fat" name="faturamento" inputmode="decimal" placeholder="0,00" value="${moneyField(a.faturamento)}"></div></div>
    </div>
    <div class="field"><label for="ac-cv">Custos da venda</label><div class="money-input"><span>R$</span><input class="input" id="ac-cv" name="custos_venda" inputmode="decimal" placeholder="0,00" value="${moneyField(a.custos_venda)}"></div>
      <span class="muted small">Taxas do canal, frete e impostos dessas vendas.</span></div>
    <div class="field"><span class="label-text">Produtos vendidos (para calcular o custo)</span>
      <div class="ac-itens" id="ac-itens"></div>
      ${prods.length ? `<div class="ac-add"><select class="input" id="ac-prod"><option value="">Escolha um produto</option>${opcProd}</select>
        <input class="input" id="ac-qtd" type="number" min="1" step="1" value="1" aria-label="Quantidade"><button type="button" class="btn" id="ac-add">${I.plus} Adicionar</button></div>`
        : '<p class="muted small" style="margin:4px 0 0">Importe os produtos do sócio para calcular o custo pela quantidade vendida. Por enquanto, digite o custo total abaixo.</p>'}
    </div>
    <div class="field"><label for="ac-custo">Custo dos produtos (volta ao ${PARC.socio})</label><div class="money-input"><span>R$</span><input class="input" id="ac-custo" name="custo_produtos" inputmode="decimal" placeholder="0,00" value="${moneyField(a.custo_produtos)}"></div>
      <span class="muted small" id="ac-custo-hint"></span></div>
    <div class="field"><span class="label-text">Divisão do lucro (%)</span>
      <div class="ac-pcts">
        <label>${esc(nomeU)}<input class="input" name="pct_usuario" type="number" min="0" max="100" step="0.5" value="${Number(a.pct_usuario)}"></label>
        <label>${PARC.socio}<input class="input" name="pct_socio" type="number" min="0" max="100" step="0.5" value="${Number(a.pct_socio)}"></label>
        <label>Empresa<input class="input" name="pct_empresa" type="number" min="0" max="100" step="0.5" value="${Number(a.pct_empresa)}"></label>
      </div></div>
    <div class="ac-resumo" id="ac-resumo"></div>
    <label class="toggle"><input type="checkbox" name="pago" id="ac-pago" ${a.status === 'pago' ? 'checked' : ''}> Repasse já pago ao ${PARC.socio}</label>
    <div class="field" id="ac-pag-wrap" ${a.status === 'pago' ? '' : 'hidden'}><label for="ac-pag">Data do pagamento</label><input class="input" id="ac-pag" name="pago_em" type="date" value="${a.pago_em || todayISO()}"></div>
    <div class="field"><label for="ac-obs">Observação</label><textarea class="input" id="ac-obs" name="observacao" placeholder="Opcional">${esc(a.observacao || '')}</textarea></div>`;
  const rodape = `${novo ? '' : '<button type="button" class="btn danger left" id="ac-excluir">Excluir</button>'}
    <button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Salvar acerto</button>`;
  const valores = (f) => ({
    faturamento: parseMoney(f.faturamento.value) || 0, custos_venda: parseMoney(f.custos_venda.value) || 0,
    custo_produtos: itens.length ? r2(sum(itens, (x) => x.qtd * x.custo)) : (parseMoney(f.custo_produtos.value) || 0),
    pct_usuario: Number(f.pct_usuario.value) || 0, pct_socio: Number(f.pct_socio.value) || 0, pct_empresa: Number(f.pct_empresa.value) || 0,
  });
  const { d, fechar } = abrirDialogo(novo ? 'Novo acerto da parceria' : 'Acerto de ' + monthName(a.competencia.slice(0, 7)), corpo, rodape, {
    onSubmit: async (f) => {
      const v = valores(f);
      const mes = f.mes.value;
      if (r2(v.pct_usuario + v.pct_socio + v.pct_empresa) !== 100) { toast('Os percentuais precisam somar 100%.'); return false; }
      if (!v.faturamento) { toast('Informe quanto foi vendido.'); return false; }
      if (novo && existentes.some((x) => x.competencia.startsWith(mes))) { toast(`Já existe acerto de ${monthName(mes)}. Abra ele na lista para editar.`); return false; }
      const pago = f.pago.checked;
      await S.db.salvarAcerto({ id: a.id, competencia: `${mes}-01`, ...v, itens, status: pago ? 'pago' : 'aberto', pago_em: pago ? (f.pago_em.value || todayISO()) : null, observacao: f.observacao.value.trim() || null });
      toast('Acerto salvo.'); render();
    },
  });
  const form = $('form', d);
  const atualizar = () => {
    $('#ac-itens', d).innerHTML = itens.length ? itens.map((x, k) => `<div class="ac-item"><span class="gt-main">${esc(x.nome)}</span>
        <span class="muted">${x.qtd} × ${money(x.custo)}</span><b>${money(x.qtd * x.custo)}</b>
        <button type="button" class="btn ghost icon" data-rm="${k}" aria-label="Remover">${I.x}</button></div>`).join('') : '';
    const ci = $('#ac-custo', d);
    if (itens.length) { ci.value = moneyField(r2(sum(itens, (x) => x.qtd * x.custo))); ci.readOnly = true; $('#ac-custo-hint', d).textContent = `Soma de ${sum(itens, (x) => x.qtd)} unidades pelo custo de cada produto.`; }
    else { ci.readOnly = false; $('#ac-custo-hint', d).textContent = 'Some o custo de compra das unidades vendidas, ou adicione os produtos acima.'; }
    const v = valores(form);
    const c = calcAcerto(v);
    const soma = r2(v.pct_usuario + v.pct_socio + v.pct_empresa);
    $('#ac-resumo', d).innerHTML = `
      <div class="ac-lucro"><span>Lucro da parceria</span><b class="${cor(c.lucro)}">${money(c.lucro)}</b></div>
      <dl>
        <div><dt>${PARC.socio} recebe</dt><dd>${money(c.repasseSocio)}</dd><small>custo ${money(c.custo)} + ${v.pct_socio}% do lucro ${money(c.socio)}</small></div>
        <div><dt>${esc(nomeU)}</dt><dd>${money(c.usuario)}</dd><small>${v.pct_usuario}% do lucro</small></div>
        <div><dt>Empresa</dt><dd>${money(c.empresa)}</dd><small>${v.pct_empresa}% do lucro, fica no resultado</small></div>
      </dl>
      ${soma !== 100 ? `<p class="err" style="margin:8px 0 0">Os percentuais somam ${soma}%. Precisam somar 100%.</p>` : ''}
      ${c.lucro < 0 ? '<p class="err" style="margin:8px 0 0">Prejuízo: a perda é dividida na mesma proporção.</p>' : ''}
      <p class="muted small" style="margin:8px 0 0">No DRE de ${monthName(form.mes.value).split(' ')[0]}: (−) Repasses da parceria ${money(c.repasseDre)}.</p>`;
  };
  $('#ac-add', d)?.addEventListener('click', () => {
    const sku = $('#ac-prod', d).value;
    const qtd = Math.round(Number($('#ac-qtd', d).value));
    if (!sku) return toast('Escolha um produto.');
    if (!(qtd > 0)) return toast('Informe a quantidade.');
    const p = prods.find((x) => x.sku === sku);
    const ja = itens.find((x) => x.sku === sku);
    if (ja) ja.qtd += qtd; else itens.push({ sku, nome: p.nome, qtd, custo: Number(p.custo) });
    $('#ac-qtd', d).value = 1;
    atualizar();
  });
  $('#ac-itens', d).addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    itens.splice(Number(b.dataset.rm), 1);
    atualizar();
  });
  form.addEventListener('input', atualizar);
  form.addEventListener('change', atualizar);
  $('#ac-pago', d).addEventListener('change', (e) => { $('#ac-pag-wrap', d).hidden = !e.target.checked; });
  $('#ac-excluir', d)?.addEventListener('click', async () => {
    if (!(await confirmar(`Excluir o acerto de ${monthName(a.competencia.slice(0, 7))}? A linha de repasse some do DRE desse mês.`, { ok: 'Excluir', perigo: true }))) return;
    try { await S.db.apagarAcerto(a.id); fechar(); toast('Acerto excluído.'); render(); } catch (e) { falha(e); }
  });
  atualizar();
}

async function formAporte(id, tipo) {
  const lista = await S.db.aportes();
  const a = id ? lista.find((x) => x.id === id) : { tipo, data: todayISO(), valor: '', finalidade: '' };
  if (!a) return;
  const novo = !id;
  const { d, fechar } = abrirDialogo(novo ? (tipo === 'aporte' ? 'Registrar aporte' : 'Registrar devolução') : 'Editar movimento', `
    <div class="field"><label for="ap-tipo">Tipo</label><select class="input" id="ap-tipo" name="tipo">
      <option value="aporte" ${a.tipo === 'aporte' ? 'selected' : ''}>Aporte (${PARC.socio} colocou dinheiro)</option>
      <option value="devolucao" ${a.tipo === 'devolucao' ? 'selected' : ''}>Devolução (empresa devolveu ao ${PARC.socio})</option></select></div>
    <div class="row2">
      <div class="field"><label for="ap-data">Data</label><input class="input" id="ap-data" name="data" type="date" value="${a.data}" required></div>
      <div class="field"><label for="ap-valor">Valor</label><div class="money-input"><span>R$</span><input class="input" id="ap-valor" name="valor" inputmode="decimal" placeholder="0,00" value="${moneyField(a.valor)}" required></div></div>
    </div>
    <div class="field"><label for="ap-fin">Finalidade</label><input class="input" id="ap-fin" name="finalidade" value="${esc(a.finalidade || '')}" placeholder="Ex.: compra de estoque, capital de giro"></div>`,
    `${novo ? '' : '<button type="button" class="btn danger left" id="ap-excluir">Excluir</button>'}<button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn primary">Salvar</button>`,
    {
      onSubmit: async (f) => {
        const valor = parseMoney(f.valor.value);
        if (Number.isNaN(valor) || valor <= 0) { toast('Informe um valor válido.'); return false; }
        if (!f.data.value) { toast('Informe a data.'); return false; }
        await S.db.salvarAporte({ id: a.id, tipo: f.tipo.value, data: f.data.value, valor, finalidade: f.finalidade.value.trim() || null });
        toast('Movimento salvo.'); render();
      },
    });
  $('#ap-excluir', d)?.addEventListener('click', async () => {
    if (!(await confirmar(`Excluir este movimento de ${money(a.valor)}?`, { ok: 'Excluir', perigo: true }))) return;
    try { await S.db.apagarAporte(a.id); fechar(); toast('Movimento excluído.'); render(); } catch (e) { falha(e); }
  });
}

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
          <span class="muted">${esc(descreverVencimento(r))}</span>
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
  r = r || { descricao: '', categoria_id: S.categorias.find((c) => c.ativa)?.id, valor: '', dia_vencimento: 10, ativo: true, tipo_data: 'fixo', dia_util: 5, antecipar: true };
  const tipo = r.tipo_data === 'util' ? 'util' : 'fixo';
  const corpo = `
    <div class="field"><label for="r-desc">Descrição</label><input class="input" id="r-desc" name="descricao" value="${esc(r.descricao)}" placeholder="Ex.: ERP Bling" required></div>
    <div class="field"><label for="r-cat">Categoria</label><select class="input" id="r-cat" name="categoria_id">${opcoesCategoria(r.categoria_id)}</select></div>
    <div class="field"><label for="r-valor">Valor mensal</label><div class="money-input"><span>R$</span><input class="input" id="r-valor" name="valor" inputmode="decimal" value="${moneyField(r.valor)}" placeholder="0,00" required></div></div>
    <div class="row2">
      <div class="field"><label for="r-tipo">Vencimento</label><select class="input" id="r-tipo" name="tipo_data">
        <option value="fixo" ${tipo === 'fixo' ? 'selected' : ''}>Dia fixo do mês</option>
        <option value="util" ${tipo === 'util' ? 'selected' : ''}>Dia útil do mês</option></select></div>
      <div class="field" data-tipo="fixo"><label for="r-dia">Dia</label><input class="input" id="r-dia" name="dia" type="number" min="1" max="31" value="${r.dia_vencimento}"></div>
      <div class="field" data-tipo="util"><label for="r-util">Qual dia útil</label><input class="input" id="r-util" name="dia_util" type="number" min="1" max="22" value="${r.dia_util || 5}"></div>
    </div>
    <label class="toggle" data-tipo="fixo"><input type="checkbox" name="antecipar" ${r.antecipar ? 'checked' : ''}> Se cair em fim de semana ou feriado, antecipar para o dia útil anterior</label>
    <p class="muted small venc-previa" id="r-previa"></p>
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
      const tipoData = fd.get('tipo_data') === 'util' ? 'util' : 'fixo';
      const dia = tipoData === 'fixo' ? Number(fd.get('dia')) : (Number(r.dia_vencimento) || 1);
      const diaUtil = Number(fd.get('dia_util'));
      const descricao = fd.get('descricao').trim();
      if (!descricao) { toast('Preencha a descrição.'); return false; }
      if (Number.isNaN(valor) || valor <= 0) { toast('Informe um valor válido.'); return false; }
      if (!(dia >= 1 && dia <= 31)) { toast('Dia deve ser de 1 a 31.'); return false; }
      if (tipoData === 'util' && !(diaUtil >= 1 && diaUtil <= 22)) { toast('Dia útil deve ser de 1 a 22.'); return false; }
      const dados = { id: r.id, descricao, valor, dia_vencimento: dia, categoria_id: Number(fd.get('categoria_id')),
        tipo_data: tipoData, dia_util: tipoData === 'util' ? diaUtil : null, antecipar: tipoData === 'fixo' && fd.get('antecipar') === 'on' };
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
  const atualizarVenc = () => {
    const t = $('#r-tipo', d).value;
    d.querySelectorAll('[data-tipo]').forEach((el) => { el.hidden = el.dataset.tipo !== t; });
    const prev = { tipo_data: t, dia_vencimento: Number($('#r-dia', d).value) || 1, dia_util: Number($('#r-util', d).value) || 5,
      antecipar: d.querySelector('[name=antecipar]').checked };
    const prox = [currentYM(), addMonths(currentYM(), 1), addMonths(currentYM(), 2)].map((ym) => fmtDate(vencimentoRecorrente(prev, ym)));
    $('#r-previa', d).textContent = `Próximos vencimentos: ${prox.join(', ')}`;
  };
  d.querySelectorAll('#r-tipo, #r-dia, #r-util, [name=antecipar]').forEach((el) => el.addEventListener('input', atualizarVenc));
  d.querySelectorAll('#r-tipo, [name=antecipar]').forEach((el) => el.addEventListener('change', atualizarVenc));
  atualizarVenc();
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
  async 'parc-aba'(el) { S.parcAba = el.dataset.v; render(); },
  async 'parc-importar'() { await formImportarProdutos(); },
  async 'parc-prod'(el) { await formProdutoSocio(Number(el.dataset.id)); },
  async 'parc-acerto'(el) { await formAcerto(el.dataset.id ? Number(el.dataset.id) : null); },
  async 'parc-aporte'(el) { await formAporte(el.dataset.id ? Number(el.dataset.id) : null, el.dataset.tipo || 'aporte'); },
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
