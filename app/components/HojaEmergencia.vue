<script setup lang="ts">
const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ distritoId?: string | null }>()
const nombre = computed(() => distritoPorId(props.distritoId)?.nombre)
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Llamar por una emergencia">
    <p class="emergencia-intro">
      Este mapa lo arman vecinos y <strong>no avisa a nadie</strong>. Si hay una persona en peligro, llamá.
      <template v-if="nombre">Números para {{ nombre }}:</template>
    </p>
    <Llamadas :distrito-id="distritoId" />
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
.emergencia-pie {
  margin: 16px 0 0;
  font-size: 15px;
}
</style>
