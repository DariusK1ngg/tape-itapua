import { sql } from 'drizzle-orm'
import {
  bigint, boolean, doublePrecision, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uuid, varchar,
} from 'drizzle-orm/pg-core'

export const aguaEnum = pgEnum('agua', ['si', 'poca', 'no'])
export const aguaCasaEnum = pgEnum('agua_casa', ['no', 'calle', 'adentro'])
export const senalEnum = pgEnum('senal', ['buena', 'intermitente', 'sin'])
export const operadoraEnum = pgEnum('operadora', ['Tigo', 'Personal', 'Claro'])
export const tipoRutaEnum = pgEnum('tipo_ruta', ['agua', 'cortado', 'puente', 'arbol', 'tierra'])
export const votoEnum = pgEnum('voto_ruta', ['sigue', 'libre'])
export const rolEnum = pgEnum('rol', ['moderador', 'admin'])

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

// Límite de envíos por ventana de tiempo (dispositivo e IP)
export const limites = pgTable('limites', {
  clave: varchar({ length: 80 }).notNull(),
  ventana: timestamp({ withTimezone: true }).notNull(),
  cuenta: integer().notNull().default(1),
}, (t) => [primaryKey({ columns: [t.clave, t.ventana] })])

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
