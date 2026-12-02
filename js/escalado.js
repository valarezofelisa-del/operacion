// La lógica de si el producto aguanta que le metas más plata, y de cuánta.
import { suma, COP } from './util.js?v=202612012232';

// ---- ¿este producto se puede escalar? ---------------------------------
// Cada requisito tiene un mínimo para pasar y un ideal para estar cómodo.
export function semaforo(m, cfg) {
  const r = [];
  const add = (id, nombre, valor, texto, { min, bueno, mayorMejor = true, nota }) => {
    let luz = 'rojo';
    if (valor != null) {
      const pasaMin = mayorMejor ? valor >= min : valor <= min;
      const pasaBueno = mayorMejor ? valor >= bueno : valor <= bueno;
      luz = pasaBueno ? 'verde' : pasaMin ? 'amarillo' : 'rojo';
    } else luz = 'gris';
    r.push({ id, nombre, valor, texto, luz, nota, min, bueno, mayorMejor });
  };

  add('tasa', 'Tasa de entrega', m.tasa, m.tasa == null ? 'Sin datos' : m.tasa.toFixed(1) + '%',
    { min: 65, bueno: 75, nota: 'Por debajo de 65% las devoluciones se comen el margen por más barato que sea el CPA.' });

  add('volumen', 'Pedidos maduros', m.maduros, m.maduros + ' pedidos',
    { min: 20, bueno: 40, nota: 'Con menos de 20 pedidos ya entregados los números todavía no significan nada: no escales con corazonadas.' });

  const holgura = m.margenPlata ? (1 - (m.cpaMeta ?? 0) / m.margenPlata) * 100 : null;
  add('cpa', 'Holgura del CPA', holgura, holgura == null ? '—' : holgura.toFixed(0) + '% libre',
    { min: 20, bueno: 40, nota: 'Lo que te sobra entre lo que pagas por pedido y tu techo. Si vas al filo, un mal día de entregas te deja en rojo.' });

  add('margen', 'Margen de plata', m.margenPlata, m.margenPlata == null ? '—' : COP(m.margenPlata),
    { min: 10000, bueno: 18000, nota: 'Lo que te queda por pedido antes de pauta. Por debajo de 10.000 no hay espacio para subir el CPA al escalar.' });

  add('novedades', 'Novedades', m.nPedidos ? m.nNovedad / m.nPedidos * 100 : null,
    m.nPedidos ? (m.nNovedad / m.nPedidos * 100).toFixed(1) + '%' : '—',
    { min: 20, bueno: 12, mayorMejor: false, nota: 'Cada novedad es un pedido que se puede caer. Por encima de 20% hay algo mal en direcciones o en confirmación.' });

  add('entrega', 'Días de entrega', m.diasEntrega, m.diasEntrega == null ? '—' : m.diasEntrega.toFixed(1) + ' días',
    { min: 8, bueno: 6, mayorMejor: false, nota: 'Entre más tarde en entregar, más plata tuya queda parada en la calle y más caja necesitas para escalar.' });

  add('rentable', 'Margen neto', m.margenNeto, m.margenNeto == null ? '—' : m.margenNeto.toFixed(1) + '%',
    { min: 8, bueno: 18, nota: 'Si hoy no es rentable, escalar solo multiplica la pérdida. Primero se arregla, después se escala.' });

  const verdes = r.filter(x => x.luz === 'verde').length;
  const rojos = r.filter(x => x.luz === 'rojo').length;
  const puntaje = Math.round(r.reduce((t, x) => t + (x.luz === 'verde' ? 1 : x.luz === 'amarillo' ? .5 : 0), 0) / r.length * 100);

  let nivel, titulo, texto;
  if (rojos === 0 && verdes >= 5) {
    nivel = 'verde'; titulo = 'Este producto se puede escalar';
    texto = 'Entrega bien, el CPA tiene aire y el margen aguanta. Súbele la pauta por pasos, no de un salto.';
  } else if (rojos === 0) {
    nivel = 'amarillo'; titulo = 'Escálalo con cuidado';
    texto = 'Nada está mal, pero varias cosas están justas. Sube despacio y revisa cada dos o tres días antes del siguiente paso.';
  } else if (rojos === 1) {
    nivel = 'amarillo'; titulo = 'Arregla una cosa antes de escalar';
    texto = 'Hay un indicador en rojo. Si le metes más plata con eso así, el problema se multiplica en vez de arreglarse.';
  } else {
    nivel = 'rojo'; titulo = 'Todavía no escales';
    texto = `Hay ${rojos} indicadores en rojo. Escalar ahora es meterle plata a un hueco. Primero los arreglas, después subes.`;
  }
  return { items: r, puntaje, nivel, titulo, texto, rojos, verdes };
}

// ---- ¿cuánta pauta aguanta mi caja? ------------------------------------
// Pagas la pauta hoy, pero la ganancia solo vuelve cuando el pedido se entrega.
// Mientras tanto estás financiando ese hueco con tu propia plata.
export function capacidad(m, caja, cfg) {
  const ciclo = cfg.cicloCaja ?? Math.max(4, Math.round((m.diasGuia ?? 1) + (m.diasEntrega ?? 5)));
  // Con un gasto diario G, el hueco máximo que llegas a financiar es G × ciclo.
  const porCaja = ciclo > 0 ? caja / ciclo : 0;
  // El otro techo es el margen: más de esto por pedido y trabajas gratis.
  const porMargen = (m.margenPlata ?? 0) * (m.pedidosDia ?? 0);
  const objetivo = (m.cpaObjetivo ?? 0) * (m.pedidosDia ?? 0);
  const hoy = (m.pauta ?? 0) / (m.dias || 1);
  const techo = Math.max(0, Math.min(porCaja, porMargen));
  return {
    ciclo, caja, porCaja, porMargen, objetivo, hoy, techo,
    limitante: porCaja < porMargen ? 'caja' : 'margen',
    margenDeSubida: techo - hoy,
    cajaNecesaria: g => g * ciclo
  };
}

// ---- la escalera: paso a paso, semana a semana --------------------------
export function escalera(m, cap, { pasos = 6, subida = 20, cpa = null } = {}) {
  const CPA = cpa ?? m.cpaMeta ?? 0;
  const tasa = m.tasaUsada ?? .75;
  const mEnv = m.margenEnvio ?? 0;
  const cdev = m.costoDevolucion && m.devTotales ? m.costoDevolucion / m.devTotales : 14610;
  const herrDia = (m.herramientas ?? 0) / (m.dias || 1);
  let g = Math.max(cap.hoy, 1000);
  const out = [];
  for (let i = 0; i < pasos; i++) {
    const pedDia = CPA ? g / CPA : 0;
    const entDia = pedDia * tasa;
    const brutoDia = entDia * mEnv;
    const devDia = pedDia * (1 - tasa) * cdev;
    const libreDia = brutoDia - g - devDia - herrDia;
    const cajaNec = cap.cajaNecesaria(g);
    out.push({
      paso: i, semana: i === 0 ? 'Hoy' : `Semana ${i}`,
      pauta: g, pautaSemana: g * 7, pedidosDia: pedDia, pedidosSemana: pedDia * 7,
      entregasSemana: entDia * 7, ventaSemana: entDia * 7 * (m.ticket ?? 0),
      vuelveDia: brutoDia, vuelveSemana: brutoDia * 7, libreDia, libreSemana: libreDia * 7,
      cajaNecesaria: cajaNec, alcanza: cajaNec <= cap.caja,
      rentable: libreDia > 0,
      techoCaja: g <= cap.porCaja, techoMargen: g <= cap.porMargen
    });
    g = g * (1 + subida / 100);
  }
  return out;
}

// ---- consejos, según lo que muestren los números ------------------------
export function consejos(m, sem, cap, S) {
  const c = [];
  const add = (tipo, titulo, texto) => c.push({ tipo, titulo, texto });

  if (cap.hoy > cap.techo && cap.techo > 0) {
    add('mal', 'Estás gastando por encima de tu techo',
      `Hoy metes ${COP(cap.hoy)} al día y tu techo es ${COP(cap.techo)}. Bájale hasta que la caja o el margen aguanten, o te vas a quedar sin saldo a mitad de campaña.`);
  } else if (cap.margenDeSubida > 0) {
    add('bien', `Puedes subir ${COP(cap.margenDeSubida)} al día`,
      `Tu techo son ${COP(cap.techo)} diarios y hoy vas en ${COP(cap.hoy)}. Sube de a 20% cada tres o cuatro días, no de un solo golpe: Meta necesita reaprender cada vez que le mueves el presupuesto.`);
  }

  if (cap.limitante === 'caja') {
    add('ojo', 'Lo que te frena es la caja, no el margen',
      `Tu producto aguantaría ${COP(cap.porMargen)} diarios de pauta, pero con el saldo que tienes solo puedes sostener ${COP(cap.porCaja)} durante los ${cap.ciclo} días que tarda en volver la plata. Para escalar más rápido necesitas meterle capital, no mejorar anuncios.`);
  } else {
    add('ojo', 'Lo que te frena es el margen, no la caja',
      `Tienes saldo para sostener ${COP(cap.porCaja)} al día, pero el producto solo aguanta ${COP(cap.porMargen)} antes de que el CPA se coma la ganancia. Para escalar más, sube el ticket o baja el CPA; meter más plata así no sirve.`);
  }

  const t = sem.items.find(x => x.id === 'tasa');
  if (t && t.luz !== 'verde') add('mal', 'La entrega es el agujero',
    `Vas en ${t.texto} de entrega. Cada punto que subas ahí vale más que cualquier cosa que hagas en Meta: confirma por WhatsApp antes de despachar, verifica direcciones y llama a los que tengan novedad el mismo día.`);

  const n = sem.items.find(x => x.id === 'novedades');
  if (n && n.luz !== 'verde') add('ojo', 'Demasiadas novedades',
    `${n.texto} de tus pedidos entra en novedad. Las más comunes son que el destinatario no está o que se rehúsa a recibir: eso casi siempre se arregla confirmando el pedido por mensaje y acordando el día de entrega antes de que salga la guía.`);

  if (m.unidadesProm != null && m.unidadesProm < 2.2) add('bien', 'Sube el ticket antes de subir la pauta',
    `Vas en ${m.unidadesProm.toFixed(2)} unidades por pedido. El flete casi no cambia de 1 a 2 unidades, así que la segunda entra casi completa a la ganancia. Subir el promedio de unidades te levanta el techo de CPA sin gastar un peso más en Meta.`);

  const h = sem.items.find(x => x.id === 'cpa');
  if (h && h.luz === 'rojo') add('mal', 'El CPA está pegado al techo',
    'Estás pagando por pedido casi lo mismo que te deja un pedido. Antes de subir presupuesto, mata los anuncios con CPA alto y deja corriendo solo los que están por debajo del promedio.');

  if (m.maduros < 20) add('ojo', 'Todavía hay pocos datos',
    `Solo ${m.maduros} pedidos han tenido tiempo de entregarse. La tasa de entrega y el CPA real que ves pueden moverse bastante. Espera a tener 30 o 40 antes de tomar decisiones grandes.`);

  add('bien', 'La regla de oro al escalar',
    `Sube un 20% y espera tres días completos antes de volver a subir. Si al subir el CPA se te va por encima de ${Math.round(m.cpaObjetivo ?? 0).toLocaleString('es-CO')}, devuélvete al escalón anterior y quédate ahí una semana.`);

  return c;
}

// ---- diagnóstico de una campaña suelta -----------------------------------
export function diagnosticar(camp, m) {
  const cpaTecho = m.margenPlata ?? 0;
  const cpaObj = m.cpaObjetivo ?? 0;
  const d = [];
  const juzgar = (nombre, valor, { bueno, malo, mayorMejor, texto, fmt }) => {
    if (valor == null || !isFinite(valor)) { d.push({ nombre, luz: 'gris', valor: '—', texto: 'Sin datos' }); return; }
    const b = mayorMejor ? valor >= bueno : valor <= bueno;
    const ma = mayorMejor ? valor < malo : valor > malo;
    d.push({ nombre, luz: b ? 'verde' : ma ? 'rojo' : 'amarillo', valor: fmt(valor), texto });
  };
  juzgar('CPA', camp.cpa, { bueno: cpaObj, malo: cpaTecho, mayorMejor: false,
    fmt: COP, texto: `Tu objetivo son ${COP(cpaObj)} y tu techo ${COP(cpaTecho)}.` });
  juzgar('Cierre', camp.cierre, { bueno: 12, malo: 6, mayorMejor: true, fmt: v => v.toFixed(1) + '%',
    texto: 'Pedidos sobre mensajes. Bajo cierre casi siempre es el chat, no el anuncio.' });
  juzgar('CTR', camp.ctr, { bueno: 2, malo: 1, mayorMejor: true, fmt: v => v.toFixed(2) + '%',
    texto: 'Si está bajo, el creativo no está enganchando.' });
  juzgar('Costo por mensaje', camp.costoMsg, { bueno: 1500, malo: 3000, mayorMejor: false,
    fmt: COP, texto: 'Lo que pagas por cada conversación que entra.' });

  const rojos = d.filter(x => x.luz === 'rojo').length;
  const verdes = d.filter(x => x.luz === 'verde').length;
  let accion, nivel;
  if (rojos === 0 && verdes >= 3) { nivel = 'verde'; accion = 'Súbele presupuesto'; }
  else if (rojos === 0) { nivel = 'amarillo'; accion = 'Déjala corriendo igual'; }
  else if (rojos === 1) { nivel = 'amarillo'; accion = 'Optimízala antes de subirle'; }
  else { nivel = 'rojo'; accion = 'Apágala o cámbiale el creativo'; }
  return { items: d, nivel, accion, rojos, verdes };
}
