// Meta: en qué se va la pauta, campaña por campaña y anuncio por anuncio.
import { el, limpiar, COP, COPk, PCT, NUM, corto } from '../util.js';
import { calcular, serieDiaria, agruparMeta } from '../metrics.js';
import { columnas, barras, leyenda, PALETA } from '../charts.js';

const tarjeta = (k, v, sub, cls) => el('div', { class: 'card' },
  el('span', { class: 'k' }, k), el('span', { class: 'v' + (cls ? ' ' + cls : '') }, v),
  sub && el('span', { class: 's' }, sub));

export function meta(cont, S, rango) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const C = m._C;

  cont.append(
    el('div', { class: 'topbar' }, el('h1', {}, 'Meta'),
      el('span', { class: 's' }, rango ? `${corto(rango.desde)} – ${corto(rango.hasta)}` : 'Todo el histórico')),
    el('p', { class: 'lede' }, 'Lo que gastas en pauta contra lo que esa pauta te trajo. El CPA de Meta cuenta pedidos generados; el CPA real cuenta solo los que de verdad se entregaron.'));

  if (!C.length) {
    cont.append(el('div', { class: 'note w' },
      'Todavía no has cargado el export de Meta. Ve a Datos y sube el CSV de Ads Manager desglosado por campaña y anuncio. Mientras tanto, abajo va lo que se puede calcular con la pauta que registraste a mano en Finanzas.'));
    cont.append(el('div', { class: 'grid g4' },
      tarjeta('Pauta registrada', COPk(m.pauta), 'De los gastos manuales'),
      tarjeta('CPA Meta', COP(m.cpaMeta), 'Por pedido generado'),
      tarjeta('CPA real', COP(m.cpaReal), 'Por pedido entregado'),
      tarjeta('CPA máximo', COP(m.margenPlata), 'Donde ganas cero')));
    return;
  }

  const gasto = C.reduce((t, c) => t + c.gasto, 0);
  const ventasMeta = C.reduce((t, c) => t + c.ventas, 0);
  const msgs = C.reduce((t, c) => t + c.mensajes, 0);
  const imp = C.reduce((t, c) => t + c.impresiones, 0);
  const clics = C.reduce((t, c) => t + c.clics, 0);
  // Las ventas de verdad son las de Dropi; las de Meta sirven de contraste.
  const ventasReales = m.nPedidos;

  cont.append(el('div', { class: 'grid g4' },
    tarjeta('Inversión', COPk(gasto), `${NUM(gasto / m.dias)} por día`),
    tarjeta('Pedidos generados', NUM(ventasReales), 'Según Dropi'),
    tarjeta('CPA Meta', COP(m.cpaMeta), 'Por pedido generado'),
    tarjeta('CPA real', COP(m.cpaReal), 'Por pedido entregado', m.cpaReal > m.margenPlata ? 'neg' : 'pos'),
    tarjeta('Retorno sobre pauta', m.pauta ? NUM(m.ganEstimada / m.pauta, 2) + 'x' : '—', 'Ganancia estimada ÷ pauta', (m.ganEstimada / Math.max(1, m.pauta)) >= 1 ? 'pos' : 'neg'),
    tarjeta('Mensajes', NUM(msgs), msgs ? `${COP(gasto / msgs)} por mensaje` : null),
    tarjeta('Cierre', msgs ? PCT(ventasReales / msgs * 100) : '—', 'Pedidos ÷ mensajes'),
    tarjeta('CPM', imp ? COP(gasto / imp * 1000) : '—', imp ? `CTR ${PCT(clics / imp * 100, 2)}` : null)));

  // ---- gasto vs ganancia por día -------------------------------------
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));
  cont.append(el('h2', {}, 'Gastado contra ganado, día por día'),
    el('p', { class: 'sub' }, 'La barra azul es lo que metiste en pauta ese día; la verde es la ganancia de los pedidos que se entregaron. Como la entrega se demora, la verde siempre va unos días atrás.'));
  const ch1 = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, ch1,
    leyenda([{ nombre: 'Pauta', color: PALETA[0] }, { nombre: 'Ganancia entregada', color: PALETA[1] }])));
  requestAnimationFrame(() => columnas(ch1, serie, {
    series: [{ campo: 'pauta', color: PALETA[0] }, { campo: 'entra', color: PALETA[1] }],
    alto: 240, etiqueta: 'Pauta diaria contra ganancia entregada',
    tip: f => `${f.etiqueta}\nPauta ${COPk(f.pauta)}\nGanancia ${COPk(f.entra)}\n${f.pedidos} pedidos · ${f.entregas} entregas`
  }));

  // ---- por campaña -----------------------------------------------------
  const porCamp = agruparMeta(C, 'campana');
  cont.append(el('h2', {}, 'Por campaña'), el('p', { class: 'sub' }, 'Dónde se está yendo cada peso.'));
  const chB = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, chB));
  barras(chB, porCamp.slice(0, 10).map((c, i) => ({
    nombre: c.nombre, valor: c.gasto, color: PALETA[i % PALETA.length],
    detalle: `${c.nombre}\nGasto ${COPk(c.gasto)}\n${NUM(c.ventas)} ventas · CPA ${COP(c.cpa)}`
  })));
  cont.append(tablaMeta(porCamp, 'Campaña', m));

  // ---- por anuncio -----------------------------------------------------
  const porAnuncio = agruparMeta(C.filter(c => c.anuncio), 'anuncio');
  if (porAnuncio.length) {
    cont.append(el('h2', {}, 'Por anuncio'),
      el('p', { class: 'sub' }, 'El anuncio es donde de verdad se decide el CPA. Un anuncio con costo por mensaje bajo y cierre alto es el que hay que escalar.'));
    cont.append(tablaMeta(porAnuncio, 'Anuncio', m));
  }

  const porConjunto = agruparMeta(C.filter(c => c.conjunto), 'conjunto');
  if (porConjunto.length > 1) {
    cont.append(el('h2', {}, 'Por conjunto de anuncios'), el('p', { class: 'sub' }, 'Útil para ver qué segmentación aguanta el escalado.'));
    cont.append(tablaMeta(porConjunto, 'Conjunto', m));
  }
}

function tablaMeta(filas, titulo, m) {
  const t = el('table');
  t.append(el('thead', {}, el('tr', {},
    [titulo, 'Gasto', '% del gasto', 'Ventas', 'CPA', 'Mensajes', 'Costo msg', 'Cierre', 'CPM', 'CTR'].map(h => el('th', {}, h)))));
  const total = filas.reduce((s, f) => s + f.gasto, 0) || 1;
  const tb = el('tbody');
  filas.forEach(f => {
    const caro = f.cpa != null && m.margenPlata && f.cpa > m.margenPlata;
    tb.append(el('tr', {},
      el('th', { scope: 'row', title: f.nombre }, f.nombre.slice(0, 42)),
      el('td', { class: 'num' }, COP(f.gasto)),
      el('td', { class: 'num' }, PCT(f.gasto / total * 100)),
      el('td', { class: 'num' }, NUM(f.ventas)),
      el('td', { class: 'num ' + (caro ? 'neg' : f.cpa != null ? 'pos' : '') }, COP(f.cpa)),
      el('td', { class: 'num' }, NUM(f.mensajes)),
      el('td', { class: 'num' }, COP(f.costoMsg)),
      el('td', { class: 'num' }, PCT(f.cierre)),
      el('td', { class: 'num' }, COP(f.cpm)),
      el('td', { class: 'num' }, PCT(f.ctr, 2))));
  });
  t.append(tb);
  return el('div', { class: 'tw', style: { marginTop: '12px' } }, t);
}
