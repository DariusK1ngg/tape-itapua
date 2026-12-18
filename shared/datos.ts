// Formatos de datos abiertos (CC BY 4.0). Solo se exportan las columnas de cada lista: nunca teléfonos,
// identificadores de celular, IP ni comentarios de hogares, y los hogares van redondeados a ~100 m.

export type Fila = Record<string, string | number | boolean | null | string[]>

export const COLUMNAS = {
  rutas: ['id', 'tipo', 'lat', 'lng', 'distrito', 'comentario', 'creado', 'actualizado', 'vence', 'confirmaciones', 'libres', 'cerrado'],
  hogares: ['id', 'creado', 'lat', 'lng', 'distrito', 'barrio', 'luz', 'luz_desde', 'agua', 'agua_casa', 'senal', 'operadora'],
  ayuda: ['id', 'nombre', 'tipos', 'detalle', 'horario', 'lat', 'lng', 'distrito', 'oficial', 'fuente', 'fuente_url', 'creado', 'vence'],
  vehiculos: ['id', 'tipo', 'capacidad', 'zona', 'distritos', 'horario', 'contacto', 'lat', 'lng', 'verificado', 'creado', 'vence'],
  oficiales: ['id', 'tipo', 'titulo', 'detalle', 'fuente', 'fuente_url', 'lat', 'lng', 'distrito', 'creado', 'vigente_hasta'],
  riesgo: ['id', 'nombre', 'detalle', 'lat', 'lng', 'distrito', 'ruta', 'fuente', 'a_verificar'],
  barrios: ['id', 'nombre', 'distrito', 'color', 'reportes', 'sin_luz', 'sin_agua', 'agua_casa', 'senal_mala', 'indice'],
} as const

export type Conjunto = keyof typeof COLUMNAS
export const CONJUNTOS = Object.keys(COLUMNAS) as Conjunto[]

const PROHIBIDAS = ['telefono', 'dispositivo', 'ip_hash', 'ipHash']

export function soloColumnas(conjunto: Conjunto, filas: Fila[]): Fila[] {
  const cols = COLUMNAS[conjunto] as readonly string[]
  return filas.map((f) => Object.fromEntries(cols.filter((c) => !PROHIBIDAS.includes(c)).map((c) => [c, f[c] ?? null])))
}

function celda(v: Fila[string]): string {
  if (v === null || v === undefined) return ''
  let s = Array.isArray(v) ? v.join(',') : String(v)
  // Neutraliza inyección de fórmulas en Excel/Calc sin tocar números negativos (lat/lng)
  if ((typeof v === 'string' || Array.isArray(v)) && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Separador ";" y BOM UTF-8: así se abre bien en Excel en español
export function aCsv(conjunto: Conjunto, filas: Fila[]): string {
  const cols = COLUMNAS[conjunto] as readonly string[]
  const lineas = [cols.join(';'), ...soloColumnas(conjunto, filas).map((f) => cols.map((c) => celda(f[c] ?? null)).join(';'))]
  return `\uFEFF${lineas.join('\r\n')}\r\n`
}

export function aGeoJson(conjunto: Conjunto, filas: Fila[], geometria?: (f: Fila) => unknown) {
  return {
    type: 'FeatureCollection',
    licencia: 'CC BY 4.0 · Tape Itapúa (avisos de vecinos, sin verificar)',
    features: soloColumnas(conjunto, filas)
      .map((f, i) => {
        const g = geometria ? geometria(filas[i]!) : f.lat !== null && f.lng !== null ? { type: 'Point', coordinates: [f.lng, f.lat] } : null
        return g ? { type: 'Feature', geometry: g, properties: f } : null
      })
      .filter(Boolean),
  }
}
