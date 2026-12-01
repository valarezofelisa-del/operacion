// Datos: donde sueltas los archivos cada día y haces copia de seguridad.
import { el, limpiar, COP, NUM, descargar, hoy, uid } from '../util.js';
import { leerArchivo, leerDropi, leerMeta, fusionarPedidos } from '../parse.js';
import { setPedidos, setCampanas, setCfg, exportar, importar, borrarTodo, DEFECTOS } from '../store.js';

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
  cont.append(el('h1', {}, 'Datos'),
    el('p', { class: 'lede' }, 'Todo vive en este navegador: nada se sube a ningún servidor. Cada mañana sueltas el export nuevo de Dropi y el panel se actualiza solo. Los pedidos se fusionan por ID, así que no pierdes histórico aunque el export traiga solo los últimos días.'));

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
    })));
  cont.append(aviso);

  cont.append(el('div', { class: 'grid g4', style: { marginTop: '14px' } },
    el('div', { class: 'card' }, el('span', { class: 'k' }, 'Pedidos cargados'), el('span', { class: 'v' }, NUM(S.pedidos.length)),
      el('span', { class: 's' }, S.ultimaCarga ? 'Última carga ' + new Date(S.ultimaCarga).toLocaleString('es-CO') : 'Nunca')),
    el('div', { class: 'card' }, el('span', { class: 'k' }, 'Filas de pauta'), el('span', { class: 'v' }, NUM(S.campanas.length)),
      el('span', { class: 's' }, S.ultimaCargaMeta ? 'Última carga ' + new Date(S.ultimaCargaMeta).toLocaleString('es-CO') : 'Nunca')),
    el('div', { class: 'card' }, el('span', { class: 'k' }, 'Movimientos'), el('span', { class: 'v' }, NUM(S.gastos.length)),
      el('span', { class: 's' }, 'Gastos y retiros registrados')),
    el('div', { class: 'card' }, el('span', { class: 'k' }, 'Herramientas al mes'),
      el('span', { class: 'v' }, COP(S.cfg.herramientas.reduce((t, h) => t + h.valor, 0))),
      el('span', { class: 's' }, S.cfg.herramientas.map(h => h.nombre).join(' · ') || 'Ninguna'))));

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
