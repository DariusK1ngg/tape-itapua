<script setup lang="ts">
import { PhMagnifyingGlass } from '@phosphor-icons/vue'
import { horaPy, type DistritoResumen } from '#shared/resumen'
import { COLOR_SEMAFORO } from '~/utils/semaforo'

const { data } = await useFetch<{ generado: string; distritos: DistritoResumen[]; oficialesGenerales: number }>('/api/resumen/distritos')
useSeoMeta({
  title: 'Estado por distrito · Tape Itapúa',
  description: 'Tramos con problemas, hogares y avisos oficiales en los 30 distritos de Itapúa, reportados por vecinos.',
})

const filtro = ref('')
const sinTilde = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
// Primero los que tienen tramos con problemas; después, por nombre
const lista = computed(() => {
  const f = sinTilde(filtro.value.trim())
  return [...(data.value?.distritos ?? [])]
    .filter((d) => !f || sinTilde(d.nombre).includes(f))
    .sort((a, b) => b.tramos - a.tramos || a.nombre.localeCompare(b.nombre, 'es'))
})
const totalTramos = computed(() => (data.value?.distritos ?? []).reduce((s, d) => s + d.tramos, 0))
const conProblemas = computed(() => (data.value?.distritos ?? []).filter((d) => d.tramos > 0).length)
const ESTADO: Record<string, string> = { rojo: 'Mayoría sin servicios', amarillo: 'Complicado', verde: 'Mayoría bien', gris: 'Pocos reportes de hogares' }
</script>

<template>
  <PaginaPublica seccion="distritos">
    <div class="dis-cabeza">
      <h1 class="res-titulo cartel">Itapúa, distrito por distrito</h1>
      <p v-if="data" class="res-hora">
        Estado al <strong>{{ horaPy(data.generado) }}</strong>.
        <template v-if="totalTramos">{{ totalTramos === 1 ? 'Hay 1 tramo' : `Hay ${totalTramos} tramos` }} con problemas en {{ conProblemas === 1 ? '1 distrito' : `${conProblemas} distritos` }}.</template>
        <template v-else>Nadie reportó problemas en rutas o caminos en este momento, lo que no quiere decir que estén libres.</template>
        Cada página se puede leer al aire, imprimir o mandar por WhatsApp.
      </p>
    </div>

    <label class="dis-buscar">
      <PhMagnifyingGlass :size="22" aria-hidden="true" />
      <span class="solo-lector">Buscar distrito</span>
      <input v-model="filtro" class="campo" type="search" placeholder="Buscar: Hohenau, Natalio, Fram…" autocomplete="off">
    </label>

    <TransitionGroup tag="ul" name="lista" class="dis-lista" role="list">
      <li v-for="d in lista" :key="d.id">
        <NuxtLink :to="`/d/${d.id}`" class="dis-fila" :class="{ alerta: d.tramos > 0 }">
          <span class="dis-nombre">{{ d.nombre }}</span>
          <span class="dis-datos">
            <span v-if="d.tramos" class="dis-tramos"><span class="cartel">{{ d.tramos }}</span> {{ d.tramos === 1 ? 'tramo' : 'tramos' }}</span>
            <span class="dis-hogares">
              <span class="zona-punto chico" :style="{ background: COLOR_SEMAFORO[d.color] }" aria-hidden="true" />
              {{ d.reportes ? `${d.reportes} ${d.reportes === 1 ? 'hogar' : 'hogares'} · ${ESTADO[d.color]}` : 'Sin reportes de hogares' }}
            </span>
          </span>
        </NuxtLink>
      </li>
    </TransitionGroup>
    <p v-if="!lista.length" class="secundario">No hay un distrito de Itapúa con ese nombre.</p>
  </PaginaPublica>
</template>

<style>
.dis-cabeza {
  display: grid;
  gap: 16px;
  max-width: 900px;
}
.dis-buscar {
  position: relative;
  display: block;
  max-width: 420px;
  margin: 32px 0 16px;
}
.dis-buscar > svg {
  position: absolute;
  left: 14px;
  top: 15px;
  color: var(--tinta-suave);
}
.dis-buscar .campo {
  padding-left: 46px;
  background: var(--superficie);
}
.dis-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
  position: relative;
}
.dis-fila {
  display: grid;
  gap: 6px;
  min-height: 72px;
  padding: 14px 18px;
  border-radius: var(--radio);
  background: var(--superficie);
  color: var(--tinta);
  text-decoration: none;
  transition: background-color var(--t-corta) var(--ease);
}
.dis-fila:hover {
  background: var(--fondo-2);
}
.dis-fila:active {
  background: var(--fondo-3);
}
.dis-nombre {
  font-weight: 600;
  font-size: 18px;
}
.dis-datos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  font-size: 14px;
  color: var(--tinta-suave);
}
.dis-tramos {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px 2px 8px;
  border-radius: 8px;
  background: var(--vial);
  color: var(--vial-negro);
  font-weight: 600;
}
.dis-tramos .cartel {
  font-size: 20px;
}
.dis-hogares {
  display: inline-flex;
  align-items: center;
}

@media (min-width: 640px) {
  .dis-lista {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (min-width: 1000px) {
  .dis-lista {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
