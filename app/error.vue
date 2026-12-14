<script setup lang="ts">
import type { NuxtError } from '#app'
import { PhArrowClockwise, PhMapTrifold, PhRadio, PhTable } from '@phosphor-icons/vue'

const props = defineProps<{ error: NuxtError }>()
const noExiste = computed(() => props.error.statusCode === 404)

useHead({ title: noExiste.value ? 'Página no encontrada · Tape Itapúa' : 'Algo falló · Tape Itapúa', meta: [{ name: 'robots', content: 'noindex' }] })

const irAlMapa = () => clearError({ redirect: '/' })
const reintentar = () => reloadNuxtApp({ force: true })
</script>

<template>
  <PaginaPublica>
    <section class="error">
      <div class="error-cartel" aria-hidden="true">
        <span class="error-ruta">PY</span>
        <span class="cartel error-num">{{ noExiste ? '404' : error.statusCode }}</span>
      </div>
      <div class="error-texto">
        <h1 class="cartel error-titulo">{{ noExiste ? 'Este camino no lleva a ningún lado' : 'Algo falló de nuestro lado' }}</h1>
        <p v-if="noExiste">
          La dirección no existe o el aviso que buscabas ya venció. Los avisos de rutas duran unas horas y después se borran del mapa.
        </p>
        <p v-else>
          No pudimos cargar esta página. Probá de nuevo en un momento. Si hay una emergencia, no esperes: llamá al 911.
        </p>
        <div class="error-acciones">
          <button type="button" class="btn btn-tinta" @click="irAlMapa">
            <PhMapTrifold :size="22" aria-hidden="true" /> Abrir el mapa
          </button>
          <button v-if="!noExiste" type="button" class="btn btn-suave" @click="reintentar">
            <PhArrowClockwise :size="22" aria-hidden="true" /> Probar de nuevo
          </button>
          <NuxtLink v-else to="/d" class="btn btn-suave">
            <PhRadio :size="22" aria-hidden="true" /> Estado por distrito
          </NuxtLink>
        </div>
        <p class="secundario error-mas">
          También podés bajar todos los reportes en <NuxtLink to="/datos"><PhTable :size="16" aria-hidden="true" class="error-ico" /> datos abiertos</NuxtLink>.
        </p>
      </div>
    </section>
  </PaginaPublica>
</template>

<style>
.error {
  display: grid;
  grid-template-columns: auto minmax(0, 560px);
  gap: clamp(24px, 5vw, 64px);
  align-items: center;
  padding: clamp(32px, 8vh, 96px) 0;
}
/* Como el cartel de número de ruta: escudo cuadrado oscuro con borde blanco */
.error-cartel {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 4px;
  width: clamp(150px, 22vw, 220px);
  aspect-ratio: 1;
  border-radius: 18px;
  background: var(--tinta);
  color: var(--superficie);
  box-shadow: inset 0 0 0 6px var(--tinta), inset 0 0 0 10px var(--superficie);
}
.error-ruta {
  font-weight: 600;
  font-size: clamp(16px, 2vw, 20px);
  letter-spacing: 0.12em;
}
.error-num {
  font-size: clamp(56px, 9vw, 92px);
}
.error-titulo {
  margin: 0 0 12px;
  font-size: clamp(34px, 5vw, 52px);
  color: var(--tinta);
}
.error-texto p {
  margin: 0 0 20px;
  font-size: 17px;
  line-height: 1.5;
}
.error-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
.error-mas {
  font-size: 15px;
}
.error-ico {
  vertical-align: -2px;
}
@media (max-width: 640px) {
  .error {
    grid-template-columns: 1fr;
    justify-items: start;
  }
  .error-acciones .btn {
    flex: 1 1 100%;
  }
}
</style>
