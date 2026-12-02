// Calculadora: cuánto puedo gastar en pauta por día sin quedarme corto.
import { el, limpiar, COP, COPk, PCT, NUM, corto } from '../util.js?v=202612012241';
import { calcular } from '../metrics.js?v=202612012241';
import { barras, PALETA, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla } from '../ui.js?v=202612012241';
import { setCfg } from '../store.js?v=202612012241';

export function calculadora(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);

  cont.append(banda('Calculadora de pauta',
    'Cuánto puedes gastar al día sin trabajar gratis. Todo sale de tus números reales: mueve los supuestos y mira qué pasa.',
    rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico'));
  const cont0 = cont;
  cont = el('div', { class: 'inner pad-top fade' });
  cont0.append(cont);

  if (!S.pedidos.length) { cont.append(el('div', { class: 'empty' }, 'Carga primero el export de Dropi en Datos.')); return; }

  // ---- techo y objetivo ------------------------------------------------
  cont.append(el('div', { class: 'grid g4' },
    kpi('Margen de envío', COP(m.margenEnvio), 'Por pedido, después de proveedor y flete', { ac: C(1) }),
    kpi('CPA máximo', COP(m.margenPlata), 'Aquí ganas exactamente cero', { ac: C(3), estado: 'wrn' }),
    kpi('CPA que pagas hoy', COP(m.cpaMeta), m.cpaMeta != null && m.margenPlata ? `${PCT(m.cpaMeta / m.margenPlata * 100)} de tu techo` : null,
      { ac: C(5), estado: m.cpaMeta > m.margenPlata ? 'neg' : 'pos' }),
    kpi('CPA objetivo', COP(m.cpaObjetivo), `${S.cfg.cpaObjetivoPct}% del techo`, { ac: C(2) })));

  cont.append(el('div', { class: 'note' },
    `Cada pedido que generas deja ${COP(m.margenEnvio)} de margen de envío. Después de que el ${PCT(100 - m.tasaUsada * 100)} no se entrega, de pagar las devoluciones y las herramientas, quedan ${COP(m.margenPlata)} para pagar pauta y para ti. Ese es el techo: si tu CPA lo toca, trabajas gratis.`));

  // ---- a dónde va cada peso -------------------------------------------
  const devPorPedido = m.nPedidos ? (m.despachados / m.nPedidos) * (1 - m.tasaUsada) * S.cfg.costoDevolucion : 0;
  const reparto = [
    { nombre: 'Pauta', valor: m.cpaMeta || 0, color: C(1) },
    { nombre: 'No entregado', valor: (m.margenEnvio || 0) * (1 - m.tasaUsada), color: C(8) },
    { nombre: 'Devoluciones', valor: devPorPedido, color: C(4) },
    { nombre: 'Herramientas', valor: m.nPedidos ? m.herramientas / m.nPedidos : 0, color: C(5) },
    { nombre: 'Te queda', valor: m.nPedidos ? m.plataLibre / m.nPedidos : 0, color: C(2) }
  ];
  cont.append(el('h2', {}, 'A dónde va cada peso de margen'),
    el('p', { class: 'sub' }, `Reparto del margen de envío de ${COP(m.margenEnvio)} por cada pedido que generas.`));
  const chR = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, chR));
  barras(chR, reparto.map(r => ({ ...r, detalle: `${r.nombre}: ${COP(r.valor)} por pedido generado` })), { formato: COP });

  // ---- escenarios -------------------------------------------------------
  cont.append(el('h2', {}, 'Cuánto gastar al día'),
    el('p', { class: 'sub' }, 'Tres escenarios al ritmo actual de pedidos. El agresivo crece más rápido pero te deja menos colchón para un mal día de entregas.'));

  const esc = [
    { nombre: 'Conservador', pct: 40 },
    { nombre: 'Objetivo', pct: S.cfg.cpaObjetivoPct },
    { nombre: 'Agresivo', pct: 75 }
  ].map(e => {
    const cpa = m.margenPlata * e.pct / 100;
    const queda = m.margenPlata - cpa;
    return { escenario: e.nombre + (e.pct === S.cfg.cpaObjetivoPct ? '  ←' : ''), cpa,
      pautaDia: cpa * m.pedidosDia, pautaMes: cpa * m.pedidosDia * 30, pedidosDia: m.pedidosDia,
      queda, libreDia: queda * m.pedidosDia, libreMes: queda * m.pedidosDia * 30 };
  });
  cont.append(tabla(esc, [
    { k: 'escenario', t: 'Escenario', num: false },
    { k: 'cpa', t: 'CPA tope', fmt: COP },
    { k: 'pautaDia', t: 'Pauta/día', fmt: COP },
    { k: 'pautaMes', t: 'Pauta/mes', fmt: COPk },
    { k: 'pedidosDia', t: 'Pedidos/día', fmt: v => NUM(v, 1) },
    { k: 'queda', t: 'Te queda/pedido', fmt: COP, cel: r => el('span', { class: 'pos' }, COP(r.queda)) },
    { k: 'libreDia', t: 'Plata libre/día', fmt: COP },
    { k: 'libreMes', t: 'Plata libre/mes', fmt: COPk }
  ], { buscar: false, csv: 'escenarios.csv' }));

  // ---- simulador --------------------------------------------------------
  cont.append(el('h2', {}, 'Simulador'),
    el('p', { class: 'sub' }, 'Pon lo que piensas gastar y cuántos pedidos esperas, y mira si da.'));

  const inPauta = el('input', { type: 'number', value: Math.round((m.pauta || 0) / m.dias), min: 0, step: 1000 });
  const inPedidos = el('input', { type: 'number', value: Math.round(m.pedidosDia * 10) / 10, min: 0, step: .5 });
  const inTasa = el('input', { type: 'number', value: Math.round(m.tasaUsada * 1000) / 10, min: 0, max: 100, step: .5 });
  const inTicket = el('input', { type: 'number', value: Math.round(m.margenEnvio || 0), min: 0, step: 500 });
  const salida = el('div', { class: 'grid g4', style: { marginTop: '14px' } });

  function simular() {
    const pauta = +inPauta.value || 0, ped = +inPedidos.value || 0;
    const tasa = (+inTasa.value || 0) / 100, mEnv = +inTicket.value || 0;
    const entregas = ped * tasa;
    const bruto = entregas * mEnv;
    const dev = ped * (1 - tasa) * S.cfg.costoDevolucion;
    const herr = S.cfg.herramientas.reduce((s, h) => s + h.valor, 0) / 30;
    const libre = bruto - pauta - dev - herr;
    const cpa = ped ? pauta / ped : 0;
    const cpaR = entregas ? pauta / entregas : 0;
    limpiar(salida);
    salida.append(
      kpi('Recoges al día', COP(bruto), 'Ganancia que te libera Dropi', { ac: C(2), estado: 'pos' }),
      kpi('Recoges a la semana', COP(bruto * 7), `${COPk(bruto * 30)} al mes`, { ac: C(2), estado: 'pos' }),
      kpi('Plata libre al día', COP(libre), libre >= 0 ? 'Después de pauta y gastos' : 'No da: estás poniendo plata', { ac: libre >= 0 ? C(1) : C(4), estado: libre >= 0 ? 'pos' : 'neg' }),
      kpi('Plata libre a la semana', COP(libre * 7), `${COPk(libre * 30)} al mes`, { ac: libre >= 0 ? C(1) : C(4), estado: libre >= 0 ? 'pos' : 'neg' }),
      kpi('Pedidos a la semana', NUM(ped * 7, 0), `${NUM(ped, 1)} por día`, { ac: C(6) }),
      kpi('Entregas a la semana', NUM(entregas * 7, 1), `${NUM(entregas, 1)} por día`, { ac: C(6) }),
      kpi('CPA resultante', COP(cpa), `Real por entregado ${COP(cpaR)}`, { ac: C(3), estado: cpa > m.margenPlata ? 'neg' : 'pos' }),
      kpi('Pauta a la semana', COP(pauta * 7), `${COPk(pauta * 30)} al mes`, { ac: C(5) }));
    if (libre < 0) salida.append(el('div', { class: 'note w', style: { gridColumn: '1/-1' } },
      `Con esos números pierdes ${COP(-libre)} al día. Para quedar en cero necesitas o bajar la pauta a ${COP(bruto - dev - herr)}, o subir los pedidos a ${NUM((pauta + herr) / Math.max(.01, (mEnv * tasa - (1 - tasa) * S.cfg.costoDevolucion)), 1)} al día.`));
  }
  [inPauta, inPedidos, inTasa, inTicket].forEach(i => i.addEventListener('input', simular));

  cont.append(el('div', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {}, el('label', { class: 'f' }, 'Pauta por día'), inPauta),
      el('div', {}, el('label', { class: 'f' }, 'Pedidos por día'), inPedidos),
      el('div', {}, el('label', { class: 'f' }, 'Tasa de entrega (%)'), inTasa),
      el('div', {}, el('label', { class: 'f' }, 'Margen de envío por pedido'), inTicket)),
    salida));
  simular();

  // ---- supuestos --------------------------------------------------------
  cont.append(el('h2', {}, 'Supuestos'),
    el('p', { class: 'sub' }, 'Estos valores afectan todas las páginas. Cámbialos y se recalcula todo.'));
  const sDias = el('input', { type: 'number', value: S.cfg.diasMaduro, min: 1, max: 60 });
  const sDev = el('input', { type: 'number', value: S.cfg.costoDevolucion, min: 0, step: 500 });
  const sPct = el('input', { type: 'number', value: S.cfg.cpaObjetivoPct, min: 10, max: 95 });
  cont.append(el('div', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {}, el('label', { class: 'f' }, 'Días para contar un pedido como maduro'), sDias),
      el('div', {}, el('label', { class: 'f' }, 'Costo de una devolución'), sDev),
      el('div', {}, el('label', { class: 'f' }, '% del techo que aceptas pagar en pauta'), sPct),
      el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
        el('button', { class: 'btn pri', onclick: () => {
          setCfg({ diasMaduro: +sDias.value || 8, costoDevolucion: +sDev.value || 0, cpaObjetivoPct: +sPct.value || 55 });
          repintar();
        } }, 'Guardar')))));
}
