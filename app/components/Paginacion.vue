<script setup lang="ts">
import { PhCaretLeft, PhCaretRight } from '@phosphor-icons/vue'
import { paginasVisibles, totalDePaginas } from '~/utils/paginacion'

const pagina = defineModel<number>({ required: true })
const props = defineProps<{ total: number; porPagina: number; cargando?: boolean }>()

const totalPaginas = computed(() => totalDePaginas(props.total, props.porPagina))
const visibles = computed(() => paginasVisibles(pagina.value, totalPaginas.value))
const desde = computed(() => (props.total ? (pagina.value - 1) * props.porPagina + 1 : 0))
const hasta = computed(() => Math.min(pagina.value * props.porPagina, props.total))

function ir(p: number) {
  if (props.cargando || p === pagina.value || p < 1 || p > totalPaginas.value) return
  pagina.value = p
  if (import.meta.client) {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' })
  }
}
</script>

<template>
  <nav v-if="totalPaginas > 1" class="paginacion" aria-label="Paginación">
    <span class="secundario paginacion-resumen">{{ desde }}–{{ hasta }} de {{ total }}</span>
    <div class="paginacion-botones">
      <button
        type="button"
        class="paginacion-btn"
        aria-label="Página anterior"
        :disabled="cargando || pagina <= 1"
        @click="ir(pagina - 1)"
      >
        <PhCaretLeft :size="18" aria-hidden="true" />
      </button>
      <template v-for="(el, i) in visibles" :key="`${el}-${i}`">
        <span v-if="el === '…'" class="paginacion-puntos" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="paginacion-btn"
          :class="{ activa: el === pagina }"
          :aria-current="el === pagina ? 'page' : undefined"
          :disabled="cargando"
          @click="ir(el)"
        >
          {{ el }}
        </button>
      </template>
      <button
        type="button"
        class="paginacion-btn"
        aria-label="Página siguiente"
        :disabled="cargando || pagina >= totalPaginas"
        @click="ir(pagina + 1)"
      >
        <PhCaretRight :size="18" aria-hidden="true" />
      </button>
    </div>
  </nav>
</template>

<style>
.paginacion {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 6px;
}
.paginacion-resumen {
  font-size: 14px;
}
.paginacion-botones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.paginacion-btn {
  display: inline-grid;
  place-items: center;
  min-width: 44px;
  height: 44px;
  padding: 0 10px;
  border-radius: var(--radio);
  background: var(--superficie);
  color: var(--tinta);
  font-size: 15px;
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease), opacity var(--t-corta) var(--ease);
}
.paginacion-btn:hover:not(:disabled) {
  background: var(--fondo-2);
}
.paginacion-btn.activa {
  background: var(--verde);
  color: var(--superficie);
}
.paginacion-btn.activa:hover:not(:disabled) {
  background: var(--verde-oscuro);
}
.paginacion-btn:disabled {
  opacity: 0.45;
  pointer-events: none;
}
.paginacion-puntos {
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  height: 44px;
  color: var(--tinta-suave);
  font-weight: 600;
}
@media (max-width: 480px) {
  .paginacion-botones {
    gap: 3px;
  }
  .paginacion-btn {
    min-width: 38px;
    height: 42px;
    padding: 0 8px;
    font-size: 14px;
  }
  .paginacion-puntos {
    min-width: 16px;
    height: 42px;
  }
}
</style>
