<script setup lang="ts">
import { DISTRITOS, distritoEn } from '~/utils/distritos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ distritoId?: string | null }>()
const { lugar } = useReporte()

// Sin distrito en pantalla se usa el de la última ubicación conocida; si no hay, Encarnación
const elegido = ref('')
watch(
  [abierto, () => props.distritoId],
  ([a]) => {
    if (!a) return
    elegido.value = props.distritoId ?? (lugar.value ? distritoEn(lugar.value.lat, lugar.value.lng)?.id : null) ?? '0701'
  },
  { immediate: true },
)
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Llamar por una emergencia">
    <p class="emergencia-intro">
      Este mapa lo arman vecinos y <strong>no avisa a nadie</strong>. Si hay una persona en peligro, llamá.
    </p>
    <Llamadas :distrito-id="elegido">
      <label class="grupo emergencia-distrito">
        <span class="etiqueta">Bomberos, policía y salud de</span>
        <select v-model="elegido" class="campo">
          <option v-for="d in DISTRITOS" :key="d.id" :value="d.id">{{ d.nombre }}</option>
        </select>
      </label>
    </Llamadas>
    <p class="secundario emergencia-pie">
      Rescates en agua o corriente: los coordinan los bomberos. No te metas al agua ni cruces un puente cubierto.
    </p>
  </Hoja>
</template>

<style>
.emergencia-intro {
  margin: 0 0 16px;
  font-size: 17px;
}
.emergencia-distrito {
  margin: 12px 0 4px;
}
.emergencia-pie {
  margin: 16px 0 0;
  font-size: 15px;
}
</style>
