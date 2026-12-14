<script setup lang="ts">
import type * as Leaflet from 'leaflet'
import type { Estado, HogarPublico, RiesgoPublico, RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { calcularSemaforo, pesoRuta, SEMAFORO } from '#shared/reglas'
import { DISTRITOS, ENCARNACION, distritoEn, type Distrito } from '~/utils/distritos'
import { svgRiesgo, svgRuta } from '~/utils/iconos'
import { dentro, type Geom } from '#shared/geo'

const props = defineProps<{
  estado: Estado | null
  capa: 'todo' | 'rutas' | 'hogares'
}>()
const emit = defineEmits<{
  ruta: [id: number]
  riesgo: [id: number]
  mueve: [centro: { lat: number; lng: number; zoom: number; distritoId: string | null }]
}>()

const el = ref<HTMLElement>()
let mapa: Leaflet.Map
let capaHogares: Leaflet.LayerGroup
let capaRutas: Leaflet.LayerGroup
let capaRiesgo: Leaflet.LayerGroup
let capaBarrios: Leaflet.LayerGroup
let capaNombres: Leaflet.LayerGroup
let yo: Leaflet.CircleMarker | undefined
let L: typeof Leaflet
// La descarga de Leaflet empieza ya, en paralelo con el resto de la página
const cargaLeaflet = import.meta.client ? import('leaflet') : null
let renderer: Leaflet.Canvas
const marcadoresRuta = new Map<number, { m: Leaflet.Marker; firma: string }>()
const puntosHogar = new Map<number, Leaflet.CircleMarker>()
const barriosCargados = new Set<string>()
let primeraCarga = true
let distritosGeo: { properties: { id: string }; geometry: Geom }[] = []

// Distrito real bajo el centro del mapa (polígono del INE); si los límites no cargaron, por caja
function distritoBajo(lat: number, lng: number): string | null {
  const f = distritosGeo.find((x) => dentro(lng, lat, x.geometry))
  return f?.properties.id ?? distritoEn(lat, lng)?.id ?? null
}


const COLOR = { rojo: '#c62d2d', amarillo: '#d99a00', verde: '#3f8a3a', gris: '#8c918f' }

function colorHogar(h: HogarPublico) {
  const { indice } = calcularSemaforo([h])
  return indice >= SEMAFORO.rojo ? COLOR.rojo : indice >= SEMAFORO.amarillo ? COLOR.amarillo : COLOR.verde
}

function iconoRuta(r: RutaPublica, nuevo: boolean) {
  const peso = pesoRuta(r)
  return L.divIcon({
    className: '',
    html: `<span class="senal-vial${nuevo ? ' entra' : ''}" style="opacity:${peso}">${svgRuta(r.tipo)}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  })
}

function iconoRiesgo() {
  return L.divIcon({
    className: '',
    html: `<span class="riesgo-fijo">${svgRiesgo()}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  })
}

function pintarRutas(rutas: RutaPublica[]) {
  const vistos = new Set<number>()
  for (const r of rutas) {
    vistos.add(r.id)
    const firma = `${r.tipo}:${r.confirmaciones}:${r.libres}`
    const previo = marcadoresRuta.get(r.id)
    if (previo) {
      if (previo.firma !== firma) {
        previo.m.setIcon(iconoRuta(r, false))
        previo.firma = firma
      }
      continue
    }
    const m = L.marker([r.lat, r.lng], {
      icon: iconoRuta(r, !primeraCarga),
      title: NOMBRE_TIPO_RUTA[r.tipo],
      alt: NOMBRE_TIPO_RUTA[r.tipo],
      keyboard: true,
      riseOnHover: true,
      zIndexOffset: 500,
    }).on('click', () => emit('ruta', r.id))
    m.addTo(capaRutas)
    marcadoresRuta.set(r.id, { m, firma })
  }
  for (const [id, { m }] of marcadoresRuta) {
    if (!vistos.has(id)) {
      capaRutas.removeLayer(m)
      marcadoresRuta.delete(id)
    }
  }
}

function pintarHogares(hogares: HogarPublico[]) {
  const vistos = new Set<number>()
  for (const h of hogares) {
    vistos.add(h.id)
    if (puntosHogar.has(h.id)) continue
    const c = colorHogar(h)
    const p = L.circleMarker([h.lat, h.lng], {
      renderer,
      radius: 5,
      weight: 1.5,
      color: '#ffffff',
      fillColor: c,
      fillOpacity: 0.95,
      interactive: false,
    })
    p.addTo(capaHogares)
    puntosHogar.set(h.id, p)
  }
  for (const [id, p] of puntosHogar) {
    if (!vistos.has(id)) {
      capaHogares.removeLayer(p)
      puntosHogar.delete(id)
    }
  }
}

function pintarRiesgo(puntos: RiesgoPublico[]) {
  capaRiesgo.clearLayers()
  for (const p of puntos) {
    L.marker([p.lat, p.lng], { icon: iconoRiesgo(), title: `Punto de riesgo: ${p.nombre}`, alt: p.nombre, keyboard: true, zIndexOffset: 100 })
      .on('click', () => emit('riesgo', p.id))
      .addTo(capaRiesgo)
  }
}

function aplicarCapa() {
  if (!mapa) return
  const ver = (capa: Leaflet.LayerGroup, si: boolean) => (si ? mapa.addLayer(capa) : mapa.removeLayer(capa))
  ver(capaHogares, props.capa !== 'rutas')
  ver(capaRutas, props.capa !== 'hogares')
  ver(capaRiesgo, props.capa !== 'hogares')
}

async function cargarBarrios() {
  if (mapa.getZoom() < 13) {
    mapa.removeLayer(capaBarrios)
    return
  }
  mapa.addLayer(capaBarrios)
  const vista = mapa.getBounds()
  for (const d of DISTRITOS) {
    if (barriosCargados.has(d.id)) continue
    const caja = L.latLngBounds([d.bbox[1], d.bbox[0]], [d.bbox[3], d.bbox[2]])
    if (!vista.intersects(caja)) continue
    barriosCargados.add(d.id)
    try {
      const fc = await $fetch<GeoJSON.FeatureCollection>(`/geo/b/${d.id}.json`)
      L.geoJSON(fc, {
        interactive: false,
        style: { color: '#13241a', weight: 0.8, opacity: 0.35, dashArray: '3 4', fill: false },
      }).addTo(capaBarrios)
    } catch {
      barriosCargados.delete(d.id)
    }
  }
}

function nombresDistrito() {
  capaNombres.clearLayers()
  const z = mapa.getZoom()
  if (z < 9 || z > 12) return
  for (const d of DISTRITOS) {
    L.marker(d.centro, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: '', html: `<span class="nombre-distrito">${d.nombre}</span>`, iconSize: [0, 0] }),
    }).addTo(capaNombres)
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
    yo = L.circleMarker([lat, lng], { renderer, radius: 8, weight: 3, color: '#ffffff', fillColor: '#13241a', fillOpacity: 1, interactive: false })
    yo.addTo(mapa)
  } else yo.setLatLng([lat, lng])
  if (precision > 0) irA(lat, lng, precision < 200 ? 16 : 14)
}

defineExpose({ irA, irADistrito, centro, marcarYo })

onMounted(async () => {
  const mod = await cargaLeaflet!
  L = ((mod as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet
  renderer = L.canvas({ padding: 0.3 })
  mapa = L.map(el.value!, {
    zoomControl: false,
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

  capaBarrios = L.layerGroup()
  capaNombres = L.layerGroup().addTo(mapa)
  capaHogares = L.layerGroup()
  capaRiesgo = L.layerGroup()
  capaRutas = L.layerGroup()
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
        return L.geoJSON(fc, {
          interactive: false,
          style: { color: '#13241a', weight: 1.4, opacity: 0.55, fill: false },
        }).addTo(mapa).bringToBack()
      })
      .catch(() => {})
  }
  fondo.once('load', pedirLimites)
  setTimeout(pedirLimites, 4000)

  const alMover = () => {
    emitirCentro()
    cargarBarrios()
  }
  mapa.on('moveend', alMover)
  mapa.on('zoomend', nombresDistrito)
  nombresDistrito()
  alMover()

  if (props.estado) pintarTodo(props.estado)
})

function pintarTodo(e: Estado) {
  pintarRiesgo(e.riesgo)
  pintarRutas(e.rutas)
  pintarHogares(e.hogares)
  primeraCarga = false
}

watch(() => props.estado, (e) => e && mapa && pintarTodo(e))
watch(() => props.capa, aplicarCapa)

onBeforeUnmount(() => mapa?.remove())
</script>

<template>
  <div ref="el" class="mapa" role="application" aria-label="Mapa de Itapúa con reportes de rutas y hogares" />
</template>

<style>
.mapa {
  position: absolute;
  inset: 0;
  z-index: 0;
}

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
.senal-vial.entra {
  animation: entra-senal 320ms var(--ease) both;
}
@keyframes entra-senal {
  from { transform: scale(0.6); opacity: 0; }
}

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
