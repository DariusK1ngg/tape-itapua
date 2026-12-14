<script setup lang="ts">
import { animate } from 'motion-v'

// Barra y número que se animan hasta el valor nuevo (solo transform y texto)
const props = defineProps<{ etiqueta: string; valor: number; color: string }>()
const mostrado = ref(0)
const reducir = useReducirMovimiento()
let control: { stop: () => void } | undefined

watch(
  () => props.valor,
  (nuevo, viejo) => {
    control?.stop()
    if (reducir.value) {
      mostrado.value = nuevo
      return
    }
    control = animate(viejo ?? 0, nuevo, {
      duration: 0.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (mostrado.value = v),
    })
  },
  { immediate: true },
)
onBeforeUnmount(() => control?.stop())
</script>

<template>
  <div class="barra-pct" role="group" :aria-label="`${etiqueta}: ${Math.round(valor * 100)} %`">
    <div class="barra-pct-texto" aria-hidden="true">
      <span>{{ etiqueta }}</span>
      <strong>{{ Math.round(mostrado * 100) }} %</strong>
    </div>
    <div class="barra-pct-fondo" aria-hidden="true">
      <div class="barra-pct-relleno" :style="{ transform: `scaleX(${mostrado})`, background: color }" />
    </div>
  </div>
</template>

<style>
.barra-pct {
  display: grid;
  gap: 6px;
}
.barra-pct-texto {
  display: flex;
  justify-content: space-between;
  font-size: 15px;
}
.barra-pct-fondo {
  height: 10px;
  border-radius: 5px;
  background: var(--fondo-2);
  overflow: hidden;
}
.barra-pct-relleno {
  height: 100%;
  transform-origin: left;
}
</style>
