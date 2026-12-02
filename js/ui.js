// Piezas visuales que se repiten en todas las páginas.
import { el, limpiar, corto, descargar, COP, COPk, PCT } from './util.js?v=202612012002';
import { donut } from './charts.js?v=202612012002';

export const TEMAS = [
  { id: 'noche', nombre: 'Noche', muestra: 'linear-gradient(135deg,#5b9dff,#a855f7)' },
  { id: 'aurora', nombre: 'Aurora', muestra: 'linear-gradient(135deg,#34d399,#818cf8)' },
  { id: 'atardecer', nombre: 'Atardecer', muestra: 'linear-gradient(135deg,#fb923c,#c084fc)' },
  { id: 'menta', nombre: 'Menta', muestra: 'linear-gradient(135deg,#0d9488,#2563eb)' },
  { id: 'claro', nombre: 'Claro', muestra: 'linear-gradient(135deg,#4f46e5,#db2777)' }
];

// Banda de color con el título de la página.
export function banda(titulo, lede, periodo) {
  return el('div', { class: 'hero-band fade' },
    periodo && el('span', { class: 'per' }, '◷ ', periodo),
    el('h1', {}, titulo),
    lede && el('p', { class: 'lede' }, lede));
}

// Tarjeta de número con color de acento.
export function kpi(k, v, sub, { ac, estado } = {}) {
  return el('div', { class: 'card hov ac' + (estado ? '' : ''), style: ac ? { '--ac': ac } : {} },
    el('span', { class: 'k' }, el('span', { class: 'pip' }), k),
    el('span', { class: 'v' + (estado ? ' ' + estado : '') }, v),
    sub && el('span', { class: 's' }, sub));
}

// Tabla ordenable, buscable y descargable.
// cols: [{ k, t, fmt?, num?, cel? }]  ·  cel devuelve un nodo
export function tabla(filas, cols, opts = {}) {
  const { buscar = true, csv = null, alto, porDefecto } = opts;
  const caja = el('div');
  let orden = porDefecto || null, asc = false, texto = '';

  const input = el('input', { type: 'text', placeholder: 'Buscar…' });
  const cuenta = el('span', { class: 'tcount' });
  const cuerpo = el('tbody');
  const thead = el('thead');

  const visibles = () => {
    let f = filas;
    if (texto) {
      const q = texto.toLowerCase();
      f = f.filter(r => cols.some(c => String(valor(r, c) ?? '').toLowerCase().includes(q)));
    }
    if (orden) {
      const c = cols.find(x => x.k === orden);
      f = [...f].sort((a, b) => {
        const A = a[orden], B = b[orden];
        const n = (A ?? -Infinity) - (B ?? -Infinity);
        const r = (c && c.num !== false && typeof A === 'number') ? n : String(A ?? '').localeCompare(String(B ?? ''), 'es');
        return asc ? r : -r;
      });
    }
    return f;
  };
  const valor = (r, c) => c.fmt ? c.fmt(r[c.k]) : r[c.k];

  function pintar() {
    const f = visibles();
    limpiar(cuerpo);
    f.forEach(r => {
      const tr = el('tr', {});
      cols.forEach((c, i) => {
        const cont = c.cel ? c.cel(r) : String(valor(r, c) ?? '—');
        tr.append(el(i === 0 ? 'th' : 'td', { class: i === 0 ? '' : (c.num !== false ? 'num' : ''), scope: i === 0 ? 'row' : null, title: c.titulo ? c.titulo(r) : null }, cont));
      });
      cuerpo.append(tr);
    });
    cuenta.textContent = f.length === filas.length ? `${filas.length} filas` : `${f.length} de ${filas.length}`;
    thead.querySelectorAll('th').forEach((th, i) => {
      const on = cols[i].k === orden;
      th.classList.toggle('sorted', on);
      const ar = th.querySelector('.ar'); if (ar) ar.textContent = on ? (asc ? '▲' : '▼') : '⇅';
    });
  }

  const trh = el('tr', {});
  cols.forEach(c => {
    const th = el('th', { onclick: () => { if (orden === c.k) asc = !asc; else { orden = c.k; asc = false; } pintar(); } },
      c.t, el('span', { class: 'ar' }, '⇅'));
    trh.append(th);
  });
  thead.append(trh);

  const barra = el('div', { class: 'tbar' });
  if (buscar) { input.addEventListener('input', () => { texto = input.value; pintar(); }); barra.append(input); }
  if (csv) barra.append(el('button', {
    class: 'btn sm', onclick: () => {
      const f = visibles();
      const linea = a => a.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',');
      descargar(csv, [linea(cols.map(c => c.t)), ...f.map(r => linea(cols.map(c => valor(r, c))))].join('\n'), 'text/csv');
    }
  }, '↓ CSV'));
  barra.append(cuenta);

  caja.append(barra, el('div', { class: 'tw', style: alto ? { maxHeight: alto } : {} }, el('table', {}, thead, cuerpo)));
  pintar();
  return caja;
}

// Fila de filtros tipo pastilla.
export function filtros(opciones, actual, onCambio) {
  return el('div', { class: 'chips' }, opciones.map(o =>
    el('button', {
      class: 'chip' + (o.id === actual ? ' on' : ''),
      onclick: () => onCambio(o.id)
    }, o.nombre, o.n != null && el('span', { class: 'n' }, o.n))));
}


// Círculo con leyenda en la que cada pedazo se prende y se apaga.
// clave: dónde se recuerda lo que apagaste. piezas: [{id,nombre,valor,color,icono,nota}]
export function circulo(clave, piezas, { centroTexto = 'Total', tam = 220, grosor = 30, etiqueta = '' } = {}) {
  const guardar = ids => { try { localStorage.setItem('operacion.circulo.' + clave, JSON.stringify(ids)); } catch {} };
  let apagados;
  try { apagados = new Set(JSON.parse(localStorage.getItem('operacion.circulo.' + clave) || '[]')); }
  catch { apagados = new Set(); }

  const dw = el('div', { class: 'donut-wrap' });
  const leyendas = el('div', { class: 'leg' });
  const caja = el('div', { class: 'hero' }, dw, leyendas);

  function pintar() {
    const vivas = piezas.filter(p => !apagados.has(p.id));
    const total = vivas.reduce((t, p) => t + Math.max(0, p.valor), 0);
    donut(dw, vivas, { tam, grosor, etiqueta,
      centro: { valor: COPk(total), texto: apagados.size ? centroTexto + ' (filtrado)' : centroTexto } });
    limpiar(leyendas);
    piezas.forEach(p => {
      const off = apagados.has(p.id);
      const fila = el('button', {
        class: 'leg-row' + (off ? ' off' : ''), type: 'button',
        'aria-pressed': String(!off), title: off ? 'Mostrar ' + p.nombre : 'Ocultar ' + p.nombre,
        onclick: () => { off ? apagados.delete(p.id) : apagados.add(p.id); guardar([...apagados]); pintar(); }
      },
        el('span', { class: 'sw', style: { background: off ? 'var(--line)' : p.color } }, off ? '' : (p.icono || '')),
        el('span', { class: 'nm' }, p.nombre, p.nota && el('small', {}, p.nota)),
        el('span', { class: 'vl' }, COP(p.valor)));
      leyendas.append(fila);
    });
    if (apagados.size) leyendas.append(el('button', {
      class: 'btn sm gho', style: { marginTop: '8px', alignSelf: 'flex-start' },
      onclick: () => { apagados.clear(); guardar([]); pintar(); }
    }, 'Mostrar todo'));
  }
  pintar();
  return caja;
}
