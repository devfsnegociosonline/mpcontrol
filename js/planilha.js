// Leitura de planilhas no navegador, sem bibliotecas externas.
// Aceita .xlsx (primeira aba) e .csv. Devolve uma lista de linhas (arrays de texto).
// Ignora o "tamanho" declarado da planilha (o UpSeller grava errado) e usa as células reais.

export async function lerPlanilha(file) {
  const nome = (file.name || '').toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  if (nome.endsWith('.csv') || nome.endsWith('.txt')) return lerCsv(new TextDecoder().decode(buf));
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('Arquivo não reconhecido. Envie a planilha em .xlsx ou .csv.');
  return lerXlsx(buf);
}

// ---------- ZIP ----------
async function abrirZip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error('Planilha corrompida ou incompleta.');
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const arquivos = new Map();
  for (let k = 0; k < total; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true);
    const tamComp = dv.getUint32(p + 20, true);
    const nLen = dv.getUint16(p + 28, true), xLen = dv.getUint16(p + 30, true), cLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nLen));
    arquivos.set(nome, { metodo, tamComp, local });
    p += 46 + nLen + xLen + cLen;
  }
  return async (nome) => {
    const a = arquivos.get(nome);
    if (!a) return null;
    const ini = a.local + 30 + dv.getUint16(a.local + 26, true) + dv.getUint16(a.local + 28, true);
    const dados = buf.subarray(ini, ini + a.tamComp);
    if (a.metodo === 0) return new TextDecoder().decode(dados);
    if (a.metodo !== 8) throw new Error('Formato de compressão não suportado.');
    const ds = new DecompressionStream('deflate-raw');
    const txt = await new Response(new Blob([dados]).stream().pipeThrough(ds)).arrayBuffer();
    return new TextDecoder().decode(txt);
  };
}

// ---------- XLSX ----------
const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
const filhos = (el, tag) => [...el.getElementsByTagNameNS('*', tag)];

function colunaDe(ref) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

async function lerXlsx(buf) {
  const ler = await abrirZip(buf);
  // descobre a primeira aba pelo workbook (o nome do arquivo varia)
  let caminho = 'xl/worksheets/sheet1.xml';
  const wb = await ler('xl/workbook.xml');
  const rels = await ler('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const sheet = filhos(xml(wb), 'sheet')[0];
    const rid = sheet?.getAttribute('r:id') || sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const alvo = filhos(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
    if (alvo) caminho = alvo.startsWith('/') ? alvo.slice(1) : 'xl/' + alvo.replace(/^\.\//, '');
  }
  const ss = await ler('xl/sharedStrings.xml');
  const textos = ss ? filhos(xml(ss), 'si').map((si) => filhos(si, 't').map((t) => t.textContent).join('')) : [];
  const folha = await ler(caminho);
  if (!folha) throw new Error('Não encontrei a aba da planilha.');
  const linhas = [];
  for (const row of filhos(xml(folha), 'row')) {
    const r = Number(row.getAttribute('r')) - 1;
    const cels = [];
    let pos = 0;
    for (const c of filhos(row, 'c')) {
      const ref = c.getAttribute('r');
      const col = ref ? colunaDe(ref) : pos;
      pos = col + 1;
      const t = c.getAttribute('t');
      let v;
      if (t === 'inlineStr') v = filhos(c, 't').map((x) => x.textContent).join('');
      else {
        const ve = filhos(c, 'v')[0];
        v = ve ? ve.textContent : '';
        if (t === 's') v = textos[Number(v)] ?? '';
      }
      cels[col] = v;
    }
    linhas[r >= 0 ? r : linhas.length] = Array.from(cels, (x) => (x ?? '').trim());
  }
  return Array.from(linhas, (l) => l || []);
}

// ---------- CSV ----------
function lerCsv(txt) {
  txt = txt.replace(/^﻿/, '');
  const prim = txt.split(/\r?\n/)[0] || '';
  const sep = (prim.match(/;/g) || []).length > (prim.match(/,/g) || []).length ? ';' : (prim.includes('\t') ? '\t' : ',');
  const linhas = [];
  let linha = [], campo = '', aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) {
      if (ch === '"' && txt[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo.trim()); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      linha.push(campo.trim()); linhas.push(linha); linha = []; campo = '';
    } else campo += ch;
  }
  if (campo || linha.length) { linha.push(campo.trim()); linhas.push(linha); }
  return linhas;
}

// ---------- Ajudantes ----------
export const normaliza = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Acha a linha de cabeçalho e o índice de cada coluna pedida (por nomes possíveis).
export function mapearColunas(linhas, pedidas) {
  for (let i = 0; i < Math.min(linhas.length, 10); i++) {
    const cab = (linhas[i] || []).map(normaliza);
    const idx = {};
    for (const [chave, nomes] of Object.entries(pedidas)) {
      idx[chave] = cab.findIndex((c) => nomes.some((n) => c === n));
      if (idx[chave] < 0) idx[chave] = cab.findIndex((c) => nomes.some((n) => c.startsWith(n)));
    }
    if (Object.values(idx).filter((v) => v >= 0).length >= 2) return { linha: i, idx };
  }
  return null;
}

// "12.5", "12,50", "R$ 1.234,56" -> número
export function numeroPlanilha(v) {
  let s = String(v ?? '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  return Number(s);
}
