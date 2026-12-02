// Logística: el estado real de cada pedido y qué hay que empujar hoy.
import { el, limpiar, COP, COPk, PCT, NUM, corto, diffDias, hoy, agrupar } from '../util.js?v=202612012241';
import { calcular } from '../metrics.js?v=202612012241';
import { esEntregado, esCancelado, esDevuelto, enCamino } from '../parse.js?v=202612012241';
import { donut, barras, columnas, leyenda, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla, filtros } from '../ui.js?v=202612012241';

// Grupos en que se puede partir la operación.
const GRUPOS = [
  { id: 'camino', nombre: 'En camino', test: p => enCamino(p), color: 1 },
  { id: 'reparto', nombre: 'En reparto', test: p => /REPARTO/.test(p.estatus), color: 6 },
  { id: 'oficina', nombre: 'En oficina', test: p => /OFICINA/.test(p.estatus), color: 5 },
  { id: 'bodega', nombre: 'En bodega', test: p => /BODEGA|PREPARAD|PROCESAMIENTO|DESPACHAD/.test(p.estatus), color: 3 },
  { id: 'guia', nombre: 'Guía generada', test: p => /GUIA_GENERADA|PENDIENTE/.test(p.estatus), color: 8 },
  { id: 'novedad', nombre: 'Con novedad', test: p => !!p.novedad, color: 7 },
  { id: 'atrasado', nombre: 'Atrasados', test: null, color: 4 },
  { id: 'entregado', nombre: 'Entregados', test: p => esEntregado(p), color: 2 },
  { id: 'devuelto', nombre: 'Devueltos', test: p => esDevuelto(p), color: 4 },
  { id: 'cancelado', nombre: 'Cancelados', test: p => esCancelado(p), color: 8 },
  { id: 'todos', nombre: 'Todos', test: () => true, color: 1 }
];

let filtro = 'camino', corte = null;

export function logistica(cont, S, rango, repintar) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const P = m._P;
  const per = rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico';

  if (!P.length) {
    cont.append(banda('Logística', 'No hay pedidos en este período. Cambia el filtro de fechas o carga un export nuevo en Datos.', per),
      el('div', { class: 'inner pad-top' }, el('div', { class: 'empty' }, 'Sin pedidos')));
    return;
  }

  // Un pedido va atrasado si lleva más días que el máximo que tardó una entrega real.
  const limite = corte ?? Math.max(5, Math.round(m.diasEntregaMax ?? 8));
  const diasDe = p => p.fechaGuia ? diffDias(p.fechaGuia, hoy()) : null;
  const atrasado = p => { const d = diasDe(p); return enCamino(p) && d != null && d > limite; };
  GRUPOS.find(g => g.id === 'atrasado').test = atrasado;

  const nAtrasados = P.filter(atrasado).length;
  const porEntregar = P.filter(enCamino);

  cont.append(banda('Logística',
    nAtrasados
      ? `Tienes ${porEntregar.length} pedidos sin entregar y ${nAtrasados} de ellos ya pasaron los ${limite} días. Esos son los de hoy.`
      : `Tienes ${porEntregar.length} pedidos sin entregar y ninguno pasado de los ${limite} días. La operación va al día.`,
    per));

  const B = el('div', { class: 'inner pad-top fade' });
  cont.append(B);

  // ---- tablero de estado ------------------------------------------------
  B.append(el('div', { class: 'grid g4' },
    kpi('Por entregar', NUM(porEntregar.length), `${COPk(porEntregar.reduce((t, p) => t + p.venta, 0))} en la calle`, { ac: C(1) }),
    kpi('Atrasados', NUM(nAtrasados), `Más de ${limite} días desde la guía`, { ac: C(4), estado: nAtrasados ? 'neg' : 'pos' }),
    kpi('Con novedad', NUM(m.nNovedad), `${PCT(m.nNovedad / P.length * 100)} de los pedidos`, { ac: C(7), estado: m.nNovedad / P.length > .15 ? 'wrn' : '' }),
    kpi('Entregados', NUM(m.nEntregados), `Tasa ${m.tasa == null ? '—' : PCT(m.tasa)}`, { ac: C(2), estado: 'pos' }),
    kpi('Plata en riesgo', COP(porEntregar.reduce((t, p) => t + p.ganancia, 0) * (1 - m.tasaUsada)), 'Ganancia de lo que no debería llegar', { ac: C(4) }),
    kpi('Plata por caer', COP(m.ganPorCobrar), `De los ${porEntregar.length} en camino`, { ac: C(2) }),
    kpi('Tiempo de entrega', m.diasEntrega == null ? '—' : NUM(m.diasEntrega, 1) + ' días', `Mediana ${m.diasEntregaMed ?? '—'}`, { ac: C(5) }),
    kpi('De pedido a guía', m.diasGuia == null ? '—' : NUM(m.diasGuia, 1) + ' días', 'Lo que tardas en despachar', { ac: C(6) })));

  // ---- cómo se reparten los pedidos --------------------------------------
  const estados = [...agrupar(P, p => p.estatus).entries()]
    .map(([e, v], i) => ({ nombre: e.replace(/_/g, ' '), valor: v.length, color: C(i + 1),
      detalle: `${e.replace(/_/g, ' ')}\n${v.length} pedidos · ${COPk(v.reduce((t, p) => t + p.venta, 0))}` }))
    .sort((a, b) => b.valor - a.valor);
  B.append(el('h2', {}, 'Cómo se reparten los pedidos'),
    el('p', { class: 'sub' }, 'Todos los estados que reporta la transportadora, de mayor a menor.'));
  const chE = el('div', { class: 'chart' });
  B.append(el('div', { class: 'card' }, chE));
  barras(chE, estados, { formato: NUM });

  // ---- novedades y transportadoras ----------------------------------------
  const nov = [...agrupar(P.filter(p => p.novedad), p => p.novedad).entries()]
    .map(([n, v], i) => ({ nombre: n, valor: v.length, color: C(i + 3) })).sort((a, b) => b.valor - a.valor);
  const porTr = [...agrupar(P, p => p.transportadora).entries()].map(([t, v]) => {
    const mad = v.filter(p => p.fechaGuia && diffDias(p.fechaGuia, hoy()) >= S.cfg.diasMaduro);
    const ent = mad.filter(esEntregado).length;
    const ds = v.filter(esEntregado).map(p => diffDias(p.fechaGuia, p.fechaMov)).filter(d => d != null && d >= 0);
    return { transportadora: t, pedidos: v.length, maduros: mad.length, entregados: ent,
      tasa: mad.length ? ent / mad.length * 100 : null, novedades: v.filter(p => p.novedad).length,
      dias: ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : null,
      venta: v.reduce((t2, p) => t2 + p.venta, 0) };
  }).sort((a, b) => b.pedidos - a.pedidos);

  const dosCol = el('div', { class: 'grid g2' });
  const chN = el('div', { class: 'chart' });
  dosCol.append(el('div', {}, el('h2', {}, 'Por qué se traban'),
    el('p', { class: 'sub' }, 'Motivo que reporta la transportadora.'),
    el('div', { class: 'card' }, chN)));
  const dwT = el('div', { class: 'donut-wrap' });
  dosCol.append(el('div', {}, el('h2', {}, 'Transportadoras'),
    el('p', { class: 'sub' }, 'Reparto de los pedidos.'),
    el('div', { class: 'card', style: { display: 'grid', placeItems: 'center' } }, dwT)));
  B.append(dosCol);
  barras(chN, nov.length ? nov : [{ nombre: 'Sin novedades', valor: 0, color: C(2) }], { formato: NUM });
  donut(dwT, porTr.map((t, i) => ({ nombre: t.transportadora, valor: t.pedidos, color: C(i + 1) })),
    { tam: 180, grosor: 26, etiqueta: 'Pedidos por transportadora',
      centro: { valor: NUM(P.length), texto: 'Pedidos' } });

  B.append(tabla(porTr, [
    { k: 'transportadora', t: 'Transportadora', num: false },
    { k: 'pedidos', t: 'Pedidos', fmt: NUM },
    { k: 'maduros', t: 'Maduros', fmt: NUM },
    { k: 'entregados', t: 'Entregados', fmt: NUM },
    { k: 'tasa', t: 'Tasa', fmt: v => PCT(v), cel: r => el('span', { class: r.tasa == null ? '' : r.tasa >= 75 ? 'pos' : r.tasa >= 60 ? 'wrn' : 'neg' }, PCT(r.tasa)) },
    { k: 'novedades', t: 'Novedades', fmt: NUM },
    { k: 'dias', t: 'Días', fmt: v => v == null ? '—' : NUM(v, 1) },
    { k: 'venta', t: 'Venta', fmt: COPk }
  ], { buscar: false, csv: 'transportadoras.csv' }));

  // ---- por departamento -----------------------------------------------------
  const porDep = [...agrupar(P, p => p.departamento).entries()].map(([d, v]) => {
    const mad = v.filter(p => p.fechaGuia && diffDias(p.fechaGuia, hoy()) >= S.cfg.diasMaduro);
    const ent = mad.filter(esEntregado).length;
    return { departamento: d, pedidos: v.length, maduros: mad.length, entregados: ent,
      tasa: mad.length ? ent / mad.length * 100 : null, novedades: v.filter(p => p.novedad).length,
      venta: v.reduce((t, p) => t + p.venta, 0), ganancia: v.filter(esEntregado).reduce((t, p) => t + p.ganancia, 0) };
  }).sort((a, b) => b.pedidos - a.pedidos);

  B.append(el('h2', {}, 'Por departamento'),
    el('p', { class: 'sub' }, 'La tasa va solo sobre pedidos maduros. Con pocos pedidos por departamento el número se mueve mucho: tómalo como señal, no como sentencia.'));
  B.append(tabla(porDep, [
    { k: 'departamento', t: 'Departamento', num: false },
    { k: 'pedidos', t: 'Pedidos', fmt: NUM },
    { k: 'maduros', t: 'Maduros', fmt: NUM },
    { k: 'entregados', t: 'Entregados', fmt: NUM },
    { k: 'tasa', t: 'Tasa', fmt: v => PCT(v), cel: r => el('span', { class: r.tasa == null ? '' : r.tasa >= 75 ? 'pos' : r.tasa >= 60 ? 'wrn' : 'neg' }, PCT(r.tasa)) },
    { k: 'novedades', t: 'Novedades', fmt: NUM },
    { k: 'venta', t: 'Venta', fmt: COPk },
    { k: 'ganancia', t: 'Ganancia', fmt: COPk }
  ], { csv: 'departamentos.csv', alto: '420px' }));

  // ---- la lista, con filtros --------------------------------------------------
  B.append(el('h2', {}, 'Los pedidos'),
    el('p', { class: 'sub' }, `Divide por estado con los botones. "Atrasados" son los que llevan más de ${limite} días desde la guía y todavía no llegan. Busca por producto, ciudad o guía, y ordena tocando cualquier columna.`));

  const opciones = GRUPOS.map(g => ({ id: g.id, nombre: g.nombre, n: P.filter(g.test).length }))
    .filter(o => o.n > 0 || o.id === filtro);
  B.append(filtros(opciones, filtro, id => { filtro = id; repintar(); }));

  const g = GRUPOS.find(x => x.id === filtro) || GRUPOS[0];
  const lista = P.filter(g.test)
    .map(p => ({ ...p, dias: diasDe(p), tarde: atrasado(p) }))
    .sort((a, b) => (b.dias ?? -1) - (a.dias ?? -1));

  if (!lista.length) {
    B.append(el('div', { class: 'empty' }, `No hay pedidos en "${g.nombre}" en este período.`));
  } else {
    B.append(tabla(lista, [
      { k: 'producto', t: 'Producto', num: false, titulo: r => r.producto,
        cel: r => el('span', {}, (r.producto || '—').slice(0, 32)) },
      { k: 'guiaNro', t: 'Guía', num: false },
      { k: 'ciudad', t: 'Destino', num: false, cel: r => el('span', {}, r.ciudad ? `${r.ciudad}, ${r.departamento}` : r.departamento) },
      { k: 'transportadora', t: 'Transp.', num: false },
      { k: 'estatus', t: 'Estado', num: false,
        cel: r => el('span', { class: 'tag ' + (esEntregado(r) ? 'ok' : esCancelado(r) || esDevuelto(r) ? 'bd' : r.novedad ? 'nt' : r.tarde ? 'wr' : 'go') }, r.estatus.replace(/_/g, ' ')) },
      { k: 'novedad', t: 'Novedad', num: false, titulo: r => r.novedad,
        cel: r => el('span', {}, r.novedad ? r.novedad.slice(0, 26) : '—') },
      { k: 'dias', t: 'Días', fmt: v => v == null ? '—' : v + 'd',
        cel: r => el('span', { class: r.tarde ? 'neg' : '' }, r.dias == null ? '—' : r.dias + 'd') },
      { k: 'unidades', t: 'Unid.', fmt: NUM },
      { k: 'venta', t: 'Venta', fmt: COP },
      { k: 'ganancia', t: 'Ganancia', fmt: COP }
    ], { csv: `pedidos-${g.id}.csv`, alto: '620px', porDefecto: 'dias' }));
  }

  // ---- ajuste del corte de atraso ------------------------------------------
  const inp = el('input', { type: 'number', value: limite, min: 1, max: 60 });
  B.append(el('h2', {}, 'Ajustes'),
    el('div', { class: 'card' }, el('div', { class: 'row' },
      el('div', { style: { maxWidth: '220px' } },
        el('label', { class: 'f' }, 'Días para marcar un pedido como atrasado'), inp),
      el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
        el('button', { class: 'btn pri', onclick: () => { corte = +inp.value || null; repintar(); } }, 'Aplicar')),
      el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
        el('button', { class: 'btn gho', onclick: () => { corte = null; repintar(); } }, 'Volver al automático')))));
}
