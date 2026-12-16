import { sql } from 'drizzle-orm'
import {
  bigint, boolean, doublePrecision, index, integer, pgEnum, pgTable, text, timestamp, uuid, varchar,
} from 'drizzle-orm/pg-core'

export const aguaEnum = pgEnum('agua', ['si', 'poca', 'no'])
export const aguaCasaEnum = pgEnum('agua_casa', ['no', 'calle', 'adentro'])
export const senalEnum = pgEnum('senal', ['buena', 'intermitente', 'sin'])
export const operadoraEnum = pgEnum('operadora', ['Tigo', 'Personal', 'Claro'])
export const tipoRutaEnum = pgEnum('tipo_ruta', ['agua', 'cortado', 'puente', 'arbol', 'tierra', 'choque'])
export const votoEnum = pgEnum('voto_ruta', ['sigue', 'libre'])
export const rolEnum = pgEnum('rol', ['moderador', 'admin'])
export const contactoEnum = pgEnum('contacto', ['whatsapp', 'llamada'])
// Revisión de fotos y de comentarios de hogares
export const estadoFotoEnum = pgEnum('estado_foto', ['pendiente', 'aprobada', 'rechazada'])

const ahora = () => timestamp({ withTimezone: true }).notNull().defaultNow()

export const reportesHogar = pgTable('reportes_hogar', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  // ~11 m en la base; en público se muestra a ~100 m
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  distritoId: varchar({ length: 4 }),
  barrioId: varchar({ length: 8 }),
  luz: boolean().notNull(),
  luzDesde: varchar({ length: 8 }),
  agua: aguaEnum().notNull(),
  aguaCasa: aguaCasaEnum().notNull(),
  senal: senalEnum().notNull(),
  operadora: operadoraEnum().notNull(),
  comentario: varchar({ length: 140 }),
  // Revisión del comentario y del teléfono; null si no dejó ninguno de los dos. Sale en el mapa solo después de que la moderación lo aprueba.
  comentarioEstado: estadoFotoEnum(),
  // Nunca sale en el estado público ni en los datos abiertos: solo por /contacto
  telefono: varchar({ length: 12 }),
  contacto: contactoEnum(),
  // Null: dura 24 h desde creado. Con fecha: la puso la moderación.
  vence: timestamp({ withTimezone: true }),
  origen: varchar({ length: 16 }).notNull().default('formulario'),
  oculto: boolean().notNull().default(false),
}, (t) => [
  index('hogar_creado_idx').on(t.creado.desc()),
  index('hogar_dispositivo_idx').on(t.dispositivo, t.creado.desc()),
])

export const reportesRuta = pgTable('reportes_ruta', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  actualizado: ahora(),
  vence: timestamp({ withTimezone: true }).notNull(),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  tipo: tipoRutaEnum().notNull(),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  distritoId: varchar({ length: 4 }),
  comentario: varchar({ length: 140 }),
  confirmaciones: integer().notNull().default(0),
  libres: integer().notNull().default(0),
  cerrado: boolean().notNull().default(false),
  oculto: boolean().notNull().default(false),
  riesgoId: integer(),
}, (t) => [
  index('ruta_vence_idx').on(t.vence),
])

export const votosRuta = pgTable('votos_ruta', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  rutaId: bigint({ mode: 'number' }).notNull().references(() => reportesRuta.id, { onDelete: 'cascade' }),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  voto: votoEnum().notNull(),
}, (t) => [
  index('votos_ruta_idx').on(t.rutaId, t.dispositivo),
])

export const puntosRiesgo = pgTable('puntos_riesgo', {
  id: integer().primaryKey(),
  nombre: text().notNull(),
  detalle: text().notNull(),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  distritoId: varchar({ length: 4 }).notNull(),
  ruta: varchar({ length: 16 }),
  fuente: text().notNull(),
  aVerificar: boolean().notNull().default(true),
  activo: boolean().notNull().default(true),
})

// Límite de envíos: la ventana empieza con el primer envío de cada clave (dispositivo, IP) y dura `segundos`
export const limites = pgTable('limites', {
  clave: varchar({ length: 80 }).primaryKey(),
  ventana: timestamp({ withTimezone: true }).notNull(),
  cuenta: integer().notNull().default(1),
  segundos: integer().notNull().default(60),
})

// Roles de Supabase Auth. Sumar un moderador = insertar una fila, sin tocar código.
export const roles = pgTable('roles', {
  usuarioId: uuid().primaryKey(),
  rol: rolEnum().notNull().default('moderador'),
  creado: ahora(),
})

export const registroModeracion = pgTable('registro_moderacion', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  usuarioId: uuid().notNull(),
  accion: varchar({ length: 40 }).notNull(),
  objeto: varchar({ length: 40 }).notNull(),
  objetoId: varchar({ length: 40 }).notNull(),
  detalle: text().default(sql`null`),
})

export const tipoAyudaEnum = pgEnum('tipo_ayuda', ['albergue', 'agua', 'carga', 'internet', 'comida', 'bano', 'donaciones'])
export const votoAyudaEnum = pgEnum('voto_ayuda', ['sigue', 'no_esta'])
export const tipoVehiculoEnum = pgEnum('tipo_vehiculo', ['camion', 'camioneta', 'tractor', 'lancha', 'bote', 'moto_agua'])
export const motivoDenunciaEnum = pgEnum('motivo_denuncia', ['cobra', 'no_responde', 'otro'])
export const tipoOficialEnum = pgEnum('tipo_oficial', ['corte', 'ruta_cerrada', 'ruta_habilitada', 'albergue', 'alerta'])

export const puntosAyuda = pgTable('puntos_ayuda', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  vence: timestamp({ withTimezone: true }).notNull(),
  dispositivo: varchar({ length: 64 }),
  ipHash: varchar({ length: 64 }),
  nombre: varchar({ length: 80 }).notNull(),
  tipos: tipoAyudaEnum().array().notNull(),
  detalle: varchar({ length: 200 }),
  horario: varchar({ length: 80 }),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  distritoId: varchar({ length: 4 }),
  oficial: boolean().notNull().default(false),
  fuente: text(),
  fuenteUrl: text(),
  confirmaciones: integer().notNull().default(0),
  noEsta: integer().notNull().default(0),
  // Null hasta que un vecino lo confirma o la moderación le cambia la duración; antes se deduce de vence
  confirmado: timestamp({ withTimezone: true }),
  cerrado: boolean().notNull().default(false),
  oculto: boolean().notNull().default(false),
}, (t) => [index('ayuda_vence_idx').on(t.vence)])

export const votosAyuda = pgTable('votos_ayuda', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  puntoId: bigint({ mode: 'number' }).notNull().references(() => puntosAyuda.id, { onDelete: 'cascade' }),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  voto: votoAyudaEnum().notNull(),
}, (t) => [index('votos_ayuda_idx').on(t.puntoId, t.dispositivo)])

// El teléfono nunca sale en el estado público ni en los datos abiertos: solo por /contacto
export const vehiculos = pgTable('vehiculos', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  renovado: ahora(),
  vence: timestamp({ withTimezone: true }).notNull(),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  tipo: tipoVehiculoEnum().notNull(),
  capacidad: varchar({ length: 60 }).notNull(),
  zona: varchar({ length: 120 }).notNull(),
  distritos: varchar({ length: 4 }).array().notNull(),
  horario: varchar({ length: 80 }).notNull(),
  contacto: contactoEnum().notNull(),
  telefono: varchar({ length: 12 }).notNull(),
  lat: doublePrecision(),
  lng: doublePrecision(),
  verificado: boolean().notNull().default(false),
  denuncias: integer().notNull().default(0),
  enRevision: boolean().notNull().default(false),
  oculto: boolean().notNull().default(false),
}, (t) => [index('vehiculos_vence_idx').on(t.vence)])

export const denunciasVehiculo = pgTable('denuncias_vehiculo', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  vehiculoId: bigint({ mode: 'number' }).notNull().references(() => vehiculos.id, { onDelete: 'cascade' }),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  motivo: motivoDenunciaEnum().notNull(),
  detalle: varchar({ length: 140 }),
}, (t) => [index('denuncias_vehiculo_idx').on(t.vehiculoId, t.dispositivo)])

export const avisosOficiales = pgTable('avisos_oficiales', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  usuarioId: uuid().notNull(),
  tipo: tipoOficialEnum().notNull(),
  titulo: varchar({ length: 120 }).notNull(),
  detalle: varchar({ length: 400 }),
  fuente: varchar({ length: 40 }).notNull(),
  fuenteUrl: text().notNull(),
  lat: doublePrecision(),
  lng: doublePrecision(),
  distritoId: varchar({ length: 4 }),
  vigenteHasta: timestamp({ withTimezone: true }).notNull(),
  activo: boolean().notNull().default(true),
})

export const objetoFotoEnum = pgEnum('objeto_foto', ['ruta', 'hogar', 'ayuda', 'vehiculo'])

// Fotos de los vecinos. El archivo vive en Supabase Storage (bucket privado "fotos") y solo se muestra aprobada.
export const fotos = pgTable('fotos', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  creado: ahora(),
  objeto: objetoFotoEnum().notNull(),
  objetoId: bigint({ mode: 'number' }).notNull(),
  dispositivo: varchar({ length: 64 }).notNull(),
  ipHash: varchar({ length: 64 }).notNull(),
  archivo: varchar({ length: 120 }).notNull(),
  bytes: integer().notNull(),
  estado: estadoFotoEnum().notNull().default('pendiente'),
  revisado: timestamp({ withTimezone: true }),
  revisor: uuid(),
}, (t) => [
  index('fotos_objeto_idx').on(t.objeto, t.objetoId),
  index('fotos_estado_idx').on(t.estado, t.creado),
])
