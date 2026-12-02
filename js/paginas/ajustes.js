// Ajustes: cómo se ve la app y qué queda pendiente por hacer.
import { el, limpiar, COP, uid } from '../util.js?v=202612012241';
import { banda, TEMAS } from '../ui.js?v=202612012241';
import { FONDOS, ACENTOS, FUENTES, TAMANOS, REDONDEZ, DENSIDADES, DEFECTO, leerLook, guardarLook } from '../look.js?v=202612012241';
import { setCfg } from '../store.js?v=202612012241';

function grupo(titulo, nota, hijos) {
  return el('div', { class: 'card', style: { marginBottom: '13px' } },
    el('span', { class: 'k' }, el('span', { class: 'pip' }), titulo),
    nota && el('p', { class: 'sub', style: { marginBottom: '12px', marginTop: '2px' } }, nota),
    hijos);
}

function muestras(lista, actual, onPick, pintarMuestra) {
  return el('div', { class: 'swatches' }, lista.map(o =>
    el('button', { class: 'swatch' + (o.id === actual ? ' on' : ''), type: 'button',
      onclick: () => onPick(o.id) }, pintarMuestra(o), o.nombre)));
}

export function ajustes(cont, S, _r, repintar) {
  limpiar(cont);
  let L = leerLook();
  const set = (k, v) => { L = { ...L, [k]: v }; guardarLook(L); repintar(); };

  cont.append(banda('Ajustes', 'Arma la app a tu gusto: fondo, color, fuente, redondez y qué tan apretado quieres todo. Se guarda en este dispositivo.'));
  const B = el('div', { class: 'inner pad-top fade' });
  cont.append(B);

  // ---- temas base --------------------------------------------------------
  B.append(el('h2', {}, 'Apariencia'));
  B.append(grupo('Tema base', 'El punto de partida. Lo de abajo lo modifica.',
    muestras(TEMAS.map(t => ({ id: t.id, nombre: t.nombre, muestra: t.muestra })), L.tema,
      id => set('tema', id),
      o => el('span', { class: 'barra', style: { background: o.muestra } }))));

  B.append(grupo('Fondo', 'Negro total, carbón, azul noche, café, o claro.',
    muestras(FONDOS, L.fondo, id => set('fondo', id),
      o => el('span', { class: 'bola', style: { background: o.vars ? o.vars['--bg'] : 'var(--bg)' } }))));

  B.append(grupo('Color de acento', 'El color de los botones, las gráficas y la banda de arriba.',
    muestras(ACENTOS, L.acento, id => set('acento', id),
      o => el('span', { class: 'barra', style: { background: o.base ? `linear-gradient(90deg,${o.base},${o.c})` : 'var(--hero)' } }))));

  B.append(grupo('Fuente',
    'Si alguna se te ve rara es porque tu equipo no la tiene instalada; prueba otra.',
    muestras(FUENTES, L.fuente, id => set('fuente', id),
      o => el('span', { style: { fontFamily: o.css, fontSize: '17px', fontWeight: '700' } }, 'Aa'))));

  B.append(grupo('Tamaño de letra', null,
    muestras(TAMANOS, L.tamano, id => set('tamano', id),
      o => el('span', { style: { fontSize: o.px + 'px', fontWeight: '700' } }, 'Aa'))));

  B.append(grupo('Esquinas', 'Qué tan redondas quieres las tarjetas y los botones.',
    muestras(REDONDEZ, L.redondez, id => set('redondez', id),
      o => el('span', { style: { width: '32px', height: '22px', background: 'var(--c1)', borderRadius: o.rs } }))));

  B.append(grupo('Densidad', 'Qué tan apretado va todo. Compacta cabe más en pantalla.',
    muestras(DENSIDADES, L.densidad, id => set('densidad', id),
      o => el('span', { style: { display: 'flex', flexDirection: 'column', gap: o.id === 'compacta' ? '2px' : o.id === 'amplia' ? '7px' : '4px' } },
        [0, 1, 2].map(() => el('span', { style: { width: '30px', height: '4px', background: 'var(--c1)', borderRadius: '2px', display: 'block' } }))))));

  B.append(grupo('Detalles', null, el('div', {},
    el('label', { class: 'conmuta' },
      el('input', { type: 'checkbox', checked: L.banda !== false, onchange: e => set('banda', e.target.checked) }),
      'Banda de color en el título de cada página'),
    el('label', { class: 'conmuta' },
      el('input', { type: 'checkbox', checked: L.fondoVivo !== false, onchange: e => set('fondoVivo', e.target.checked) }),
      'Resplandor de color en el fondo'))));

  B.append(el('button', { class: 'btn', onclick: () => { guardarLook({ ...DEFECTO }); repintar(); } },
    'Volver a como venía'));

  // ---- supuestos del negocio ----------------------------------------------
  B.append(el('h2', {}, 'Supuestos del negocio'),
    el('p', { class: 'sub' }, 'Los mismos de la Calculadora, aquí a la mano. Mueven todos los números de la app.'));
  const dm = el('input', { type: 'number', value: S.cfg.diasMaduro, min: 1, max: 60 });
  const cd = el('input', { type: 'number', value: S.cfg.costoDevolucion, min: 0, step: 500 });
  const co = el('input', { type: 'number', value: S.cfg.cpaObjetivoPct, min: 10, max: 95 });
  const cc = el('input', { type: 'number', value: S.cfg.cicloCaja ?? 7, min: 1, max: 40 });
  B.append(el('div', { class: 'card' }, el('div', { class: 'row' },
    el('div', {}, el('label', { class: 'f' }, 'Días para pedido maduro'), dm),
    el('div', {}, el('label', { class: 'f' }, 'Costo de devolución'), cd),
    el('div', {}, el('label', { class: 'f' }, '% del techo para pauta'), co),
    el('div', {}, el('label', { class: 'f' }, 'Días del ciclo de caja'), cc),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn pri', onclick: () => {
        setCfg({ diasMaduro: +dm.value || 8, costoDevolucion: +cd.value || 0,
          cpaObjetivoPct: +co.value || 55, cicloCaja: +cc.value || 7 });
        repintar();
      } }, 'Guardar')))));
  B.append(el('div', { class: 'note' },
    'El ciclo de caja es cuántos días pasan entre que pagas la pauta y te vuelve esa plata en ganancia entregada. Es el número que decide cuánta pauta aguanta tu saldo.'));

  // ---- versión --------------------------------------------------------------
  const ver = document.querySelector('meta[name="app-version"]')?.content || 'sin número';
  const bonita = /^\d{12}$/.test(ver)
    ? `${ver.slice(6,8)}/${ver.slice(4,6)}/${ver.slice(0,4)} a las ${ver.slice(8,10)}:${ver.slice(10,12)}`
    : ver;
  B.append(el('h2', {}, 'Versión'),
    el('p', { class: 'sub' }, 'Si acabo de subir un cambio y no lo ves, dale a buscar actualización: eso le pide al navegador que bote la copia vieja.'));
  B.append(el('div', { class: 'card' }, el('div', { class: 'row' },
    el('div', {}, el('span', { class: 'k' }, el('span', { class: 'pip' }), 'Versión instalada'),
      el('span', { class: 'v sm' }, bonita)),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn pri', onclick: async () => {
        try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch {}
        const u = new URL(location.href);
        u.searchParams.set('r', Date.now());
        location.replace(u.toString());
      } }, 'Buscar actualización')))));

  // ---- pendientes -----------------------------------------------------------
  B.append(el('h2', {}, 'Lo que falta por terminar'),
    el('p', { class: 'sub' }, 'La lista viva de lo que vamos dejando a medias. Táchalo cuando quede listo o agrega lo que se te ocurra.'));
  B.append(pendientes(repintar));
}

const CLAVE_P = 'operacion.pendientes';
const BASE = [
  { id: 'p1', tx: 'Conectar Dropi por API para que los pedidos entren solos, sin subir el Excel', listo: false },
  { id: 'p2', tx: 'Métricas por campaña en Escalado: definir los rangos de bueno y malo contigo', listo: false },
  { id: 'p3', tx: 'Histórico de cuánto subiste la pauta y qué pasó con el CPA después', listo: false },
  { id: 'p4', tx: 'Avisos cuando un pedido lleva muchos días sin moverse', listo: false },
  { id: 'p5', tx: 'Comparar varios productos entre sí cuando tengas más de uno corriendo', listo: false },
  { id: 'p6', tx: 'Cuadre de caja: comparar lo que calcula la app contra el saldo real del wallet', listo: false }
];

function leerP() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_P) || 'null');
    return Array.isArray(g) ? g : [...BASE];
  } catch { return [...BASE]; }
}
const guardarP = l => { try { localStorage.setItem(CLAVE_P, JSON.stringify(l)); } catch {} };

function pendientes(repintar) {
  let lista = leerP();
  const caja = el('div', { class: 'card pad0' });
  const pintar = () => {
    limpiar(caja);
    lista.forEach(p => caja.append(el('div', { class: 'pend' + (p.listo ? ' listo' : '') },
      el('input', { type: 'checkbox', checked: p.listo, onchange: () => {
        p.listo = !p.listo; guardarP(lista); pintar();
      } }),
      el('span', { class: 'tx' }, p.tx),
      el('button', { class: 'btn sm gho dgr', onclick: () => {
        lista = lista.filter(x => x.id !== p.id); guardarP(lista); pintar();
      } }, '×'))));
    if (!lista.length) caja.append(el('div', { class: 'pend' }, el('span', {}), el('span', { class: 'tx' }, 'Nada pendiente.'), el('span', {})));
  };
  pintar();
  const nuevo = el('input', { type: 'text', placeholder: 'Agregar algo por hacer…' });
  const add = () => {
    if (!nuevo.value.trim()) return;
    lista = [...lista, { id: uid(), tx: nuevo.value.trim(), listo: false }];
    guardarP(lista); nuevo.value = ''; pintar();
  };
  nuevo.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  return el('div', {}, caja, el('div', { class: 'row', style: { marginTop: '11px' } },
    el('div', {}, nuevo),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } }, el('button', { class: 'btn', onclick: add }, 'Agregar'))));
}
