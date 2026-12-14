<script setup lang="ts">
import type * as Leaflet from 'leaflet'
import type { AyudaPublica, Capa, Estado, HogarPublico, OficialPublico, RiesgoPublico, RutaPublica, VehiculoPublico } from '#shared/tipos'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA, NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { calcularSemaforo, pesoRuta, SEMAFORO } from '#shared/reglas'
import { DISTRITOS, ENCARNACION, distritoEn, type Distrito } from '~/utils/distritos'
import { svgAyuda, svgOficial, svgRiesgo, svgRuta, svgVehiculo } from '~/utils/iconos'
import { COLOR_SEMAFORO, semaforoPorZona, type Zonas } from '~/utils/semaforo'
import { dentro, type Geom } from '#shared/geo'


const props = defineProps<{
  estado: Estado | null
  capa: Capa
  ahora: Date
}>()
const emit = defineEmits<{
  ruta: [id: number]
  riesgo: [id: number]
  ayuda: [id: number]
  vehiculo: [id: number]
  oficial: [id: number]
  zona: [z: { tipo: 'barrio' | 'distrito'; id: string; nombre: string }]
  mueve: [centro: { lat: number; lng: number; zoom: number; distritoId: string | null }]
}>()

const el = ref<HTMLElement>()
let mapa: Leaflet.Map
let L: typeof Leaflet
// La descarga de Leaflet empieza ya, en paralelo con el resto de la página
const cargaLeaflet = import.meta.client ? import('leaflet') : null
const capas = {} as Record<'hogares' | 'rutas' | 'riesgo' | 'ayuda' | 'vehiculos' | 'oficiales' | 'nombres', Leaflet.LayerGroup>
let capaDistritos: Leaflet.GeoJSON | undefined
const capasBarrios = new Map<string, Leaflet.GeoJSON>()
let yo: Leaflet.CircleMarker | undefined
const barriosPedidos = new Set<string>()
let primeraCarga = true
let distritosGeo: { properties: { id: string }; geometry: Geom }[] = []
let zonas: Zonas = { barrios: new Map(), distritos: new Map() }

// Distrito real bajo el centro del mapa (polígono del INE); si los límites no cargaron, por caja
function distritoBajo(lat: number, lng: number): string | null {
  const f = distritosGeo.find((x) => dentro(lng, lat, x.geometry))
  return f?.properties.id ?? distritoEn(lat, lng)?.id ?? null
}

const verSemaforo = () => props.capa === 'todo' || props.capa === 'barrios'

function colorHogar(h: HogarPublico) {
  const { indice } = calcularSemaforo([h])
  return indice >= SEMAFORO.rojo ? COLOR_SEMAFORO.rojo : indice >= SEMAFORO.amarillo ? COLOR_SEMAFORO.amarillo : COLOR_SEMAFORO.verde
}

// Relleno del semáforo. Con menos de 3 reportes la zona queda gris y casi transparente.
function estiloZona(color: keyof typeof COLOR_SEMAFORO | undefined, borde: Leaflet.PathOptions): Leaflet.PathOptions {
  if (!verSemaforo() || !color) return { ...borde, fill: true, fillOpacity: 0 }
  return { ...borde, fill: true, fillColor: COLOR_SEMAFORO[color], fillOpacity: color === 'gris' ? 0.1 : 0.32 }
}

const BORDE_DISTRITO: Leaflet.PathOptions = { color: '#13241a', weight: 1.4, opacity: 0.55 }
const BORDE_BARRIO: Leaflet.PathOptions = { color: '#13241a', weight: 0.8, opacity: 0.35, dashArray: '3 4' }

function pintarZonas() {
  const conBarrios = mapa.getZoom() >= 13
  capaDistritos?.setStyle((f) => {
    const z = conBarrios ? undefined : zonas.distritos.get(f?.properties.id)?.color
    return estiloZona(z, BORDE_DISTRITO)
  })
  for (const capa of capasBarrios.values()) {
    capa.setStyle((f) => estiloZona(zonas.barrios.get(f?.properties.id)?.color, BORDE_BARRIO))
  }
}

function divIcono(clase: string, svg: string, tam: number, nuevo = false, extra = '') {
  return L.divIcon({
    className: '',
    html: `<span class="${clase}${nuevo ? ' entra' : ''}" ${extra}>${svg}</span>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })
}

// Mantiene un grupo de marcadores en sincronía con una lista, sin rehacer los que no cambiaron
function sincronizar<T extends { id: number }>(
  capa: Leaflet.LayerGroup,
  memoria: Map<number, { m: Leaflet.Marker; firma: string }>,
  items: T[],
  firma: (x: T) => string,
  crear: (x: T, nuevo: boolean) => Leaflet.Marker | null,
  icono: (x: T) => Leaflet.DivIcon,
) {
  const vistos = new Set<number>()
  for (const x of items) {
    vistos.add(x.id)
    const f = firma(x)
    const previo = memoria.get(x.id)
    if (previo) {
      if (previo.firma !== f) {
        previo.m.setIcon(icono(x))
        previo.firma = f
      }
      continue
    }
    const m = crear(x, !primeraCarga)
    if (!m) continue
    m.addTo(capa)
    memoria.set(x.id, { m, firma: f })
  }
  for (const [id, { m }] of memoria) {
    if (!vistos.has(id)) {
      capa.removeLayer(m)
      memoria.delete(id)
    }
  }
}

const mRutas = new Map<number, { m: Leaflet.Marker; firma: string }>()
const mAyuda = new Map<number, { m: Leaflet.Marker; firma: string }>()
const mVehiculos = new Map<number, { m: Leaflet.Marker; firma: string }>()
const mOficiales = new Map<number, { m: Leaflet.Marker; firma: string }>()
const puntosHogar = new Map<number, Leaflet.CircleMarker>()

const iconoRuta = (r: RutaPublica, nuevo = false) =>
  divIcono('senal-vial', svgRuta(r.tipo), 38, nuevo, `style="opacity:${pesoRuta(r)}"`)

function pintarRutas(rutas: RutaPublica[]) {
  sincronizar(capas.rutas, mRutas, rutas, (r) => `${r.tipo}:${r.confirmaciones}:${r.libres}`, (r, nuevo) =>
    L.marker([r.lat, r.lng], { icon: iconoRuta(r, nuevo), title: NOMBRE_TIPO_RUTA[r.tipo], alt: NOMBRE_TIPO_RUTA[r.tipo], keyboard: true, zIndexOffset: 500 })
      .on('click', () => emit('ruta', r.id)), (r) => iconoRuta(r))
}

const iconoAyuda = (a: AyudaPublica, nuevo = false) => divIcono('marca-ayuda', svgAyuda(a.tipos[0] ?? 'agua'), 32, nuevo)

function pintarAyuda(lista: AyudaPublica[]) {
  sincronizar(capas.ayuda, mAyuda, lista, (a) => a.tipos.join(','), (a, nuevo) => {
    const t = `Ayuda: ${a.nombre} (${a.tipos.map((x) => NOMBRE_TIPO_AYUDA[x]).join(', ')})`
    return L.marker([a.lat, a.lng], { icon: iconoAyuda(a, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 300 })
      .on('click', () => emit('ayuda', a.id))
  }, (a) => iconoAyuda(a))
}

const iconoVehiculo = (v: VehiculoPublico, nuevo = false) => divIcono('marca-vehiculo', svgVehiculo(v.tipo), 34, nuevo)

function pintarVehiculos(lista: VehiculoPublico[]) {
  sincronizar(capas.vehiculos, mVehiculos, lista, (v) => v.tipo, (v, nuevo) => {
    if (v.lat === null || v.lng === null) return null
    const t = `${NOMBRE_TIPO_VEHICULO[v.tipo]} voluntario`
    return L.marker([v.lat, v.lng], { icon: iconoVehiculo(v, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 200 })
      .on('click', () => emit('vehiculo', v.id))
  }, (v) => iconoVehiculo(v))
}

const iconoOficial = (o: OficialPublico, nuevo = false) => divIcono('marca-oficial', svgOficial(o.tipo), 36, nuevo)

function pintarOficiales(lista: OficialPublico[]) {
  sincronizar(capas.oficiales, mOficiales, lista, (o) => o.tipo, (o, nuevo) => {
    if (o.lat === null || o.lng === null) return null
    const t = `Aviso oficial (${o.fuente}): ${NOMBRE_TIPO_OFICIAL[o.tipo]}`
    return L.marker([o.lat, o.lng], { icon: iconoOficial(o, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 700 })
      .on('click', () => emit('oficial', o.id))
  }, (o) => iconoOficial(o))
}

function pintarHogares(hogares: HogarPublico[]) {
  const vistos = new Set<number>()
  for (const h of hogares) {
    vistos.add(h.id)
    if (puntosHogar.has(h.id)) continue
    const p = L.circleMarker([h.lat, h.lng], {
      radius: 5, weight: 1.5, color: '#ffffff', fillColor: colorHogar(h), fillOpacity: 0.95, interactive: false,
    })
    p.addTo(capas.hogares)
    puntosHogar.set(h.id, p)
  }
  for (const [id, p] of puntosHogar) {
    if (!vistos.has(id)) {
      capas.hogares.removeLayer(p)
      puntosHogar.delete(id)
    }
  }
}

function pintarRiesgo(puntos: RiesgoPublico[]) {
  capas.riesgo.clearLayers()
  for (const p of puntos) {
    L.marker([p.lat, p.lng], { icon: divIcono('riesgo-fijo', svgRiesgo(), 30), title: `Punto de riesgo: ${p.nombre}`, alt: p.nombre, keyboard: true, zIndexOffset: 100 })
      .on('click', () => emit('riesgo', p.id))
      .addTo(capas.riesgo)
  }
}

function aplicarCapa() {
  if (!mapa) return
  const c = props.capa
  const ver = (capa: Leaflet.LayerGroup, si: boolean) => (si ? mapa.addLayer(capa) : mapa.removeLayer(capa))
  ver(capas.hogares, c === 'todo' || c === 'barrios')
  ver(capas.rutas, c === 'todo' || c === 'rutas')
  ver(capas.riesgo, c === 'todo' || c === 'rutas')
  ver(capas.ayuda, c === 'todo' || c === 'ayuda')
  ver(capas.vehiculos, c === 'ayuda')
  ver(capas.oficiales, c === 'todo' || c === 'oficial' || c === 'rutas')
  pintarZonas()
}

function alTocarZona(tipo: 'barrio' | 'distrito', f: GeoJSON.Feature) {
  if (!verSemaforo()) return
  const p = f.properties as { id: string; n?: string }
  const nombre = tipo === 'barrio' ? (p.n ?? 'Barrio') : (DISTRITOS.find((d) => d.id === p.id)?.nombre ?? 'Distrito')
  emit('zona', { tipo, id: p.id, nombre })
}

function tocarBarrioEn(lat: number, lng: number) {
  for (const capa of capasBarrios.values()) {
    for (const l of capa.getLayers() as (Leaflet.Layer & { feature?: GeoJSON.Feature })[]) {
      const f = l.feature
      if (f && dentro(lng, lat, f.geometry as Geom)) return alTocarZona('barrio', f)
    }
  }
}

async function cargarBarrios() {
  if (mapa.getZoom() < 13) {
    pintarZonas()
    return
  }
  const vista = mapa.getBounds()
  for (const d of DISTRITOS) {
    if (barriosPedidos.has(d.id)) continue
    const caja = L.latLngBounds([d.bbox[1], d.bbox[0]], [d.bbox[3], d.bbox[2]])
    if (!vista.intersects(caja)) continue
    barriosPedidos.add(d.id)
    try {
      const fc = await $fetch<GeoJSON.FeatureCollection>(`/geo/b/${d.id}.json`)
      const capa = L.geoJSON(fc, {
        style: (f) => estiloZona(zonas.barrios.get(f?.properties.id)?.color, BORDE_BARRIO),
        onEachFeature: (f, l) => l.on('click', () => alTocarZona('barrio', f)),
      })
      capasBarrios.set(d.id, capa)
      if (mapa.getZoom() >= 13) capa.addTo(mapa).bringToBack()
    } catch {
      barriosPedidos.delete(d.id)
    }
  }
  pintarZonas()
}

function mostrarBarrios() {
  const si = mapa.getZoom() >= 13
  for (const capa of capasBarrios.values()) {
    if (si && !mapa.hasLayer(capa)) capa.addTo(mapa).bringToBack()
    if (!si && mapa.hasLayer(capa)) mapa.removeLayer(capa)
  }
}

function nombresDistrito() {
  capas.nombres.clearLayers()
  const z = mapa.getZoom()
  if (z < 9 || z > 12) return
  for (const d of DISTRITOS) {
    L.marker(d.centro, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: '', html: `<span class="nombre-distrito">${d.nombre}</span>`, iconSize: [0, 0] }),
    }).addTo(capas.nombres)
  }
}

function emitirCentro() {
  const c = mapa.getCenter()
  emit('mueve', { lat: c.lat, lng: c.lng, zoom: mapa.getZoom(), distritoId: distritoBajo(c.lat, c.lng) })
}

function irA(lat: number, lng: number, zoom = 14) {
  mapa?.flyTo([lat, lng], zoom, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.6 })
}

// Vuela a la ciudad cabecera, que siempre está dentro del distrito
function irADistrito(d: Distrito) {
  irA(d.centro[0], d.centro[1], 13)
}

function centro() {
  const c = mapa.getCenter()
  return { lat: c.lat, lng: c.lng }
}

function marcarYo(lat: number, lng: number, precision: number) {
  if (!yo) {
    yo = L.circleMarker([lat, lng], { radius: 8, weight: 3, color: '#ffffff', fillColor: '#13241a', fillOpacity: 1, interactive: false })
    yo.addTo(mapa)
  } else yo.setLatLng([lat, lng])
  if (precision > 0) irA(lat, lng, precision < 200 ? 16 : 14)
}

defineExpose({ irA, irADistrito, centro, marcarYo })

onMounted(async () => {
  const mod = await cargaLeaflet!
  L = ((mod as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet
  mapa = L.map(el.value!, {
    zoomControl: false,
    // Un solo lienzo para todo: si hay dos, el de arriba se come los toques del de abajo
    preferCanvas: true,
    minZoom: 7,
    maxZoom: 18,
    maxBounds: L.latLngBounds([-27.9, -57.1], [-25.7, -54.2]),
    maxBoundsViscosity: 0.8,
    zoomSnap: 0.5,
    attributionControl: true,
  }).setView(ENCARNACION.centro, 13)
  mapa.attributionControl.setPrefix(false)

  const cfg = useRuntimeConfig().public
  const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
  const HOT = 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png'
  const atribucionBase = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  const fondo = L.tileLayer(cfg.teselasUrl || OSM, {
    subdomains: 'abc',
    maxZoom: 19,
    attribution: `${cfg.teselasAtribucion || atribucionBase} · Límites: INE 2022 · <a href="https://github.com/guidoboselli/mapaemergencia">Basado en Mapa de emergencia</a>`,
    updateWhenIdle: true,
    keepBuffer: 1,
  }).addTo(mapa)
  // Si el servidor de teselas falla seguido, se pasa al de OSM Humanitario
  let fallas = 0
  fondo.on('tileerror', () => {
    if (++fallas === 6) fondo.setUrl(HOT)
  })

  capas.nombres = L.layerGroup().addTo(mapa)
  for (const k of ['hogares', 'rutas', 'riesgo', 'ayuda', 'vehiculos', 'oficiales'] as const) capas[k] = L.layerGroup()
  aplicarCapa()

  // Los límites se piden cuando el mapa base ya cargó, para no competir con las teselas
  let limitesPedidos = false
  const pedirLimites = () => {
    if (limitesPedidos) return
    limitesPedidos = true
    $fetch<GeoJSON.FeatureCollection>('/geo/distritos.json')
      .then((fc) => {
        distritosGeo = fc.features as unknown as typeof distritosGeo
        emitirCentro()
        capaDistritos = L.geoJSON(fc, {
          style: () => estiloZona(undefined, BORDE_DISTRITO),
          // Con zoom 13 o más el distrito queda encima de sus barrios: el toque se pasa al barrio de abajo
          onEachFeature: (f, l) => l.on('click', (e: Leaflet.LeafletMouseEvent) => {
            if (mapa.getZoom() < 13) alTocarZona('distrito', f)
            else tocarBarrioEn(e.latlng.lat, e.latlng.lng)
          }),
        }).addTo(mapa).bringToBack()
        pintarZonas()
      })
      .catch(() => {})
  }
  fondo.once('load', pedirLimites)
  setTimeout(pedirLimites, 4000)

  mapa.on('moveend', () => {
    emitirCentro()
    cargarBarrios()
  })
  mapa.on('zoomend', () => {
    nombresDistrito()
    mostrarBarrios()
  })
  nombresDistrito()
  emitirCentro()
  cargarBarrios()

  if (props.estado) pintarTodo(props.estado)
})

function pintarTodo(e: Estado) {
  zonas = semaforoPorZona(e.hogares, props.ahora)
  pintarRiesgo(e.riesgo ?? [])
  pintarRutas(e.rutas ?? [])
  pintarHogares(e.hogares ?? [])
  pintarAyuda(e.ayuda ?? [])
  pintarVehiculos(e.vehiculos ?? [])
  pintarOficiales(e.oficiales ?? [])
  pintarZonas()
  primeraCarga = false
}

watch(() => props.estado, (e) => e && mapa && pintarTodo(e))
watch(() => props.capa, aplicarCapa)

onBeforeUnmount(() => mapa?.remove())
</script>

<template>
  <div ref="el" class="mapa" role="application" aria-label="Mapa de Itapúa con rutas, barrios, puntos de ayuda y avisos oficiales" />
</template>

<style>
.mapa {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.entra {
  animation: entra-marca 320ms var(--ease) both;
}
@keyframes entra-marca {
  from { transform: scale(0.6); opacity: 0; }
}

/* Aviso de vecino en ruta: rombo de señal vial */
.senal-vial {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  color: #111;
  position: relative;
  transition: opacity 260ms var(--ease);
}
.senal-vial::before {
  content: '';
  position: absolute;
  inset: 6px;
  background: var(--vial);
  border: 2.5px solid #111;
  border-radius: 4px;
  transform: rotate(45deg);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.3);
}
.senal-vial svg {
  position: relative;
}

/* Punto de riesgo conocido: rombo blanco punteado */
.riesgo-fijo {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #111;
  position: relative;
}
.riesgo-fijo::before {
  content: '';
  position: absolute;
  inset: 6px;
  background: rgb(255 255 255 / 0.85);
  border: 2px dashed #111;
  border-radius: 3px;
  transform: rotate(45deg);
}
.riesgo-fijo svg {
  position: relative;
}

/* Punto de ayuda: círculo verde */
.marca-ayuda {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--verde);
  color: #fff;
  box-shadow: 0 0 0 2.5px #fff, 0 2px 6px rgb(0 0 0 / 0.3);
}

/* Vehículo voluntario: cuadrado blanco con el vehículo en tinta */
.marca-vehiculo {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #fff;
  color: var(--tinta);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.3);
}

/* Aviso oficial: escudo cuadrado oscuro, como el cartel de número de ruta */
.marca-oficial {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 4px 4px 14px 14px;
  background: var(--tinta);
  color: #fff;
  box-shadow: 0 0 0 2.5px #fff, 0 2px 6px rgb(0 0 0 / 0.35);
}

.nombre-distrito {
  display: block;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  font-weight: 600;
  font-size: 12px;
  letter-spacing: 0.02em;
  color: var(--tinta);
  text-shadow: 0 0 3px #fff, 0 0 3px #fff, 0 0 6px #fff;
  pointer-events: none;
}
</style>
