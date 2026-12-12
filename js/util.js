// Funções utilitárias (datas como texto 'AAAA-MM-DD' para evitar problemas de fuso)

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (v) => brl.format(Number(v) || 0);

export function parseMoney(txt) {
  if (txt == null) return NaN;
  let s = String(txt).replace(/R\$|\s/g, '');
  if (s === '') return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Math.round(Number(s) * 100) / 100;
}
export const moneyField = (v) =>
  v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const currentYM = () => todayISO().slice(0, 7);

export function addMonths(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n;
  y += Math.floor((m - 1) / 12);
  m = ((m - 1) % 12 + 12) % 12 + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { de: `${ym}-01`, ate: `${ym}-${String(last).padStart(2, '0')}` };
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const monthName = (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const monthShort = (ym) => `${MESES_CURTOS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;

export const fmtDate = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
export const fmtDay = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export function fmtDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function daysBetween(aISO, bISO) {
  const a = Date.UTC(+aISO.slice(0, 4), +aISO.slice(5, 7) - 1, +aISO.slice(8, 10));
  const b = Date.UTC(+bISO.slice(0, 4), +bISO.slice(5, 7) - 1, +bISO.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const sum = (arr, f = (x) => x) => arr.reduce((t, x) => t + (Number(f(x)) || 0), 0);

export function pct(part, whole) {
  if (!whole) return '';
  return (part / whole * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

// ---------- Dias úteis ----------
// Sábado conta como dia útil? Não: só segunda a sexta (decisão 2026-12-12)
// Precisa ser igual ao valor da função sabado_e_dia_util() no banco.
export const SABADO_UTIL = false;

const isoDe = (y, m, d) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toISOString().slice(0, 10);
};
const somaDias = (iso, n) => {
  const dt = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n));
  return dt.toISOString().slice(0, 10);
};
function pascoa(ano) { // algoritmo de Meeus/Jones/Butcher
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDe(ano, mes, dia);
}
const cacheFeriados = {};
// Feriados nacionais + Carnaval e Corpus Christi (dias sem expediente bancário)
export function feriados(ano) {
  if (cacheFeriados[ano]) return cacheFeriados[ano];
  const p = pascoa(ano);
  const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25'];
  if (ano >= 2024) fixos.push('11-20');
  const lista = new Set([...fixos.map((md) => `${ano}-${md}`), somaDias(p, -48), somaDias(p, -47), somaDias(p, -2), somaDias(p, 60)]);
  return (cacheFeriados[ano] = lista);
}
export function ehDiaUtil(iso, sabado = SABADO_UTIL) {
  const dow = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay();
  if (dow === 0 || (dow === 6 && !sabado)) return false;
  return !feriados(+iso.slice(0, 4)).has(iso);
}
export function nesimoDiaUtil(ym, n, sabado = SABADO_UTIL) {
  let d = `${ym}-01`, cont = 0;
  const fim = monthRange(ym).ate;
  let ultimoUtil = d;
  while (d <= fim) {
    if (ehDiaUtil(d, sabado)) { cont++; ultimoUtil = d; if (cont === n) return d; }
    d = somaDias(d, 1);
  }
  return ultimoUtil; // mês com menos dias úteis que n: usa o último
}
export function diaUtilAnterior(iso, sabado = SABADO_UTIL) {
  let d = iso;
  while (!ehDiaUtil(d, sabado)) d = somaDias(d, -1);
  return d;
}
// Vencimento de um gasto recorrente em um mês (ym = 'AAAA-MM')
export function vencimentoRecorrente(r, ym) {
  if (r.tipo_data === 'util') return nesimoDiaUtil(ym, Number(r.dia_util) || 5);
  const ultimo = Number(monthRange(ym).ate.slice(8));
  const v = `${ym}-${String(Math.min(r.dia_vencimento, ultimo)).padStart(2, '0')}`;
  if (r.antecipar && !ehDiaUtil(v)) {
    const ant = diaUtilAnterior(v);
    return ant.slice(0, 7) === ym ? ant : v; // não joga para o mês anterior
  }
  return v;
}
export const descreverVencimento = (r) => (r.tipo_data === 'util'
  ? `${r.dia_util}º dia útil`
  : `Todo dia ${r.dia_vencimento}${r.antecipar ? ' (antecipa)' : ''}`);
