<script setup lang="ts" generic="T extends string">
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import type { Component } from 'vue'

const valor = defineModel<T | undefined>()
const props = defineProps<{
  etiqueta: string
  opciones: { valor: T; texto: string; icono?: Component }[]
  columnas?: number
}>()

// Indicador que se desliza entre opciones de una misma fila
const raiz = ref<{ $el: HTMLElement }>()
const caja = ref({ x: 0, y: 0, w: 0, h: 0, visible: false })
const deslizable = computed(() => !props.columnas || props.columnas >= props.opciones.length)

function medir() {
  const el = raiz.value?.$el
  const sel = el?.querySelector<HTMLElement>('[data-state="checked"]')
  if (!el || !sel) {
    caja.value.visible = false
    return
  }
  caja.value = { x: sel.offsetLeft, y: sel.offsetTop, w: sel.offsetWidth, h: sel.offsetHeight, visible: true }
}

watch(valor, () => nextTick(medir))
onMounted(() => {
  nextTick(medir)
  window.addEventListener('resize', medir)
})
onBeforeUnmount(() => window.removeEventListener('resize', medir))
</script>

<template>
  <RadioGroupRoot
    ref="raiz"
    v-model="valor"
    class="opciones"
    :class="{ grilla: !deslizable }"
    :style="{ '--cols': columnas ?? opciones.length }"
    :aria-label="etiqueta"
    orientation="horizontal"
  >
    <span
      v-if="deslizable"
      class="opciones-indicador"
      aria-hidden="true"
      :style="{
        width: `${caja.w}px`,
        height: `${caja.h}px`,
        transform: `translate(${caja.x}px, ${caja.y}px)`,
        opacity: caja.visible ? 1 : 0,
      }"
    />
    <RadioGroupItem v-for="o in opciones" :key="o.valor" :value="o.valor" class="opcion">
      <component :is="o.icono" v-if="o.icono" :size="22" aria-hidden="true" />
      <span>{{ o.texto }}</span>
    </RadioGroupItem>
  </RadioGroupRoot>
</template>

<style>
.opciones {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
}
.opciones.grilla {
  gap: 8px;
  padding: 0;
  background: none;
}
.opciones-indicador {
  position: absolute;
  left: 0;
  top: 0;
  border-radius: 10px;
  background: var(--tinta);
  transition: transform var(--t-media) var(--ease), width var(--t-media) var(--ease), opacity var(--t-corta) var(--ease);
  pointer-events: none;
}
.opcion {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 52px;
  padding: 8px 6px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  transition: color var(--t-media) var(--ease), background-color var(--t-corta) var(--ease);
}
.opcion[data-state='checked'] {
  color: var(--arcilla);
}
.opcion[data-state='unchecked']:hover {
  color: var(--tierra);
}
.grilla .opcion {
  flex-direction: row;
  justify-content: flex-start;
  gap: 12px;
  padding: 12px 16px;
  min-height: 56px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
  text-align: left;
}
.grilla .opcion[data-state='checked'] {
  background: var(--tinta);
}
.grilla .opcion[data-state='unchecked']:hover {
  background: var(--arcilla-marcada);
  color: inherit;
}
</style>
