// Enrutador y chrome de la app.
import { el, qs, limpiar, hoy, corto } from './util.js';
import { estado, alCambiar } from './store.js';
import { inicio } from './paginas/inicio.js';
import { meta } from './paginas/meta.js';
import { calculadora } from './paginas/calculadora.js';
import { finanzas } from './paginas/finanzas.js';
import { datos } from './paginas/datos.js';

const PAGINAS = [
  { id: 'inicio', nombre: 'Inicio', ic: '◎', render: inicio },
  { id: 'meta', nombre: 'Meta', ic: '◈', render: meta },
  { id: 'calculadora', nombre: 'Calculadora', ic: '∑', render: calculadora },
  { id: 'finanzas', nombre: 'Finanzas', ic: '▤', render: finanzas },
  { id: 'datos', nombre: 'Datos', ic: '↥', render: datos }
];

const RANGOS = [
  { id: '7', nombre: '7 días', dias: 7 },
  { id: '14', nombre: '14 días', dias: 14 },
  { id: '30', nombre: '30 días', dias: 30 },
  { id: 'mes', nombre: 'Este mes' },
  { id: 'todo', nombre: 'Todo' }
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

  // El filtro de fechas no aplica a Datos.
  if (p.id !== 'datos') {
    const chips = el('div', { class: 'chips' }, RANGOS.map(r =>
      el('button', { class: 'chip' + (r.id === rangoId ? ' on' : ''), onclick: () => {
        rangoId = r.id; localStorage.setItem('operacion.rango', r.id); pintar();
      } }, r.nombre)));
    main.append(chips);
  }

  const cuerpo = el('div');
  main.append(cuerpo);
  try {
    p.render(cuerpo, S, p.id === 'datos' ? null : calcRango(), pintar);
  } catch (e) {
    console.error(e);
    limpiar(cuerpo).append(el('div', { class: 'note w' }, 'Algo se rompió al dibujar esta página: ' + e.message));
  }
  main.scrollIntoView({ block: 'start' });
}

function montar() {
  const nav = el('div', { class: 'nav' }, PAGINAS.map(p =>
    el('button', { 'data-id': p.id, onclick: () => { pagina = p.id; location.hash = p.id; pintar(); } },
      el('span', { class: 'ic' }, p.ic), p.nombre)));

  const temaBtn = el('button', { class: 'btn sm gho', onclick: () => {
    const nuevo = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = nuevo;
    localStorage.setItem('operacion.tema', nuevo);
  } }, 'Cambiar tema');

  document.body.append(el('div', { class: 'app' },
    el('aside', { class: 'side' },
      el('div', { class: 'brand' }, el('span', { class: 'dot' }),
        el('div', {}, el('b', {}, 'Operación'), el('small', {}, 'Dropi + Meta'))),
      nav,
      el('div', { class: 'side-foot' }, temaBtn)),
    el('main', { class: 'main' })));

  document.documentElement.dataset.theme = localStorage.getItem('operacion.tema') || 'dark';
  addEventListener('hashchange', () => { pagina = location.hash.slice(1) || 'inicio'; pintar(); });
  alCambiar(() => {});
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pintar, 220); });
  pintar();
}

montar();
