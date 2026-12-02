// La pinta de la app: fondo, acento, fuente, redondez y densidad.
// Se guarda aparte del tema base para que puedas mezclar lo que quieras.

export const FONDOS = [
  { id: '', nombre: 'Del tema', muestra: 'var(--bg)' },
  { id: 'negro', nombre: 'Negro', muestra: '#000', vars: { '--bg': '#000000', '--bg2': '#0a0a0c', '--panel': '#101013', '--panel-2': '#17171c', '--line': '#26262e', '--fg': '#f2f2f5', '--muted': '#9a9aa6', '--dim': '#6b6b78' } },
  { id: 'carbon', nombre: 'Carbón', muestra: '#15171c', vars: { '--bg': '#121419', '--bg2': '#171a20', '--panel': '#1c1f27', '--panel-2': '#242832', '--line': '#30353f', '--fg': '#eceef3', '--muted': '#9aa2b1', '--dim': '#6d7483' } },
  { id: 'noche', nombre: 'Azul noche', muestra: '#0b0f17', vars: { '--bg': '#0b0f17', '--bg2': '#0f1521', '--panel': '#141b29', '--panel-2': '#1b2435', '--line': '#263147', '--fg': '#eaf1fb', '--muted': '#93a3bd', '--dim': '#64748b' } },
  { id: 'cafe', nombre: 'Café', muestra: '#17120e', vars: { '--bg': '#17120e', '--bg2': '#1d1712', '--panel': '#241c16', '--panel-2': '#2e241c', '--line': '#3d3026', '--fg': '#f5ece3', '--muted': '#b7a493', '--dim': '#8a7868' } },
  { id: 'blanco', nombre: 'Blanco', muestra: '#fff', vars: { '--bg': '#ffffff', '--bg2': '#f5f6f9', '--panel': '#ffffff', '--panel-2': '#f2f4f8', '--line': '#e2e6ee', '--fg': '#0d1117', '--muted': '#596273', '--dim': '#8a93a3' } },
  { id: 'hueso', nombre: 'Hueso', muestra: '#f6f3ed', vars: { '--bg': '#f6f3ed', '--bg2': '#efebe2', '--panel': '#fffdf9', '--panel-2': '#f1ece2', '--line': '#e0d9cc', '--fg': '#1d1813', '--muted': '#6b6153', '--dim': '#978c7c' } },
  { id: 'gris', nombre: 'Gris claro', muestra: '#eef0f4', vars: { '--bg': '#eef0f4', '--bg2': '#e5e8ee', '--panel': '#ffffff', '--panel-2': '#eceff5', '--line': '#dadfe9', '--fg': '#13171f', '--muted': '#575f6e', '--dim': '#878f9e' } }
];

export const ACENTOS = [
  { id: '', nombre: 'Del tema', muestra: 'var(--hero)' },
  { id: 'rojo',     nombre: 'Rojo',     base: '#ef4444', b: '#f97316', c: '#f43f5e' },
  { id: 'azul',     nombre: 'Azul',     base: '#3b82f6', b: '#6366f1', c: '#06b6d4' },
  { id: 'verde',    nombre: 'Verde',    base: '#10b981', b: '#22c55e', c: '#14b8a6' },
  { id: 'morado',   nombre: 'Morado',   base: '#8b5cf6', b: '#a855f7', c: '#d946ef' },
  { id: 'naranja',  nombre: 'Naranja',  base: '#f97316', b: '#fb923c', c: '#f59e0b' },
  { id: 'rosa',     nombre: 'Rosa',     base: '#ec4899', b: '#f472b6', c: '#a855f7' },
  { id: 'turquesa', nombre: 'Turquesa', base: '#06b6d4', b: '#22d3ee', c: '#3b82f6' },
  { id: 'dorado',   nombre: 'Dorado',   base: '#eab308', b: '#f59e0b', c: '#f97316' },
  { id: 'lima',     nombre: 'Lima',     base: '#84cc16', b: '#a3e635', c: '#22c55e' },
  { id: 'gris',     nombre: 'Gris',     base: '#64748b', b: '#94a3b8', c: '#475569' }
];

export const FUENTES = [
  { id: '', nombre: 'Sistema', css: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif' },
  { id: 'humanista', nombre: 'Humanista', css: '"Segoe UI",Roboto,Ubuntu,"Helvetica Neue",Arial,sans-serif' },
  { id: 'redonda', nombre: 'Redondeada', css: '"Trebuchet MS",Verdana,"DejaVu Sans",sans-serif' },
  { id: 'serif', nombre: 'Serif', css: 'Georgia,"Iowan Old Style","Times New Roman",serif' },
  { id: 'tecnica', nombre: 'Técnica', css: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace' }
];

export const TAMANOS = [
  { id: 'xs', nombre: 'Muy pequeña', px: 12.5 },
  { id: 'sm', nombre: 'Pequeña', px: 13.5 },
  { id: '', nombre: 'Normal', px: 14 },
  { id: 'lg', nombre: 'Grande', px: 15.5 },
  { id: 'xl', nombre: 'Muy grande', px: 17 }
];

export const REDONDEZ = [
  { id: 'recto', nombre: 'Recto', r: '3px', rs: '2px', rx: '2px' },
  { id: 'suave', nombre: 'Suave', r: '10px', rs: '7px', rx: '5px' },
  { id: '', nombre: 'Redondo', r: '18px', rs: '12px', rx: '9px' },
  { id: 'muy', nombre: 'Muy redondo', r: '26px', rs: '18px', rx: '14px' }
];

export const DENSIDADES = [
  { id: 'compacta', nombre: 'Compacta', pad: '11px 13px', gap: '9px', fila: '6px 10px' },
  { id: '', nombre: 'Normal', pad: '16px 17px', gap: '13px', fila: '10px 13px' },
  { id: 'amplia', nombre: 'Amplia', pad: '22px 24px', gap: '18px', fila: '14px 16px' }
];

export const DEFECTO = { tema: 'noche', fondo: '', acento: '', fuente: '', tamano: '', redondez: '', densidad: '', banda: true, fondoVivo: true };

const CLAVE = 'operacion.look';
export function leerLook() {
  try { return { ...DEFECTO, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; }
  catch { return { ...DEFECTO }; }
}
export function guardarLook(l) {
  try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch {}
  aplicar(l);
}

const busca = (lista, id) => lista.find(x => x.id === id) || lista.find(x => x.id === '');

export function aplicar(l) {
  const raiz = document.documentElement, e = raiz.style;
  raiz.dataset.theme = l.tema || 'noche';
  // Limpiar lo anterior para que un cambio no deje restos.
  ['--bg','--bg2','--panel','--panel-2','--line','--fg','--muted','--dim',
   '--c1','--c2','--c3','--c4','--c5','--c6','--c7','--c8','--hero','--glow',
   '--sans','--r','--r-sm','--r-xs','--cardpad','--cardgap','--filapad','--basefs'
  ].forEach(v => e.removeProperty(v));

  const f = busca(FONDOS, l.fondo);
  if (f.vars) for (const [k, v] of Object.entries(f.vars)) e.setProperty(k, v);

  const a = ACENTOS.find(x => x.id === l.acento);
  if (a && a.base) {
    e.setProperty('--c1', a.base); e.setProperty('--c2', a.b); e.setProperty('--c5', a.c);
    e.setProperty('--hero', `linear-gradient(118deg,${a.base} 0%,${a.c} 52%,${a.b} 100%)`);
    e.setProperty('--glow', `0 10px 32px -12px ${a.base}70`);
  }
  if (l.banda === false) e.setProperty('--hero', 'linear-gradient(118deg,var(--panel),var(--panel-2))');

  e.setProperty('--sans', busca(FUENTES, l.fuente).css);
  e.setProperty('--basefs', busca(TAMANOS, l.tamano).px + 'px');
  const r = busca(REDONDEZ, l.redondez);
  e.setProperty('--r', r.r); e.setProperty('--r-sm', r.rs); e.setProperty('--r-xs', r.rx);
  const d = busca(DENSIDADES, l.densidad);
  e.setProperty('--cardpad', d.pad); e.setProperty('--cardgap', d.gap); e.setProperty('--filapad', d.fila);
  raiz.dataset.fondovivo = l.fondoVivo === false ? 'no' : 'si';
}
