// Gráficas en SVG puro: sin librerías, sin build, funcionan offline.
import { el, limpiar, COPk, NUM } from './util.js?v=202612012002';

const NS = 'http://www.w3.org/2000/svg';
const s = (t, a = {}) => { const n = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) if (v != null) n.setAttribute(k, v); return n; };

// Los colores vienen del tema activo (css/app.css), así cambian con el selector.
export const C = n => `var(--c${((n - 1) % 8) + 1})`;
export const PALETA = [C(1), C(2), C(3), C(4), C(5), C(6), C(7), C(8)];

let tip;
function tooltip() {
  if (!tip) { tip = el('div', { class: 'tip' }); document.body.append(tip); }
  return tip;
}
function mostrar(ev, texto) {
  const t = tooltip(); t.textContent = texto; t.style.opacity = '1';
  const r = t.getBoundingClientRect();
  t.style.left = Math.min(Math.max(8, ev.clientX - r.width / 2), innerWidth - r.width - 8) + 'px';
  t.style.top = Math.max(8, ev.clientY - r.height - 12) + 'px';
}
const ocultar = () => { if (tip) tip.style.opacity = '0'; };
function enlazar(nodo, texto) {
  nodo.addEventListener('mousemove', e => mostrar(e, texto));
  nodo.addEventListener('mouseleave', ocultar);
  nodo.addEventListener('touchstart', e => mostrar(e.touches[0], texto), { passive: true });
}

// ---- Donut --------------------------------------------------------------
export function donut(cont, datos, { centro, etiqueta, tam = 200, grosor = 26 } = {}) {
  limpiar(cont);
  const total = datos.reduce((t, d) => t + Math.max(0, d.valor), 0);
  const R = tam / 2, r = R - grosor, C = R;
  const svg = s('svg', { viewBox: `0 0 ${tam} ${tam}`, width: tam, height: tam, role: 'img',
    'aria-label': etiqueta || 'Distribución' });

  if (total <= 0) {
    svg.append(s('circle', { cx: C, cy: C, r: (R + r) / 2, fill: 'none', stroke: 'var(--line)', 'stroke-width': grosor }));
  } else {
    let a0 = -Math.PI / 2;
    datos.forEach(d => {
      const v = Math.max(0, d.valor); if (!v) return;
      const a1 = a0 + (v / total) * Math.PI * 2;
      const grande = (a1 - a0) > Math.PI ? 1 : 0;
      const p = (ang, rad) => [C + rad * Math.cos(ang), C + rad * Math.sin(ang)];
      const [x1, y1] = p(a0, R), [x2, y2] = p(a1, R), [x3, y3] = p(a1, r), [x4, y4] = p(a0, r);
      const path = s('path', {
        d: `M${x1} ${y1}A${R} ${R} 0 ${grande} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${grande} 0 ${x4} ${y4}Z`,
        fill: d.color, opacity: .95, style: 'cursor:pointer;transition:opacity .14s,transform .14s;transform-origin:center'
      });
      path.addEventListener('mouseenter', () => { path.setAttribute('opacity', '1'); path.style.transform = 'scale(1.035)'; });
      path.addEventListener('mouseleave', () => { path.setAttribute('opacity', '.95'); path.style.transform = 'none'; });
      enlazar(path, `${d.nombre}\n${COPk(d.valor)}  ·  ${(v / total * 100).toFixed(1).replace('.', ',')}%`);
      svg.append(path);
      a0 = a1;
    });
  }
  const wrap = el('div', { class: 'donut-wrap' }, svg);
  if (centro) wrap.append(el('div', { class: 'donut-mid' },
    el('div', { class: 'big' }, centro.valor), el('div', { class: 'cap' }, centro.texto)));
  cont.append(wrap);
}

// ---- Barras horizontales (lista) ----------------------------------------
export function barras(cont, filas, { formato = COPk, color = PALETA[0] } = {}) {
  limpiar(cont);
  if (!filas.length) { cont.append(el('div', { class: 'empty' }, 'Sin datos todavía')); return; }
  const max = Math.max(...filas.map(f => Math.abs(f.valor)), 1);
  const box = el('div', { class: 'bars' });
  filas.forEach(f => {
    const fl = el('div', { class: 'fl', style: { width: Math.max(2, Math.abs(f.valor) / max * 100) + '%', background: f.color || color } });
    const row = el('div', { class: 'bar-row' },
      el('span', { title: f.nombre, style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, f.nombre),
      el('div', { class: 'tr' }, fl),
      el('span', { class: 'vl' }, formato(f.valor)));
    if (f.detalle) enlazar(row, f.detalle);
    box.append(row);
  });
  cont.append(box);
}

// ---- Barras verticales agrupadas + línea opcional -----------------------
export function columnas(cont, filas, opts = {}) {
  const { series = [], linea = null, etiqueta = '', alto = 250, formatoY = COPk, tip: fTip } = opts;
  limpiar(cont);
  if (!filas.length) { cont.append(el('div', { class: 'empty' }, 'Sin datos todavía')); return; }
  const W = Math.max(320, cont.clientWidth || 640), H = alto;
  const m = { t: 14, r: linea ? 50 : 14, b: 30, l: 50 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', height: H, role: 'img', 'aria-label': etiqueta });

  const anima = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const n = filas.length, paso = iw / n, bw = Math.max(2, Math.min(28, paso * .72 / Math.max(1, series.length)));
  const maxY = Math.max(1, ...filas.flatMap(f => series.map(sr => Math.abs(+f[sr.campo] || 0))));
  const Y = v => m.t + ih - (v / maxY) * ih;

  for (let i = 0; i <= 4; i++) {
    const y = m.t + ih - (i / 4) * ih;
    svg.append(s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)', 'stroke-dasharray': i ? '2 5' : null }));
    const tx = s('text', { x: m.l - 7, y: y + 4, 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 10.5 });
    tx.textContent = formatoY(maxY * i / 4); svg.append(tx);
  }

  filas.forEach((f, i) => {
    const x0 = m.l + i * paso + (paso - bw * series.length) / 2;
    series.forEach((sr, j) => {
      const v = +f[sr.campo] || 0, h = Math.max(0, (Math.abs(v) / maxY) * ih);
      const rect = s('rect', { x: x0 + j * bw, y: Y(Math.abs(v)), width: Math.max(1, bw - 1.5), height: h, rx: 4, fill: sr.color, opacity: .92 });
      if (anima) {
        rect.setAttribute('y', Y(0)); rect.setAttribute('height', 0);
        rect.style.transition = `y .5s var(--ease) ${i * 14}ms, height .5s var(--ease) ${i * 14}ms`;
        requestAnimationFrame(() => { rect.setAttribute('y', Y(Math.abs(v))); rect.setAttribute('height', h); });
      }
      svg.append(rect);
    });
    if (n <= 20 || i % Math.ceil(n / 14) === 0) {
      const tx = s('text', { x: m.l + i * paso + paso / 2, y: H - 9, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 10.5 });
      tx.textContent = f.etiqueta; svg.append(tx);
    }
  });

  if (linea) {
    const vals = filas.map(f => +f[linea.campo] || 0);
    const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = (hi - lo) || 1;
    const Y2 = v => m.t + ih - ((v - lo) / span) * ih;
    const d = filas.map((f, i) => `${i ? 'L' : 'M'}${m.l + i * paso + paso / 2} ${Y2(+f[linea.campo] || 0)}`).join('');
    svg.append(s('path', { d, fill: 'none', stroke: linea.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    if (lo < 0) svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y2(0), y2: Y2(0), stroke: 'var(--bad)', 'stroke-dasharray': '3 3', opacity: .5 }));
    filas.forEach((f, i) => svg.append(s('circle', { cx: m.l + i * paso + paso / 2, cy: Y2(+f[linea.campo] || 0), r: 2.5, fill: linea.color })));
    for (let i = 0; i <= 3; i++) {
      const v = lo + (span * i / 3);
      const tx = s('text', { x: W - m.r + 7, y: Y2(v) + 4, fill: 'var(--muted)', 'font-size': 10.5 });
      tx.textContent = formatoY(v); svg.append(tx);
    }
  }

  filas.forEach((f, i) => {
    const hit = s('rect', { x: m.l + i * paso, y: m.t, width: paso, height: ih, fill: 'transparent', style: 'cursor:crosshair' });
    enlazar(hit, fTip ? fTip(f) : f.etiqueta);
    svg.append(hit);
  });

  cont.append(svg);
}

export function leyenda(items) {
  return el('div', { class: 'leg', style: { flexDirection: 'row', gap: '16px', flexWrap: 'wrap', marginTop: '10px', fontSize: '12px', color: 'var(--muted)' } },
    items.map(i => el('span', {}, el('span', { class: 'sw', style: { background: i.color, display: 'inline-block', marginRight: '6px' } }), i.nombre)));
}
