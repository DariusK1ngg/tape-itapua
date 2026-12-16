<script setup lang="ts">
import type { HogarPublico } from '#shared/tipos'

const abierto = defineModel<boolean>('abierto', { required: true })
defineProps<{ hogares: HogarPublico[]; lugar: string }>()
const emit = defineEmits<{ hogar: [id: number] }>()
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="`Lo que cuentan en ${lugar}`">
    <div class="detalle">
      <p class="comentarios-leyenda">
        <span class="punto-comentario" aria-hidden="true" />
        <span>En el mapa son las casas con borde oscuro. Tocá una para ver cómo está.</span>
      </p>
      <ListaComentarios :hogares="hogares" con-lugar @elegir="emit('hogar', $event)" />
      <p class="secundario comentarios-aclara">
        Alguien de moderación revisa cada comentario y cada número antes de publicarlo. Los puntos están corridos unos 100 m de la casa real.
      </p>
    </div>
  </Hoja>
</template>

<style>
.comentarios-leyenda {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-size: 15px;
}
.comentarios-aclara {
  margin: 0;
  font-size: 14px;
}
</style>
