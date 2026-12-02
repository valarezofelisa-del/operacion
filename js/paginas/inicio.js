// Inicio: dónde está tu plata hoy.
import { el, limpiar, COP, COPk, PCT, NUM, corto, mesLargo } from '../util.js?v=202612012241';
import { calcular, serieDiaria, porMes } from '../metrics.js?v=202612012241';
import { donut, columnas, leyenda, PALETA, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla, circulo } from '../ui.js?v=202612012241';
import { saldoActual, resumen } from '../wallet.js?v=202612012241';

export function inicio(cont, S, rango) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const per = rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico';

  if (!S.pedidos.length) {
    cont.append(banda('Inicio', 'Todavía no has cargado pedidos. Ve a Datos y suelta el export de Dropi para que el panel cobre vida.', per),
      el('div', { class: 'inner pad-top' }, el('div', { class: 'empty' }, 'Sin pedidos cargados')));
    return;
  }

  cont.append(banda('Inicio',
    m.rentable
      ? `Vas rentable. De los ${m.nPedidos} pedidos del período te quedan ${COP(m.plataLibre)} después de pauta, herramientas y devoluciones.`
      : `Ojo: con los gastos del período estás en ${COP(m.plataLibre)}. La pauta y las devoluciones se están comiendo la ganancia.`,
    per));

  const B = el('div', { class: 'inner pad-top fade' });
  cont.append(B);

  // ---- círculo filtrable: dónde está la plata ----------------------------
  B.append(el('p', { class: 'sub', style: { marginTop: '0' } },
    'Toca una pastilla de abajo para sacar ese pedazo del círculo o volverlo a meter. Lo que apagues se queda apagado la próxima vez que entres.'));
  B.append(circulo('inicio', [
    { id: 'cayo', nombre: 'Ya cayó', valor: m.ganCobrada, color: C(2), icono: '✓', nota: `${m.nEntregados} pedidos entregados y pagados` },
    { id: 'porcaer', nombre: 'Por caer', valor: m.ganPorCobrar, color: C(1), icono: '→', nota: `${m.nCamino} en camino, al ${PCT(m.tasaUsada * 100)} de entrega` },
    { id: 'nocae', nombre: 'No va a caer', valor: Math.abs(m.ganCaida) + m.ganEnCamino * (1 - m.tasaUsada), color: C(8), icono: '×', nota: `${m.nCancelados} cancelados, ${m.nDevueltos} devueltos y lo que se caiga` },
    { id: 'devol', nombre: 'Gasto por devolución', valor: m.costoDev, color: C(4), icono: '↩', nota: `${NUM(m.devTotales, 0)} devoluciones a ${COP(S.cfg.costoDevolucion)}` },
    { id: 'pauta', nombre: 'Pauta', valor: m.pauta, color: C(5), icono: '◈', nota: 'Lo que metiste en Meta' },
    { id: 'herr', nombre: 'Herramientas', valor: m.herramientas, color: C(7), icono: '⚙', nota: 'Prorrateadas al período' }
  ], { centroTexto: 'En el círculo', tam: 260, grosor: 34, etiqueta: 'Dónde está la plata del período' }));

  // ---- cuánta plata tengo -----------------------------------------------
  B.append(el('h2', {}, 'La plata que tengo'));
  const enDropi = saldoActual(S.wallet) ?? S.saldoManual;
  const otra = (S.otraPlata || []).reduce((t, x) => t + (+x.valor || 0), 0);
  const tengo = (enDropi ?? 0) + otra;
  B.append(el('div', { class: 'saldo' },
    el('div', {},
      el('span', { class: 'k' }, el('span', { class: 'pip' }), 'Disponible ahora mismo'),
      el('span', { class: 'v' }, enDropi == null && !otra ? 'Sin registrar' : COP(tengo)),
      el('div', { class: 'desglose' },
        el('span', {}, 'En el wallet de Dropi', el('b', {}, enDropi == null ? '—' : COP(enDropi))),
        otra > 0 && el('span', {}, 'Por fuera de Dropi', el('b', {}, COP(otra))),
        el('span', {}, 'Por caer de pedidos', el('b', {}, COP(m.ganPorCobrar))),
        el('span', {}, 'Si todo entra', el('b', {}, COP(tengo + m.ganPorCobrar))))),
    el('div', {}, el('span', { class: 's' },
      enDropi == null ? 'Pega el movimiento de tu wallet en Datos' : 'Último movimiento del wallet'))));

  // ---- plata libre, paso a paso ----------------------------------------
  B.append(el('h2', {}, 'Tu plata libre, paso a paso'),
    el('p', { class: 'sub' }, 'La ganancia estimada junta lo que ya cayó con lo que debería caer de los pedidos que van en camino. De ahí salen los gastos y lo que queda es tuyo.'));
  B.append(el('div', { class: 'grid g4' },
    kpi('Ya cayó', COP(m.ganCobrada), `${m.nEntregados} entregados`, { ac: C(2) }),
    kpi('Por caer', COP(m.ganPorCobrar), `${m.nCamino} en camino`, { ac: C(1) }),
    kpi('Ganancia estimada', COP(m.ganEstimada), 'Las dos sumadas', { ac: C(5) }),
    kpi('Menos gastos', COP(-m.gastoTotal), `Pauta ${COPk(m.pauta)} · resto ${COPk(m.gastoTotal - m.pauta)}`, { ac: C(4), estado: 'neg' }),
    kpi('Plata libre', COP(m.plataLibre), 'Antes de retiros', { ac: m.plataLibre >= 0 ? C(2) : C(4), estado: m.plataLibre >= 0 ? 'pos' : 'neg' }),
    kpi('Ya disponible hoy', COP(m.ganCobrada - m.gastoTotal), 'Solo con lo que ya cayó', { ac: C(6), estado: (m.ganCobrada - m.gastoTotal) >= 0 ? 'pos' : 'neg' }),
    kpi('Retirado', COPk(m.retiros), 'Plata tuya que ya sacaste', { ac: C(3) }),
    kpi('Queda en caja', COP(m.plataLibre - m.retiros), 'Plata libre menos retiros', { ac: C(6) })));

  // ---- el resto de lo importante ----------------------------------------
  B.append(el('h2', {}, 'Lo importante'));
  B.append(el('div', { class: 'grid g4' },
    kpi('Movido', COPk(m.ventaMovida), `${NUM(m.nPedidos)} pedidos · ${NUM(m.unidades)} unidades`, { ac: C(1) }),
    kpi('Gastado', COPk(m.gastoTotal), `${COP(m.gastoTotal / m.dias)} por día`, { ac: C(4) }),
    kpi('Tasa de entrega', m.tasa == null ? '—' : PCT(m.tasa), `${m.madurosEnt} de ${m.maduros} maduros`, { ac: C(2), estado: m.tasa >= 75 ? 'pos' : m.tasa >= 60 ? 'wrn' : 'neg' }),
    kpi('Margen neto', PCT(m.margenNeto), 'Sobre venta entregada', { ac: C(5), estado: m.margenNeto >= 0 ? 'pos' : 'neg' }),
    kpi('Ticket promedio', COP(m.ticket), `${NUM(m.unidadesProm, 2)} unidades por pedido`, { ac: C(6) }),
    kpi('Ganancia por entregado', COP(m.ganPorEntregado), 'Bruta, antes de pauta', { ac: C(2) }),
    kpi('CPA real', COP(m.cpaReal), `Meta cobra ${COP(m.cpaMeta)} por pedido`, { ac: C(3), estado: m.cpaReal > m.margenPlata ? 'neg' : 'pos' }),
    kpi('Entrega', m.diasEntrega == null ? '—' : NUM(m.diasEntrega, 1) + ' días', `Mediana ${m.diasEntregaMed ?? '—'} · de ${m.diasEntregaMin ?? '—'} a ${m.diasEntregaMax ?? '—'}`, { ac: C(1) }),
    kpi('Pedidos por día', NUM(m.pedidosDia, 1), `${NUM(m.nEntregados / m.dias * 7, 1)} entregas por semana`, { ac: C(5) }),
    kpi('En camino', NUM(m.nCamino), 'Míralos en Logística', { ac: C(1) }),
    kpi('Novedades', NUM(m.nNovedad), `${PCT(m.nPedidos ? m.nNovedad / m.nPedidos * 100 : 0)} de los pedidos`, { ac: C(7), estado: m.nNovedad / Math.max(1, m.nPedidos) > .15 ? 'wrn' : '' }),
    kpi('Plata libre por día', COP(m.plataLibreDia), `${COPk(m.plataLibreDia * 30)} al mes a este ritmo`, { ac: C(2), estado: m.plataLibreDia >= 0 ? 'pos' : 'neg' })));

  // ---- ritmo diario ------------------------------------------------------
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));
  B.append(el('h2', {}, 'Ritmo diario'),
    el('p', { class: 'sub' }, 'Pedidos que entran contra pedidos que se entregan. Las entregas van corridas unos días: por eso la plata llega después de la venta.'));
  const ch = el('div', { class: 'chart' });
  B.append(el('div', { class: 'card' }, ch,
    leyenda([{ nombre: 'Pedidos generados', color: C(1) }, { nombre: 'Pedidos entregados', color: C(2) }])));
  requestAnimationFrame(() => columnas(ch, serie, {
    series: [{ campo: 'pedidos', color: C(1) }, { campo: 'entregas', color: C(2) }],
    alto: 230, formatoY: v => NUM(v), etiqueta: 'Pedidos generados y entregados por día',
    tip: f => `${f.etiqueta}\n${f.pedidos} generados\n${f.entregas} entregados\n${COPk(f.venta)} vendido`
  }));

  // ---- día por día ---------------------------------------------------------
  B.append(el('h2', {}, 'Día por día'),
    el('p', { class: 'sub' }, '"Cayeron" son los pedidos que entraron ese día. "Enviados" son las guías que se generaron. "Entregados" son los que llegaron, que casi nunca son los mismos del día: por eso la plata entra después. Toca una columna para ordenar.'));
  B.append(tabla([...serie].reverse().map(d => ({
    fecha: corto(d.fecha), cayeron: d.pedidos, enviados: d.enviados, entregados: d.entregas,
    novedades: d.novedades, unidades: d.unidades, venta: d.venta,
    entro: d.entra, salio: -d.sale, neto: d.neto
  })), [
    { k: 'fecha', t: 'Día', num: false },
    { k: 'cayeron', t: 'Cayeron', fmt: NUM },
    { k: 'enviados', t: 'Enviados', fmt: NUM },
    { k: 'entregados', t: 'Entregados', fmt: NUM },
    { k: 'novedades', t: 'Novedades', fmt: NUM },
    { k: 'unidades', t: 'Unidades', fmt: NUM },
    { k: 'venta', t: 'Vendido', fmt: COPk },
    { k: 'entro', t: 'Entró', fmt: COP, cel: d => el('span', { class: 'pos' }, COP(d.entro)) },
    { k: 'salio', t: 'Salió', fmt: COP },
    { k: 'neto', t: 'Neto del día', fmt: COP,
      cel: d => el('span', { class: d.neto >= 0 ? 'pos' : 'neg' }, COP(d.neto)) }
  ], { buscar: false, csv: 'dia-por-dia.csv', alto: '440px' }));

  // ---- mes a mes ----------------------------------------------------------
  const meses = porMes(S.pedidos, S.gastos, S.campanas, S.cfg);
  if (meses.length) {
    B.append(el('h2', {}, 'Mes a mes'),
      el('p', { class: 'sub' }, 'El histórico completo, sin importar el filtro de arriba. Toca cualquier columna para ordenar.'));
    B.append(tabla(meses.map(x => ({
      mes: mesLargo(x.mes), pedidos: x.nPedidos, entregados: x.nEntregados, movido: x.ventaMovida,
      ganancia: x.ganEstimada, gastado: x.gastoTotal, libre: x.plataLibre, margen: x.margenNeto, retirado: x.retiros
    })), [
      { k: 'mes', t: 'Mes', num: false },
      { k: 'pedidos', t: 'Pedidos', fmt: NUM },
      { k: 'entregados', t: 'Entregados', fmt: NUM },
      { k: 'movido', t: 'Movido', fmt: COPk },
      { k: 'ganancia', t: 'Ganancia est.', fmt: COPk },
      { k: 'gastado', t: 'Gastado', fmt: COPk },
      { k: 'libre', t: 'Plata libre', fmt: COPk, cel: r => el('span', { class: r.libre >= 0 ? 'pos' : 'neg' }, COPk(r.libre)) },
      { k: 'margen', t: 'Margen', fmt: v => PCT(v) },
      { k: 'retirado', t: 'Retirado', fmt: COPk }
    ], { buscar: false, csv: 'meses.csv' }));
  }
}
