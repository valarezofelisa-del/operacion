// Finanzas: gastos diarios, flujo de caja y si el negocio es rentable de verdad.
import { el, limpiar, COP, COPk, PCT, NUM, corto, hoy, mesLargo } from '../util.js';
import { calcular, serieDiaria, porMes } from '../metrics.js';
import { columnas, barras, leyenda, PALETA } from '../charts.js';
import { addGasto, delGasto, CATEGORIAS, ES_RETIRO } from '../store.js';

const tarjeta = (k, v, sub, cls) => el('div', { class: 'card' },
  el('span', { class: 'k' }, k), el('span', { class: 'v' + (cls ? ' ' + cls : '') }, v),
  sub && el('span', { class: 's' }, sub));

export function finanzas(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));

  cont.append(el('h1', {}, 'Finanzas'),
    el('p', { class: 'lede' },
      m.rentable
        ? `El negocio es rentable en este período: entraron ${COPk(m.ganEstimada)} de ganancia y salieron ${COPk(m.gastoTotal)} en gastos, así que te quedan ${COP(m.plataLibre)}.`
        : `En este período el negocio no da: ${COPk(m.ganEstimada)} de ganancia contra ${COPk(m.gastoTotal)} de gastos. Vas en ${COP(m.plataLibre)}.`));

  // ---- veredicto -------------------------------------------------------
  cont.append(el('div', { class: 'grid g4' },
    tarjeta('¿Soy rentable?', m.rentable ? 'Sí' : 'No', `Margen neto ${PCT(m.margenNeto)}`, m.rentable ? 'pos' : 'neg'),
    tarjeta('Entró', COPk(m.ganEstimada), `${COPk(m.ganCobrada)} cobrada + ${COPk(m.ganPorCobrar)} por cobrar`),
    tarjeta('Salió', COPk(m.gastoTotal), 'Sin contar retiros'),
    tarjeta('Quedó', COP(m.plataLibre), `${COP(m.plataLibreDia)} por día`, m.plataLibre >= 0 ? 'pos' : 'neg'),
    tarjeta('Movido', COPk(m.ventaMovida), `${NUM(m.nPedidos)} pedidos`),
    tarjeta('Sacado', COPk(m.retiros), 'Retiros tuyos'),
    tarjeta('En la caja', COP(m.plataLibre - m.retiros), 'Plata libre menos lo que sacaste', (m.plataLibre - m.retiros) >= 0 ? 'pos' : 'neg'),
    tarjeta('Por cobrar', COPk(m.ganPorCobrar), `${m.nCamino} pedidos en camino`)));

  // ---- en qué se va la plata ------------------------------------------
  const desglose = [
    { nombre: 'Pauta', valor: m.pauta, color: PALETA[0] },
    { nombre: 'Devoluciones', valor: m.costoDev, color: PALETA[3] },
    { nombre: 'Herramientas', valor: m.herramientas, color: PALETA[4] },
    { nombre: 'Otros gastos', valor: m.otrosGastos, color: PALETA[6] }
  ].filter(d => d.valor > 0);
  cont.append(el('h2', {}, 'En qué se va la plata'),
    el('p', { class: 'sub' }, 'Los retiros no entran aquí: esos son plata tuya saliendo, no un costo de operar. Las herramientas salen de los gastos fijos que configuraste en Datos, así que no las registres también a mano o se contarían dos veces.'));
  const chD = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, chD));
  barras(chD, desglose.map(d => ({ ...d, detalle: `${d.nombre}: ${COP(d.valor)} (${PCT(d.valor / m.gastoTotal * 100)} del gasto)` })));

  // ---- flujo de caja ----------------------------------------------------
  cont.append(el('h2', {}, 'Flujo de caja diario'),
    el('p', { class: 'sub' }, 'Verde es lo que entra el día que Dropi entrega; azul es lo que sale en pauta y gastos. La línea es la caja acumulada: si cruza hacia abajo, estás financiando la operación de tu bolsillo.'));
  const chF = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, chF,
    leyenda([{ nombre: 'Entra', color: PALETA[1] }, { nombre: 'Sale', color: PALETA[0] }, { nombre: 'Caja acumulada', color: PALETA[4] }])));
  requestAnimationFrame(() => columnas(chF, serie, {
    series: [{ campo: 'entra', color: PALETA[1] }, { campo: 'sale', color: PALETA[0] }],
    linea: { campo: 'caja', color: PALETA[4] }, alto: 270, etiqueta: 'Entradas, salidas y caja acumulada por día',
    tip: f => `${f.etiqueta}\nEntra ${COPk(f.entra)}\nSale ${COPk(f.sale)}\nNeto ${COPk(f.neto)}\nCaja ${COPk(f.caja)}`
  }));

  const tf = el('table');
  tf.append(el('thead', {}, el('tr', {},
    ['Día', 'Pedidos', 'Entregas', 'Entró', 'Pauta', 'Otros', 'Neto', 'Caja', 'Retiros'].map(h => el('th', {}, h)))));
  const tfb = el('tbody');
  [...serie].reverse().forEach(d => tfb.append(el('tr', {},
    el('th', { scope: 'row' }, corto(d.fecha)),
    el('td', { class: 'num' }, NUM(d.pedidos)),
    el('td', { class: 'num' }, NUM(d.entregas)),
    el('td', { class: 'num pos' }, COP(d.entra)),
    el('td', { class: 'num' }, COP(-d.pauta)),
    el('td', { class: 'num' }, COP(-d.otros)),
    el('td', { class: 'num ' + (d.neto >= 0 ? 'pos' : 'neg') }, COP(d.neto)),
    el('td', { class: 'num ' + (d.caja >= 0 ? '' : 'neg') }, COP(d.caja)),
    el('td', { class: 'num' }, d.retiro ? COP(d.retiro) : '—'))));
  tf.append(tfb);
  cont.append(el('div', { class: 'tw', style: { marginTop: '12px', maxHeight: '420px', overflowY: 'auto' } }, tf));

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
    cont.append(el('h2', {}, `Movimientos (${G.length})`));
    const t = el('table');
    t.append(el('thead', {}, el('tr', {}, ['Fecha', 'Concepto', 'Categoría', 'Valor', ''].map(h => el('th', {}, h)))));
    const tb = el('tbody');
    [...G].sort((a, b) => b.fecha.localeCompare(a.fecha)).forEach(g => tb.append(el('tr', {},
      el('th', { scope: 'row' }, corto(g.fecha)),
      el('td', { style: { textAlign: 'left' } }, g.concepto),
      el('td', {}, el('span', { class: 'tag ' + (ES_RETIRO(g.categoria) ? 'go' : g.categoria === 'Pauta' ? 'wr' : 'bd') }, g.categoria)),
      el('td', { class: 'num' }, COP(g.valor)),
      el('td', {}, el('button', { class: 'btn sm gho dgr', onclick: () => { delGasto(g.id); repintar(); } }, 'Borrar')))));
    t.append(tb);
    cont.append(el('div', { class: 'tw', style: { maxHeight: '420px', overflowY: 'auto' } }, t));
  }

  // ---- mes a mes --------------------------------------------------------
  const meses = porMes(S.pedidos, S.gastos, S.campanas, S.cfg);
  if (meses.length) {
    cont.append(el('h2', {}, 'Rentabilidad mes a mes'));
    const t = el('table');
    t.append(el('thead', {}, el('tr', {},
      ['Mes', 'Movido', 'Ganancia', 'Pauta', 'Otros gastos', 'Plata libre', 'Margen', 'Retirado', '¿Rentable?'].map(h => el('th', {}, h)))));
    const tb = el('tbody');
    meses.forEach(x => tb.append(el('tr', {},
      el('th', { scope: 'row' }, mesLargo(x.mes)),
      el('td', { class: 'num' }, COPk(x.ventaMovida)),
      el('td', { class: 'num' }, COPk(x.ganEstimada)),
      el('td', { class: 'num' }, COPk(x.pauta)),
      el('td', { class: 'num' }, COPk(x.gastoTotal - x.pauta)),
      el('td', { class: 'num ' + (x.plataLibre >= 0 ? 'pos' : 'neg') }, COPk(x.plataLibre)),
      el('td', { class: 'num' }, PCT(x.margenNeto)),
      el('td', { class: 'num' }, COPk(x.retiros)),
      el('td', {}, el('span', { class: 'tag ' + (x.rentable ? 'ok' : 'bd') }, x.rentable ? 'Sí' : 'No')))));
    t.append(tb);
    cont.append(el('div', { class: 'tw' }, t));
  }
}
