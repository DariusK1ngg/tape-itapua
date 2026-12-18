<script setup lang="ts">
/// <reference types="leaflet.markercluster" />
import type * as Leaflet from 'leaflet'
import type { AyudaPublica, Capa, Estado, HogarPublico, OficialPublico, RiesgoPublico, RutaPublica, VehiculoPublico } from '#shared/tipos'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA, NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { calcularSemaforo, pesoRuta, SEMAFORO } from '#shared/reglas'
import { LIMITES_ITAPUA } from '#shared/constantes'
import { DISTRITOS, distritoEn, type Distrito } from '~/utils/distritos'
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
  hogar: [id: number]
  zona: [z: { tipo: 'barrio' | 'distrito'; id: string; nombre: string }]
  mueve: [centro: { lat: number; lng: number; zoom: number; distritoId: string | null }]
  listo: []
}>()

const el = ref<HTMLElement>()
let mapa: Leaflet.Map
let L: typeof Leaflet
// La descarga de Leaflet empieza ya, en paralelo con el resto de la página
const cargaLeaflet = import.meta.client ? import('leaflet') : null
let hogares: Leaflet.LayerGroup
let nombres: Leaflet.LayerGroup
let racimo: Leaflet.MarkerClusterGroup
let capaDistritos: Leaflet.GeoJSON | undefined
const capasBarrios = new Map<string, Leaflet.GeoJSON>()
let yo: Leaflet.CircleMarker | undefined
const barriosPedidos = new Set<string>()
let primeraCarga = true
let distritosGeo: { properties: { id: string }; geometry: Geom }[] = []
let zonas: Zonas = { barrios: new Map(), distritos: new Map() }
const reducir = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const timersReintento = new Set<ReturnType<typeof setTimeout>>()
let alVolverOnline: (() => void) | undefined

// Distrito real bajo el centro del mapa (polígono del INE); si los límites no cargaron, por caja
function distritoBajo(lat: number, lng: number): string | null {
  const f = distritosGeo.find((x) => dentro(lng, lat, x.geometry))
  return f?.properties.id ?? distritoEn(lat, lng)?.id ?? null
}

const verSemaforo = () => props.capa === 'todo'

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

// Todos los marcadores van a un solo grupo que los junta cuando se tocan.
// Cada tipo guarda los suyos para poder mostrarlos u ocultarlos según la capa.
type TipoMarca = 'ruta' | 'riesgo' | 'ayuda' | 'vehiculo' | 'oficial'
type Memoria = Map<number, { m: Leaflet.Marker; firma: string }>
const memorias: Record<TipoMarca, Memoria> = { ruta: new Map(), riesgo: new Map(), ayuda: new Map(), vehiculo: new Map(), oficial: new Map() }
const tipoDe = new WeakMap<Leaflet.Marker, TipoMarca>()

function visible(t: TipoMarca) {
  const c = props.capa
  if (t === 'vehiculo') return c === 'ayuda'
  if (t === 'ayuda') return c === 'todo' || c === 'ayuda'
  if (t === 'oficial') return c !== 'ayuda'
  return c === 'todo' || c === 'rutas'
}

// Mantiene los marcadores de un tipo en sincronía con una lista, sin rehacer los que no cambiaron
function sincronizar<T extends { id: number }>(
  t: TipoMarca,
  items: T[],
  firma: (x: T) => string,
  crear: (x: T, nuevo: boolean) => Leaflet.Marker | null,
  icono: (x: T) => Leaflet.DivIcon,
) {
  const memoria = memorias[t]
  const vistos = new Set<number>()
  const nuevos: Leaflet.Marker[] = []
  for (const x of items) {
    vistos.add(x.id)
    const f = firma(x)
    const previo = memoria.get(x.id)
    if (previo) {
      if (previo.firma !== f) {
        previo.m.setIcon(icono(x))
        previo.firma = f
        if (racimo.hasLayer(previo.m)) racimo.refreshClusters(previo.m)
      }
      continue
    }
    const m = crear(x, !primeraCarga)
    if (!m) continue
    tipoDe.set(m, t)
    memoria.set(x.id, { m, firma: f })
    if (visible(t)) nuevos.push(m)
  }
  for (const [id, { m }] of memoria) {
    if (!vistos.has(id)) {
      if (racimo.hasLayer(m)) racimo.removeLayer(m)
      memoria.delete(id)
    }
  }
  if (nuevos.length) racimo.addLayers(nuevos)
}

// El grupo toma la forma del aviso más importante que tiene adentro
const PRIORIDAD: TipoMarca[] = ['ruta', 'oficial', 'riesgo', 'ayuda', 'vehiculo']
const NOMBRE_GRUPO: Record<TipoMarca, string> = {
  ruta: 'con avisos de rutas', oficial: 'con avisos oficiales', riesgo: 'puntos de riesgo', ayuda: 'puntos de ayuda', vehiculo: 'vehículos',
}
function iconoGrupo(c: Leaflet.MarkerCluster) {
  const hijos = c.getAllChildMarkers()
  const tipos = new Set(hijos.map((m) => tipoDe.get(m)))
  const t = PRIORIDAD.find((p) => tipos.has(p)) ?? 'ruta'
  const n = hijos.length
  const tam = n < 10 ? 46 : n < 100 ? 54 : 62
  return L.divIcon({
    className: '',
    html: `<span class="grupo-marca grupo-${t}" role="img" aria-label="${n} marcas juntas, ${NOMBRE_GRUPO[t]}. Tocá para acercar"><span class="cartel">${n}</span></span>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })
}

const iconoRuta = (r: RutaPublica, nuevo = false) =>
  divIcono('senal-vial en-mapa', svgRuta(r.tipo), 46, nuevo, `style="opacity:${Math.max(0.7, pesoRuta(r))}"`)

function pintarRutas(rutas: RutaPublica[]) {
  sincronizar('ruta', rutas, (r) => `${r.tipo}:${r.confirmaciones}:${r.libres}`, (r, nuevo) =>
    L.marker([r.lat, r.lng], { icon: iconoRuta(r, nuevo), title: NOMBRE_TIPO_RUTA[r.tipo], alt: NOMBRE_TIPO_RUTA[r.tipo], keyboard: true, zIndexOffset: 500 })
      .on('click', () => emit('ruta', r.id)), (r) => iconoRuta(r))
}

const iconoAyuda = (a: AyudaPublica, nuevo = false) => divIcono('marca-ayuda', svgAyuda(a.tipos[0] ?? 'agua'), 34, nuevo)

function pintarAyuda(lista: AyudaPublica[]) {
  sincronizar('ayuda', lista, (a) => a.tipos.join(','), (a, nuevo) => {
    const t = `Ayuda: ${a.nombre} (${a.tipos.map((x) => NOMBRE_TIPO_AYUDA[x]).join(', ')})`
    return L.marker([a.lat, a.lng], { icon: iconoAyuda(a, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 300 })
      .on('click', () => emit('ayuda', a.id))
  }, (a) => iconoAyuda(a))
}

const iconoVehiculo = (v: VehiculoPublico, nuevo = false) => divIcono('marca-vehiculo', svgVehiculo(v.tipo), 36, nuevo)

function pintarVehiculos(lista: VehiculoPublico[]) {
  sincronizar('vehiculo', lista, (v) => v.tipo, (v, nuevo) => {
    if (v.lat === null || v.lng === null) return null
    const t = `${NOMBRE_TIPO_VEHICULO[v.tipo]} voluntario`
    return L.marker([v.lat, v.lng], { icon: iconoVehiculo(v, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 200 })
      .on('click', () => emit('vehiculo', v.id))
  }, (v) => iconoVehiculo(v))
}

const iconoOficial = (o: OficialPublico, nuevo = false) => divIcono('marca-oficial', svgOficial(o.tipo), 38, nuevo)

function pintarOficiales(lista: OficialPublico[]) {
  sincronizar('oficial', lista, (o) => o.tipo, (o, nuevo) => {
    if (o.lat === null || o.lng === null) return null
    const t = `Aviso oficial (${o.fuente}): ${NOMBRE_TIPO_OFICIAL[o.tipo]}`
    return L.marker([o.lat, o.lng], { icon: iconoOficial(o, nuevo), title: t, alt: t, keyboard: true, zIndexOffset: 700 })
      .on('click', () => emit('oficial', o.id))
  }, (o) => iconoOficial(o))
}

function pintarRiesgo(puntos: RiesgoPublico[]) {
  sincronizar('riesgo', puntos, () => '', (p) =>
    L.marker([p.lat, p.lng], { icon: divIcono('riesgo-fijo', svgRiesgo(), 42), title: `Punto de riesgo: ${p.nombre}`, alt: p.nombre, keyboard: true, zIndexOffset: 100 })
      .on('click', () => emit('riesgo', p.id)), () => divIcono('riesgo-fijo', svgRiesgo(), 42))
}

const puntosHogar = new Map<number, Leaflet.CircleMarker>()
// Las casas con comentario o número llevan borde oscuro: se ve de lejos dónde alguien contó algo
const estiloHogar = (h: HogarPublico): Leaflet.CircleMarkerOptions => h.comentario || h.contacto
  ? { radius: 7, weight: 2.5, color: '#13241a', fillColor: colorHogar(h), fillOpacity: 0.95 }
  : { radius: 6, weight: 2, color: '#ffffff', fillColor: colorHogar(h), fillOpacity: 0.95 }

function pintarHogares(lista: HogarPublico[]) {
  const vistos = new Set<number>()
  for (const h of lista) {
    vistos.add(h.id)
    const hay = puntosHogar.get(h.id)
    if (hay) {
      hay.setStyle(estiloHogar(h)).setRadius(estiloHogar(h).radius!)
      continue
    }
    const p = L.circleMarker([h.lat, h.lng], estiloHogar(h)).on('click', (e) => {
      L.DomEvent.stopPropagation(e)
      emit('hogar', h.id)
    })
    p.addTo(hogares)
    puntosHogar.set(h.id, p)
  }
  for (const [id, p] of puntosHogar) {
    if (!vistos.has(id)) {
      hogares.removeLayer(p)
      puntosHogar.delete(id)
    }
  }
}

function aplicarCapa() {
  if (!mapa) return
  if (props.capa === 'todo') mapa.addLayer(hogares)
  else mapa.removeLayer(hogares)
  racimo.clearLayers()
  const lista: Leaflet.Marker[] = []
  for (const t of PRIORIDAD) if (visible(t)) for (const { m } of memorias[t].values()) lista.push(m)
  racimo.addLayers(lista)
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
  nombres.clearLayers()
  const z = mapa.getZoom()
  if (z < 9 || z > 12) return
  for (const d of DISTRITOS) {
    L.marker(d.centro, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: '', html: `<span class="nombre-distrito">${d.nombre}</span>`, iconSize: [0, 0] }),
    }).addTo(nombres)
  }
}

function emitirCentro() {
  const c = mapa.getCenter()
  emit('mueve', { lat: c.lat, lng: c.lng, zoom: mapa.getZoom(), distritoId: distritoBajo(c.lat, c.lng) })
}

// Al abrir o recargar se ve todo el departamento; los grupos de marcas muestran dónde hay avisos
const itapua = () => L.latLngBounds([LIMITES_ITAPUA.latMin, LIMITES_ITAPUA.lngMin], [LIMITES_ITAPUA.latMax, LIMITES_ITAPUA.lngMax])

function margen(): Leaflet.FitBoundsOptions {
  // Deja libre lo que tapan la barra de arriba y los botones de abajo
  return innerWidth >= 900
    ? { paddingTopLeft: [460, 40], paddingBottomRight: [40, 40] }
    : { paddingTopLeft: [24, 220], paddingBottomRight: [24, 220] }
}

function verItapua() {
  mapa?.flyToBounds(itapua(), { ...margen(), duration: reducir() ? 0 : 0.6 })
}

function irA(lat: number, lng: number, zoom = 14) {
  mapa?.flyTo([lat, lng], zoom, { duration: reducir() ? 0 : 0.6 })
}

// Vuela a un punto y lo deja en la parte del mapa que no tapa la hoja abierta: a su derecha en pantallas anchas, arriba en el celular
function irAVisible(lat: number, lng: number, zoom = 16, rutaId?: number) {
  if (!mapa) return
  if (rutaId) abrirGrupoAlLlegar(rutaId)
  const W = innerWidth
  const H = innerHeight
  const hoja = document.querySelector<HTMLElement>('.hoja[data-state="open"]')
  const barra = document.querySelector<HTMLElement>('.arriba')
  const techo = barra ? barra.offsetTop + barra.offsetHeight : 0
  let x = W / 2
  let y = H / 2
  // offset* no cambia con la animación de entrada, así se mide dónde va a quedar la hoja
  if (hoja && W >= 900) x = (hoja.offsetLeft + hoja.offsetWidth + W) / 2
  else if (hoja) y = (techo + Math.max(techo + 80, H - hoja.offsetHeight)) / 2
  const c = mapa.project([lat, lng], zoom).subtract([x - W / 2, y - H / 2])
  mapa.flyTo(mapa.unproject(c, zoom), zoom, { duration: reducir() ? 0 : 0.6 })
}

// Si la marca del aviso quedó dentro de un grupo, se abre en abanico como al tocarlo
function abrirGrupoAlLlegar(rutaId: number) {
  const m = memorias.ruta.get(rutaId)?.m
  if (!m) return
  mapa.once('moveend', () => setTimeout(() => {
    const padre = racimo.getVisibleParent(m)
    if (padre && padre !== m && 'spiderfy' in padre) (padre as Leaflet.MarkerCluster).spiderfy()
  }, 350))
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

defineExpose({ irA, irAVisible, irADistrito, verItapua, centro, marcarYo })

onMounted(async () => {
  const mod = await cargaLeaflet!
  L = ((mod as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet
  // El agrupador de marcadores busca a Leaflet en window
  ;(window as unknown as { L: typeof Leaflet }).L = L
  await import('leaflet.markercluster')

  mapa = L.map(el.value!, {
    zoomControl: false,
    // Un solo lienzo para todo: si hay dos, el de arriba se come los toques del de abajo
    preferCanvas: true,
    // Margen extra para acertarle con el dedo a los puntos de las casas
    renderer: L.canvas({ tolerance: L.Browser.touch ? 10 : 3 }),
    minZoom: 7,
    maxZoom: 18,
    maxBounds: L.latLngBounds([-27.9, -57.1], [-25.7, -54.2]),
    maxBoundsViscosity: 0.8,
    zoomSnap: 1,
    wheelDebounceTime: 80,
    wheelPxPerZoomLevel: 90,
    attributionControl: true,
  })
  mapa.fitBounds(itapua(), margen())
  mapa.attributionControl.setPrefix(false)

  if ('caches' in window) caches.delete('teselas').catch(() => {})

  const cfg = useRuntimeConfig().public
  const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
  const HOT = 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png'
  const atribucionBase = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  const fondo = L.tileLayer(cfg.teselasUrl || OSM, {
    subdomains: 'abc',
    maxZoom: 19,
    maxNativeZoom: 19,
    attribution: `${cfg.teselasAtribucion || atribucionBase} · Límites: INE 2022 · <a href="https://github.com/DariusK1ngg/tape-itapua" target="_blank" rel="noopener">Código abierto</a>`,
    updateWhenIdle: false,
    updateWhenZooming: false,
    keepBuffer: 3,
    crossOrigin: cfg.teselasUrl ? false : 'anonymous',
  }).addTo(mapa)

  let fallasSeguidas = 0
  let usandoHot = false
  let ultimoCambio = 0
  const aplicarUrl = (url: string) => {
    if (Math.round(mapa.getZoom()) !== mapa.getZoom()) {
      mapa.once('zoomend', () => fondo.setUrl(url))
    } else {
      fondo.setUrl(url)
    }
  }
  fondo.on('tileload', () => {
    fallasSeguidas = 0
  })
  fondo.on('tileerror', (ev: Leaflet.TileErrorEvent) => {
    const img = ev.tile as HTMLImageElement | undefined
    if (!img?.isConnected || !img.src || img.src.startsWith('data:')) return
    const intentos = Number(img.dataset.intentos || '0')
    if (intentos < 2) {
      img.dataset.intentos = String(intentos + 1)
      const url = img.src
      const espera = intentos === 0 ? 800 : 2000
      const t = setTimeout(() => {
        timersReintento.delete(t)
        if (!img.isConnected || img.classList.contains('leaflet-tile-loaded')) return
        img.removeAttribute('src')
        img.src = url
      }, espera)
      timersReintento.add(t)
      return
    }
    if (!navigator.onLine || cfg.teselasUrl) return
    fallasSeguidas++
    const ahoraMs = Date.now()
    if (fallasSeguidas >= 8 && ahoraMs - ultimoCambio > 15_000) {
      fallasSeguidas = 0
      ultimoCambio = ahoraMs
      usandoHot = !usandoHot
      aplicarUrl(usandoHot ? HOT : OSM)
    }
  })

  alVolverOnline = () => {
    const pendientes = el.value?.querySelectorAll('img.leaflet-tile:not(.leaflet-tile-loaded)')
    if (!pendientes?.length) return
    if (Math.round(mapa.getZoom()) !== mapa.getZoom()) mapa.once('zoomend', () => fondo.redraw())
    else fondo.redraw()
  }
  window.addEventListener('online', alVolverOnline)

  nombres = L.layerGroup().addTo(mapa)
  hogares = L.layerGroup()
  racimo = L.markerClusterGroup({
    maxClusterRadius: (z) => (z >= 15 ? 32 : 52),
    showCoverageOnHover: false,
    // El toque sobre un grupo lo maneja `tocarGrupo`, abajo
    zoomToBoundsOnClick: false,
    spiderfyOnMaxZoom: false,
    spiderfyDistanceMultiplier: 2.6,
    animate: !reducir(),
    iconCreateFunction: iconoGrupo,
    spiderLegPolylineOptions: { weight: 1.5, color: '#13241a', opacity: 0.6 },
    chunkedLoading: true,
  }).addTo(mapa)
  // Tocar un grupo siempre acerca. Si sus marcas están en el mismo lugar exacto, acerca hasta la calle y ahí
  // las abre en abanico. Tocar otra vez el centro de un grupo abierto lo vuelve a juntar.
  let abierto: Leaflet.MarkerCluster | null = null
  racimo.on('spiderfied', (e) => (abierto = (e as unknown as { cluster: Leaflet.MarkerCluster }).cluster))
  racimo.on('unspiderfied', () => (abierto = null))
  function tocarGrupo(e: Leaflet.LeafletEvent) {
    const original = (e as unknown as { originalEvent?: KeyboardEvent }).originalEvent
    if (e.type === 'clusterkeypress' && original?.key !== 'Enter') return
    const grupo = (e as unknown as { layer: Leaflet.MarkerCluster }).layer
    if (abierto && grupo === abierto) return grupo.unspiderfy()
    // Ya a nivel de calle, si siguen juntas es porque están a pocos metros: se abren
    if (mapa.getZoom() >= 16) return grupo.spiderfy()
    const caja = grupo.getBounds()
    const mismoLugar = caja.getNorthEast().distanceTo(caja.getSouthWest()) < 15
    if (!mismoLugar) return grupo.zoomToBounds({ padding: [48, 48] })
    // Al acercar, el grupo se rehace: se busca el nuevo a partir de una de sus marcas
    const una = grupo.getAllChildMarkers()[0]
    mapa.once('moveend', () => setTimeout(() => {
      const nuevo = una ? racimo.getVisibleParent(una) : null
      if (nuevo && nuevo !== una && 'spiderfy' in nuevo) (nuevo as Leaflet.MarkerCluster).spiderfy()
    }, 350))
    mapa.flyTo(grupo.getLatLng(), 16, { duration: reducir() ? 0 : 0.6 })
  }
  racimo.on('clusterclick clusterkeypress', tocarGrupo)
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
  emit('listo')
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

onBeforeUnmount(() => {
  for (const t of timersReintento) clearTimeout(t)
  timersReintento.clear()
  if (alVolverOnline) window.removeEventListener('online', alVolverOnline)
  mapa?.remove()
})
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

/* Señal vial sobre el mapa: más grande que en las listas y con borde blanco para despegarse del fondo */
.senal-vial.en-mapa {
  width: 46px;
  height: 46px;
}
.senal-vial.en-mapa::before {
  inset: 7px;
  border-width: 3px;
  box-shadow: 0 0 0 2.5px #fff, 0 3px 10px rgb(0 0 0 / 0.45);
}
.senal-vial.en-mapa svg {
  width: 20px;
  height: 20px;
}

/* Marcas juntas: la misma forma que el aviso más importante del grupo, con la cantidad adentro */
.grupo-marca {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
.grupo-marca .cartel {
  position: relative;
  font-size: 22px;
  line-height: 1;
}
.grupo-marca::before {
  content: '';
  position: absolute;
  box-shadow: 0 0 0 2.5px #fff, 0 3px 10px rgb(0 0 0 / 0.4);
}
.grupo-ruta::before,
.grupo-riesgo::before {
  inset: 15%;
  border-radius: 5px;
  transform: rotate(45deg);
}
.grupo-ruta::before {
  background: var(--vial);
  border: 3px solid #111;
}
.grupo-ruta {
  color: #111;
}
.grupo-riesgo::before {
  background: #fff;
  border: 3px solid var(--rojo);
}
.grupo-riesgo {
  color: var(--rojo);
}
.grupo-oficial::before {
  inset: 10%;
  border-radius: 6px 6px 18px 18px;
  background: var(--tinta);
}
.grupo-oficial {
  color: #fff;
}
.grupo-ayuda::before,
.grupo-vehiculo::before {
  inset: 10%;
  border-radius: 50%;
  background: var(--verde);
}
.grupo-ayuda,
.grupo-vehiculo {
  color: #fff;
}

/* Animación del agrupador al separar y juntar marcas (solo transform y opacidad) */
.leaflet-cluster-anim .leaflet-marker-icon,
.leaflet-cluster-anim .leaflet-marker-shadow {
  transition: transform 300ms var(--ease), opacity 300ms var(--ease);
}
@media (prefers-reduced-motion: reduce) {
  .leaflet-cluster-anim .leaflet-marker-icon {
    transition: none;
  }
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
