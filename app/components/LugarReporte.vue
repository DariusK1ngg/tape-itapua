<script setup lang="ts">
import { PhCrosshair, PhMapTrifold } from '@phosphor-icons/vue'
import { LIMITES_ITAPUA } from '#shared/constantes'

const props = defineProps<{ pregunta: string }>()
const emit = defineEmits<{ mapa: [] }>()
const { lugar, errorGps, buscandoGps, pedirGps } = useReporte()

const fuera = computed(() => {
  const l = lugar.value
  if (!l) return false
  const b = LIMITES_ITAPUA
  return l.lat < b.latMin || l.lat > b.latMax || l.lng < b.lngMin || l.lng > b.lngMax
})

const nombreLugar = computed(() => {
  const l = lugar.value
  if (!l) return null
  const d = distritoEn(l.lat, l.lng)
  const origen = l.fuente === 'gps' ? `GPS${l.precision ? `, ±${Math.round(l.precision)} m` : ''}` : 'marcado en el mapa'
  return `${d?.nombre ?? 'Itapúa'} · ${origen}`
})
</script>

<template>
  <fieldset class="lugar">
    <legend class="etiqueta">{{ props.pregunta }}</legend>
    <p v-if="nombreLugar && !fuera" class="lugar-elegido">{{ nombreLugar }}</p>
    <p v-if="fuera" class="aviso-error" role="alert">Ese punto queda fuera de Itapúa. Marcalo en el mapa.</p>
    <p v-else-if="errorGps" class="aviso-error" role="alert">{{ errorGps }}</p>
    <div class="lugar-botones">
      <button type="button" class="btn btn-suave" :disabled="buscandoGps" @click="pedirGps()">
        <PhCrosshair :size="22" aria-hidden="true" />
        {{ buscandoGps ? 'Buscando…' : lugar?.fuente === 'gps' ? 'Volver a leer' : 'Usar mi GPS' }}
      </button>
      <button type="button" class="btn btn-suave" @click="emit('mapa')">
        <PhMapTrifold :size="22" aria-hidden="true" />
        {{ lugar?.fuente === 'mapa' ? 'Mover' : 'En el mapa' }}
      </button>
    </div>
  </fieldset>
</template>

<style>
.lugar {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}
.etiqueta {
  display: block;
  padding: 0;
  margin-bottom: 10px;
  font-weight: 600;
  font-size: 17px;
}
.lugar-elegido {
  margin: -4px 0 10px;
  color: var(--tinta-suave);
  font-size: 15px;
}
.lugar-botones {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.lugar-botones .btn {
  padding: 0 12px;
  font-size: 16px;
}
.aviso-error {
  margin: 0 0 10px;
  color: #8f2020;
  font-size: 15px;
}
</style>
