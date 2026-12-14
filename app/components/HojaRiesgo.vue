<script setup lang="ts">
import type { RiesgoPublico, RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { distanciaMetros, haceTexto } from '#shared/reglas'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ punto: RiesgoPublico | null; rutas: RutaPublica[] }>()
const emit = defineEmits<{ avisar: [p: RiesgoPublico]; ruta: [id: number] }>()
const ahora = useAhora()

const cercanos = computed(() =>
  props.punto
    ? props.rutas.filter((r) => r.riesgoId === props.punto!.id || distanciaMetros([r.lat, r.lng], [props.punto!.lat, props.punto!.lng]) < 800)
    : [],
)
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="punto?.nombre ?? 'Punto de riesgo'">
    <div v-if="punto" class="detalle">
      <p class="riesgo-detalle">{{ punto.detalle }}</p>

      <div v-if="cercanos.length" class="riesgo-reportes">
        <button v-for="r in cercanos" :key="r.id" type="button" class="riesgo-reporte" @click="emit('ruta', r.id)">
          <strong>{{ NOMBRE_TIPO_RUTA[r.tipo] }}</strong>
          <span class="secundario">{{ haceTexto(r.actualizado, ahora) }}</span>
        </button>
      </div>
      <p v-else class="sin-reportes">
        Sin reportes recientes acá. <strong>Eso no quiere decir que esté libre:</strong> puede que nadie haya pasado todavía.
      </p>

      <button type="button" class="btn btn-tinta" @click="emit('avisar', punto)">Avisar cómo está ahora</button>

      <p class="secundario riesgo-fuente">
        Punto donde el agua cortó el paso en temporales anteriores.
        <template v-if="punto.aVerificar">La ubicación es aproximada y falta confirmarla en el lugar.</template>
      </p>
    </div>
  </Hoja>
</template>

<style>
.riesgo-detalle {
  margin: 0;
  font-size: 17px;
}
.riesgo-reportes {
  display: grid;
  gap: 8px;
}
.riesgo-reporte {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
  padding: 12px 16px;
  border-radius: var(--radio);
  background: #fff3cc;
  text-align: left;
  transition: background-color var(--t-corta) var(--ease);
}
.riesgo-reporte:hover {
  background: #ffe9a3;
}
.sin-reportes {
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
}
.riesgo-fuente {
  margin: 0;
  font-size: 14px;
}
</style>
