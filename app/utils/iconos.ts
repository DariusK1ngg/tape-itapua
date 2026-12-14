import { createApp, h, type Component } from 'vue'
import { PhBarricade, PhBridge, PhPath, PhTree, PhWaves, PhWarning } from '@phosphor-icons/vue'
import type { TipoRuta } from '#shared/constantes'

export const ICONO_RUTA: Record<TipoRuta, Component> = {
  agua: PhWaves,
  cortado: PhBarricade,
  puente: PhBridge,
  arbol: PhTree,
  tierra: PhPath,
}

const cache = new Map<string, string>()

// Convierte un icono de Phosphor en SVG plano, para usarlo dentro de marcadores de Leaflet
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

export function svgRuta(tipo: TipoRuta) {
  return svgDe(tipo, ICONO_RUTA[tipo])
}

export function svgRiesgo() {
  return svgDe('riesgo', PhWarning, 16)
}
