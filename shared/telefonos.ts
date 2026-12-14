// Teléfonos de emergencia, por distrito (código INE).
// Todo número sale de una fuente anotada al lado. Si no hay fuente, queda vacío.
// Ver REPORTE.md → "Teléfonos" antes de cambiar algo.

export type TipoTelefono = 'municipalidad' | 'bomberos' | 'policia' | 'salud'

export interface Telefono {
  tipo: TipoTelefono
  nombre: string
  // Tal como lo publica la fuente, con espacios
  numero: string
  otro?: string
  detalle?: string
  fuente: string
}

export const EMERGENCIA_NACIONAL: Telefono[] = [
  { tipo: 'policia', nombre: 'Emergencias', numero: '911', detalle: 'Policía, bomberos y ambulancia. Gratis desde cualquier celular.', fuente: 'Sistema 911 del Paraguay' },
  { tipo: 'bomberos', nombre: 'Bomberos Voluntarios (CBVP)', numero: '132', detalle: 'Si no atiende, llamá al 911.', fuente: 'bomberoscbvp.org.py' },
]

const CBVP = 'bomberoscbvp.org.py, lista de compañías (2013). A verificar.'
const CU = 'Lista de contactos de Colonias Unidas enviada por el organizador (14/12/2026).'

// Compartidos por Hohenau, Obligado y Bella Vista
const COLONIAS_UNIDAS: Telefono[] = [
  { tipo: 'bomberos', nombre: 'Bomberos Colonias Unidas', numero: '0775 232 505', fuente: CU },
  { tipo: 'policia', nombre: 'Guardia Civil', numero: '0975 194 464', fuente: CU },
  { tipo: 'salud', nombre: 'Materno Infantil', numero: '0994 851 476', fuente: CU },
]

export const TELEFONOS_DISTRITO: Record<string, Telefono[]> = {
  '0701': [
    { tipo: 'municipalidad', nombre: 'Emergencias de la Municipalidad', numero: '0981 778 187', detalle: 'Atiende las 24 horas', fuente: 'Dato del organizador. A confirmar en encarnacion.gov.py' },
    { tipo: 'bomberos', nombre: 'Bomberos K102 Encarnación', numero: '071 208 532', fuente: CBVP },
  ],
  '0702': [
    { tipo: 'bomberos', nombre: 'Bomberos Bella Vista', numero: '0985 191 600', fuente: CU },
    { tipo: 'policia', nombre: 'Comisaría Bella Vista', numero: '0767 240 221', fuente: CU },
    { tipo: 'salud', nombre: 'Centro de Salud Bella Vista', numero: '0767 240 433', fuente: CU },
    ...COLONIAS_UNIDAS,
  ],
  '0703': [],
  '0704': [],
  '0705': [],
  '0706': [],
  '0707': [{ tipo: 'bomberos', nombre: 'Bomberos K101 Carmen del Paraná', numero: '0762 260 499', fuente: CBVP }],
  '0708': [],
  '0709': [],
  '0710': [],
  '0711': [],
  '0712': [],
  '0713': [{ tipo: 'bomberos', nombre: 'Bomberos K104 General Delgado', numero: '0985 767 273', fuente: CBVP }],
  '0714': [
    { tipo: 'bomberos', nombre: 'Bomberos Hohenau', numero: '0775 232 032', otro: '0985 618 666', fuente: `${CU} El 0985 618 666 coincide con la lista del CBVP (K106).` },
    { tipo: 'policia', nombre: 'Comisaría Hohenau', numero: '0775 232 375', fuente: CU },
    { tipo: 'salud', nombre: 'Adventista', numero: '0775 23 2235', fuente: CU },
    ...COLONIAS_UNIDAS,
  ],
  '0715': [],
  '0716': [],
  '0717': [
    { tipo: 'policia', nombre: 'Comisaría Obligado', numero: '0717 20 085', fuente: CU },
    { tipo: 'salud', nombre: 'Alemán', numero: '0717 20 320', fuente: CU },
    { tipo: 'salud', nombre: 'Centro de Salud Obligado', numero: '0717 20 103', fuente: CU },
    ...COLONIAS_UNIDAS,
  ],
  '0718': [],
  '0719': [{ tipo: 'bomberos', nombre: 'Bomberos K105 San Cosme y Damián', numero: '0983 560 472', fuente: CBVP }],
  '0720': [],
  '0721': [],
  '0722': [
    { tipo: 'bomberos', nombre: 'Bomberos Trinidad', numero: '0986 109 375', fuente: CU },
    { tipo: 'policia', nombre: 'Comisaría 30ª Trinidad', numero: '0984 311 001', fuente: CU },
  ],
  '0723': [],
  '0724': [{ tipo: 'bomberos', nombre: 'Bomberos K103 María Auxiliadora', numero: '0764 20 590', fuente: CBVP }],
  '0725': [],
  '0726': [],
  '0727': [],
  '0728': [],
  '0729': [],
  '0730': [],
}

// Compañía de bomberos de un distrito vecino, para los que no tienen número propio
export const BOMBEROS_CERCANOS: Record<string, string> = {
  '0715': '0722',
  '0703': '0701', '0705': '0701', '0728': '0701',
  '0708': '0713',
}

const ORDEN: TipoTelefono[] = ['bomberos', 'policia', 'salud', 'municipalidad']

export function telefonosDe(distritoId: string | null | undefined): Telefono[] {
  if (!distritoId) return []
  const propios = TELEFONOS_DISTRITO[distritoId] ?? []
  let lista = propios
  if (!propios.some((t) => t.tipo === 'bomberos')) {
    const cerca = BOMBEROS_CERCANOS[distritoId]
    lista = [...propios, ...(cerca ? (TELEFONOS_DISTRITO[cerca] ?? []).filter((t) => t.tipo === 'bomberos') : [])]
  }
  // La municipalidad de Encarnación atiende emergencias las 24 h: va primero
  return [...lista].sort((a, b) => {
    const pa = a.detalle?.includes('24 horas') ? -1 : ORDEN.indexOf(a.tipo)
    const pb = b.detalle?.includes('24 horas') ? -1 : ORDEN.indexOf(b.tipo)
    return pa - pb
  })
}

// Los números se guardan como los publica la fuente, con espacios; para llamar se sacan
export function telHref(n: string): string {
  return `tel:${n.replace(/\s/g, '')}`
}
