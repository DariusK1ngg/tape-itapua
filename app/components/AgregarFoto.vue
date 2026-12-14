<script setup lang="ts">
import type { ObjetoFoto } from '#shared/foto'
import type { EstadoEnvio } from './BotonEnviar.vue'

// Sumar una foto a un aviso que ya está en el mapa
const props = defineProps<{ objeto: ObjetoFoto; id: number }>()
const foto = ref<Blob | null>(null)
const estado = ref<EstadoEnvio>('listo')
const mensaje = ref<string | null>(null)
const error = ref<string | null>(null)
watch(() => props.id, () => {
  foto.value = null
  mensaje.value = null
  error.value = null
})

async function mandar() {
  if (!foto.value) return
  estado.value = 'enviando'
  error.value = null
  const e = await subirFoto(props.objeto, props.id, foto.value)
  if (e) {
    estado.value = 'listo'
    error.value = e
    return
  }
  estado.value = 'enviado'
  foto.value = null
  mensaje.value = 'Foto enviada. Se publica cuando la revise la moderación.'
  setTimeout(() => (estado.value = 'listo'), 1400)
}
</script>

<template>
  <form class="agregar-foto" @submit.prevent="mandar">
    <p v-if="mensaje" class="nota" role="status">{{ mensaje }}</p>
    <ElegirFoto v-model="foto" />
    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <Despliegue :abierto="!!foto">
      <BotonEnviar :estado="estado" texto="Mandar la foto" />
    </Despliegue>
  </form>
</template>

<style>
.agregar-foto {
  display: grid;
  gap: 10px;
}
.agregar-foto .nota {
  margin: 0;
}
</style>
