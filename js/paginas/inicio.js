// Inicio: dónde está tu plata hoy y qué viene en camino.
import { el, limpiar, COP, COPk, PCT, NUM, corto, mesLargo, diffDias, hoy } from '../util.js';
import { calcular, serieDiaria, porMes } from '../metrics.js';
import { donut, columnas, leyenda, PALETA } from '../charts.js';

const tarjeta = (k, v, sub, cls) => el('div', { class: 'card' },
  el('span', { class: 'k' }, k),
  el('span', { class: 'v' + (cls ? ' ' + cls : '') }, v),
  sub && el('span', { class: 's' }, sub));

export function inicio(cont, S, rango) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);

  if (!S.pedidos.length) {
    cont.append(
      el('h1', {}, 'Inicio'),
      el('p', { class: 'lede' }, 'Todavía no has cargado pedidos. Ve a Datos y suelta el export de órdenes y productos de Dropi para que el panel cobre vida.'),
      el('div', { class: 'empty' }, 'Sin pedidos cargados'));
    return;
  }

  cont.append(
    el('div', { class: 'topbar' },
      el('h1', {}, 'Inicio'),
      el('span', { class: 's' }, m.rango ? `${corto(m.rango.desde)} – ${corto(m.rango.hasta)} · ${m.dias} días` : 'Todo el histórico')),
    el('p', { class: 'lede' },
      m.rentable
        ? `Vas rentable: después de pauta, herramientas y devoluciones te quedan ${COP(m.plataLibre)} de los ${m.nPedidos} pedidos del período.`
        : `Ojo: con los gastos del período estás en ${COP(m.plataLibre)}. La pauta y las devoluciones se están comiendo la ganancia.`)
  );

  // ---- donut: dónde está la plata ------------------------------------
  const piezas = [
    { nombre: 'Ya cobrada', valor: m.ganCobrada, color: PALETA[1], nota: `${m.nEntregados} pedidos entregados` },
    { nombre: 'Por cobrar (en camino)', valor: m.ganPorCobrar, color: PALETA[0], nota: `${m.nCamino} en camino al ${PCT(m.tasaUsada * 100)} de entrega` },
    { nombre: 'Ya caída', valor: Math.abs(m.ganCaida), color: PALETA[7], nota: `${m.nCancelados} cancelados y ${m.nDevueltos} devueltos` },
    { nombre: 'Gasto por devolución', valor: m.costoDev, color: PALETA[3], nota: `${NUM(m.devTotales, 0)} devoluciones esperadas` }
  ];
  const dw = el('div', { class: 'donut-wrap' });
  const hero = el('div', { class: 'hero' }, dw,
    el('div', { class: 'leg' }, piezas.map(p => el('div', { class: 'leg-row' },
      el('span', { class: 'sw', style: { background: p.color } }),
      el('span', { class: 'nm' }, p.nombre, el('small', {}, p.nota)),
      el('span', { class: 'vl' }, COP(p.valor))))));
  cont.append(hero);
  donut(dw, piezas, { tam: 212, grosor: 28, etiqueta: 'Dónde está la plata del período',
    centro: { valor: COPk(m.ganEstimada), texto: 'Ganancia estimada' } });

  // ---- lo más importante del período ---------------------------------
  cont.append(el('h2', {}, 'Lo importante'),
    el('div', { class: 'grid g4' },
      tarjeta('Plata libre', COP(m.plataLibre), 'Después de todos los gastos', m.plataLibre >= 0 ? 'pos' : 'neg'),
      tarjeta('Movido', COPk(m.ventaMovida), `${m.nPedidos} pedidos · ${NUM(m.unidades)} unidades`),
      tarjeta('Gastado', COPk(m.gastoTotal), `Pauta ${COPk(m.pauta)} · resto ${COPk(m.gastoTotal - m.pauta)}`),
      tarjeta('Tasa de entrega', m.tasa == null ? '—' : PCT(m.tasa), `${m.madurosEnt} de ${m.maduros} maduros`),
      tarjeta('Ticket promedio', COP(m.ticket), `${NUM(m.unidadesProm, 2)} unidades por pedido`),
      tarjeta('Ganancia por entregado', COP(m.ganPorEntregado), 'Bruta, antes de pauta'),
      tarjeta('CPA real', COP(m.cpaReal), `Meta cobra ${COP(m.cpaMeta)} por pedido`),
      tarjeta('Margen neto', PCT(m.margenNeto), 'Sobre venta entregada', m.margenNeto >= 0 ? 'pos' : 'neg'),
      tarjeta('Entrega', m.diasEntrega == null ? '—' : NUM(m.diasEntrega, 1) + ' días', `Mediana ${m.diasEntregaMed ?? '—'} · de ${m.diasEntregaMin ?? '—'} a ${m.diasEntregaMax ?? '—'}`),
      tarjeta('Retirado', COPk(m.retiros), 'Plata que sacaste (no es gasto)'),
      tarjeta('Novedades', NUM(m.nNovedad), `${PCT(m.nPedidos ? m.nNovedad / m.nPedidos * 100 : 0)} de los pedidos`, m.nNovedad / Math.max(1, m.nPedidos) > .15 ? 'wrn' : ''),
      tarjeta('Pedidos por día', NUM(m.pedidosDia, 1), `${NUM(m.nEntregados / m.dias * 7, 1)} entregas por semana`)
    ));

  // ---- ritmo diario ---------------------------------------------------
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));
  cont.append(el('h2', {}, 'Ritmo diario'),
    el('p', { class: 'sub' }, 'Pedidos que entran contra pedidos que se entregan. Las entregas van corridas unos días: por eso la plata llega después de la venta.'));
  const ch = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, ch,
    leyenda([{ nombre: 'Pedidos generados', color: PALETA[0] }, { nombre: 'Pedidos entregados', color: PALETA[1] }])));
  requestAnimationFrame(() => columnas(ch, serie, {
    series: [{ campo: 'pedidos', color: PALETA[0] }, { campo: 'entregas', color: PALETA[1] }],
    alto: 220, formatoY: v => NUM(v), etiqueta: 'Pedidos generados y entregados por día',
    tip: f => `${f.etiqueta}\n${f.pedidos} generados\n${f.entregas} entregados\n${COPk(f.venta)} vendido`
  }));

  // ---- pedidos en camino ---------------------------------------------
  const camino = [...m.camino].sort((a, b) => String(a.fechaGuia || a.fecha).localeCompare(String(b.fechaGuia || b.fecha)));
  cont.append(el('h2', {}, `Pedidos en camino (${camino.length})`),
    el('p', { class: 'sub' }, 'Ordenados del más viejo al más nuevo. Los que llevan más días que tu tiempo normal de entrega son los que hay que empujar hoy.'));
  if (!camino.length) {
    cont.append(el('div', { class: 'empty' }, 'No hay pedidos en camino en este período.'));
  } else {
    const t = el('table');
    t.append(el('thead', {}, el('tr', {},
      ['Producto', 'Guía', 'Destino', 'Estado', 'Novedad', 'Días', 'Venta', 'Ganancia'].map(h => el('th', {}, h)))));
    const tb = el('tbody');
    camino.forEach(p => {
      const d = p.fechaGuia ? diffDias(p.fechaGuia, hoy()) : null;
      const tarde = d != null && m.diasEntregaMax != null && d > m.diasEntregaMax;
      tb.append(el('tr', {},
        el('th', { scope: 'row', title: p.producto }, (p.producto || '—').slice(0, 34)),
        el('td', { class: 'num' }, p.guiaNro || '—'),
        el('td', {}, p.ciudad ? `${p.ciudad}, ${p.departamento}` : p.departamento),
        el('td', {}, el('span', { class: 'tag ' + (p.novedad ? 'bd' : tarde ? 'wr' : 'go') }, p.estatus.replace(/_/g, ' '))),
        el('td', { title: p.novedad }, p.novedad ? p.novedad.slice(0, 28) : '—'),
        el('td', { class: 'num ' + (tarde ? 'neg' : '') }, d == null ? '—' : d + 'd'),
        el('td', { class: 'num' }, COP(p.venta)),
        el('td', { class: 'num' }, COP(p.ganancia))));
    });
    t.append(tb);
    cont.append(el('div', { class: 'tw' }, t));
  }

  // ---- resumen por mes -------------------------------------------------
  const meses = porMes(S.pedidos, S.gastos, S.campanas, S.cfg);
  if (meses.length) {
    cont.append(el('h2', {}, 'Mes a mes'),
      el('p', { class: 'sub' }, 'El histórico completo, sin importar el filtro de arriba.'));
    const t = el('table');
    t.append(el('thead', {}, el('tr', {},
      ['Mes', 'Pedidos', 'Entregados', 'Movido', 'Ganancia est.', 'Gastado', 'Plata libre', 'Margen', 'Retirado'].map(h => el('th', {}, h)))));
    const tb = el('tbody');
    meses.forEach(x => tb.append(el('tr', {},
      el('th', { scope: 'row' }, mesLargo(x.mes)),
      el('td', { class: 'num' }, NUM(x.nPedidos)),
      el('td', { class: 'num' }, NUM(x.nEntregados)),
      el('td', { class: 'num' }, COPk(x.ventaMovida)),
      el('td', { class: 'num' }, COPk(x.ganEstimada)),
      el('td', { class: 'num' }, COPk(x.gastoTotal)),
      el('td', { class: 'num ' + (x.plataLibre >= 0 ? 'pos' : 'neg') }, COPk(x.plataLibre)),
      el('td', { class: 'num' }, PCT(x.margenNeto)),
      el('td', { class: 'num' }, COPk(x.retiros)))));
    t.append(tb);
    cont.append(el('div', { class: 'tw' }, t));
  }
}
