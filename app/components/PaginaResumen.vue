<script setup lang="ts">
import { PhMapTrifold, PhPrinter } from '@phosphor-icons/vue'
import { horaPy, lineaSemaforo, textoCompartirZona, type ResumenZona } from '#shared/resumen'
import { faltaTexto, haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { telefonosDe } from '#shared/telefonos'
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
</script>

<template>
  <main class="resumen">
    <header class="resumen-cabeza">
      <NuxtLink to="/" class="marca">
        <span class="cartel marca-tape">Tape</span>
        <span class="marca-lugar">Itapúa</span>
      </NuxtLink>
      <div class="resumen-acciones no-imprimir">
        <NuxtLink :to="`/?d=${distritoId}`" class="btn btn-suave"><PhMapTrifold :size="20" aria-hidden="true" /> Ver en el mapa</NuxtLink>
        <button type="button" class="btn btn-suave" @click="imprimir"><PhPrinter :size="20" aria-hidden="true" /> Imprimir</button>
      </div>
    </header>

    <h1 class="resumen-titulo">{{ r.tipo === 'barrio' ? `${r.nombre}, ${r.distrito}` : r.nombre }}</h1>
    <p class="resumen-hora">
      Estado al <strong>{{ horaPy(r.generado) }}</strong>. Son avisos de vecinos, sin verificar. Ante una emergencia, llamá al 911.
    </p>

    <Compartir class="no-imprimir resumen-compartir" :texto="texto" :url="url" />

    <section class="resumen-seccion">
      <h2>Rutas y caminos</h2>
      <ul v-if="r.tramos.length" class="resumen-tramos" role="list">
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
      <p v-if="r.riesgoSinReportes.length" class="secundario resumen-nota">
        Puntos donde el agua cortó el paso en temporales anteriores, sin reportes ahora:
        {{ r.riesgoSinReportes.map((p) => p.nombre).join('; ') }}.
      </p>
    </section>

    <section class="resumen-seccion">
      <h2>Hogares</h2>
      <p class="resumen-semaforo">
        <span class="zona-punto" :style="{ background: COLOR_SEMAFORO[r.semaforo.color] }" aria-hidden="true" />
        {{ lineaSemaforo(r.semaforo) }}
      </p>
      <table v-if="criticos.length" class="resumen-tabla">
        <caption class="solo-lector">Barrios con más problemas</caption>
        <thead><tr><th scope="col">Barrio</th><th scope="col">Hogares</th><th scope="col">Estado</th></tr></thead>
        <tbody>
          <tr v-for="b in criticos" :key="b.id">
            <td>{{ b.nombre }}</td>
            <td>{{ b.reportes }}</td>
            <td><span class="zona-punto chico" :style="{ background: COLOR_SEMAFORO[b.color] }" aria-hidden="true" /> {{ b.color === 'rojo' ? 'Mayoría sin servicios' : 'Complicado' }} ({{ pct(b.indice) }})</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="r.oficiales.length" class="resumen-seccion">
      <h2>Avisos oficiales</h2>
      <ul class="resumen-lista" role="list">
        <li v-for="o in r.oficiales" :key="o.id">
          <strong>{{ o.titulo }}</strong>
          <span class="secundario">{{ NOMBRE_TIPO_OFICIAL[o.tipo] }} · {{ o.fuente }} · {{ horaPy(o.creado) }} · <a :href="o.fuenteUrl" target="_blank" rel="noopener">fuente</a></span>
        </li>
      </ul>
    </section>

    <section v-if="r.ayuda.length || r.vehiculos" class="resumen-seccion">
      <h2>Ayuda</h2>
      <ul v-if="r.ayuda.length" class="resumen-lista" role="list">
        <li v-for="a in r.ayuda" :key="a.id">
          <strong>{{ a.nombre }}</strong>
          <span class="secundario">{{ a.tipos.map((x) => NOMBRE_TIPO_AYUDA[x]).join(', ') }}<template v-if="a.horario"> · {{ a.horario }}</template><template v-if="a.oficial"> · fuente: {{ a.fuente }}</template></span>
        </li>
      </ul>
      <p v-if="r.vehiculos">{{ r.vehiculos === 1 ? 'Hay 1 vehículo voluntario' : `Hay ${r.vehiculos} vehículos voluntarios` }} que van a {{ r.distrito }}. El contacto está en el mapa.</p>
    </section>

    <section class="resumen-seccion">
      <h2>Teléfonos</h2>
      <ul class="resumen-telefonos" role="list">
        <li><strong>911</strong> Emergencias (policía, bomberos, ambulancia)</li>
        <li v-for="t in telefonos" :key="t.nombre + t.numero"><strong>{{ t.numero }}</strong> {{ t.nombre }}</li>
      </ul>
    </section>

    <footer class="resumen-pie">
      <p>
        Tape Itapúa es un mapa ciudadano e independiente, no oficial. Datos abiertos bajo licencia CC BY 4.0:
        <NuxtLink to="/datos">descargas y API</NuxtLink>. Límites: INE, Censo 2022. Basado en el
        <a href="https://github.com/guidoboselli/mapaemergencia" target="_blank" rel="noopener">Mapa de emergencia de Asunción</a>.
      </p>
    </footer>
  </main>
</template>

<style>
.resumen {
  max-width: 760px;
  margin: 0 auto;
  padding: calc(var(--arriba) + 20px) 20px 48px;
  display: grid;
  align-content: start;
  gap: 20px;
  background: var(--superficie);
  min-height: 100%;
}
.resumen .marca {
  text-decoration: none;
  color: var(--tinta);
}
.resumen-cabeza {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.resumen-acciones {
  display: flex;
  gap: 8px;
}
.resumen-acciones .btn {
  min-height: 44px;
  font-size: 15px;
  padding: 0 14px;
}
.resumen-titulo {
  margin: 12px 0 0;
  font-size: clamp(32px, 7vw, 44px);
  line-height: 1.1;
}
.resumen-hora {
  margin: -8px 0 0;
  font-size: 17px;
}
.resumen-seccion {
  display: grid;
  gap: 12px;
  padding-top: 8px;
}
.resumen-seccion h2 {
  margin: 0;
  font-size: 22px;
}
.resumen-tramos,
.resumen-lista,
.resumen-telefonos {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.resumen-tramos li {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 14px 12px 6px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.resumen-tramos p {
  margin: 0;
}
.resumen-lista li {
  display: grid;
  gap: 2px;
  padding: 12px 14px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.resumen-lista a {
  color: var(--verde);
}
.resumen-telefonos li {
  display: grid;
  grid-template-columns: 124px 1fr;
  gap: 12px;
}
.resumen-nota {
  margin: 0;
  font-size: 15px;
}
.resumen-semaforo {
  margin: 0;
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.zona-punto.chico {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin: 0 4px 0 0;
  vertical-align: -1px;
}
.resumen-tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 15px;
}
.resumen-tabla th {
  text-align: left;
  font-weight: 600;
  color: var(--tinta-suave);
  padding: 6px 8px 6px 0;
}
.resumen-tabla td {
  padding: 8px 8px 8px 0;
  box-shadow: inset 0 1px 0 var(--fondo-2);
}
.resumen-pie {
  margin-top: 16px;
  padding-top: 16px;
  box-shadow: inset 0 1px 0 var(--fondo-2);
  font-size: 14px;
  color: var(--tinta-suave);
}
.resumen-pie a {
  color: var(--verde);
}

@media print {
  .no-imprimir {
    display: none !important;
  }
  .resumen {
    padding: 0;
    max-width: none;
  }
  body {
    background: #fff;
    font-size: 12pt;
  }
  .resumen-tramos li,
  .resumen-lista li {
    break-inside: avoid;
  }
}
</style>
