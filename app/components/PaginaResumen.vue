<script setup lang="ts">
import { PhMapTrifold, PhPhoneCall, PhPrinter } from '@phosphor-icons/vue'
import { horaPy, lineaSemaforo, textoCompartirZona, type ResumenZona } from '#shared/resumen'
import { faltaTexto, haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { EMERGENCIA_NACIONAL, telefonosDe, telHref } from '#shared/telefonos'
import { ICONO_RUTA } from '~/utils/iconos'
import { COLOR_SEMAFORO } from '~/utils/semaforo'

const props = defineProps<{ r: ResumenZona; url: string }>()
const ahora = new Date(props.r.generado)
const distritoId = computed(() => props.r.id.slice(0, 4))
const telefonos = computed(() => telefonosDe(distritoId.value))
const texto = computed(() => textoCompartirZona(props.r, props.url, ahora))
const criticos = computed(() => props.r.barrios.filter((b) => b.color === 'rojo' || b.color === 'amarillo'))
const pct = (v: number) => `${Math.round(v * 100)} %`
const imprimir = () => window.print()
const ESTADO: Record<string, string> = { rojo: 'Mayoría sin servicios', amarillo: 'Complicado', verde: 'Mayoría bien', gris: 'Pocos reportes' }
</script>

<template>
  <PaginaPublica seccion="distritos">
    <div class="res-cabeza">
      <div class="res-titulos">
        <p class="res-migas no-imprimir">
          <NuxtLink v-if="r.tipo === 'barrio'" :to="`/d/${distritoId}`">{{ r.distrito }}</NuxtLink>
          <NuxtLink v-else to="/d">Los 30 distritos</NuxtLink>
        </p>
        <h1 class="res-titulo cartel">{{ r.nombre }}</h1>
        <p class="res-hora">
          Estado al <strong>{{ horaPy(r.generado) }}</strong>. Son avisos de vecinos, sin verificar.
          Ante una emergencia, llamá al 911.
        </p>
      </div>
      <div class="res-acciones no-imprimir">
        <Compartir :texto="texto" :url="url" />
        <div class="res-acciones-fila">
          <NuxtLink :to="`/?d=${distritoId}`" class="btn btn-suave"><PhMapTrifold :size="20" aria-hidden="true" /> Ver en el mapa</NuxtLink>
          <button type="button" class="btn btn-suave" @click="imprimir"><PhPrinter :size="20" aria-hidden="true" /> Imprimir</button>
        </div>
      </div>
    </div>

    <dl class="res-cifras">
      <div class="res-cifra res-cifra-tramos" :class="{ vacia: !r.tramos.length }">
        <dt>{{ r.tramos.length === 1 ? 'tramo con problemas' : 'tramos con problemas' }}</dt>
        <dd class="cartel">{{ r.tramos.length }}</dd>
      </div>
      <div class="res-cifra">
        <dt>{{ r.semaforo.reportes === 1 ? 'hogar reportó en 12 h' : 'hogares reportaron en 12 h' }}</dt>
        <dd>
          <span class="cartel">{{ r.semaforo.reportes }}</span>
          <span class="res-cifra-estado"><span class="zona-punto chico" :style="{ background: COLOR_SEMAFORO[r.semaforo.color] }" aria-hidden="true" />{{ ESTADO[r.semaforo.color] }}</span>
        </dd>
      </div>
      <div class="res-cifra">
        <dt>{{ r.oficiales.length === 1 ? 'aviso oficial' : 'avisos oficiales' }}</dt>
        <dd class="cartel">{{ r.oficiales.length }}</dd>
      </div>
    </dl>

    <div class="res-grilla">
      <div class="res-principal">
        <section class="res-tarjeta">
          <h2>Rutas y caminos</h2>
          <ul v-if="r.tramos.length" class="res-tramos" role="list">
            <li v-for="t in r.tramos" :key="t.id">
              <span class="senal-vial" aria-hidden="true"><component :is="ICONO_RUTA[t.tipo]" :size="18" /></span>
              <div>
                <p><strong>{{ NOMBRE_TIPO_RUTA[t.tipo] }}</strong><template v-if="t.comentario"> · “{{ t.comentario }}”</template></p>
                <p class="secundario">
                  Último aviso {{ haceTexto(t.actualizado, ahora) }} ({{ horaPy(t.actualizado) }}) ·
                  {{ t.confirmaciones + 1 === 1 ? '1 aviso' : `${t.confirmaciones + 1} avisos` }}
                  <template v-if="t.libres"> · {{ t.libres }} dicen que ya está libre</template>
                  · vence {{ faltaTexto(t.vence, ahora) }} si nadie lo confirma
                </p>
              </div>
            </li>
          </ul>
          <p v-else class="sin-reportes">
            Sin reportes recientes de rutas o caminos. <strong>No quiere decir que estén libres:</strong> puede que nadie haya pasado.
          </p>
          <p v-if="r.riesgoSinReportes.length" class="secundario res-nota">
            Puntos donde el agua cortó el paso en temporales anteriores, sin reportes ahora:
            {{ r.riesgoSinReportes.map((p) => p.nombre).join('; ') }}.
          </p>
        </section>

        <section class="res-tarjeta">
          <h2>Hogares</h2>
          <p class="res-semaforo">
            <span class="zona-punto" :style="{ background: COLOR_SEMAFORO[r.semaforo.color] }" aria-hidden="true" />
            {{ lineaSemaforo(r.semaforo) }}
          </p>
          <table v-if="criticos.length" class="res-tabla">
            <caption class="solo-lector">Barrios con más problemas</caption>
            <thead><tr><th scope="col">Barrio</th><th scope="col">Hogares</th><th scope="col">Estado</th></tr></thead>
            <tbody>
              <tr v-for="b in criticos" :key="b.id">
                <td><NuxtLink :to="`/b/${b.id}`">{{ b.nombre }}</NuxtLink></td>
                <td>{{ b.reportes }}</td>
                <td><span class="zona-punto chico" :style="{ background: COLOR_SEMAFORO[b.color] }" aria-hidden="true" /> {{ ESTADO[b.color] }} ({{ pct(b.indice) }})</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section v-if="r.ayuda.length || r.vehiculos" class="res-tarjeta">
          <h2>Ayuda</h2>
          <ul v-if="r.ayuda.length" class="res-lista" role="list">
            <li v-for="a in r.ayuda" :key="a.id">
              <strong>{{ a.nombre }}</strong>
              <span class="secundario">{{ a.tipos.map((x) => NOMBRE_TIPO_AYUDA[x]).join(', ') }}<template v-if="a.horario"> · {{ a.horario }}</template><template v-if="a.oficial"> · fuente: {{ a.fuente }}</template></span>
            </li>
          </ul>
          <p v-if="r.vehiculos" class="res-nota">{{ r.vehiculos === 1 ? 'Hay 1 vehículo voluntario' : `Hay ${r.vehiculos} vehículos voluntarios` }} que {{ r.vehiculos === 1 ? 'va' : 'van' }} a {{ r.distrito }}. El contacto está en el mapa.</p>
        </section>
      </div>

      <aside class="res-lado">
        <section class="res-tarjeta res-telefonos">
          <h2>Teléfonos</h2>
          <a :href="telHref('911')" class="res-911">
            <span class="cartel">911</span>
            <span>{{ EMERGENCIA_NACIONAL[0]!.detalle }}</span>
          </a>
          <ul class="res-tels" role="list">
            <li v-for="t in telefonos" :key="t.nombre + t.numero">
              <a :href="telHref(t.numero)">
                <PhPhoneCall :size="18" aria-hidden="true" />
                <span>{{ t.nombre }}</span>
                <strong>{{ t.numero }}</strong>
              </a>
            </li>
            <li>
              <a href="tel:132">
                <PhPhoneCall :size="18" aria-hidden="true" />
                <span>{{ EMERGENCIA_NACIONAL[1]!.nombre }}</span>
                <strong>132</strong>
              </a>
            </li>
          </ul>
        </section>

        <section v-if="r.oficiales.length" class="res-tarjeta">
          <h2>Avisos oficiales</h2>
          <ul class="res-lista" role="list">
            <li v-for="o in r.oficiales" :key="o.id">
              <strong>{{ o.titulo }}</strong>
              <span class="secundario">{{ NOMBRE_TIPO_OFICIAL[o.tipo] }} · {{ o.fuente }} · {{ horaPy(o.creado) }} · <a :href="o.fuenteUrl" target="_blank" rel="noopener noreferrer">fuente</a></span>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </PaginaPublica>
</template>

<style>
.res-cabeza {
  display: grid;
  gap: 24px;
  align-items: end;
}
.res-titulos {
  display: grid;
  gap: 12px;
}
.res-acciones {
  display: grid;
  gap: 8px;
}
.res-acciones-fila {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.res-acciones-fila .btn {
  min-height: 48px;
  font-size: 15px;
  padding: 0 12px;
}

.res-cifras {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 36px 0 0;
}
.res-cifra {
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-end;
  gap: 6px;
  padding: 18px 20px;
  border-radius: var(--radio);
  background: var(--superficie);
}
.res-cifra dt {
  font-weight: 600;
  color: var(--tinta-suave);
}
.res-cifra dd {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.res-cifra .cartel {
  font-size: 56px;
}
.res-cifra-tramos {
  grid-column: 1 / -1;
  background: var(--vial);
  color: var(--vial-negro);
}
.res-cifra-tramos dt {
  color: var(--vial-negro);
}
.res-cifra-tramos.vacia {
  background: var(--superficie);
}
.res-cifra-tramos.vacia dt {
  color: var(--tinta-suave);
}
.res-cifra-estado {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}

.res-grilla {
  display: grid;
  gap: 16px;
  margin-top: 16px;
}
.res-principal,
.res-lado {
  display: grid;
  gap: 16px;
  align-content: start;
}
.res-tarjeta {
  display: grid;
  gap: 14px;
  padding: clamp(18px, 3vw, 28px);
  border-radius: var(--radio);
  background: var(--superficie);
}
.res-tarjeta h2 {
  margin: 0;
  font-size: 24px;
  line-height: 1.2;
}
.res-tramos,
.res-lista,
.res-tels {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.res-tramos li {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 14px 12px 6px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.res-tramos p {
  margin: 0;
}
.res-lista li {
  display: grid;
  gap: 2px;
  padding: 12px 14px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.res-lista a,
.res-tabla a {
  color: var(--verde);
}
.res-nota {
  margin: 0;
  font-size: 15px;
}
.res-semaforo {
  margin: 0;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 17px;
}
.res-tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 15px;
}
.res-tabla th {
  text-align: left;
  font-weight: 600;
  color: var(--tinta-suave);
  padding: 6px 8px 6px 0;
}
.res-tabla td {
  padding: 10px 8px 10px 0;
  box-shadow: inset 0 1px 0 var(--fondo-2);
}

.res-telefonos {
  background: var(--tinta);
  color: #fff;
}
.res-911 {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--vial);
  color: var(--vial-negro);
  text-decoration: none;
  font-size: 14px;
  line-height: 1.3;
  transition: background-color var(--t-corta) var(--ease);
}
.res-911:hover {
  background: #e3a700;
}
.res-911 .cartel {
  font-size: 40px;
}
.res-tels {
  gap: 2px;
}
.res-tels a {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 8px 10px;
  border-radius: 10px;
  color: #fff;
  text-decoration: none;
  font-size: 15px;
  line-height: 1.3;
  transition: background-color var(--t-corta) var(--ease);
}
.res-tels a:hover {
  background: rgb(255 255 255 / 0.08);
}
.res-tels svg {
  color: rgb(255 255 255 / 0.6);
}
.res-tels strong {
  white-space: nowrap;
}

/* En el celular cada cifra es una fila: el número a la izquierda y qué cuenta a la derecha */
@media (max-width: 559px) {
  .res-cifras {
    grid-template-columns: 1fr;
    gap: 8px;
    margin-top: 28px;
  }
  .res-cifra {
    flex-direction: row-reverse;
    align-items: center;
    gap: 14px;
    padding: 12px 18px;
  }
  .res-cifra .cartel {
    font-size: 44px;
  }
  .res-cifra dd {
    flex-wrap: nowrap;
    flex: none;
  }
  .res-cifra-estado {
    font-size: 14px;
  }
}
@media (min-width: 760px) {
  .res-cifras {
    grid-template-columns: 1.5fr 1fr 1fr;
  }
  .res-cifra-tramos {
    grid-column: auto;
  }
}
@media (min-width: 980px) {
  .res-cabeza {
    grid-template-columns: 1fr 420px;
  }
  .res-grilla {
    grid-template-columns: minmax(0, 1fr) 420px;
    align-items: start;
  }
  .res-lado {
    position: sticky;
    top: 16px;
  }
}

@media print {
  .no-imprimir {
    display: none !important;
  }
  body {
    background: #fff;
    font-size: 12pt;
  }
  .res-tarjeta,
  .res-cifra {
    padding: 8px 0;
    background: #fff;
  }
  .res-telefonos,
  .res-tels a {
    background: #fff;
    color: #111;
  }
  .res-grilla {
    display: block;
  }
  .res-tramos li,
  .res-lista li {
    break-inside: avoid;
  }
}
</style>
