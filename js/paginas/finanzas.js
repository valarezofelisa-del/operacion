// Finanzas: gastos diarios, flujo de caja y si el negocio es rentable de verdad.
import { el, limpiar, COP, COPk, PCT, NUM, corto, hoy, mesLargo } from '../util.js?v=202612012241';
import { calcular, serieDiaria, porMes } from '../metrics.js?v=202612012241';
import { columnas, barras, leyenda, donut, PALETA, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla, circulo } from '../ui.js?v=202612012241';
import { saldoActual, resumen as resumenWallet, TIPOS } from '../wallet.js?v=202612012241';
import { addGasto, delGasto, CATEGORIAS, ES_RETIRO } from '../store.js?v=202612012241';

export function finanzas(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));

  cont.append(banda('Finanzas',
    m.rentable
      ? `El negocio es rentable en este período: entraron ${COPk(m.ganEstimada)} de ganancia y salieron ${COPk(m.gastoTotal)} en gastos, así que te quedan ${COP(m.plataLibre)}.`
      : `En este período el negocio no da: ${COPk(m.ganEstimada)} de ganancia contra ${COPk(m.gastoTotal)} de gastos. Vas en ${COP(m.plataLibre)}.`,
    rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico'));
  const cont0 = cont;
  cont = el('div', { class: 'inner pad-top fade' });
  cont0.append(cont);

  // ---- veredicto -------------------------------------------------------
  // ---- toda la plata, acomodada -----------------------------------------
  const enDropi = saldoActual(S.wallet) ?? S.saldoManual;
  const otra = (S.otraPlata || []).reduce((t, x) => t + (+x.valor || 0), 0);
  const tengo = (enDropi ?? 0) + otra;
  cont.append(el('div', { class: 'saldo' },
    el('div', {},
      el('span', { class: 'k' }, el('span', { class: 'pip' }), 'La plata que tengo hoy'),
      el('span', { class: 'v' }, enDropi == null && !otra ? 'Sin registrar' : COP(tengo)),
      el('div', { class: 'desglose' },
        el('span', {}, 'Wallet de Dropi', el('b', {}, enDropi == null ? '—' : COP(enDropi))),
        otra > 0 && el('span', {}, 'Por fuera de Dropi', el('b', {}, COP(otra))),
        el('span', {}, 'Por caer', el('b', {}, COP(m.ganPorCobrar))),
        el('span', {}, 'Si todo entra', el('b', {}, COP(tengo + m.ganPorCobrar))),
        el('span', {}, 'Ya retirado', el('b', {}, COP(m.retiros))))),
    el('div', {}, el('span', { class: 's' },
      enDropi == null ? 'Pega el movimiento de tu wallet en Datos' : `${S.wallet.length} movimientos leídos`))));

  cont.append(el('h2', {}, '¿Cómo va el negocio?'));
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

  // ---- wallet de Dropi ---------------------------------------------------
  if (S.wallet.length) {
    const R = resumenWallet(S.wallet, rango);
    const t = id => R.porTipo.find(x => x.id === id);
    const v = id => Math.abs(t(id)?.total ?? 0);
    cont.append(el('h2', {}, 'Movimiento real del wallet'),
      el('p', { class: 'sub' }, 'Esto no es estimado: es lo que Dropi de verdad metió y sacó de tu wallet en el período. Toca una pastilla para sacar ese pedazo del círculo.'));
    cont.append(el('div', { class: 'grid g4' },
      kpi('Entró al wallet', COPk(R.entradas), `${R.n} movimientos`, { ac: C(2), estado: 'pos' }),
      kpi('Salió del wallet', COPk(R.salidas), 'Pauta, retiros, devoluciones y comisiones', { ac: C(4), estado: 'neg' }),
      kpi('Neto', COP(R.neto), 'Lo que subió o bajó el saldo', { ac: C(1), estado: R.neto >= 0 ? 'pos' : 'neg' }),
      kpi('Ganancia liberada', COPk(v('ganancia')), `De ${t('ganancia')?.n ?? 0} pedidos entregados`, { ac: C(2) }),
      kpi('Pasado a la tarjeta', COPk(v('tarjeta')), 'La plata con la que pagas pauta', { ac: C(1) }),
      kpi('Cobros de devolución', COPk(v('devolucion')), `${t('devolucion')?.n ?? 0} a ${COP(R.costoDevolucion)} cada uno`, { ac: C(4) }),
      kpi('Retiros', COPk(v('retiro')), 'Transferencias que sacaste', { ac: C(3) }),
      kpi('Comisiones y fletes', COPk(v('dispersion') + v('mantenim') + v('flete')), 'Dispersión, mantenimiento y flete', { ac: C(7) })));

    const salidas = R.porTipo.filter(x => x.total < 0)
      .map(x => ({ id: x.id, nombre: x.nombre, valor: x.abs, color: C(x.color), icono: '−', nota: `${x.n} movimientos` }));
    const entradas = R.porTipo.filter(x => x.total > 0)
      .map(x => ({ id: 'e_' + x.id, nombre: x.nombre, valor: x.abs, color: C(x.color), icono: '+', nota: `${x.n} movimientos` }));
    cont.append(el('h2', {}, 'En qué se fue la plata del wallet'));
    cont.append(circulo('wallet-salidas', salidas,
      { centroTexto: 'Salió', tam: 200, grosor: 28, etiqueta: 'Salidas del wallet por concepto' }));
    cont.append(el('h2', {}, 'De dónde entró'));
    cont.append(circulo('wallet-entradas', entradas,
      { centroTexto: 'Entró', tam: 200, grosor: 28, etiqueta: 'Entradas al wallet por concepto' }));

    if (R.costoDevolucion && Math.abs(R.costoDevolucion - S.cfg.costoDevolucion) > 500) {
      cont.append(el('div', { class: 'note w' },
        `Tus cobros reales de devolución salen en ${COP(R.costoDevolucion)} y tienes configurado ${COP(S.cfg.costoDevolucion)}. Cámbialo en la Calculadora para que la plata libre te quede exacta.`));
    }

    const serieW = R.porDia.map(d => ({ ...d, etiqueta: corto(d.fecha) }));
    cont.append(el('h2', {}, 'Saldo del wallet día por día'),
      el('p', { class: 'sub' }, 'La línea es el saldo que te quedó cada día. Cuando baja mucho es porque pasaste plata a la tarjeta para pauta.'));
    const chW = el('div', { class: 'chart' });
    cont.append(el('div', { class: 'card' }, chW,
      leyenda([{ nombre: 'Entró', color: C(2) }, { nombre: 'Salió', color: C(4) }, { nombre: 'Saldo', color: C(5) }])));
    requestAnimationFrame(() => columnas(chW, serieW, {
      series: [{ campo: 'entra', color: C(2) }, { campo: 'sale', color: C(4) }],
      linea: { campo: 'saldo', color: C(5) }, alto: 270, etiqueta: 'Entradas, salidas y saldo del wallet',
      tip: f => `${f.etiqueta}\nEntró ${COPk(f.entra)}\nSalió ${COPk(f.sale)}\nSaldo ${COPk(f.saldo)}`
    }));

    cont.append(tabla(R.movimientos.map(r => ({
      fecha: corto(r.fecha), tipo: TIPOS.find(t2 => t2.id === r.tipo)?.nombre ?? r.tipo,
      monto: r.monto, saldo: r.saldo, concepto: r.concepto
    })), [
      { k: 'fecha', t: 'Fecha', num: false },
      { k: 'tipo', t: 'Concepto', num: false,
        cel: r => el('span', { class: 'tag ' + (r.monto > 0 ? 'ok' : 'bd') }, r.tipo) },
      { k: 'monto', t: 'Monto', fmt: COP,
        cel: r => el('span', { class: r.monto > 0 ? 'pos' : 'neg' }, COP(r.monto)) },
      { k: 'saldo', t: 'Saldo', fmt: COP },
      { k: 'concepto', t: 'Detalle', num: false, titulo: r => r.concepto,
        cel: r => el('span', {}, r.concepto.slice(0, 60)) }
    ], { csv: 'wallet.csv', alto: '440px' }));
  }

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
