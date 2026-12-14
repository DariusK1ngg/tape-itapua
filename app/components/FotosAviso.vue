<script setup lang="ts">
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { PhCaretLeft, PhCaretRight, PhX } from '@phosphor-icons/vue'

// Fotos aprobadas de un aviso: tira de miniaturas y, al tocar una, la foto grande sobre fondo oscuro
const props = defineProps<{ ids: number[]; titulo: string }>()
const abierta = ref<number | null>(null)
const ver = computed({ get: () => abierta.value !== null, set: (v) => !v && (abierta.value = null) })
const src = (id: number) => `/api/fotos/${id}`
function mover(paso: number) {
  if (abierta.value === null) return
  abierta.value = (abierta.value + paso + props.ids.length) % props.ids.length
}
</script>

<template>
  <div v-if="ids.length" class="fotos">
    <ul class="fotos-tira" role="list">
      <li v-for="(id, i) in ids" :key="id">
        <button type="button" class="fotos-mini" :aria-label="`Ver foto ${i + 1} de ${ids.length}`" @click="abierta = i">
          <img :src="src(id)" alt="" loading="lazy" decoding="async">
        </button>
      </li>
    </ul>
    <p class="secundario fotos-nota">{{ ids.length === 1 ? 'Foto de un vecino, revisada por la moderación.' : 'Fotos de vecinos, revisadas por la moderación.' }}</p>

    <DialogRoot v-model:open="ver">
      <DialogPortal>
        <Transition name="velo" appear>
          <DialogOverlay class="visor-velo" />
        </Transition>
        <Transition name="visor" appear>
          <DialogContent class="visor" @click.self="abierta = null" @keydown.left="mover(-1)" @keydown.right="mover(1)">
            <DialogTitle class="solo-lector">{{ titulo }}</DialogTitle>
            <DialogDescription class="solo-lector">Foto {{ (abierta ?? 0) + 1 }} de {{ ids.length }}</DialogDescription>
            <img v-if="abierta !== null" :src="src(ids[abierta]!)" :alt="`${titulo}, foto ${abierta + 1}`" class="visor-img">
            <DialogClose class="visor-boton visor-cerrar" aria-label="Cerrar"><PhX :size="24" /></DialogClose>
            <template v-if="ids.length > 1">
              <button type="button" class="visor-boton visor-antes" aria-label="Foto anterior" @click="mover(-1)"><PhCaretLeft :size="24" /></button>
              <button type="button" class="visor-boton visor-despues" aria-label="Foto siguiente" @click="mover(1)"><PhCaretRight :size="24" /></button>
            </template>
          </DialogContent>
        </Transition>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>

<style>
.fotos {
  display: grid;
  gap: 6px;
}
.fotos-tira {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.fotos-mini {
  display: block;
  width: 112px;
  height: 84px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--fondo-2);
  transition: opacity var(--t-corta) var(--ease);
}
.fotos-mini:hover {
  opacity: 0.88;
}
.fotos-mini img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.fotos-nota {
  margin: 0;
  font-size: 13px;
}
.visor-velo {
  position: fixed;
  inset: 0;
  z-index: 1100;
  background: rgb(10 18 13 / 0.92);
}
.visor {
  position: fixed;
  inset: 0;
  z-index: 1101;
  display: grid;
  place-items: center;
  padding: calc(var(--arriba) + 64px) 12px calc(var(--abajo) + 64px);
}
.visor:focus {
  outline: none;
}
/* Alto explícito: dentro de la grilla un max-height en % no limita y la foto se salía en pantallas bajas */
.visor-img {
  max-width: min(100%, 1400px);
  max-height: calc(100dvh - var(--arriba) - var(--abajo) - 128px);
  min-height: 0;
  width: auto;
  height: auto;
  border-radius: 10px;
  object-fit: contain;
}
.visor-boton {
  position: absolute;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radio);
  background: rgb(255 255 255 / 0.14);
  color: #fff;
  transition: background-color var(--t-corta) var(--ease);
}
.visor-boton:hover,
.visor-boton:active {
  background: rgb(255 255 255 / 0.26);
}
.visor-cerrar {
  top: calc(var(--arriba) + 10px);
  right: 12px;
}
.visor-antes,
.visor-despues {
  bottom: calc(var(--abajo) + 10px);
}
.visor-antes {
  left: calc(50% - 56px);
}
.visor-despues {
  left: calc(50% + 8px);
}
.visor-enter-active,
.visor-leave-active {
  transition: opacity var(--t-corta) var(--ease), transform var(--t-corta) var(--ease);
}
.visor-enter-from,
.visor-leave-to {
  opacity: 0;
  transform: scale(0.98);
}
</style>
