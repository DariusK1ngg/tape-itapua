<script setup lang="ts">
import { PhCopy, PhDownloadSimple } from '@phosphor-icons/vue'
import { COLUMNAS, type Conjunto } from '#shared/datos'
import { DISTRITOS } from '~/utils/distritos'

useSeoMeta({
  title: 'Datos abiertos · Tape Itapúa',
  description: 'Reportes de rutas, hogares, puntos de ayuda y avisos oficiales de Itapúa en CSV, GeoJSON y API. Licencia CC BY 4.0.',
})

const sitio = useRuntimeConfig().public.siteUrl
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'Reportes ciudadanos de rutas, hogares y ayuda en Itapúa',
      description: 'Avisos de rutas, caminos y puentes, reportes de hogares (luz, agua, señal), semáforo por barrio, puntos de ayuda, vehículos voluntarios y avisos oficiales del departamento de Itapúa, Paraguay, reportados por vecinos durante temporales.',
      url: `${sitio}/datos`,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      isAccessibleForFree: true,
      inLanguage: 'es-PY',
      spatialCoverage: { '@type': 'Place', name: 'Departamento de Itapúa, Paraguay' },
      creator: { '@type': 'Organization', name: 'Tape Itapúa', url: `${sitio}/` },
      distribution: [
        { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${sitio}/api/datos/rutas.csv` },
        { '@type': 'DataDownload', encodingFormat: 'application/geo+json', contentUrl: `${sitio}/api/datos/barrios.geojson` },
      ],
    }),
  }],
})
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
const NOMBRE: Record<Conjunto, string> = {
  rutas: 'Rutas y caminos', hogares: 'Hogares', barrios: 'Semáforo por barrio', ayuda: 'Puntos de ayuda',
  vehiculos: 'Vehículos voluntarios', oficiales: 'Avisos oficiales', riesgo: 'Puntos de riesgo',
}
const conjuntos = Object.keys(COLUMNAS) as Conjunto[]
const cita = 'Tape Itapúa (tapeitapua.site), CC BY 4.0'
const copiado = ref(false)
async function copiarCita() {
  try {
    await navigator.clipboard.writeText(cita)
    copiado.value = true
    setTimeout(() => (copiado.value = false), 1800)
  } catch {}
}
const enlace = (c: Conjunto, f: string) => `/api/datos/${c}.${f}${distrito.value ? `?distrito=${distrito.value}` : ''}`
</script>

<template>
  <PaginaPublica seccion="datos">
    <div class="dat">
      <aside class="dat-lado">
        <h1 class="res-titulo cartel">Datos abiertos</h1>
        <p class="res-hora">
          Todo lo que se reporta en Tape Itapúa se puede descargar y usar, también para fines comerciales, citando la fuente.
          Son avisos de vecinos, sin verificar.
        </p>
        <button type="button" class="dat-cita" @click="copiarCita">
          <span>“{{ cita }}”</span>
          <span class="dat-cita-accion"><PhCopy :size="18" aria-hidden="true" /> {{ copiado ? 'Copiado' : 'Copiar' }}</span>
        </button>
        <label class="grupo">
          <span class="etiqueta">Descargar solo un distrito</span>
          <select v-model="distrito" class="campo dat-select">
            <option value="">Todo Itapúa</option>
            <option v-for="d in DISTRITOS" :key="d.id" :value="d.id">{{ d.nombre }}</option>
          </select>
        </label>
        <div class="dat-nunca">
          <h2>Lo que nunca se publica</h2>
          <p>
            Teléfonos de los voluntarios, identificadores de los celulares, direcciones IP, la ubicación guardada de cada casa y las
            fotos de los vecinos. Los hogares salen redondeados a unos 100 metros y los vehículos, a 1 kilómetro. Los comentarios de
            los hogares se leen en el mapa cuando los aprueba la moderación, pero no entran en las descargas.
          </p>
        </div>
      </aside>

      <div class="dat-principal">
        <ul class="dat-lista" role="list">
          <li v-for="c in conjuntos" :key="c" class="dat-item">
            <div class="dat-item-texto">
              <h2>{{ NOMBRE[c] }}</h2>
              <p>{{ DESCRIPCION[c] }}</p>
              <p class="secundario dat-columnas">{{ COLUMNAS[c].join(' · ') }}</p>
            </div>
            <div class="dat-botones">
              <a :href="enlace(c, 'csv')" class="btn btn-suave"><PhDownloadSimple :size="20" aria-hidden="true" /> CSV</a>
              <a :href="enlace(c, 'geojson')" class="btn btn-suave"><PhDownloadSimple :size="20" aria-hidden="true" /> GeoJSON</a>
              <a :href="enlace(c, 'json')" class="btn btn-suave" target="_blank" rel="noopener">JSON</a>
            </div>
          </li>
        </ul>

        <section class="dat-api">
          <h2>API</h2>
          <p>De solo lectura y sin clave. Las respuestas se guardan 60 segundos y hay un límite de 60 pedidos cada 10 minutos por conexión.</p>
          <pre class="dat-codigo">GET {{ sitio }}/api/datos/rutas.json?desde=2026-12-14&amp;distrito=0701
GET {{ sitio }}/api/datos/barrios.geojson
GET {{ sitio }}/api/estado</pre>
          <p>
            <code>desde</code> acepta una fecha o fecha y hora ISO, hasta 31 días atrás (por defecto, las últimas 48 horas).
            <code>distrito</code> es el código del INE: 0701 Encarnación, 0714 Hohenau, 0717 Obligado… Los CSV usan punto y coma y se
            abren directo en Excel. <code>/api/estado</code> es lo mismo que ve el mapa ahora.
          </p>
        </section>
      </div>
    </div>
  </PaginaPublica>
</template>

<style>
.dat {
  display: grid;
  gap: 32px;
}
.dat-lado {
  display: grid;
  gap: 18px;
  align-content: start;
}
.dat-cita {
  display: grid;
  gap: 8px;
  padding: 16px 18px;
  border-radius: var(--radio);
  background: var(--superficie);
  text-align: left;
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease);
}
.dat-cita:hover {
  background: var(--fondo-2);
}
.dat-cita-accion {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--verde);
}
.dat-select {
  background: var(--superficie);
}
.dat-nunca h2,
.dat-item h2,
.dat-api h2 {
  margin: 0 0 6px;
  font-size: 20px;
  line-height: 1.25;
}
.dat-nunca p {
  margin: 0;
  font-size: 15px;
  color: var(--tinta-suave);
}
.dat-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.dat-item {
  display: grid;
  gap: 14px;
  padding: 20px 22px;
  border-radius: var(--radio);
  background: var(--superficie);
}
.dat-item p {
  margin: 0;
}
.dat-columnas {
  margin-top: 6px !important;
  font-size: 13px;
}
.dat-botones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-content: start;
}
.dat-botones .btn {
  min-height: 44px;
  font-size: 15px;
  padding: 0 14px;
}
.dat-api {
  display: grid;
  gap: 12px;
  margin-top: 16px;
  padding: 24px 22px;
  border-radius: var(--radio);
  background: var(--tinta);
  color: rgb(255 255 255 / 0.86);
}
.dat-api h2 {
  color: #fff;
}
.dat-api p {
  margin: 0;
}
.dat-codigo {
  margin: 0;
  padding: 14px 16px;
  border-radius: 10px;
  background: rgb(0 0 0 / 0.3);
  color: #fff;
  font-size: 13px;
  overflow-x: auto;
  white-space: pre;
}
.dat-api code {
  font-size: 0.92em;
  padding: 1px 5px;
  border-radius: 6px;
  background: rgb(255 255 255 / 0.12);
  color: #fff;
}

@media (min-width: 760px) {
  .dat-item {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 24px;
  }
}
@media (min-width: 1000px) {
  .dat {
    grid-template-columns: 360px minmax(0, 1fr);
    gap: 48px;
  }
  .dat-lado {
    position: sticky;
    top: 24px;
  }
}
</style>
