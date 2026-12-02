// Movimientos del wallet de Dropi: de dónde entra y a dónde se va la plata de verdad.
// Acepta el texto copiado de la tabla de Dropi o un CSV/XLSX exportado.
import { suma, agrupar, mesDe } from './util.js?v=202612012002';

// Cada concepto de Dropi, traducido a algo que se entienda.
export const TIPOS = [
  { id: 'ganancia',   nombre: 'Ganancia de pedidos',   signo: 1,  color: 2, re: /GANANCIA EN LA ORDEN|COMO DROPSHIPPER/i },
  { id: 'recarga',    nombre: 'Recarga tuya',          signo: 1,  color: 6, re: /RECARGA DE WALLET|PASARELA DE PAGO/i },
  { id: 'devTarjeta', nombre: 'Vuelto de la tarjeta',  signo: 1,  color: 1, re: /ENTRADA POR RETIRO DE TARJETA/i },
  { id: 'recibido',   nombre: 'Transferencia recibida',signo: 1,  color: 5, re: /TRANSFERENCIA DE WALLET DESDE/i },
  { id: 'tarjeta',    nombre: 'Pasado a la tarjeta',   signo: -1, color: 1, re: /SALIDA POR RECARGA DE TARJETA/i },
  { id: 'retiro',     nombre: 'Retiros y transferencias', signo: -1, color: 3, re: /TRANSFERENCIA DE WALLET AL USUARIO/i },
  { id: 'devolucion', nombre: 'Cobro de devolución',   signo: -1, color: 4, re: /DEVOLUCI[ÓO]N POR ENTREGA NO EFECTIVA/i },
  { id: 'flete',      nombre: 'Cobro de flete',        signo: -1, color: 7, re: /COBRO DE FLETE/i },
  { id: 'orden',      nombre: 'Pago de orden',         signo: -1, color: 8, re: /SALIDA POR NUEVA ORDEN/i },
  { id: 'dispersion', nombre: 'Comisión de dispersión',signo: -1, color: 8, re: /dispersi[óo]n de recursos/i },
  { id: 'mantenim',   nombre: 'Mantenimiento tarjeta', signo: -1, color: 7, re: /MANTENIMIENTO MENSUAL TARJETA/i },
  { id: 'otro',       nombre: 'Otro',                  signo: 0,  color: 8, re: /.^/ }
];
export const tipoDe = concepto => TIPOS.find(t => t.re.test(concepto || '')) || TIPOS[TIPOS.length - 1];

const plata = s => {
  if (s == null) return 0;
  if (typeof s === 'number') return s;
  const neg = /-/.test(String(s));
  const n = parseFloat(String(s).replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) || 0;
  return neg ? -Math.abs(n) : n;
};
const fecha = s => {
  const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
};

// El texto que sale al copiar la tabla de Dropi: id, fecha, hora, ENTRADA/SALIDA, monto, saldo, concepto.
const PATRON = /(\d{6,})\s+(\d{1,2}\/\d{1,2}\/\d{4})\s*([\d:]+\s*[ap]\.?\s*m\.?)?\s*(ENTRADA|SALIDA)\s*(-?\s*\$\s*[\d.,]+)\s+(-?\s*\$\s*[\d.,]+)\s+([\s\S]*?)(?=\n?\s*\d{6,}\s+\d{1,2}\/\d{1,2}\/\d{4}|$)/gi;

export function leerTexto(txt) {
  const limpio = String(txt).replace(/ /g, ' ');
  const out = [];
  let m;
  PATRON.lastIndex = 0;
  while ((m = PATRON.exec(limpio)) !== null) {
    const concepto = m[7].replace(/\s+/g, ' ').replace(/\s*Total\s*\$[\d.,]+\s*$/i, '').trim();
    if (!concepto) continue;
    const bruto = plata(m[5]);
    const entrada = m[4].toUpperCase() === 'ENTRADA';
    out.push({
      id: m[1], fecha: fecha(m[2]), entrada,
      monto: entrada ? Math.abs(bruto) : -Math.abs(bruto),
      saldo: plata(m[6]), concepto, tipo: tipoDe(concepto).id
    });
  }
  return dedup(out);
}

// Un CSV/XLSX con columnas tipo ID, Fecha, Tipo, Monto, Saldo, Concepto.
export function leerFilas(filas) {
  const norm = s => String(s ?? '').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!filas.length) return [];
  const mapa = Object.fromEntries(Object.keys(filas[0]).map(k => [norm(k), k]));
  const col = (f, ...ns) => { for (const n of ns) { const k = mapa[norm(n)]; if (k !== undefined) return f[k]; } return null; };
  return dedup(filas.map(f => {
    const concepto = String(col(f, 'CONCEPTO', 'DESCRIPCION', 'DETALLE', 'OBSERVACION') ?? '').trim();
    const tipoTxt = norm(col(f, 'TIPO', 'MOVIMIENTO'));
    const bruto = plata(col(f, 'MONTO', 'VALOR', 'IMPORTE'));
    const entrada = tipoTxt ? tipoTxt.includes('ENTRADA') : bruto > 0;
    return {
      id: String(col(f, 'ID', 'ID MOVIMIENTO') ?? ''),
      fecha: fecha(col(f, 'FECHA', 'FECHA MOVIMIENTO')),
      entrada, monto: entrada ? Math.abs(bruto) : -Math.abs(bruto),
      saldo: plata(col(f, 'SALDO', 'BALANCE')), concepto, tipo: tipoDe(concepto).id
    };
  }).filter(r => r.concepto && r.fecha));
}

function dedup(lista) {
  const m = new Map();
  for (const r of lista) m.set(r.id || `${r.fecha}|${r.monto}|${r.concepto}`, r);
  return [...m.values()].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || ((+b.id || 0) - (+a.id || 0)));
}
export const fusionar = (viejos, nuevos) => dedup([...viejos, ...nuevos]);

// El saldo es el de la fila más nueva, que Dropi ya trae calculado.
export function saldoActual(wallet) {
  if (!wallet.length) return null;
  const orden = [...wallet].sort((a, b) =>
    String(a.fecha).localeCompare(String(b.fecha)) || ((+a.id || 0) - (+b.id || 0)));
  return orden[orden.length - 1].saldo;
}

// Resumen: cuánto entró y salió por cada concepto dentro del rango.
export function resumen(wallet, rango) {
  const W = rango ? wallet.filter(r => r.fecha >= rango.desde && r.fecha <= rango.hasta) : wallet;
  const porTipo = TIPOS.map(t => {
    const rs = W.filter(r => r.tipo === t.id);
    return { ...t, n: rs.length, total: suma(rs, r => r.monto), abs: Math.abs(suma(rs, r => r.monto)) };
  }).filter(t => t.n > 0);

  const entradas = suma(W.filter(r => r.monto > 0), r => r.monto);
  const salidas = Math.abs(suma(W.filter(r => r.monto < 0), r => r.monto));
  const dev = W.filter(r => r.tipo === 'devolucion');

  return {
    movimientos: W, n: W.length, entradas, salidas, neto: entradas - salidas,
    porTipo: porTipo.sort((a, b) => b.abs - a.abs),
    porDia: [...agrupar(W, r => r.fecha).entries()].map(([f, rs]) => ({
      fecha: f,
      entra: suma(rs.filter(r => r.monto > 0), r => r.monto),
      sale: Math.abs(suma(rs.filter(r => r.monto < 0), r => r.monto)),
      neto: suma(rs, r => r.monto),
      saldo: rs[0].saldo
    })).sort((a, b) => a.fecha.localeCompare(b.fecha)),
    porMes: [...agrupar(W, r => mesDe(r.fecha)).entries()].map(([mes, rs]) => ({
      mes,
      entra: suma(rs.filter(r => r.monto > 0), r => r.monto),
      sale: Math.abs(suma(rs.filter(r => r.monto < 0), r => r.monto)),
      ganancia: suma(rs.filter(r => r.tipo === 'ganancia'), r => r.monto),
      pauta: Math.abs(suma(rs.filter(r => r.tipo === 'tarjeta'), r => r.monto)),
      retiros: Math.abs(suma(rs.filter(r => r.tipo === 'retiro'), r => r.monto)),
      devoluciones: Math.abs(suma(rs.filter(r => r.tipo === 'devolucion'), r => r.monto))
    })).sort((a, b) => b.mes.localeCompare(a.mes)),
    // El costo real de una devolución sale de los cobros que ya te hicieron.
    costoDevolucion: dev.length ? Math.abs(suma(dev, r => r.monto)) / dev.length : null,
    nDevoluciones: dev.length
  };
}
