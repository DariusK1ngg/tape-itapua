<script setup lang="ts">
import type * as Leaflet from 'leaflet'
import { LIMITES_ITAPUA } from '#shared/constantes'

// Mapa chico para marcar un lugar con un toque. También acepta coordenadas pegadas.
const punto = defineModel<{ lat: number; lng: number } | null>({ required: true })
defineProps<{ etiqueta: string }>()

const el = ref<HTMLElement>()
const texto = ref('')
let mapa: Leaflet.Map | undefined
let marca: Leaflet.CircleMarker | undefined
let L: typeof Leaflet

const distrito = computed(() => (punto.value ? distritoEn(punto.value.lat, punto.value.lng) : undefined))

function leer(t: string) {
  const m = t.match(/(-?\d+[.,]\d+)\s*[,;\s]\s*(-?\d+[.,]\d+)/)
  if (!m) return null
  return { lat: Number(m[1]!.replace(',', '.')), lng: Number(m[2]!.replace(',', '.')) }
}

function pintar() {
  if (!mapa) return
  const p = punto.value
  if (!p) {
    marca?.remove()
    marca = undefined
    return
  }
  if (!marca) marca = L.circleMarker([p.lat, p.lng], { radius: 9, weight: 3, color: '#fff', fillColor: '#d21034', fillOpacity: 1 }).addTo(mapa)
  else marca.setLatLng([p.lat, p.lng])
}

watch(punto, (p) => {
  pintar()
  if (p) texto.value = `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`
  else texto.value = ''
})

function alPegar() {
  const c = leer(texto.value)
  if (!c) return
  punto.value = c
  mapa?.setView([c.lat, c.lng], Math.max(mapa.getZoom(), 15))
}

onMounted(async () => {
  const mod = await import('leaflet')
  L = ((mod as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet
  mapa = L.map(el.value!, { zoomControl: true, attributionControl: true, minZoom: 7, maxZoom: 18 })
  mapa.attributionControl.setPrefix(false)
  mapa.fitBounds([[LIMITES_ITAPUA.latMin, LIMITES_ITAPUA.lngMin], [LIMITES_ITAPUA.latMax, LIMITES_ITAPUA.lngMax]])
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    maxNativeZoom: 19,
    crossOrigin: 'anonymous',
    updateWhenIdle: false,
    updateWhenZooming: false,
    keepBuffer: 2,
    attribution: '© OpenStreetMap',
  }).addTo(mapa)
  mapa.on('click', (e: Leaflet.LeafletMouseEvent) => (punto.value = { lat: e.latlng.lat, lng: e.latlng.lng }))
  pintar()
})
onBeforeUnmount(() => mapa?.remove())
</script>

<template>
  <div class="punto">
    <div class="punto-cabeza">
      <span class="etiqueta">{{ etiqueta }}</span>
      <button v-if="punto" type="button" class="punto-quitar" @click="punto = null">Quitar</button>
    </div>
    <div ref="el" class="punto-mapa" role="application" :aria-label="`${etiqueta}: tocá el mapa para marcar el lugar`" />
    <label class="punto-texto">
      <span class="solo-lector">Coordenadas</span>
      <input v-model="texto" class="campo" inputmode="decimal" placeholder="Tocá el mapa o pegá: -27.2894, -55.8232" @change="alPegar" @paste="nextTick(alPegar)">
    </label>
    <p class="secundario punto-nota">{{ punto ? (distrito ? `Queda en ${distrito.nombre}.` : 'Queda fuera de Itapúa.') : 'Sin lugar marcado.' }}</p>
  </div>
</template>

<style>
.punto {
  display: grid;
  gap: 8px;
}
.punto-cabeza {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.punto-quitar {
  font-weight: 600;
  color: var(--rojo);
  min-height: 32px;
}
.punto-mapa {
  height: 300px;
  border-radius: var(--radio);
  overflow: hidden;
  background: var(--fondo-2);
  cursor: crosshair;
}
.punto-nota {
  margin: 0;
  font-size: 14px;
}
</style>
