// Datos: donde sueltas los archivos cada día y haces copia de seguridad.
import { el, limpiar, COP, NUM, descargar, hoy, uid } from '../util.js?v=202612012241';
import { leerArchivo, leerDropi, leerMeta, fusionarPedidos } from '../parse.js?v=202612012241';
import { leerTexto, leerFilas, fusionar as fusionarWallet, saldoActual } from '../wallet.js?v=202612012241';
import { setPedidos, setCampanas, setWallet, setSaldo, setOtraPlata, setCfg, exportar, importar, borrarTodo, DEFECTOS } from '../store.js?v=202612012241';
import { banda, kpi } from '../ui.js?v=202612012241';
import { C } from '../charts.js?v=202612012241';

function zona({ titulo, texto, onArchivo, acepta }) {
  const inp = el('input', { type: 'file', accept: acepta, class: 'hide' });
  const d = el('div', { class: 'drop' }, el('b', {}, titulo), texto);
  d.addEventListener('click', () => inp.click());
  d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); });
  d.addEventListener('dragleave', () => d.classList.remove('over'));
  d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer.files[0]) onArchivo(e.dataTransfer.files[0], d); });
  inp.addEventListener('change', () => { if (inp.files[0]) onArchivo(inp.files[0], d); inp.value = ''; });
  return el('div', {}, d, inp);
}

export function datos(cont, S, _rango, repintar) {
  limpiar(cont);
  cont.append(banda('Datos',
    'Todo vive en este navegador: nada se sube a ningún servidor. Cada mañana sueltas el export nuevo de Dropi y el panel se actualiza solo. Los pedidos se fusionan por ID, así que no pierdes histórico aunque el export traiga solo los últimos días.'));
  const cont0 = cont;
  cont = el('div', { class: 'inner pad-top fade' });
  cont0.append(cont);

  const aviso = el('div');
  const decir = (txt, mal) => { limpiar(aviso); aviso.append(el('div', { class: 'note' + (mal ? ' w' : '') }, txt)); };

  cont.append(el('div', { class: 'grid g2' },
    zona({
      titulo: 'Pedidos de Dropi',
      texto: 'Suelta aquí el export de órdenes y productos (.xlsx o .csv)',
      acepta: '.xlsx,.xls,.csv',
      onArchivo: async f => {
        try {
          const nuevos = leerDropi(await leerArchivo(f), f.name);
          const antes = S.pedidos.length;
          const todos = fusionarPedidos(S.pedidos, nuevos);
          setPedidos(todos);
          decir(`Cargué ${nuevos.length} pedidos de ${f.name}. Ahora tienes ${todos.length} en total (${todos.length - antes} nuevos, el resto actualizados).`);
          repintar();
        } catch (e) { decir('No pude leer el archivo: ' + e.message, true); }
      }
    }),
    zona({
      titulo: 'Pauta de Meta',
      texto: 'Export de Ads Manager por campaña y anuncio (.csv o .xlsx)',
      acepta: '.csv,.xlsx,.xls',
      onArchivo: async f => {
        try {
          const filas = leerMeta(await leerArchivo(f), f.name);
          setCampanas(filas);
          decir(`Cargué ${filas.length} filas de pauta por ${COP(filas.reduce((t, r) => t + r.gasto, 0))} en total.`);
          repintar();
        } catch (e) { decir('No pude leer el archivo: ' + e.message, true); }
      }
    }),
    zona({
      titulo: 'Movimientos del wallet',
      texto: 'Export del wallet de Dropi (.csv o .xlsx)',
      acepta: '.csv,.xlsx,.xls',
      onArchivo: async f => {
        try {
          const buf = await leerArchivo(f);
          const XL = window.XLSX;
          if (!XL) throw new Error('No cargó la librería de Excel.');
          const wb = XL.read(buf, { type: 'array', raw: false });
          const filas = XL.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null, raw: false });
          const nuevos = leerFilas(filas);
          if (!nuevos.length) throw new Error('No reconocí las columnas. Mejor copia y pega la tabla abajo.');
          const todos = fusionarWallet(S.wallet, nuevos);
          setWallet(todos);
          decir(`Leí ${nuevos.length} movimientos. Saldo actual: ${COP(saldoActual(todos))}.`);
          repintar();
        } catch (e) { decir('No pude leer el archivo: ' + e.message, true); }
      }
    })));
  cont.append(aviso);

  // ---- pegar la tabla del wallet -----------------------------------------
  cont.append(el('h2', {}, 'Pegar el movimiento del wallet'),
    el('p', { class: 'sub' }, 'En Dropi abre el movimiento de tu wallet, selecciona la tabla completa con el mouse, cópiala con Ctrl+C y pégala aquí. De ahí sale tu saldo real, cuánto te cobraron por devoluciones y cuánta plata pasaste a la tarjeta para pauta.'));
  const ta = el('textarea', { rows: 5, placeholder: '298417121  01/12/2026 1:41 p. m.  SALIDA  -$ 50.000  $ 612.632  SALIDA POR RECARGA DE TARJETA DE CREDITO…' });
  cont.append(el('div', { class: 'card' }, ta,
    el('div', { class: 'row', style: { marginTop: '10px' } },
      el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
        el('button', { class: 'btn pri', onclick: () => {
          try {
            const nuevos = leerTexto(ta.value);
            if (!nuevos.length) { decir('No encontré movimientos en ese texto. Copia la tabla completa, con la columna del ID.', true); return; }
            const todos = fusionarWallet(S.wallet, nuevos);
            setWallet(todos); ta.value = '';
            decir(`Leí ${nuevos.length} movimientos (${todos.length} en total). Saldo actual: ${COP(saldoActual(todos))}.`);
            repintar();
          } catch (e) { decir('No pude leer el texto: ' + e.message, true); }
        } }, 'Leer movimientos')),
      S.wallet.length ? el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
        el('button', { class: 'btn gho dgr', onclick: () => {
          if (confirm('¿Borrar los movimientos del wallet?')) { setWallet([]); repintar(); }
        } }, `Borrar los ${S.wallet.length} movimientos`)) : null)));

  // ---- plata que tengo ------------------------------------------------------
  cont.append(el('h2', {}, 'La plata que tengo'),
    el('p', { class: 'sub' }, 'Si pegaste el wallet, el saldo de Dropi sale solo. Lo de abajo es para lo que tengas por fuera: efectivo, otra cuenta, lo que sea.'));
  const sal = el('input', { type: 'number', value: S.saldoManual ?? '', placeholder: 'Ej: 562432', step: 1000 });
  const auto = saldoActual(S.wallet);
  const otras = el('div', { class: 'grid g2' });
  const pintarOtras = () => {
    limpiar(otras);
    (S.otraPlata || []).forEach(o => {
      const nm = el('input', { type: 'text', value: o.nombre });
      const vl = el('input', { type: 'number', value: o.valor, step: 1000 });
      const act = () => { o.nombre = nm.value; o.valor = +vl.value || 0; setOtraPlata(S.otraPlata); repintar(); };
      nm.addEventListener('change', act); vl.addEventListener('change', act);
      otras.append(el('div', { class: 'card' }, el('div', { class: 'row' },
        el('div', {}, el('label', { class: 'f' }, 'Dónde está'), nm),
        el('div', { style: { maxWidth: '150px' } }, el('label', { class: 'f' }, 'Cuánto'), vl),
        el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
          el('button', { class: 'btn sm gho dgr', onclick: () => { setOtraPlata(S.otraPlata.filter(x => x !== o)); repintar(); } }, 'Quitar')))));
    });
  };
  pintarOtras();
  cont.append(el('div', { class: 'card' }, el('div', { class: 'row' },
    el('div', { style: { maxWidth: '220px' } },
      el('label', { class: 'f' }, 'Saldo del wallet de Dropi'), sal),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn', onclick: () => { setSaldo(sal.value); repintar(); } }, 'Guardar')),
    auto != null ? el('div', { style: { flex: '1' } },
      el('span', { class: 's' }, `Del wallet pegado sale ${COP(auto)}, y ese manda sobre lo que escribas aquí.`)) : null)),
    otras,
    el('button', { class: 'btn', style: { marginTop: '10px' }, onclick: () => {
      setOtraPlata([...(S.otraPlata || []), { id: uid(), nombre: 'Efectivo', valor: 0 }]); repintar();
    } }, '+ Agregar otra plata'));

  cont.append(el('div', { class: 'grid g4', style: { marginTop: '14px' } },
    kpi('Pedidos cargados', NUM(S.pedidos.length),
      S.ultimaCarga ? 'Última carga ' + new Date(S.ultimaCarga).toLocaleString('es-CO') : 'Nunca', { ac: C(1) }),
    kpi('Filas de pauta', NUM(S.campanas.length),
      S.ultimaCargaMeta ? 'Última carga ' + new Date(S.ultimaCargaMeta).toLocaleString('es-CO') : 'Nunca', { ac: C(5) }),
    kpi('Movimientos del wallet', NUM(S.wallet.length),
      S.ultimaCargaWallet ? 'Última carga ' + new Date(S.ultimaCargaWallet).toLocaleString('es-CO') : 'Nunca', { ac: C(6) }),
    kpi('Gastos a mano', NUM(S.gastos.length), 'Gastos y retiros registrados', { ac: C(3) }),
    kpi('Herramientas al mes', COP(S.cfg.herramientas.reduce((t, h) => t + h.valor, 0)),
      S.cfg.herramientas.map(h => h.nombre).join(' · ') || 'Ninguna', { ac: C(2) })));

  // ---- herramientas fijas ----------------------------------------------
  cont.append(el('h2', {}, 'Gastos fijos mensuales'),
    el('p', { class: 'sub' }, 'Se prorratean por día para calcular el costo real de cada pedido.'));
  const lista = el('div', { class: 'grid g2' });
  const pintarHerr = () => {
    limpiar(lista);
    S.cfg.herramientas.forEach(h => {
      const nm = el('input', { type: 'text', value: h.nombre });
      const vl = el('input', { type: 'number', value: h.valor, min: 0, step: 1000 });
      const act = () => { h.nombre = nm.value; h.valor = +vl.value || 0; setCfg({ herramientas: S.cfg.herramientas }); repintar(); };
      nm.addEventListener('change', act); vl.addEventListener('change', act);
      lista.append(el('div', { class: 'card' }, el('div', { class: 'row' },
        el('div', {}, el('label', { class: 'f' }, 'Nombre'), nm),
        el('div', { style: { maxWidth: '140px' } }, el('label', { class: 'f' }, 'Valor / mes'), vl),
        el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
          el('button', { class: 'btn sm gho dgr', onclick: () => {
            setCfg({ herramientas: S.cfg.herramientas.filter(x => x !== h) }); repintar();
          } }, 'Quitar')))));
    });
  };
  pintarHerr();
  cont.append(lista,
    el('button', { class: 'btn', style: { marginTop: '10px' }, onclick: () => {
      setCfg({ herramientas: [...S.cfg.herramientas, { id: uid(), nombre: 'Nueva herramienta', valor: 0 }] }); repintar();
    } }, '+ Agregar herramienta'));

  // ---- respaldo ---------------------------------------------------------
  cont.append(el('h2', {}, 'Respaldo'),
    el('p', { class: 'sub' }, 'Los datos viven en este navegador. Si cambias de equipo o limpias el caché, los pierdes. Descarga una copia de vez en cuando.'));

  const inpImp = el('input', { type: 'file', accept: '.json', class: 'hide' });
  inpImp.addEventListener('change', async () => {
    const f = inpImp.files[0]; if (!f) return;
    try { importar(await f.text()); decir('Respaldo restaurado.'); repintar(); }
    catch (e) { decir('No pude leer el respaldo: ' + e.message, true); }
    inpImp.value = '';
  });

  cont.append(el('div', { class: 'card' }, el('div', { class: 'row' },
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn pri', onclick: () => descargar(`operacion-${hoy()}.json`, exportar()) }, 'Descargar respaldo')),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn', onclick: () => inpImp.click() }, 'Restaurar respaldo')),
    el('div', { style: { flex: '0 0 auto', minWidth: 'auto' } },
      el('button', { class: 'btn gho dgr', onclick: () => {
        if (confirm('Esto borra todos los pedidos, la pauta y los movimientos de este navegador. ¿Seguro?')) { borrarTodo(); repintar(); }
      } }, 'Borrar todo')),
    inpImp)));

  cont.append(el('div', { class: 'note', style: { marginTop: '20px' } },
    'Para que la app jale los pedidos sola, sin que subas el archivo, haría falta un pequeño servidor con tus credenciales de Dropi. Se puede agregar después sin tocar nada de lo que ves aquí.'));
}
