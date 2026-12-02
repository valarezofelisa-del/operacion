// Lectura de los archivos que exportas: Dropi (.xlsx/.csv) y Meta/Lucid (.csv/.xlsx).
// SheetJS se carga desde CDN en index.html (window.XLSX).

const norm = s => String(s ?? '').trim().toUpperCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '');

function aFilas(buf, nombre) {
  if (!window.XLSX) throw new Error('No cargó la librería de Excel. Revisa tu conexión.');
  const wb = window.XLSX.read(buf, { type: 'array', cellDates: true, raw: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return window.XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
}

// ---- fechas -------------------------------------------------------------
// Dropi mezcla dd-mm-yyyy y dd/mm/yyyy. Devolvemos siempre YYYY-MM-DD.
function fecha(v) {
  if (!v) return null;
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (m) return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  return null;
}
function numero(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[^\d,.-]/g, '');
  // "1.234.567,89" (es-CO) vs "1,234,567.89" (en-US)
  if (/,\d{1,2}$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
  return parseFloat(s.replace(/,/g, '')) || 0;
}

// Busca una columna por varios nombres posibles, ignorando tildes y mayúsculas.
function col(fila, mapa, ...nombres) {
  for (const n of nombres) { const k = mapa[norm(n)]; if (k !== undefined) return fila[k]; }
  return null;
}
const indexar = fila => Object.fromEntries(Object.keys(fila).map(k => [norm(k), k]));

// ---- Dropi --------------------------------------------------------------
const ENTREGADO = 'ENTREGADO', CANCELADO = 'CANCELADO', DEVOLUCION = 'DEVOLUCION';

export function leerDropi(buf, nombreArchivo) {
  const filas = aFilas(buf, nombreArchivo);
  if (!filas.length) throw new Error('El archivo no tiene filas.');
  const mapa = indexar(filas[0]);
  if (!mapa['ESTATUS'] && !mapa['ESTADO']) {
    throw new Error('No encontré la columna ESTATUS. ¿Seguro es el export de órdenes y productos de Dropi?');
  }
  const out = filas.map(f => {
    const estatus = norm(col(f, mapa, 'ESTATUS', 'ESTADO'));
    const venta = numero(col(f, mapa, 'TOTAL DE LA ORDEN', 'TOTAL ORDEN', 'TOTAL'));
    const proveedor = numero(col(f, mapa, 'PRECIO PROVEEDOR X CANTIDAD', 'PRECIO PROVEEDOR'));
    const flete = numero(col(f, mapa, 'PRECIO FLETE', 'FLETE'));
    const comision = numero(col(f, mapa, 'COMISION'));
    const devFlete = numero(col(f, mapa, 'COSTO DEVOLUCION FLETE'));
    return {
      id: String(col(f, mapa, 'ID') ?? ''),
      guiaNro: String(col(f, mapa, 'NUMERO GUIA', 'NÚMERO GUIA') ?? ''),
      fecha: fecha(col(f, mapa, 'FECHA')),
      fechaGuia: fecha(col(f, mapa, 'FECHA GUIA GENERADA')),
      fechaMov: fecha(col(f, mapa, 'FECHA DE ULTIMO MOVIMIENTO', 'FECHA DE ÚLTIMO MOVIMIENTO')),
      estatus,
      novedad: String(col(f, mapa, 'NOVEDAD') ?? '').trim(),
      producto: String(col(f, mapa, 'PRODUCTO') ?? '').trim(),
      sku: String(col(f, mapa, 'SKU') ?? '').trim(),
      unidades: Math.max(1, numero(col(f, mapa, 'CANTIDAD')) || 1),
      venta, proveedor, flete, comision, devFlete,
      ganancia: venta - proveedor - flete - comision,
      departamento: String(col(f, mapa, 'DEPARTAMENTO DESTINO') ?? 'SIN DATO').trim(),
      ciudad: String(col(f, mapa, 'CIUDAD DESTINO') ?? '').trim(),
      transportadora: String(col(f, mapa, 'TRANSPORTADORA') ?? 'SIN DATO').trim()
    };
  }).filter(p => p.id && p.estatus);

  // Si el mismo pedido viene en dos exports, se queda el de estado más reciente.
  const m = new Map();
  for (const p of out) m.set(p.id, p);
  return [...m.values()];
}

// Fusiona un export nuevo con lo que ya había, sin perder histórico.
export function fusionarPedidos(viejos, nuevos) {
  const m = new Map(viejos.map(p => [p.id, p]));
  for (const p of nuevos) m.set(p.id, p);
  return [...m.values()].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

export const esEntregado = p => p.estatus === ENTREGADO;
export const esCancelado = p => p.estatus === CANCELADO;
export const esDevuelto = p => p.estatus === DEVOLUCION || p.estatus.includes('DEVOLUC');
export const enCamino = p => !esEntregado(p) && !esCancelado(p) && !esDevuelto(p);

// ---- Meta / Lucid -------------------------------------------------------
// "inactive" contiene "active", así que se descarta primero.
function entrega(v) {
  const t = norm(v);
  if (!t) return null;
  if (/INACTIV|NO ACTIV|DESACTIV|APAGAD|PAUSAD|OFF/.test(t)) return false;
  if (/ACTIV|ENTREGANDO|ACTIVE|ON/.test(t)) return true;
  return null;
}
// Acepta el export de Meta Ads Manager o un CSV propio con columnas equivalentes.
export function leerMeta(buf, nombreArchivo) {
  const filas = aFilas(buf, nombreArchivo);
  if (!filas.length) throw new Error('El archivo no tiene filas.');
  const mapa = indexar(filas[0]);
  const COLS_GASTO = ['IMPORTE GASTADO (COP)', 'IMPORTE GASTADO', 'MONTO GASTADO (COP)', 'MONTO GASTADO',
    'GASTO', 'AMOUNT SPENT (COP)', 'AMOUNT SPENT', 'SPEND', 'INVERSION', 'INVERSIÓN'];
  const tieneGasto = COLS_GASTO.some(n => mapa[norm(n)] !== undefined);
  if (!tieneGasto) throw new Error('No encontré una columna de gasto (importe gastado / spend / inversión).');

  return filas.map(f => {
    const gasto = numero(col(f, mapa, ...COLS_GASTO));
    const imp = numero(col(f, mapa, 'IMPRESIONES', 'IMPRESSIONS'));
    const clics = numero(col(f, mapa, 'CLICS EN EL ENLACE', 'CLICS', 'LINK CLICKS', 'CLICKS'));
    const msgs = numero(col(f, mapa, 'CONVERSACIONES', 'MENSAJES', '# MENSAJES',
      'MESSAGING CONVERSATIONS STARTED', 'RESULTADOS', 'RESULTS', 'RESULTADOS (INICIALES)'));
    const ventas = numero(col(f, mapa, 'VENTAS', 'COMPRAS', 'PURCHASES', 'PEDIDOS'));
    const ingreso = numero(col(f, mapa, 'VALOR DE CONVERSION', 'VALOR DE CONVERSIÓN', 'TOTAL VENTAS', 'CONVERSION VALUE', 'INGRESO'));
    return {
      fecha: fecha(col(f, mapa, 'DIA', 'DÍA', 'FECHA', 'DATE', 'REPORTING STARTS', 'INICIO DEL INFORME')),
      campana: String(col(f, mapa, 'NOMBRE DE LA CAMPANA', 'NOMBRE DE LA CAMPAÑA', 'CAMPANA', 'CAMPAÑA', 'CAMPAIGN NAME') ?? 'Sin campaña').trim(),
      conjunto: String(col(f, mapa, 'NOMBRE DEL CONJUNTO DE ANUNCIOS', 'CONJUNTO', 'AD SET NAME') ?? '').trim(),
      anuncio: String(col(f, mapa, 'NOMBRE DEL ANUNCIO', 'ANUNCIO', 'AD NAME') ?? '').trim(),
      gasto, impresiones: imp, clics, mensajes: msgs, ventas, ingreso,
      alcance: numero(col(f, mapa, 'ALCANCE', 'REACH')),
      frecuencia: numero(col(f, mapa, 'FRECUENCIA', 'FREQUENCY')),
      // "active" / "inactive" en el export de Meta: ojo que uno contiene al otro
      activa: entrega(col(f, mapa, 'ENTREGA DE LA CAMPANA', 'ENTREGA DE LA CAMPAÑA',
        'ENTREGA DEL CONJUNTO DE ANUNCIOS', 'ENTREGA DEL ANUNCIO',
        'CAMPAIGN DELIVERY', 'AD SET DELIVERY', 'AD DELIVERY', 'ENTREGA'))
    };
  }).filter(r => r.gasto > 0 || r.ventas > 0 || r.mensajes > 0);
}

export function leerArchivo(file) {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(new Uint8Array(r.result));
    r.onerror = () => mal(new Error('No se pudo leer el archivo.'));
    r.readAsArrayBuffer(file);
  });
}
