import { z } from 'zod'
import { aCsv, aGeoJson, CONJUNTOS, soloColumnas, type Conjunto, type Fila } from '#shared/datos'
import { calcularSemaforo, HORA } from '#shared/reglas'
import distritosLista from '#shared/datos/distritos.json'

// API pública de solo lectura: /api/datos/rutas.csv, /api/datos/hogares.geojson, /api/datos/barrios.json…
// Parámetros: desde (fecha ISO, hasta 31 días atrás; por defecto 48 h) y distrito (código INE, ej. 0701)
const consulta = z.object({
  desde: z.iso.datetime({ offset: true }).optional().or(z.iso.date().optional()),
  distrito: z.string().regex(/^07\d{2}$/).optional(),
})

const aIso = (v: unknown) => (v instanceof Date ? v.toISOString() : v)
const limpiar = (filas: Record<string, unknown>[]) =>
  filas.map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, aIso(v)]))) as Fila[]

export default defineEventHandler(async (event) => {
  const archivo = getRouterParam(event, 'archivo') ?? ''
  const [nombre, formato] = archivo.split('.') as [string, string | undefined]
  if (!CONJUNTOS.includes(nombre as Conjunto) || !['csv', 'geojson', 'json'].includes(formato ?? '')) {
    throw createError({ statusCode: 404, statusMessage: `Conjuntos: ${CONJUNTOS.join(', ')}. Formatos: csv, geojson, json.` })
  }
  const q = consulta.safeParse(getQuery(event))
  if (!q.success) throw createError({ statusCode: 400, statusMessage: 'desde tiene que ser una fecha ISO (2026-12-14 o 2026-12-14T10:00:00-03:00) y distrito un código como 0701' })

  // Solo cuenta lo que no sale de la caché de la CDN
  if (!(await permitir(`datos:${hashIp(event)}`, 600, 30))) {
    throw createError({ statusCode: 429, statusMessage: 'Límite de 30 pedidos cada 10 minutos. Las respuestas se pueden guardar: cambian cada minuto.' })
  }

  const ahora = Date.now()
  const pedido = q.data.desde ? new Date(q.data.desde).getTime() : ahora - 48 * HORA
  const desde = new Date(Math.max(pedido, ahora - 31 * 24 * HORA))
  const desdeIso = desde.toISOString()
  const distrito = q.data.distrito ?? null
  const conjunto = nombre as Conjunto
  const { sql } = usarDb()
  let filas: Fila[] = []

  if (conjunto === 'rutas') {
    filas = limpiar(await sql`
      select id, tipo, lat, lng, distrito_id as distrito, comentario, creado, actualizado, vence, confirmaciones, libres, cerrado
      from reportes_ruta where not oculto and creado >= ${desdeIso}::timestamptz and (${distrito}::text is null or distrito_id = ${distrito})
      order by creado desc limit 10000`)
  } else if (conjunto === 'hogares') {
    // ~100 m: nunca la ubicación guardada
    filas = limpiar(await sql`
      select id, creado, round(lat::numeric, 3)::float as lat, round(lng::numeric, 3)::float as lng, distrito_id as distrito,
        barrio_id as barrio, luz, luz_desde, agua, agua_casa, senal, operadora
      from reportes_hogar where not oculto and creado >= ${desdeIso}::timestamptz and (${distrito}::text is null or distrito_id = ${distrito})
      order by creado desc limit 10000`)
  } else if (conjunto === 'ayuda') {
    filas = limpiar(await sql`
      select id, nombre, tipos::text[] as tipos, detalle, horario, lat, lng, distrito_id as distrito, oficial, fuente,
        fuente_url, creado, vence
      from puntos_ayuda where not oculto and vence >= ${desdeIso}::timestamptz and (${distrito}::text is null or distrito_id = ${distrito})
      order by creado desc limit 10000`)
  } else if (conjunto === 'vehiculos') {
    filas = limpiar(await sql`
      select id, tipo, capacidad, zona, distritos, horario, contacto, round(lat::numeric, 2)::float as lat,
        round(lng::numeric, 2)::float as lng, verificado, creado, vence
      from vehiculos where not oculto and not en_revision and vence >= ${desdeIso}::timestamptz
        and (${distrito}::text is null or ${distrito} = any(distritos))
      order by creado desc limit 10000`)
  } else if (conjunto === 'oficiales') {
    filas = limpiar(await sql`
      select id, tipo, titulo, detalle, fuente, fuente_url, lat, lng, distrito_id as distrito, creado, vigente_hasta
      from avisos_oficiales where activo and vigente_hasta >= ${desdeIso}::timestamptz and (${distrito}::text is null or distrito_id = ${distrito})
      order by creado desc limit 10000`)
  } else if (conjunto === 'riesgo') {
    filas = limpiar(await sql`
      select id, nombre, detalle, lat, lng, distrito_id as distrito, ruta, fuente, a_verificar
      from puntos_riesgo where activo and (${distrito}::text is null or distrito_id = ${distrito}) order by id`)
  }

  let geometrias: Map<string, unknown> | undefined
  if (conjunto === 'barrios') {
    // Semáforo actual por barrio (últimas 12 h), con el polígono del INE en GeoJSON
    const estado = await leerEstado()
    const desde12 = ahora - 12 * HORA
    const porBarrio = new Map<string, typeof estado.hogares>()
    for (const h of estado.hogares) {
      if (!h.b || new Date(h.t).getTime() < desde12 || (distrito && h.d !== distrito)) continue
      porBarrio.set(h.b, [...(porBarrio.get(h.b) ?? []), h])
    }
    const ids = distrito ? [distrito] : distritosLista.map((d) => d.id)
    geometrias = new Map()
    for (const d of ids) {
      const fc = await useStorage('assets:geo').getItem<{ features: { properties: { id: string; n: string }; geometry: unknown }[] }>(`b:${d}.json`)
      for (const f of fc?.features ?? []) {
        const s = calcularSemaforo(porBarrio.get(f.properties.id) ?? [])
        geometrias.set(f.properties.id, f.geometry)
        filas.push({
          id: f.properties.id, nombre: f.properties.n, distrito: d, color: s.color, reportes: s.reportes,
          sin_luz: +s.sinLuz.toFixed(3), sin_agua: +s.sinAgua.toFixed(3), agua_casa: +s.aguaCasa.toFixed(3),
          senal_mala: +s.senalMala.toFixed(3), indice: +s.indice.toFixed(3),
        })
      }
    }
  }

  setHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120')
  setHeader(event, 'Access-Control-Allow-Origin', '*')
  const sufijo = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  if (formato === 'csv') {
    setHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
    setHeader(event, 'Content-Disposition', `attachment; filename="tape-itapua-${conjunto}-${sufijo}.csv"`)
    return aCsv(conjunto, filas)
  }
  if (formato === 'geojson') {
    setHeader(event, 'Content-Type', 'application/geo+json; charset=utf-8')
    setHeader(event, 'Content-Disposition', `attachment; filename="tape-itapua-${conjunto}-${sufijo}.geojson"`)
    return aGeoJson(conjunto, filas, geometrias ? (f) => geometrias!.get(String(f.id)) : undefined)
  }
  return { licencia: 'CC BY 4.0 · Tape Itapúa', generado: new Date().toISOString(), desde: desde.toISOString(), filas: soloColumnas(conjunto, filas) }
})
