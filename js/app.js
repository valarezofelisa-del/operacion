// Enrutador, navegación y temas.
import { el, qs, limpiar, hoy } from './util.js?v=202612012241';
import { estado, alCambiar } from './store.js?v=202612012241';
import { leerLook, guardarLook, aplicar } from './look.js?v=202612012241';
import { inicio } from './paginas/inicio.js?v=202612012241';
import { logistica } from './paginas/logistica.js?v=202612012241';
import { meta } from './paginas/meta.js?v=202612012241';
import { calculadora } from './paginas/calculadora.js?v=202612012241';
import { finanzas } from './paginas/finanzas.js?v=202612012241';
import { datos } from './paginas/datos.js?v=202612012241';
import { escaladoPag } from './paginas/escaladoPag.js?v=202612012241';
import { ajustes } from './paginas/ajustes.js?v=202612012241';

const PAGINAS = [
  { id: 'inicio', nombre: 'Inicio', ic: '◎', c: 'var(--c1)', render: inicio },
  { id: 'logistica', nombre: 'Logística', ic: '⛟', c: 'var(--c6)', render: logistica },
  { id: 'meta', nombre: 'Meta', ic: '◈', c: 'var(--c5)', render: meta },
  { id: 'escalado', nombre: 'Escalado', ic: '↗', c: 'var(--c7)', render: escaladoPag },
  { id: 'calculadora', nombre: 'Calculadora', ic: '∑', c: 'var(--c3)', render: calculadora },
  { id: 'finanzas', nombre: 'Finanzas', ic: '▤', c: 'var(--c2)', render: finanzas },
  { id: 'datos', nombre: 'Datos', ic: '↥', c: 'var(--c8)', render: datos },
  { id: 'ajustes', nombre: 'Ajustes', ic: '⚙', c: 'var(--c4)', render: ajustes }
];
const SIN_FECHAS = new Set(['datos', 'ajustes']);

const RANGOS = [
  { id: 'hoy', nombre: 'Hoy' }, { id: 'ayer', nombre: 'Ayer' },
  { id: '7', nombre: '7 días' }, { id: '14', nombre: '14 días' },
  { id: '30', nombre: '30 días' }, { id: '90', nombre: '90 días' },
  { id: 'mes', nombre: 'Este mes' }, { id: 'todo', nombre: 'Todo' },
  { id: 'custom', nombre: 'Elegir fechas' }
];

let pagina = location.hash.slice(1) || 'inicio';
let rangoId = localStorage.getItem('operacion.rango') || '30';
let custom = (() => {
  try { return JSON.parse(localStorage.getItem('operacion.rangoCustom') || 'null') || null; }
  catch { return null; }
})();

const menosDias = (f, n) => {
  const d = new Date(f + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

function calcRango() {
  const h = hoy();
  if (rangoId === 'todo') return null;
  if (rangoId === 'hoy') return { desde: h, hasta: h };
  if (rangoId === 'ayer') { const a = menosDias(h, 1); return { desde: a, hasta: a }; }
  if (rangoId === 'mes') return { desde: h.slice(0, 8) + '01', hasta: h };
  if (rangoId === 'custom') {
    const d = custom?.desde || menosDias(h, 6), t = custom?.hasta || h;
    return d <= t ? { desde: d, hasta: t } : { desde: t, hasta: d };
  }
  return { desde: menosDias(h, +rangoId - 1), hasta: h };
}

function pintar() {
  const S = estado();
  const p = PAGINAS.find(x => x.id === pagina) || PAGINAS[0];
  document.title = p.nombre + ' · Operación';

  qs('.nav').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === p.id));

  const main = qs('.main');
  limpiar(main);

  const cuerpo = el('div');
  main.append(cuerpo);
  try {
    p.render(cuerpo, S, SIN_FECHAS.has(p.id) ? null : calcRango(), pintar);
  } catch (e) {
    console.error(e);
    limpiar(cuerpo).append(el('div', { class: 'inner pad-top' },
      el('div', { class: 'note w' }, 'Algo se rompió al dibujar esta página: ' + e.message)));
  }

  // El filtro de fechas va debajo de la banda de color, no aplica en Datos.
  if (!SIN_FECHAS.has(p.id)) {
    const fila = el('div', { class: 'chips' }, RANGOS.map(r =>
      el('button', { class: 'chip' + (r.id === rangoId ? ' on' : ''), onclick: () => {
        rangoId = r.id; localStorage.setItem('operacion.rango', r.id); pintar();
      } }, r.nombre)));
    const chips = el('div', { class: 'inner', style: { marginTop: '22px' } }, fila);

    if (rangoId === 'custom') {
      const r = calcRango();
      const d1 = el('input', { type: 'date', value: r.desde, max: hoy() });
      const d2 = el('input', { type: 'date', value: r.hasta, max: hoy() });
      const aplicar = () => {
        custom = { desde: d1.value || r.desde, hasta: d2.value || r.hasta };
        localStorage.setItem('operacion.rangoCustom', JSON.stringify(custom));
        pintar();
      };
      d1.addEventListener('change', aplicar);
      d2.addEventListener('change', aplicar);
      const unDia = f => { custom = { desde: f, hasta: f }; localStorage.setItem('operacion.rangoCustom', JSON.stringify(custom)); pintar(); };
      chips.append(el('div', { class: 'fechas' },
        el('div', {}, el('label', { class: 'f' }, 'Desde'), d1),
        el('div', {}, el('label', { class: 'f' }, 'Hasta'), d2),
        el('button', { class: 'btn sm', title: 'Poner las dos fechas en el mismo día',
          onclick: () => unDia(d1.value || r.desde) }, 'Solo ese día'),
        el('span', { class: 's' }, r.desde === r.hasta
          ? 'Viendo un solo día'
          : `${Math.round((new Date(r.hasta) - new Date(r.desde)) / 864e5) + 1} días`)));
    }
    const banda = cuerpo.querySelector('.hero-band');
    if (banda && banda.nextSibling) cuerpo.insertBefore(chips, banda.nextSibling);
    else cuerpo.prepend(chips);
  }
  scrollTo({ top: 0, behavior: 'instant' });
}

function montar() {
  const nav = el('div', { class: 'nav' }, PAGINAS.map(p =>
    el('button', { 'data-id': p.id, style: { '--nav-c': p.c },
      onclick: () => { pagina = p.id; location.hash = p.id; pintar(); } },
      el('span', { class: 'ic' }, p.ic), p.nombre)));

  const atajo = el('button', { class: 'btn sm gho', style: { width: '100%' },
    onclick: () => { pagina = 'ajustes'; location.hash = 'ajustes'; pintar(); } }, '⚙  Personalizar');

  document.body.append(el('div', { class: 'app' },
    el('aside', { class: 'side' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }, 'OP'),
        el('div', {}, el('b', {}, 'Operación'), el('small', {}, 'Dropi + Meta'))),
      nav,
      el('div', { class: 'side-foot' }, atajo)),
    el('main', { class: 'main' })));

  aplicar(leerLook());

  addEventListener('hashchange', () => { pagina = location.hash.slice(1) || 'inicio'; pintar(); });
  alCambiar(() => {});
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pintar, 240); });
  pintar();
}

montar();
