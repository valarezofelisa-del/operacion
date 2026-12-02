// Todos los cálculos del negocio en un solo lugar.
import { suma, prom, mediana, agrupar, diffDias, hoy, mesDe } from './util.js?v=202612012241';
import { esEntregado, esCancelado, esDevuelto, enCamino } from './parse.js?v=202612012241';
import { ES_RETIRO } from './store.js?v=202612012241';

// Un pedido cuenta para la tasa de entrega solo cuando ya tuvo tiempo de llegar.
export const esMaduro = (p, dias) => {
  const d = p.fechaGuia ? diffDias(p.fechaGuia, hoy()) : null;
  return d != null && d >= dias;
};

export function calcular(pedidos, gastos, campanas, cfg, rango) {
  const P = rango ? pedidos.filter(p => p.fecha && p.fecha >= rango.desde && p.fecha <= rango.hasta) : pedidos;
  const G = rango ? gastos.filter(g => g.fecha >= rango.desde && g.fecha <= rango.hasta) : gastos;
  const C = rango ? campanas.filter(c => !c.fecha || (c.fecha >= rango.desde && c.fecha <= rango.hasta)) : campanas;

  const entregados = P.filter(esEntregado);
  const cancelados = P.filter(esCancelado);
  const devueltos  = P.filter(esDevuelto);
  const camino     = P.filter(enCamino);
  const conNovedad = P.filter(p => p.novedad);

  // --- tasa de entrega sobre la cohorte madura -------------------------
  const maduros = P.filter(p => esMaduro(p, cfg.diasMaduro));
  const madurosEnt = maduros.filter(esEntregado);
  const tasa = maduros.length ? madurosEnt.length / maduros.length : null;
  const tasaUsada = tasa ?? 0.75; // sin cohorte todavía, un supuesto conservador

  // --- plata ------------------------------------------------------------
  const despachados = P.length - cancelados.length;
  const ganCobrada  = suma(entregados, p => p.ganancia);
  const ganEnCamino = suma(camino, p => p.ganancia);
  const ganPorCobrar = ganEnCamino * tasaUsada;
  const ganEstimada = ganCobrada + ganPorCobrar;

  // lo ya caído: cancelados y devueltos (ganancia que no vas a ver)
  const ganCaida = suma(cancelados, p => p.ganancia) + suma(devueltos, p => p.ganancia);

  // devoluciones: las que ya pasaron más las que se esperan de lo que va en camino
  const devEsperadas = camino.length * (1 - tasaUsada);
  const devTotales = devueltos.length + devEsperadas;
  const costoDevPasado = suma(devueltos, p => p.devFlete || cfg.costoDevolucion);
  const costoDevFuturo = devEsperadas * cfg.costoDevolucion;
  const costoDev = costoDevPasado + costoDevFuturo;

  // --- gastos -----------------------------------------------------------
  const dias = rango ? Math.max(1, diffDias(rango.desde, rango.hasta) + 1) : 30;
  const pautaMeta = suma(C, c => c.gasto);
  const pautaGastos = suma(G.filter(g => g.categoria === 'Pauta'), g => g.valor);
  const pauta = pautaMeta || pautaGastos;           // Meta manda si hay export
  const herramientas = suma(cfg.herramientas, h => h.valor) * dias / 30;
  const otrosGastos = suma(G.filter(g => !ES_RETIRO(g.categoria) && g.categoria !== 'Pauta' && g.categoria !== 'Herramientas'), g => g.valor);
  const retiros = suma(G.filter(g => ES_RETIRO(g.categoria)), g => g.valor);
  const gastoTotal = pauta + herramientas + otrosGastos + costoDev;

  const plataLibre = ganEstimada - gastoTotal;
  const ventaMovida = suma(P, p => p.venta);
  const ventaEntregada = suma(entregados, p => p.venta) + suma(camino, p => p.venta) * tasaUsada;
  const margenNeto = ventaEntregada ? plataLibre / ventaEntregada * 100 : null;

  // --- economía por pedido ---------------------------------------------
  const margenEnvio = prom(P, p => p.ganancia);                        // antes de pauta
  const devPorPedido = P.length ? (despachados / P.length) * (1 - tasaUsada) * cfg.costoDevolucion : 0;
  const adminPorPedido = P.length ? herramientas / P.length : 0;
  const margenPlata = (margenEnvio ?? 0) * tasaUsada - devPorPedido - adminPorPedido; // = CPA máximo
  const cpaMeta = P.length ? pauta / P.length : null;
  const cpaReal = (P.length * tasaUsada) ? pauta / (P.length * tasaUsada) : null;
  const cpaObjetivo = margenPlata * (cfg.cpaObjetivoPct / 100);
  const pedidosDia = P.length / dias;
  const pautaSostenible = cpaObjetivo * pedidosDia;

  // --- tiempos ----------------------------------------------------------
  const dEntrega = entregados.map(p => diffDias(p.fechaGuia, p.fechaMov)).filter(d => d != null && d >= 0);
  const dGuia = P.map(p => diffDias(p.fecha, p.fechaGuia)).filter(d => d != null && d >= 0);

  return {
    rango, dias,
    nPedidos: P.length, nEntregados: entregados.length, nCamino: camino.length,
    nCancelados: cancelados.length, nDevueltos: devueltos.length, nNovedad: conNovedad.length,
    maduros: maduros.length, madurosEnt: madurosEnt.length,
    tasa: tasa == null ? null : tasa * 100, tasaUsada,
    despachados, unidades: suma(P, p => p.unidades),
    ventaMovida, ventaEntregada,
    ticket: prom(P, p => p.venta), unidadesProm: prom(P, p => p.unidades),
    ganCobrada, ganEnCamino, ganPorCobrar, ganEstimada, ganCaida,
    ganPorEntregado: entregados.length ? ganCobrada / entregados.length : null,
    devEsperadas, devTotales, costoDev, costoDevFuturo,
    pauta, pautaMeta, herramientas, otrosGastos, retiros, gastoTotal,
    plataLibre, plataLibreDia: plataLibre / dias, margenNeto,
    margenEnvio, margenPlata, cpaMeta, cpaReal, cpaObjetivo, pedidosDia, pautaSostenible,
    rentable: plataLibre > 0,
    diasEntrega: prom(dEntrega, d => d), diasEntregaMed: mediana(dEntrega),
    diasEntregaMin: dEntrega.length ? Math.min(...dEntrega) : null,
    diasEntregaMax: dEntrega.length ? Math.max(...dEntrega) : null,
    diasGuia: prom(dGuia, d => d),
    histDias: histograma(dEntrega),
    _P: P, _G: G, _C: C, entregados, camino, cancelados, devueltos, conNovedad
  };
}

function histograma(v) {
  const m = agrupar(v, x => x);
  return [...m.entries()].map(([d, a]) => ({ dias: +d, n: a.length, pct: a.length / v.length * 100 }))
    .sort((a, b) => a.dias - b.dias);
}

// Serie diaria: pedidos que entran, guías que salen, entregas, y plata que entra y sale.
export function serieDiaria(m, gastos, campanas, cfg) {
  const { _P: P, rango } = m;
  const fechas = new Set();
  P.forEach(p => {
    if (p.fecha) fechas.add(p.fecha);
    if (p.fechaGuia) fechas.add(p.fechaGuia);
    if (p.fechaMov && esEntregado(p)) fechas.add(p.fechaMov);
  });
  gastos.forEach(g => fechas.add(g.fecha));
  campanas.forEach(c => { if (c.fecha) fechas.add(c.fecha); });
  let dias = [...fechas].filter(Boolean).sort();
  if (rango) dias = dias.filter(d => d >= rango.desde && d <= rango.hasta);
  if (!dias.length) return [];

  // Un export de Meta sin desglose por día trae todas las filas con la misma
  // fecha (la del inicio del informe). Repartirlo todo en ese día mentiría,
  // así que en ese caso se prorratea entre los días del período.
  const fechasCamp = new Set(campanas.filter(c => c.fecha).map(c => c.fecha));
  const sinDesglose = fechasCamp.size <= 1;
  const conFecha = sinDesglose ? [] : campanas.filter(c => c.fecha);
  const prorrateables = sinDesglose ? campanas : campanas.filter(c => !c.fecha);
  const pautaRepartida = suma(prorrateables, c => c.gasto) / dias.length;

  const porDiaCamp = agrupar(conFecha, c => c.fecha);
  const porDiaGasto = agrupar(gastos, g => g.fecha);
  const herrDia = suma(cfg.herramientas, h => h.valor) / 30;

  let caja = 0;
  const out = dias.map(d => {
    const nuevos = P.filter(p => p.fecha === d);
    const enviados = P.filter(p => p.fechaGuia === d);
    const ent = P.filter(p => p.fechaMov === d && esEntregado(p));
    const entra = suma(ent, p => p.ganancia);
    const pautaD = suma(porDiaCamp.get(d) || [], c => c.gasto) + pautaRepartida
      + suma((porDiaGasto.get(d) || []).filter(x => x.categoria === 'Pauta'), x => x.valor);
    const otrosD = suma((porDiaGasto.get(d) || []).filter(x => !ES_RETIRO(x.categoria) && x.categoria !== 'Pauta'), x => x.valor);
    const retiroD = suma((porDiaGasto.get(d) || []).filter(x => ES_RETIRO(x.categoria)), x => x.valor);
    const sale = pautaD + otrosD + herrDia;
    caja += entra - sale;
    return {
      fecha: d,
      pedidos: nuevos.length, enviados: enviados.length, entregas: ent.length,
      novedades: nuevos.filter(p => p.novedad).length,
      cancelados: nuevos.filter(esCancelado).length,
      unidades: suma(nuevos, p => p.unidades),
      venta: suma(nuevos, p => p.venta),
      ganGenerada: suma(nuevos, p => p.ganancia),
      entra, pauta: pautaD, otros: otrosD + herrDia, retiro: retiroD, sale,
      neto: entra - sale, caja,
      cpa: nuevos.length ? pautaD / nuevos.length : null,
      pautaProrrateada: sinDesglose || prorrateables.length > 0
    };
  });
  out.sinDesglosePauta = sinDesglose && campanas.length > 0;
  return out;
}

// Resumen mes a mes, como en tu app de finanzas.
export function porMes(pedidos, gastos, campanas, cfg) {
  const meses = new Set();
  pedidos.forEach(p => p.fecha && meses.add(mesDe(p.fecha)));
  gastos.forEach(g => meses.add(mesDe(g.fecha)));
  campanas.forEach(c => c.fecha && meses.add(mesDe(c.fecha)));
  return [...meses].filter(Boolean).sort().reverse().map(mes => {
    const desde = mes + '-01';
    const [y, mm] = mes.split('-').map(Number);
    const hasta = `${mes}-${String(new Date(Date.UTC(y, mm, 0)).getUTCDate()).padStart(2, '0')}`;
    const m = calcular(pedidos, gastos, campanas, cfg, { desde, hasta });
    return { mes, ...m };
  });
}

// Agrupa el gasto de Meta por campaña o por anuncio.
export function agruparMeta(campanas, llave) {
  const m = agrupar(campanas, c => c[llave] || '—');
  return [...m.entries()].map(([nombre, rs]) => {
    const gasto = suma(rs, r => r.gasto);
    const ventas = suma(rs, r => r.ventas);
    const ingreso = suma(rs, r => r.ingreso);
    const msgs = suma(rs, r => r.mensajes);
    const imp = suma(rs, r => r.impresiones);
    const clics = suma(rs, r => r.clics);
    return {
      nombre, gasto, ventas, ingreso, mensajes: msgs, impresiones: imp, clics,
      cpa: ventas ? gasto / ventas : null,
      costoMsg: msgs ? gasto / msgs : null,
      cierre: msgs ? ventas / msgs * 100 : null,
      roas: gasto ? ingreso / gasto : null,
      cpm: imp ? gasto / imp * 1000 : null,
      ctr: imp ? clics / imp * 100 : null
    };
  }).sort((a, b) => b.gasto - a.gasto);
}
