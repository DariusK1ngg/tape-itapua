<script setup lang="ts">
import { PhDownloadSimple } from '@phosphor-icons/vue'
import { COLUMNAS, type Conjunto } from '#shared/datos'
import { DISTRITOS } from '~/utils/distritos'

useSeoMeta({
  title: 'Datos abiertos · Tape Itapúa',
  description: 'Reportes de rutas, hogares, puntos de ayuda y avisos oficiales de Itapúa en CSV, GeoJSON y API. Licencia CC BY 4.0.',
})

const sitio = useRuntimeConfig().public.siteUrl
const distrito = ref('')
const DESCRIPCION: Record<Conjunto, string> = {
  rutas: 'Avisos de rutas, caminos y puentes, incluidos los vencidos y cerrados.',
  hogares: 'Reportes de hogares: luz, agua, agua de la inundación y señal. Ubicación redondeada a ~100 m.',
  barrios: 'Semáforo actual de cada barrio y localidad (últimas 12 h). El GeoJSON trae los polígonos del INE.',
  ayuda: 'Puntos de ayuda y albergues oficiales.',
  vehiculos: 'Vehículos y embarcaciones voluntarias, sin teléfono. Ubicación a ~1 km.',
  oficiales: 'Avisos oficiales con su fuente.',
  riesgo: 'Puntos donde el agua cortó el paso en temporales anteriores.',
}
const conjuntos = Object.keys(COLUMNAS) as Conjunto[]
const enlace = (c: Conjunto, f: string) => `/api/datos/${c}.${f}${distrito.value ? `?distrito=${distrito.value}` : ''}`
</script>

<template>
  <main class="resumen datos">
    <header class="resumen-cabeza">
      <NuxtLink to="/" class="marca">
        <span class="cartel marca-tape">Tape</span>
        <span class="marca-lugar">Itapúa</span>
      </NuxtLink>
    </header>

    <h1 class="resumen-titulo">Datos abiertos</h1>
    <p class="resumen-hora">
      Todo lo que se reporta en Tape Itapúa se puede descargar y usar, también para fines comerciales, citando la fuente:
      <strong>“Tape Itapúa (tape-itapua.vercel.app), CC BY 4.0”</strong>. Son avisos de vecinos, sin verificar.
    </p>

    <label class="grupo datos-filtro">
      <span class="etiqueta">Distrito</span>
      <select v-model="distrito" class="campo">
        <option value="">Todo Itapúa</option>
        <option v-for="d in DISTRITOS" :key="d.id" :value="d.id">{{ d.nombre }}</option>
      </select>
    </label>

    <ul class="datos-lista" role="list">
      <li v-for="c in conjuntos" :key="c" class="datos-item">
        <p class="datos-nombre"><strong>{{ c }}</strong> · {{ DESCRIPCION[c] }}</p>
        <p class="secundario datos-columnas">{{ COLUMNAS[c].join(', ') }}</p>
        <div class="datos-botones">
          <a :href="enlace(c, 'csv')" class="btn btn-suave"><PhDownloadSimple :size="20" aria-hidden="true" /> CSV</a>
          <a :href="enlace(c, 'geojson')" class="btn btn-suave"><PhDownloadSimple :size="20" aria-hidden="true" /> GeoJSON</a>
          <a :href="enlace(c, 'json')" class="btn btn-suave" target="_blank" rel="noopener">JSON</a>
        </div>
      </li>
    </ul>

    <section class="resumen-seccion">
      <h2>API</h2>
      <p>De solo lectura, sin clave. Las respuestas se guardan 60 segundos y hay un límite de 60 pedidos cada 10 minutos por conexión.</p>
      <pre class="datos-codigo">GET {{ sitio }}/api/datos/rutas.json?desde=2026-12-14&amp;distrito=0701
GET {{ sitio }}/api/datos/barrios.geojson
GET {{ sitio }}/api/estado</pre>
      <p>
        <code>desde</code> acepta una fecha o fecha y hora ISO, hasta 31 días atrás (por defecto, las últimas 48 horas).
        <code>distrito</code> es el código del INE: 0701 Encarnación, 0714 Hohenau, 0717 Obligado… Los CSV usan punto y coma y se abren
        directo en Excel. <code>/api/estado</code> es lo mismo que ve el mapa ahora.
      </p>
    </section>

    <section class="resumen-seccion">
      <h2>Lo que nunca se publica</h2>
      <p>
        Teléfonos de los voluntarios, identificadores de los celulares, direcciones IP, comentarios de los hogares y la ubicación guardada
        de cada casa. Los hogares salen redondeados a unos 100 metros y los vehículos, a 1 kilómetro.
      </p>
    </section>

    <footer class="resumen-pie">
      <p>
        Límites de distritos, barrios y localidades: INE, Censo 2022. Mapa: © colaboradores de OpenStreetMap. Código: MIT, basado en el
        <a href="https://github.com/guidoboselli/mapaemergencia" target="_blank" rel="noopener">Mapa de emergencia de Asunción</a>.
      </p>
    </footer>
  </main>
</template>

<style>
.datos-filtro {
  max-width: 320px;
}
.datos-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.datos-item {
  display: grid;
  gap: 6px;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.datos-nombre,
.datos-columnas {
  margin: 0;
}
.datos-columnas {
  font-size: 13px;
}
.datos-botones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
.datos-botones .btn {
  min-height: 44px;
  font-size: 15px;
  padding: 0 14px;
}
.datos-codigo {
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--tinta);
  color: #fff;
  font-size: 13px;
  overflow-x: auto;
  white-space: pre;
}
.datos code {
  font-size: 0.92em;
  padding: 1px 5px;
  border-radius: 6px;
  background: var(--fondo-2);
}
</style>
