// Finanzas: gastos diarios, flujo de caja y si el negocio es rentable de verdad.
import { el, limpiar, COP, COPk, PCT, NUM, corto, hoy, mesLargo } from '../util.js';
import { calcular, serieDiaria, porMes } from '../metrics.js';
import { columnas, barras, leyenda, donut, PALETA, C } from '../charts.js';
import { banda, kpi, tabla } from '../ui.js';
import { addGasto, delGasto, CATEGORIAS, ES_RETIRO } from '../store.js';

export function finanzas(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));

  cont.append(banda('Finanzas',
    m.rentable
      ? `El negocio es rentable en este período: entraron ${COPk(m.ganEstimada)} de ganancia y salieron ${COPk(m.gastoTotal)} en gastos, así que te quedan ${COP(m.plataLibre)}.`
      : `En este período el negocio no da: ${COPk(m.ganEstimada)} de ganancia contra ${COPk(m.gastoTotal)} de gastos. Vas en ${COP(m.plataLibre)}.`,
    rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} días` : 'Todo el histórico'));
  const cont0 = cont;
  cont = el('div', { class: 'inner pad-top fade' });
  cont0.append(cont);

  // ---- veredicto -------------------------------------------------------
  cont.append(el('div', { class: 'grid g4' },
    kpi('¿Soy rentable?', m.rentable ? 'Sí' : 'No', `Margen neto ${PCT(m.margenNeto)}`, { ac: m.rentable ? C(2) : C(4), estado: m.rentable ? 'pos' : 'neg' }),
    kpi('Entró', COPk(m.ganEstimada), `${COPk(m.ganCobrada)} ya cayó + ${COPk(m.ganPorCobrar)} por caer`, { ac: C(2) }),
    kpi('Salió', COPk(m.gastoTotal), 'Sin contar retiros', { ac: C(4) }),
    kpi('Quedó', COP(m.plataLibre), `${COP(m.plataLibreDia)} por día`, { ac: C(1), estado: m.plataLibre >= 0 ? 'pos' : 'neg' }),
    kpi('Movido', COPk(m.ventaMovida), `${NUM(m.nPedidos)} pedidos`, { ac: C(6) }),
    kpi('Sacado', COPk(m.retiros), 'Retiros tuyos', { ac: C(3) }),
    kpi('En la caja', COP(m.plataLibre - m.retiros), 'Plata libre menos lo que sacaste', { ac: C(5), estado: (m.plataLibre - m.retiros) >= 0 ? 'pos' : 'neg' }),
    kpi('Por caer', COPk(m.ganPorCobrar), `${m.nCamino} pedidos en camino`, { ac: C(1) })));

  // ---- en qué se va la plata ------------------------------------------
  const desglose = [
    { nombre: 'Pauta', valor: m.pauta, color: C(1) },
    { nombre: 'Devoluciones', valor: m.costoDev, color: C(4) },
    { nombre: 'Herramientas', valor: m.herramientas, color: C(5) },
    { nombre: 'Otros gastos', valor: m.otrosGastos, color: C(7) }
  ].filter(d => d.valor > 0);
  cont.append(el('h2', {}, 'En qué se va la plata'),
    el('p', { class: 'sub' }, 'Los retiros no entran aquí: esos son plata tuya saliendo, no un costo de operar. Las herramientas salen de los gastos fijos que configuraste en Datos, así que no las registres también a mano o se contarían dos veces.'));
  const chD = el('div', { class: 'chart' });
  const dwG = el('div', { class: 'donut-wrap' });
  cont.append(el('div', { class: 'grid g2' },
    el('div', { class: 'card' }, chD),
    el('div', { class: 'card', style: { display: 'grid', placeItems: 'center' } }, dwG)));
  barras(chD, desglose.map(d => ({ ...d, detalle: `${d.nombre}: ${COP(d.valor)} (${PCT(d.valor / m.gastoTotal * 100)} del gasto)` })));
  donut(dwG, desglose, { tam: 190, grosor: 28, etiqueta: 'Reparto del gasto',
    centro: { valor: COPk(m.gastoTotal), texto: 'Gastado' } });

  // ---- flujo de caja ----------------------------------------------------
  cont.append(el('h2', {}, 'Flujo de caja diario'),
    el('p', { class: 'sub' }, 'Verde es lo que entra el día que Dropi entrega; azul es lo que sale en pauta y gastos. La línea es la caja acumulada: si cruza hacia abajo, estás financiando la operación de tu bolsillo.'));
  const chF = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, chF,
    leyenda([{ nombre: 'Entra', color: C(2) }, { nombre: 'Sale', color: C(1) }, { nombre: 'Caja acumulada', color: C(5) }])));
  requestAnimationFrame(() => columnas(chF, serie, {
    series: [{ campo: 'entra', color: C(2) }, { campo: 'sale', color: C(1) }],
    linea: { campo: 'caja', color: C(5) }, alto: 280, etiqueta: 'Entradas, salidas y caja acumulada por día',
    tip: f => `${f.etiqueta}\nEntra ${COPk(f.entra)}\nSale ${COPk(f.sale)}\nNeto ${COPk(f.neto)}\nCaja ${COPk(f.caja)}`
  }));

  cont.append(tabla([...serie].reverse().map(d => ({
    dia: corto(d.fecha), pedidos: d.pedidos, entregas: d.entregas, entra: d.entra,
    pauta: -d.pauta, otros: -d.otros, neto: d.neto, caja: d.caja, retiro: d.retiro
  })), [
    { k: 'dia', t: 'Día', num: false },
    { k: 'pedidos', t: 'Pedidos', fmt: NUM },
    { k: 'entregas', t: 'Entregas', fmt: NUM },
    { k: 'entra', t: 'Entró', fmt: COP, cel: r => el('span', { class: 'pos' }, COP(r.entra)) },
    { k: 'pauta', t: 'Pauta', fmt: COP },
    { k: 'otros', t: 'Otros', fmt: COP },
    { k: 'neto', t: 'Neto', fmt: COP, cel: r => el('span', { class: r.neto >= 0 ? 'pos' : 'neg' }, COP(r.neto)) },
    { k: 'caja', t: 'Caja', fmt: COP, cel: r => el('span', { class: r.caja >= 0 ? '' : 'neg' }, COP(r.caja)) },
    { k: 'retiro', t: 'Retiros', fmt: v => v ? COP(v) : '—' }
  ], { buscar: false, csv: 'flujo-de-caja.csv', alto: '420px' }));

  // ---- registrar gasto --------------------------------------------------
  cont.append(el('h2', {}, 'Registrar un movimiento'),
    el('p', { class: 'sub' }, 'Pauta, herramientas, devoluciones, retiros. Si cargas el export de Meta, no hace falta registrar la pauta a mano.'));
  const gF = el('input', { type: 'date', value: hoy() });
  const gC = el('input', { type: 'text', placeholder: 'Pauta del día, devolución pedido 99104, retiro…' });
  const gT = el('select', {}, CATEGORIAS.map(c => el('option', { value: c }, c)));
  const gV = el('input', { type: 'number', placeholder: '0', min: 0, step: 1000 });
  const guardar = () => {
    const valor = +gV.value;
    if (!valor || valor <= 0) { gV.focus(); return; }
    addGasto({ fecha: gF.value || hoy(), concepto: gC.value.trim() || gT.value, categoria: gT.value, valor });
    gC.value = ''; gV.value = ''; repintar();
  };
  gV.addEventListener('keydown', e => { if (e.key === 'Enter') guardar(); });
  cont.append(el('div', { class: 'card' }, el('div', { class: 'row' },
    el('div', { style: { maxWidth: '150px' } }, el('label', { class: 'f' }, 'Fecha'), gF),
    el('div', { style: { flex: '2' } }, el('label', { class: 'f' }, 'Concepto'), gC),
    el('div', { style: { maxWidth: '170px' } }, el('label', { class: 'f' }, 'Categoría'), gT),
    el('div', { style: { maxWidth: '150px' } }, el('label', { class: 'f' }, 'Valor'), gV),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } }, el('button', { class: 'btn pri', onclick: guardar }, 'Agregar')))));

  // ---- movimientos ------------------------------------------------------
  const G = m._G;
  if (G.length) {
    cont.append(el('h2', {}, `Movimientos (${G.length})`),
      el('p', { class: 'sub' }, 'Busca por concepto o categoría, ordena tocando una columna, o bájalo en CSV.'));
    cont.append(tabla([...G].sort((a, b) => b.fecha.localeCompare(a.fecha)), [
      { k: 'fecha', t: 'Fecha', num: false, fmt: v => corto(v) },
      { k: 'concepto', t: 'Concepto', num: false },
      { k: 'categoria', t: 'Categoría', num: false,
        cel: r => el('span', { class: 'tag ' + (ES_RETIRO(r.categoria) ? 'go' : r.categoria === 'Pauta' ? 'wr' : r.categoria === 'Devolución' ? 'bd' : 'nt') }, r.categoria) },
      { k: 'valor', t: 'Valor', fmt: COP },
      { k: 'id', t: '', num: false, fmt: () => '',
        cel: r => el('button', { class: 'btn sm gho dgr', onclick: () => { delGasto(r.id); repintar(); } }, 'Borrar') }
    ], { csv: 'movimientos.csv', alto: '420px' }));
  }

  // ---- mes a mes --------------------------------------------------------
  const meses = porMes(S.pedidos, S.gastos, S.campanas, S.cfg);
  if (meses.length) {
    cont.append(el('h2', {}, 'Rentabilidad mes a mes'));
    cont.append(tabla(meses.map(x => ({
      mes: mesLargo(x.mes), movido: x.ventaMovida, ganancia: x.ganEstimada, pauta: x.pauta,
      otros: x.gastoTotal - x.pauta, libre: x.plataLibre, margen: x.margenNeto,
      retirado: x.retiros, rentable: x.rentable
    })), [
      { k: 'mes', t: 'Mes', num: false },
      { k: 'movido', t: 'Movido', fmt: COPk },
      { k: 'ganancia', t: 'Ganancia', fmt: COPk },
      { k: 'pauta', t: 'Pauta', fmt: COPk },
      { k: 'otros', t: 'Otros gastos', fmt: COPk },
      { k: 'libre', t: 'Plata libre', fmt: COPk, cel: r => el('span', { class: r.libre >= 0 ? 'pos' : 'neg' }, COPk(r.libre)) },
      { k: 'margen', t: 'Margen', fmt: v => PCT(v) },
      { k: 'retirado', t: 'Retirado', fmt: COPk },
      { k: 'rentable', t: '¿Rentable?', num: false, fmt: v => v ? 'Sí' : 'No',
        cel: r => el('span', { class: 'tag ' + (r.rentable ? 'ok' : 'bd') }, r.rentable ? 'Sí' : 'No') }
    ], { buscar: false, csv: 'rentabilidad-mensual.csv' }));
  }
}
