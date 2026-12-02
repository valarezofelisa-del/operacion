// Escalado: hasta dónde le puedes meter, paso a paso, sin quedarte sin saldo.
import { el, limpiar, COP, COPk, PCT, NUM, corto, uid } from '../util.js?v=202612012241';
import { calcular, agruparMeta } from '../metrics.js?v=202612012241';
import { saldoActual } from '../wallet.js?v=202612012241';
import { semaforo, capacidad, escalera, consejos, diagnosticar } from '../escalado.js?v=202612012241';
import { columnas, leyenda, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla } from '../ui.js?v=202612012241';

const LUZ = { verde: { bg: 'var(--ok)', ic: '✓' }, amarillo: { bg: 'var(--warn)', ic: '!' },
  rojo: { bg: 'var(--bad)', ic: '×' }, gris: { bg: 'var(--dim)', ic: '?' } };

export function escaladoPag(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const per = rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico';

  if (!S.pedidos.length) {
    cont.append(banda('Escalado', 'Carga primero los pedidos en Datos para poder decirte si este producto aguanta más pauta.', per),
      el('div', { class: 'inner pad-top' }, el('div', { class: 'empty' }, 'Sin datos')));
    return;
  }

  const enDropi = saldoActual(S.wallet) ?? S.saldoManual ?? 0;
  const otra = (S.otraPlata || []).reduce((t, x) => t + (+x.valor || 0), 0);
  const caja = enDropi + otra;

  const sem = semaforo(m, S.cfg);
  const cap = capacidad(m, caja, S.cfg);
  const pasos = escalera(m, cap);
  const tips = consejos(m, sem, cap, S);

  cont.append(banda('Escalado',
    cap.margenDeSubida > 0
      ? `Hoy metes ${COP(cap.hoy)} diarios en pauta y aguantas hasta ${COP(cap.techo)}. Te sobran ${COP(cap.margenDeSubida)} de margen para subir.`
      : `Hoy metes ${COP(cap.hoy)} diarios y tu techo son ${COP(cap.techo)}. Estás al filo o por encima: no subas todavía.`,
    per));

  const B = el('div', { class: 'inner pad-top fade' });
  cont.append(B);

  // ---- veredicto ---------------------------------------------------------
  const col = sem.nivel === 'verde' ? 'var(--ok)' : sem.nivel === 'amarillo' ? 'var(--warn)' : 'var(--bad)';
  B.append(el('div', { class: 'veredicto', style: { background: col } },
    el('h3', {}, sem.titulo),
    el('p', {}, sem.texto + ` Puntaje: ${sem.puntaje} de 100.`)));

  B.append(el('h2', {}, '¿Este producto aguanta más pauta?'),
    el('p', { class: 'sub' }, 'Siete requisitos. Verde es que está listo, amarillo que pasa pero justo, rojo que hay que arreglarlo antes de meterle plata.'));
  const semCaja = el('div', { class: 'card' });
  sem.items.forEach(i => {
    const L = LUZ[i.luz];
    semCaja.append(el('div', { class: 'sem' },
      el('span', { class: 'luz', style: { background: L.bg } }, L.ic),
      el('span', { class: 'ti' }, i.nombre, el('small', {}, i.nota)),
      el('span', { class: 'vl', style: { color: L.bg } }, i.texto)));
  });
  B.append(semCaja);

  // ---- cuánto aguanta la caja ---------------------------------------------
  B.append(el('h2', {}, 'Cuánta pauta aguantas al día'),
    el('p', { class: 'sub' }, `Pagas la pauta hoy pero la ganancia solo vuelve cuando Dropi entrega, y eso te tarda ${cap.ciclo} días. En ese hueco estás financiando la operación con tu propia plata: por eso tu saldo pone un techo aparte del margen.`));
  B.append(el('div', { class: 'grid g4' },
    kpi('Plata que tienes', COP(caja), enDropi ? `${COP(enDropi)} en Dropi` : 'Regístrala en Datos', { ac: C(2) }),
    kpi('Ciclo de caja', cap.ciclo + ' días', 'De pagar pauta a cobrar la ganancia', { ac: C(6) }),
    kpi('Techo por caja', COP(cap.porCaja), `Tu saldo ÷ ${cap.ciclo} días`, { ac: C(1), estado: cap.limitante === 'caja' ? 'wrn' : '' }),
    kpi('Techo por margen', COP(cap.porMargen), 'Donde el CPA se come la ganancia', { ac: C(3), estado: cap.limitante === 'margen' ? 'wrn' : '' }),
    kpi('Tu techo real', COP(cap.techo), `Manda el de ${cap.limitante}`, { ac: C(4) }),
    kpi('Gastas hoy', COP(cap.hoy), `${PCT(cap.techo ? cap.hoy / cap.techo * 100 : 0)} de tu techo`, { ac: C(5), estado: cap.hoy > cap.techo ? 'neg' : 'pos' }),
    kpi('Puedes subir', COP(Math.max(0, cap.margenDeSubida)), cap.margenDeSubida > 0 ? 'Al día, por pasos' : 'Nada: bájale primero', { ac: cap.margenDeSubida > 0 ? C(2) : C(4), estado: cap.margenDeSubida > 0 ? 'pos' : 'neg' }),
    kpi('Pauta cómoda', COP(cap.objetivo), `Al ${S.cfg.cpaObjetivoPct}% del techo de margen`, { ac: C(6) }),
    kpi('Tasa de entrega', m.tasa == null ? '—' : PCT(m.tasa), `${m.madurosEnt} de ${m.maduros} maduros`,
      { ac: C(2), estado: m.tasa >= 75 ? 'pos' : m.tasa >= 65 ? 'wrn' : 'neg' }),
    kpi('CPA que pagas', COP(m.cpaMeta), `Real por entregado ${COP(m.cpaReal)}`,
      { ac: C(3), estado: m.cpaMeta > m.margenPlata ? 'neg' : 'pos' }),
    kpi('Margen de plata', COP(m.margenPlata), 'Por pedido, antes de pauta', { ac: C(7) }),
    kpi('Recoges hoy', COP(m.ganCobrada / m.dias), `${COPk(m.ganCobrada / m.dias * 7)} por semana`, { ac: C(2) })));

  // ---- la escalera ---------------------------------------------------------
  B.append(el('h2', {}, 'La escalera, semana a semana'),
    el('p', { class: 'sub' }, `Subiendo 20% cada semana desde lo que gastas hoy, con un CPA de ${COP(m.cpaMeta)} y una entrega del ${PCT(m.tasaUsada * 100)}. "Caja necesaria" es cuánta plata tienes que tener quieta para sostener ese escalón los ${cap.ciclo} días del ciclo.`));

  const serieEsc = pasos.map(p => ({ ...p, etiqueta: p.semana }));
  const chE = el('div', { class: 'chart' });
  B.append(el('div', { class: 'card' }, chE,
    leyenda([{ nombre: 'Pauta de la semana', color: C(1) }, { nombre: 'Lo que vuelve', color: C(2) }, { nombre: 'Caja necesaria', color: C(5) }])));
  requestAnimationFrame(() => columnas(chE, serieEsc, {
    series: [{ campo: 'pautaSemana', color: C(1) }, { campo: 'vuelveSemana', color: C(2) }],
    linea: { campo: 'cajaNecesaria', color: C(5) }, alto: 260, etiqueta: 'Pauta, retorno y caja necesaria por escalón',
    tip: p => `${p.etiqueta}\nPauta ${COPk(p.pautaSemana)}/sem\nVuelve ${COPk(p.vuelveSemana)}/sem\nPedidos ${NUM(p.pedidosSemana, 0)}\nCaja necesaria ${COPk(p.cajaNecesaria)}`
  }));

  B.append(tabla(pasos, [
    { k: 'semana', t: 'Escalón', num: false },
    { k: 'pauta', t: 'Pauta/día', fmt: COP },
    { k: 'pautaSemana', t: 'Pauta/semana', fmt: COPk },
    { k: 'pedidosDia', t: 'Pedidos/día', fmt: v => NUM(v, 1) },
    { k: 'pedidosSemana', t: 'Pedidos/sem', fmt: v => NUM(v, 0) },
    { k: 'entregasSemana', t: 'Entregas/sem', fmt: v => NUM(v, 0) },
    { k: 'vuelveDia', t: 'Vuelve/día', fmt: COP, cel: p => el('span', { class: 'pos' }, COP(p.vuelveSemana / 7)) },
    { k: 'vuelveSemana', t: 'Vuelve/sem', fmt: COPk, cel: p => el('span', { class: 'pos' }, COPk(p.vuelveSemana)) },
    { k: 'libreDia', t: 'Te queda/día', fmt: COP, cel: p => el('span', { class: p.libreDia >= 0 ? 'pos' : 'neg' }, COP(p.libreDia)) },
    { k: 'libreSemana', t: 'Te queda/sem', fmt: COPk, cel: p => el('span', { class: p.libreSemana >= 0 ? 'pos' : 'neg' }, COPk(p.libreSemana)) },
    { k: 'cajaNecesaria', t: 'Caja necesaria', fmt: COPk },
    { k: 'alcanza', t: '¿Te alcanza?', num: false, fmt: v => v ? 'Sí' : 'No',
      cel: p => el('span', { class: 'tag ' + (p.alcanza && p.rentable ? 'ok' : p.alcanza ? 'wr' : 'bd') },
        !p.alcanza ? 'Falta caja' : !p.rentable ? 'Sin margen' : 'Sí') }
  ], { buscar: false, csv: 'escalera.csv' }));

  const ultimoBueno = [...pasos].reverse().find(p => p.alcanza && p.rentable);
  if (ultimoBueno) B.append(el('div', { class: 'note' },
    `Con la plata que tienes hoy puedes llegar hasta ${COP(ultimoBueno.pauta)} diarios (${ultimoBueno.semana.toLowerCase()}): ahí harías ${NUM(ultimoBueno.pedidosSemana, 0)} pedidos a la semana, volverían ${COP(ultimoBueno.vuelveSemana)} y te quedarían ${COP(ultimoBueno.libreSemana)} libres. Para pasar de ahí necesitas más caja, no mejores anuncios.`));

  // ---- consejos -------------------------------------------------------------
  B.append(el('h2', {}, 'Qué hacer ahora'));
  tips.forEach(t => B.append(el('div', { class: 'note' + (t.tipo === 'mal' ? ' w' : ''),
    style: t.tipo === 'bien' ? { borderLeftColor: 'var(--ok)' } : {} },
    el('b', { style: { color: 'var(--fg)', display: 'block', marginBottom: '3px' } }, t.titulo), t.texto)));

  // ---- campañas activas -------------------------------------------------------
  B.append(el('h2', {}, 'Tus campañas activas'),
    el('p', { class: 'sub' }, 'Anota aquí las campañas que tienes prendidas con sus números de los últimos días y te digo a cuál subirle, cuál optimizar y cuál apagar. Los rangos de bueno y malo los vamos a ajustar contigo; por ahora uso tu CPA objetivo y los promedios normales de Marketplace.'));
  B.append(campanas(S, m, repintar));
}

// ---- las campañas que el usuario anota a mano ---------------------------------
const CLAVE = 'operacion.campanas';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch { return []; } };
const guardar = l => { try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch {} };

function campanas(S, m, repintar) {
  let lista = leer();
  const caja = el('div');

  const pintar = () => {
    limpiar(caja);
    if (!lista.length) {
      caja.append(el('div', { class: 'empty' }, 'Todavía no has anotado ninguna campaña. Agrega una abajo.'));
    }
    lista.forEach(c => {
      const datos = {
        cpa: c.ventas ? c.gasto / c.ventas : null,
        cierre: c.mensajes ? c.ventas / c.mensajes * 100 : null,
        ctr: c.impresiones ? c.clics / c.impresiones * 100 : null,
        costoMsg: c.mensajes ? c.gasto / c.mensajes : null
      };
      const dg = diagnosticar(datos, m);
      const col = dg.nivel === 'verde' ? 'var(--ok)' : dg.nivel === 'amarillo' ? 'var(--warn)' : 'var(--bad)';
      const tarjeta = el('div', { class: 'card', style: { marginBottom: '12px', borderLeft: `3px solid ${col}` } },
        el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', marginBottom: '11px' } },
          el('div', {}, el('b', { style: { fontSize: '15px' } }, c.nombre || 'Sin nombre'),
            el('span', { class: 's' }, `${COP(c.gasto)} gastados · ${NUM(c.ventas)} ventas · ${NUM(c.mensajes)} mensajes`)),
          el('span', { class: 'tag ' + (dg.nivel === 'verde' ? 'ok' : dg.nivel === 'amarillo' ? 'wr' : 'bd') }, dg.accion)));
      dg.items.forEach(i => {
        const L = LUZ[i.luz];
        tarjeta.append(el('div', { class: 'sem' },
          el('span', { class: 'luz', style: { background: L.bg } }, L.ic),
          el('span', { class: 'ti' }, i.nombre, el('small', {}, i.texto)),
          el('span', { class: 'vl', style: { color: L.bg } }, i.valor)));
      });
      tarjeta.append(el('button', { class: 'btn sm gho dgr', style: { marginTop: '10px' },
        onclick: () => { lista = lista.filter(x => x.id !== c.id); guardar(lista); pintar(); } }, 'Quitar'));
      caja.append(tarjeta);
    });
  };
  pintar();

  const f = {
    nombre: el('input', { type: 'text', placeholder: 'CEMENTO | CBO | Mensajes' }),
    gasto: el('input', { type: 'number', placeholder: '0', step: 1000 }),
    ventas: el('input', { type: 'number', placeholder: '0' }),
    mensajes: el('input', { type: 'number', placeholder: '0' }),
    impresiones: el('input', { type: 'number', placeholder: '0' }),
    clics: el('input', { type: 'number', placeholder: '0' })
  };
  const add = () => {
    if (!f.gasto.value) { f.gasto.focus(); return; }
    lista = [...lista, { id: uid(), nombre: f.nombre.value.trim(), gasto: +f.gasto.value || 0,
      ventas: +f.ventas.value || 0, mensajes: +f.mensajes.value || 0,
      impresiones: +f.impresiones.value || 0, clics: +f.clics.value || 0 }];
    guardar(lista);
    Object.values(f).forEach(i => { i.value = ''; });
    pintar();
  };

  return el('div', {}, caja,
    el('div', { class: 'card' },
      el('div', { class: 'row' },
        el('div', { style: { flex: '2' } }, el('label', { class: 'f' }, 'Nombre de la campaña'), f.nombre),
        el('div', {}, el('label', { class: 'f' }, 'Gastado'), f.gasto),
        el('div', {}, el('label', { class: 'f' }, 'Ventas'), f.ventas),
        el('div', {}, el('label', { class: 'f' }, 'Mensajes'), f.mensajes),
        el('div', {}, el('label', { class: 'f' }, 'Impresiones'), f.impresiones),
        el('div', {}, el('label', { class: 'f' }, 'Clics'), f.clics),
        el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
          el('button', { class: 'btn pri', onclick: add }, 'Agregar')))),
    el('div', { class: 'note' },
      'Pendiente por afinar contigo: los rangos exactos de qué es un buen CTR, un buen costo por mensaje y un buen cierre para tus productos. Cuando me pases tus números históricos los calibro y esto deja de ser un estimado.'));
}
