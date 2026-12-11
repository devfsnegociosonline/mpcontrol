// Componentes visuais próprios: lista de seleção e calendário.
// Substituem o <select> e o <input type="date"> nativos, mas mantêm o campo
// original (escondido) com o valor, então os formulários continuam iguais.

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>';
const PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
const NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmt = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');

function avisa(el) {
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

// ---------- popover compartilhado ----------
let aberto = null;
function fecharPop() {
  if (!aberto) return;
  aberto.pop.remove();
  aberto.btn.classList.remove('open');
  aberto.btn.setAttribute('aria-expanded', 'false');
  aberto = null;
}
function abrirPop(btn, html, largura) {
  fecharPop();
  const pop = document.createElement('div');
  pop.className = 'pop';
  pop.innerHTML = html;
  (btn.closest('dialog') || document.body).append(pop);
  const r = btn.getBoundingClientRect();
  const w = Math.max(r.width, largura || 0);
  pop.style.width = w + 'px';
  let left = Math.min(r.left, window.innerWidth - w - 8);
  pop.style.left = Math.max(8, left) + 'px';
  const h = pop.offsetHeight;
  const baixo = window.innerHeight - r.bottom;
  pop.style.top = (baixo < h + 12 && r.top > h + 12 ? r.top - h - 6 : r.bottom + 6) + 'px';
  btn.classList.add('open');
  btn.setAttribute('aria-expanded', 'true');
  aberto = { pop, btn };
  return pop;
}
document.addEventListener('pointerdown', (e) => {
  if (aberto && !aberto.pop.contains(e.target) && !aberto.btn.contains(e.target)) fecharPop();
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto) { e.stopPropagation(); e.preventDefault(); const b = aberto.btn; fecharPop(); b.focus(); } }, true);
window.addEventListener('resize', fecharPop);
document.addEventListener('scroll', (e) => { if (aberto && !aberto.pop.contains(e.target)) fecharPop(); }, true);

// ---------- lista de seleção ----------
function enhanceSelect(sel) {
  sel.dataset.enh = '1';
  sel.hidden = true;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dd';
  btn.id = sel.id ? sel.id + '-dd' : '';
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  if (sel.id) { const lb = document.querySelector(`label[for="${sel.id}"]`); if (lb) lb.htmlFor = btn.id; }
  sel.after(btn);

  const rotulo = () => {
    const o = sel.options[sel.selectedIndex];
    const cor = o?.dataset.cor;
    btn.innerHTML = `<span class="dd-val">${cor ? `<i class="dot" style="background:${esc(cor)}"></i>` : ''}${esc(o?.textContent || '')}</span>${CHEVRON}`;
  };
  rotulo();
  sel.addEventListener('change', rotulo);

  const escolher = (i) => { if (sel.selectedIndex !== i) { sel.selectedIndex = i; avisa(sel); } rotulo(); fecharPop(); btn.focus(); };

  btn.addEventListener('click', () => {
    if (aberto?.btn === btn) return fecharPop();
    const itens = [...sel.options].map((o, i) => `<button type="button" role="option" class="opt ${i === sel.selectedIndex ? 'sel' : ''}" data-i="${i}" aria-selected="${i === sel.selectedIndex}">
      <span>${o.dataset.cor ? `<i class="dot" style="background:${esc(o.dataset.cor)}"></i>` : ''}${esc(o.textContent)}</span>${i === sel.selectedIndex ? OK : ''}</button>`).join('');
    const pop = abrirPop(btn, `<div class="opts" role="listbox">${itens}</div>`, 230);
    pop.addEventListener('click', (e) => { const o = e.target.closest('.opt'); if (o) escolher(Number(o.dataset.i)); });
    const atual = pop.querySelector('.opt.sel') || pop.querySelector('.opt');
    atual?.focus();
    atual?.scrollIntoView({ block: 'nearest' });
    pop.addEventListener('keydown', (e) => {
      const lista = [...pop.querySelectorAll('.opt')];
      const k = lista.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); lista[Math.min(k + 1, lista.length - 1)].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); lista[Math.max(k - 1, 0)].focus(); }
      if (e.key === 'Tab') fecharPop();
    });
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); btn.click(); }
  });
}

// ---------- calendário ----------
function enhanceDate(inp) {
  inp.dataset.enh = '1';
  inp.hidden = true;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dd date';
  btn.id = inp.id ? inp.id + '-dd' : '';
  btn.setAttribute('aria-haspopup', 'dialog');
  if (inp.id) { const lb = document.querySelector(`label[for="${inp.id}"]`); if (lb) lb.htmlFor = btn.id; }
  inp.after(btn);
  const rotulo = () => {
    btn.innerHTML = `${CAL}<span class="dd-val ${inp.value ? '' : 'ph'}">${inp.value ? fmt(inp.value) : 'Selecionar'}</span>`;
  };
  rotulo();
  inp.addEventListener('change', rotulo);

  btn.addEventListener('click', () => {
    if (aberto?.btn === btn) return fecharPop();
    let ref = (inp.value || hojeISO()).slice(0, 7);
    const pop = abrirPop(btn, '<div class="cal"></div>', 272);
    const desenha = () => {
      const [y, m] = ref.split('-').map(Number);
      const primeiro = new Date(y, m - 1, 1).getDay();
      const dias = new Date(y, m, 0).getDate();
      const hoje = hojeISO();
      let cel = '';
      for (let i = 0; i < primeiro; i++) cel += '<span></span>';
      for (let d = 1; d <= dias; d++) {
        const iso = `${ref}-${pad(d)}`;
        cel += `<button type="button" class="day-b ${iso === inp.value ? 'sel' : ''} ${iso === hoje ? 'today' : ''}" data-d="${iso}">${d}</button>`;
      }
      pop.querySelector('.cal').innerHTML = `
        <div class="cal-head"><button type="button" class="cal-nav" data-n="-1" aria-label="Mês anterior">${PREV}</button>
          <b>${MESES[m - 1]} ${y}</b><button type="button" class="cal-nav" data-n="1" aria-label="Próximo mês">${NEXT}</button></div>
        <div class="cal-grid wk">${SEMANA.map((s) => `<span>${s}</span>`).join('')}</div>
        <div class="cal-grid">${cel}</div>
        <div class="cal-foot"><button type="button" class="cal-link" data-d="${hoje}">Hoje</button>
          ${inp.required ? '' : '<button type="button" class="cal-link muted" data-d="">Limpar</button>'}</div>`;
      pop.style.top = pop.style.top; // mantém posição
    };
    desenha();
    pop.addEventListener('click', (e) => {
      const nav = e.target.closest('.cal-nav');
      if (nav) {
        let [y, m] = ref.split('-').map(Number);
        m += Number(nav.dataset.n);
        if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
        ref = `${y}-${pad(m)}`;
        return desenha();
      }
      const d = e.target.closest('[data-d]');
      if (d) { inp.value = d.dataset.d; avisa(inp); rotulo(); fecharPop(); btn.focus(); }
    });
    (pop.querySelector('.day-b.sel') || pop.querySelector('.day-b.today') || pop.querySelector('.day-b'))?.focus();
  });
}

// ---------- anexo de arquivo ----------
const CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>';
function enhanceFile(inp) {
  inp.dataset.enh = '1';
  inp.hidden = true;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dd date file';
  inp.after(btn);
  const rotulo = () => {
    const f = inp.files?.[0];
    btn.innerHTML = `${CLIP}<span class="dd-val ${f ? '' : 'ph'}">${f ? esc(f.name) : 'Anexar arquivo (foto ou PDF)'}</span>`;
  };
  rotulo();
  btn.addEventListener('click', () => inp.click());
  inp.addEventListener('change', rotulo);
}

export function enhance(root = document) {
  root.querySelectorAll('input[type="file"].input:not([data-enh])').forEach(enhanceFile);
  root.querySelectorAll('select.input:not([data-enh])').forEach(enhanceSelect);
  root.querySelectorAll('input[type="date"].input:not([data-enh])').forEach(enhanceDate);
}
export { fecharPop };
