// Meta: en qué se va la pauta, campaña por campaña y anuncio por anuncio.
import { el, limpiar, COP, COPk, PCT, NUM, corto } from '../util.js?v=202612012241';
import { calcular, serieDiaria, agruparMeta } from '../metrics.js?v=202612012241';
import { columnas, barras, leyenda, donut, PALETA, C } from '../charts.js?v=202612012241';
import { banda, kpi, tabla } from '../ui.js?v=202612012241';

export function meta(cont, S, rango) {
  limpiar(cont);
  const m = calcular(S.pedidos, S.gastos, S.campanas, S.cfg, rango);
  const camp = m._C;

  const per = rango ? `${corto(rango.desde)} – ${corto(rango.hasta)} · ${m.dias} ${m.dias === 1 ? 'día' : 'días'}` : 'Todo el histórico';
  cont.append(banda('Meta',
    'Lo que gastas en pauta contra lo que esa pauta te trajo. El CPA de Meta cuenta pedidos generados; el CPA real cuenta solo los que de verdad se entregaron.', per));
  const cont0 = cont;
  cont = el('div', { class: 'inner pad-top fade' });
  cont0.append(cont);

  if (!camp.length) {
    cont.append(el('div', { class: 'note w' },
      'Todavía no has cargado el export de Meta. Ve a Datos y sube el CSV de Ads Manager desglosado por campaña y anuncio. Mientras tanto, abajo va lo que se puede calcular con la pauta que registraste a mano en Finanzas.'));
    cont.append(el('div', { class: 'grid g4' },
      kpi('Pauta registrada', COPk(m.pauta), 'De los gastos manuales', { ac: C(1) }),
      kpi('CPA Meta', COP(m.cpaMeta), 'Por pedido generado', { ac: C(3) }),
      kpi('CPA real', COP(m.cpaReal), 'Por pedido entregado', { ac: C(5) }),
      kpi('CPA máximo', COP(m.margenPlata), 'Donde ganas cero', { ac: C(4) })));
    return;
  }

  const gasto = camp.reduce((t, c) => t + c.gasto, 0);
  const ventasMeta = camp.reduce((t, c) => t + c.ventas, 0);
  const msgs = camp.reduce((t, c) => t + c.mensajes, 0);
  const imp = camp.reduce((t, c) => t + c.impresiones, 0);
  const clics = camp.reduce((t, c) => t + c.clics, 0);
  // Las ventas de verdad son las de Dropi; las de Meta sirven de contraste.
  const ventasReales = m.nPedidos;

  cont.append(el('div', { class: 'grid g4' },
    kpi('Inversión', COPk(gasto), `${COP(gasto / m.dias)} por día`, { ac: C(1) }),
    kpi('Pedidos generados', NUM(ventasReales), 'Según Dropi', { ac: C(6) }),
    kpi('CPA Meta', COP(m.cpaMeta), 'Por pedido generado', { ac: C(3) }),
    kpi('CPA real', COP(m.cpaReal), 'Por pedido entregado', { ac: C(5), estado: m.cpaReal > m.margenPlata ? 'neg' : 'pos' }),
    kpi('Retorno sobre pauta', m.pauta ? NUM(m.ganEstimada / m.pauta, 2) + 'x' : '—', 'Ganancia estimada ÷ pauta', { ac: C(2), estado: (m.ganEstimada / Math.max(1, m.pauta)) >= 1 ? 'pos' : 'neg' }),
    kpi('Mensajes', NUM(msgs), msgs ? `${COP(gasto / msgs)} por mensaje` : null, { ac: C(6) }),
    kpi('Cierre', msgs ? PCT(ventasReales / msgs * 100) : '—', 'Pedidos ÷ mensajes', { ac: C(2) }),
    kpi('CPM', imp ? COP(gasto / imp * 1000) : '—', imp ? `CTR ${PCT(clics / imp * 100, 2)}` : null, { ac: C(7) })));

  // ---- gasto vs ganancia por día -------------------------------------
  const serie = serieDiaria(m, S.gastos, S.campanas, S.cfg).map(d => ({ ...d, etiqueta: corto(d.fecha) }));
  cont.append(el('h2', {}, 'Gastado contra ganado, día por día'),
    el('p', { class: 'sub' }, 'La barra azul es lo que metiste en pauta ese día; la verde es la ganancia de los pedidos que se entregaron. Como la entrega se demora, la verde siempre va unos días atrás.'));
  const ch1 = el('div', { class: 'chart' });
  cont.append(el('div', { class: 'card' }, ch1,
    leyenda([{ nombre: 'Pauta', color: C(1) }, { nombre: 'Ganancia entregada', color: C(2) }])));
  requestAnimationFrame(() => columnas(ch1, serie, {
    series: [{ campo: 'pauta', color: C(1) }, { campo: 'entra', color: C(2) }],
    alto: 240, etiqueta: 'Pauta diaria contra ganancia entregada',
    tip: f => `${f.etiqueta}\nPauta ${COPk(f.pauta)}\nGanancia ${COPk(f.entra)}\n${f.pedidos} pedidos · ${f.entregas} entregas`
  }));

  // ---- día por día ------------------------------------------------------
  cont.append(el('h2', {}, 'Día por día'),
    el('p', { class: 'sub' }, 'Qué pasó cada día: cuánto metiste en pauta, cuántos pedidos cayeron con esa pauta, a cómo te salió cada uno, cuánto entró de las entregas y si ese día ganaste o perdiste.'));
  if (serie.sinDesglosePauta) cont.append(el('div', { class: 'note w' },
    'Tu export de Meta no viene separado por día, así que la pauta se reparte en partes iguales entre los días del período. Para verla real: en Ads Manager, abre Desglose → Por tiempo → Día antes de exportar.'));
  cont.append(tabla([...serie].reverse().map(d => ({
    fecha: corto(d.fecha), pauta: d.pauta, pedidos: d.pedidos, cpa: d.cpa,
    entregados: d.entregas, entro: d.entra, neto: d.neto, caja: d.caja
  })), [
    { k: 'fecha', t: 'Día', num: false },
    { k: 'pauta', t: 'Pauta', fmt: COP },
    { k: 'pedidos', t: 'Pedidos', fmt: NUM },
    { k: 'cpa', t: 'CPA del día', fmt: COP,
      cel: d => el('span', { class: d.cpa == null ? '' : d.cpa > m.margenPlata ? 'neg' : 'pos' }, COP(d.cpa)) },
    { k: 'entregados', t: 'Entregados', fmt: NUM },
    { k: 'entro', t: 'Entró', fmt: COP, cel: d => el('span', { class: 'pos' }, COP(d.entro)) },
    { k: 'neto', t: 'Ganó o perdió', fmt: COP,
      cel: d => el('span', { class: d.neto >= 0 ? 'pos' : 'neg' }, COP(d.neto)) },
    { k: 'caja', t: 'Acumulado', fmt: COPk,
      cel: d => el('span', { class: d.caja >= 0 ? '' : 'neg' }, COPk(d.caja)) }
  ], { buscar: false, csv: 'meta-dia-por-dia.csv', alto: '440px' }));

  // ---- por campaña -----------------------------------------------------
  const porCamp = agruparMeta(camp, 'campana');
  cont.append(el('h2', {}, 'Por campaña'), el('p', { class: 'sub' }, 'Dónde se está yendo cada peso.'));
  const chB = el('div', { class: 'chart' });
  const dwC = el('div', { class: 'donut-wrap' });
  cont.append(el('div', { class: 'grid g2' },
    el('div', { class: 'card' }, chB),
    el('div', { class: 'card', style: { display: 'grid', placeItems: 'center' } }, dwC)));
  barras(chB, porCamp.slice(0, 10).map((c, i) => ({
    nombre: c.nombre, valor: c.gasto, color: C(i + 1),
    detalle: `${c.nombre}\nGasto ${COPk(c.gasto)}\n${NUM(c.ventas)} ventas · CPA ${COP(c.cpa)}`
  })));
  donut(dwC, porCamp.slice(0, 6).map((c, i) => ({ nombre: c.nombre, valor: c.gasto, color: C(i + 1) })),
    { tam: 190, grosor: 28, etiqueta: 'Reparto del gasto por campaña',
      centro: { valor: COPk(gasto), texto: 'Invertido' } });
  cont.append(tablaMeta(porCamp, 'Campaña', m));

  // ---- por anuncio -----------------------------------------------------
  const porAnuncio = agruparMeta(camp.filter(c => c.anuncio), 'anuncio');
  if (porAnuncio.length) {
    cont.append(el('h2', {}, 'Por anuncio'),
      el('p', { class: 'sub' }, 'El anuncio es donde de verdad se decide el CPA. Un anuncio con costo por mensaje bajo y cierre alto es el que hay que escalar.'));
    cont.append(tablaMeta(porAnuncio, 'Anuncio', m));
  }

  const porConjunto = agruparMeta(camp.filter(c => c.conjunto), 'conjunto');
  if (porConjunto.length > 1) {
    cont.append(el('h2', {}, 'Por conjunto de anuncios'), el('p', { class: 'sub' }, 'Útil para ver qué segmentación aguanta el escalado.'));
    cont.append(tablaMeta(porConjunto, 'Conjunto', m));
  }
}

function tablaMeta(filas, titulo, m) {
  const total = filas.reduce((s, f) => s + f.gasto, 0) || 1;
  const datos = filas.map(f => ({ ...f, share: f.gasto / total * 100 }));
  return el('div', { style: { marginTop: '12px' } }, tabla(datos, [
    { k: 'nombre', t: titulo, num: false, titulo: r => r.nombre,
      cel: r => el('span', {}, r.nombre.slice(0, 40)) },
    { k: 'gasto', t: 'Gasto', fmt: COP },
    { k: 'share', t: '% del gasto', fmt: v => PCT(v) },
    { k: 'ventas', t: 'Ventas', fmt: NUM },
    { k: 'cpa', t: 'CPA', fmt: COP,
      cel: r => el('span', { class: r.cpa == null ? '' : (m.margenPlata && r.cpa > m.margenPlata) ? 'neg' : 'pos' }, COP(r.cpa)) },
    { k: 'mensajes', t: 'Mensajes', fmt: NUM },
    { k: 'costoMsg', t: 'Costo msg', fmt: COP },
    { k: 'cierre', t: 'Cierre', fmt: v => PCT(v) },
    { k: 'roas', t: 'ROAS', fmt: v => v == null ? '—' : NUM(v, 2) + 'x' },
    { k: 'cpm', t: 'CPM', fmt: COP },
    { k: 'ctr', t: 'CTR', fmt: v => PCT(v, 2) }
  ], { csv: `meta-${titulo.toLowerCase()}.csv`, alto: '440px', porDefecto: 'gasto' }));
}
