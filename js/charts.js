// Gráficas en SVG puro: sin librerías, sin build, funcionan offline.
import { el, limpiar, COPk, NUM } from './util.js?v=202612012214';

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
// Se dibuja con círculos y guiones en vez de rebanadas, para que las puntas
// queden redondas y quede una separación limpia entre pedazos.
export function donut(cont, datos, { centro, etiqueta, tam = 200, grosor = 26 } = {}) {
  limpiar(cont);
  const total = datos.reduce((t, d) => t + Math.max(0, d.valor), 0);
  const R = (tam - grosor) / 2, C = 2 * Math.PI * R, M = tam / 2;
  const svg = s('svg', { viewBox: `0 0 ${tam} ${tam}`, width: tam, height: tam, role: 'img',
    'aria-label': etiqueta || 'Distribución' });
  const g = s('g', { transform: `rotate(-90 ${M} ${M})` });
  svg.append(g);

  const base = s('circle', { cx: M, cy: M, r: R, fill: 'none',
    stroke: 'var(--panel-2)', 'stroke-width': grosor });
  g.append(base);

  if (total > 0) {
    const vivos = datos.filter(d => Math.max(0, d.valor) > 0);
    // La separación se encoge si hay muchos pedazos, para que ninguno desaparezca.
    const sep = Math.min(grosor * 0.55, C / (vivos.length * 6 || 1));
    const anima = matchMedia('(prefers-reduced-motion: no-preference)').matches;
    let recorrido = 0;
    vivos.forEach((d, i) => {
      const frac = Math.max(0, d.valor) / total;
      const largo = Math.max(1, frac * C - (vivos.length > 1 ? sep : 0));
      const arco = s('circle', {
        cx: M, cy: M, r: R, fill: 'none', stroke: d.color, 'stroke-width': grosor,
        'stroke-linecap': vivos.length > 1 ? 'round' : 'butt',
        'stroke-dasharray': `${largo} ${C - largo}`,
        'stroke-dashoffset': -recorrido,
        style: 'cursor:pointer;transition:stroke-width .15s,opacity .15s'
      });
      arco.addEventListener('mouseenter', () => arco.setAttribute('stroke-width', grosor + 5));
      arco.addEventListener('mouseleave', () => arco.setAttribute('stroke-width', grosor));
      enlazar(arco, `${d.nombre}\n${COPk(d.valor)}  ·  ${(frac * 100).toFixed(1).replace('.', ',')}%`);
      if (anima) {
        arco.style.strokeDasharray = `0 ${C}`;
        arco.style.transition += `, stroke-dasharray .55s var(--ease) ${i * 70}ms`;
        requestAnimationFrame(() => { arco.style.strokeDasharray = `${largo} ${C - largo}`; });
      }
      g.append(arco);
      recorrido += frac * C;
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
