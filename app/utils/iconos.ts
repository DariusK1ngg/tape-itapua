import { createApp, h, type Component } from 'vue'
import {
  PhBarricade, PhBatteryCharging, PhBed, PhBowlFood, PhBridge, PhCarProfile, PhCloudLightning, PhDrop, PhJeep, PhLightningSlash,
  PhPackage, PhPath, PhRoadHorizon, PhToilet, PhTractor, PhTree, PhTruck, PhWarning, PhWaves, PhWifiHigh, PhBoat,
} from '@phosphor-icons/vue'
import type { TipoAyuda, TipoOficial, TipoRuta, TipoVehiculo } from '#shared/constantes'
import IconoBote from '~/components/icono/IconoBote.vue'
import IconoMotoAgua from '~/components/icono/IconoMotoAgua.vue'

export const ICONO_RUTA: Record<TipoRuta, Component> = {
  agua: PhWaves,
  cortado: PhBarricade,
  puente: PhBridge,
  arbol: PhTree,
  tierra: PhPath,
  choque: PhCarProfile,
}

export const ICONO_AYUDA: Record<TipoAyuda, Component> = {
  albergue: PhBed,
  agua: PhDrop,
  carga: PhBatteryCharging,
  internet: PhWifiHigh,
  comida: PhBowlFood,
  bano: PhToilet,
  donaciones: PhPackage,
}

export const ICONO_VEHICULO: Record<TipoVehiculo, Component> = {
  camion: PhTruck,
  camioneta: PhJeep,
  tractor: PhTractor,
  lancha: PhBoat,
  bote: IconoBote,
  moto_agua: IconoMotoAgua,
}

export const ICONO_OFICIAL: Record<TipoOficial, Component> = {
  corte: PhLightningSlash,
  ruta_cerrada: PhBarricade,
  ruta_habilitada: PhRoadHorizon,
  albergue: PhBed,
  alerta: PhCloudLightning,
}

const cache = new Map<string, string>()

// Convierte un icono en SVG plano, para usarlo dentro de marcadores de Leaflet
export function svgDe(clave: string, icono: Component, tam = 18): string {
  const k = `${clave}:${tam}`
  if (cache.has(k)) return cache.get(k)!
  const el = document.createElement('div')
  const app = createApp({ render: () => h(icono, { size: tam, weight: 'regular' }) })
  app.mount(el)
  const svg = el.innerHTML
  app.unmount()
  cache.set(k, svg)
  return svg
}

export const svgRuta = (t: TipoRuta) => svgDe(`r-${t}`, ICONO_RUTA[t])
export const svgAyuda = (t: TipoAyuda) => svgDe(`a-${t}`, ICONO_AYUDA[t], 17)
export const svgVehiculo = (t: TipoVehiculo) => svgDe(`v-${t}`, ICONO_VEHICULO[t], 20)
export const svgOficial = (t: TipoOficial) => svgDe(`o-${t}`, ICONO_OFICIAL[t], 18)
export const svgRiesgo = () => svgDe('riesgo', PhWarning, 16)
