// Formato, fechas y helpers. Todo en COP y zona horaria de Colombia.
export const COP = n => (n == null || !isFinite(n)) ? '—'
  : (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('es-CO');
export const COPk = n => {
  if (n == null || !isFinite(n)) return '—';
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2).replace('.', ',') + 'M';
  if (a >= 1e3) return s + '$' + Math.round(a / 1e3).toLocaleString('es-CO') + 'K';
  return s + '$' + Math.round(a);
};
export const PCT = (n, d = 1) => (n == null || !isFinite(n)) ? '—' : n.toFixed(d).replace('.', ',') + '%';
export const NUM = (n, d = 0) => (n == null || !isFinite(n)) ? '—' : n.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });

export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }); // YYYY-MM-DD
export const dd = s => { if (!s) return null; const p = String(s).slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };
export const diffDias = (a, b) => { const A = dd(a), B = dd(b); return (A && B) ? Math.round((B - A) / 864e5) : null; };
export const corto = s => { if (!s) return '—'; const p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1]; };
export const mesDe = s => s ? String(s).slice(0, 7) : null;
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
export const mesLargo = m => { if (!m) return '—'; const [y, mm] = m.split('-'); return MESES[+mm - 1] + ' ' + y; };

export const suma = (arr, f) => arr.reduce((t, x) => t + (+f(x) || 0), 0);
export const prom = (arr, f) => arr.length ? suma(arr, f) / arr.length : null;
export const mediana = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const agrupar = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
export const uid = () => Math.random().toString(36).slice(2, 10);

export const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else n.setAttribute(k, v);
  }
  for (const k of kids.flat()) { if (k == null || k === false) continue; n.append(k.nodeType ? k : document.createTextNode(String(k))); }
  return n;
};
export const qs = s => document.querySelector(s);
export const limpiar = n => { while (n.firstChild) n.removeChild(n.firstChild); return n; };
export const descargar = (nombre, texto, tipo = 'application/json') => {
  const u = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a'); a.href = u; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
};
