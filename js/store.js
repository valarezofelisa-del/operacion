// Estado de la app, guardado en el navegador (localStorage).
import { uid, hoy } from './util.js?v=202612012214';

const CLAVE = 'operacion.v1';

export const DEFECTOS = {
  diasMaduro: 8,            // días desde la guía para contar un pedido en la tasa de entrega
  costoDevolucion: 14610,   // COP por pedido devuelto (Dropi lo cobra como "entrega no efectiva")
  herramientas: [           // gastos fijos mensuales
    { id: 'h1', nombre: 'Luci Bot', valor: 159989 },
    { id: 'h2', nombre: 'Luci Sales', valor: 180000 }
  ],
  cpaObjetivoPct: 55,       // % del margen de plata que estás dispuesto a pagar en pauta
  metaRentabilidad: 25      // % de margen neto al que apuntas
};

const VACIO = {
  pedidos: [],      // del export de Dropi
  campanas: [],     // del export de Meta / Lucid
  wallet: [],       // movimientos del wallet de Dropi
  gastos: [],       // {id, fecha, concepto, categoria, valor}
  saldoManual: null,// saldo que escribiste a mano, si no has pegado el wallet
  otraPlata: [],    // {id, nombre, valor} — efectivo, banco, lo que tengas aparte
  cfg: { ...DEFECTOS },
  ultimaCarga: null,
  ultimaCargaMeta: null,
  ultimaCargaWallet: null
};

let S = cargar();
const oyentes = new Set();

function cargar() {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return structuredClone(VACIO);
    const d = JSON.parse(raw);
    return { ...structuredClone(VACIO), ...d, cfg: { ...DEFECTOS, ...(d.cfg || {}) } };
  } catch { return structuredClone(VACIO); }
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(S)); }
  catch (e) { console.warn('No se pudo guardar', e); }
  oyentes.forEach(f => f(S));
}

export const estado = () => S;
export const alCambiar = f => { oyentes.add(f); return () => oyentes.delete(f); };

export function setPedidos(lista) {
  S.pedidos = lista; S.ultimaCarga = new Date().toISOString(); guardar();
}
export function setCampanas(lista) {
  S.campanas = lista; S.ultimaCargaMeta = new Date().toISOString(); guardar();
}
export function setWallet(lista) {
  S.wallet = lista; S.ultimaCargaWallet = new Date().toISOString(); guardar();
}
export function setSaldo(v) { S.saldoManual = (v === '' || v == null) ? null : +v; guardar(); }
export function setOtraPlata(lista) { S.otraPlata = lista; guardar(); }

export function addGasto(g) {
  S.gastos.push({ id: uid(), fecha: g.fecha || hoy(), ...g }); 
  S.gastos.sort((a, b) => b.fecha.localeCompare(a.fecha)); guardar();
}
export function delGasto(id) { S.gastos = S.gastos.filter(g => g.id !== id); guardar(); }
export function setCfg(parcial) { S.cfg = { ...S.cfg, ...parcial }; guardar(); }

export function exportar() { return JSON.stringify(S, null, 2); }
export function importar(txt) {
  const d = JSON.parse(txt);
  if (!d || typeof d !== 'object') throw new Error('Archivo no válido');
  S = { ...structuredClone(VACIO), ...d, cfg: { ...DEFECTOS, ...(d.cfg || {}) } };
  guardar();
}
export function borrarTodo() { S = structuredClone(VACIO); guardar(); }

export const CATEGORIAS = [
  'Pauta', 'Herramientas', 'Proveedor', 'Devolución',
  'Envío', 'Retiro', 'Impuestos', 'Otro'
];
// Los retiros son plata tuya saliendo, no un costo de operar: no restan de la rentabilidad.
export const ES_RETIRO = c => c === 'Retiro';
