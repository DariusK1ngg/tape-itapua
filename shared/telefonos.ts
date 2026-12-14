// Teléfonos de emergencia, por distrito (código INE).
// Todo número sale de una fuente pública anotada al lado. Si no hay fuente, queda vacío.
// Ver REPORTE.md → "Teléfonos" antes de cambiar algo.

export interface Telefono {
  nombre: string
  numero: string
  detalle?: string
  fuente: string
}

export const EMERGENCIA_NACIONAL: Telefono[] = [
  { nombre: 'Emergencias', numero: '911', detalle: 'Policía, bomberos y ambulancia. Gratis desde cualquier celular.', fuente: 'Sistema 911 del Paraguay' },
  { nombre: 'Bomberos Voluntarios (CBVP)', numero: '132', detalle: 'Si no atiende, llamá al 911.', fuente: 'bomberoscbvp.org.py' },
]

const CBVP = 'bomberoscbvp.org.py, lista de compañías (2013). A verificar.'

export const TELEFONOS_DISTRITO: Record<string, Telefono[]> = {
  '0701': [
    { nombre: 'Emergencias de la Municipalidad', numero: '0981778187', detalle: 'Atiende las 24 horas', fuente: 'Dato del organizador. A confirmar en encarnacion.gov.py' },
    { nombre: 'Bomberos K102 Encarnación', numero: '071208532', fuente: CBVP },
  ],
  '0702': [],
  '0703': [],
  '0704': [],
  '0705': [],
  '0706': [],
  '0707': [{ nombre: 'Bomberos K101 Carmen del Paraná', numero: '0762260499', fuente: CBVP }],
  '0708': [],
  '0709': [],
  '0710': [],
  '0711': [],
  '0712': [],
  '0713': [{ nombre: 'Bomberos K104 General Delgado', numero: '0985767273', fuente: CBVP }],
  '0714': [{ nombre: 'Bomberos K106 Hohenau', numero: '0985618666', fuente: CBVP }],
  '0715': [],
  '0716': [],
  '0717': [],
  '0718': [],
  '0719': [{ nombre: 'Bomberos K105 San Cosme y Damián', numero: '0983560472', fuente: CBVP }],
  '0720': [],
  '0721': [],
  '0722': [],
  '0723': [],
  '0724': [{ nombre: 'Bomberos K103 María Auxiliadora', numero: '076420590', fuente: CBVP }],
  '0725': [],
  '0726': [],
  '0727': [],
  '0728': [],
  '0729': [],
  '0730': [],
}

// Compañías de bomberos cercanas para distritos sin número propio
export const BOMBEROS_CERCANOS: Record<string, string> = {
  '0702': '0714', '0717': '0714', '0722': '0714', '0715': '0714',
  '0703': '0701', '0705': '0701', '0728': '0701',
  '0708': '0713',
}

export function telefonosDe(distritoId: string | null | undefined): Telefono[] {
  if (!distritoId) return []
  const propios = TELEFONOS_DISTRITO[distritoId] ?? []
  if (propios.some((t) => t.nombre.startsWith('Bomberos'))) return propios
  const cerca = BOMBEROS_CERCANOS[distritoId]
  const bomberos = cerca ? (TELEFONOS_DISTRITO[cerca] ?? []).filter((t) => t.nombre.startsWith('Bomberos')) : []
  return [...propios, ...bomberos]
}

export function formatoTelefono(n: string): string {
  if (n.length <= 3) return n
  if (n.startsWith('09') && n.length === 10) return `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`
  if (n.startsWith('0') && n.length >= 9) return `${n.slice(0, n.length - 6)} ${n.slice(-6, -3)} ${n.slice(-3)}`
  return n
}
