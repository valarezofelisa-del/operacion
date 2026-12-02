// Enrutador, navegación y temas.
import { el, qs, limpiar, hoy } from './util.js';
import { estado, alCambiar } from './store.js';
import { TEMAS } from './ui.js';
import { inicio } from './paginas/inicio.js';
import { logistica } from './paginas/logistica.js';
import { meta } from './paginas/meta.js';
import { calculadora } from './paginas/calculadora.js';
import { finanzas } from './paginas/finanzas.js';
import { datos } from './paginas/datos.js';

const PAGINAS = [
  { id: 'inicio', nombre: 'Inicio', ic: '◎', c: 'var(--c1)', render: inicio },
  { id: 'logistica', nombre: 'Logística', ic: '⛟', c: 'var(--c6)', render: logistica },
  { id: 'meta', nombre: 'Meta', ic: '◈', c: 'var(--c5)', render: meta },
  { id: 'calculadora', nombre: 'Calculadora', ic: '∑', c: 'var(--c3)', render: calculadora },
  { id: 'finanzas', nombre: 'Finanzas', ic: '▤', c: 'var(--c2)', render: finanzas },
  { id: 'datos', nombre: 'Datos', ic: '↥', c: 'var(--c8)', render: datos }
];

const RANGOS = [
  { id: '7', nombre: '7 días' }, { id: '14', nombre: '14 días' },
  { id: '30', nombre: '30 días' }, { id: '90', nombre: '90 días' },
  { id: 'mes', nombre: 'Este mes' }, { id: 'todo', nombre: 'Todo' }
];

let pagina = location.hash.slice(1) || 'inicio';
let rangoId = localStorage.getItem('operacion.rango') || '30';

function calcRango() {
  if (rangoId === 'todo') return null;
  const h = hoy();
  if (rangoId === 'mes') return { desde: h.slice(0, 8) + '01', hasta: h };
  const d = new Date(h + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (+rangoId - 1));
  return { desde: d.toISOString().slice(0, 10), hasta: h };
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
    p.render(cuerpo, S, p.id === 'datos' ? null : calcRango(), pintar);
  } catch (e) {
    console.error(e);
    limpiar(cuerpo).append(el('div', { class: 'inner pad-top' },
      el('div', { class: 'note w' }, 'Algo se rompió al dibujar esta página: ' + e.message)));
  }

  // El filtro de fechas va debajo de la banda de color, no aplica en Datos.
  if (p.id !== 'datos') {
    const chips = el('div', { class: 'inner', style: { marginTop: '22px' } },
      el('div', { class: 'chips' }, RANGOS.map(r =>
        el('button', { class: 'chip' + (r.id === rangoId ? ' on' : ''), onclick: () => {
          rangoId = r.id; localStorage.setItem('operacion.rango', r.id); pintar();
        } }, r.nombre))));
    const banda = cuerpo.querySelector('.hero-band');
    if (banda && banda.nextSibling) cuerpo.insertBefore(chips, banda.nextSibling);
    else cuerpo.prepend(chips);
  }
  scrollTo({ top: 0, behavior: 'instant' });
}

function ponerTema(id) {
  document.documentElement.dataset.theme = id;
  localStorage.setItem('operacion.tema', id);
  qs('.temas').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  pintar();
}

function montar() {
  const nav = el('div', { class: 'nav' }, PAGINAS.map(p =>
    el('button', { 'data-id': p.id, style: { '--nav-c': p.c },
      onclick: () => { pagina = p.id; location.hash = p.id; pintar(); } },
      el('span', { class: 'ic' }, p.ic), p.nombre)));

  const temas = el('div', { class: 'temas' }, TEMAS.map(t =>
    el('button', { class: 'tema', 'data-id': t.id, title: t.nombre, 'aria-label': 'Tema ' + t.nombre,
      style: { background: t.muestra }, onclick: () => ponerTema(t.id) })));

  document.body.append(el('div', { class: 'app' },
    el('aside', { class: 'side' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }, 'OP'),
        el('div', {}, el('b', {}, 'Operación'), el('small', {}, 'Dropi + Meta'))),
      nav,
      el('div', { class: 'side-foot' }, temas)),
    el('main', { class: 'main' })));

  const guardado = localStorage.getItem('operacion.tema');
  document.documentElement.dataset.theme = TEMAS.some(t => t.id === guardado) ? guardado : 'noche';
  qs('.temas').querySelectorAll('button').forEach(b =>
    b.classList.toggle('on', b.dataset.id === document.documentElement.dataset.theme));

  addEventListener('hashchange', () => { pagina = location.hash.slice(1) || 'inicio'; pintar(); });
  alCambiar(() => {});
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pintar, 240); });
  pintar();
}

montar();
