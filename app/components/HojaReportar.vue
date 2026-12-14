<script setup lang="ts">
import { TabsContent } from 'reka-ui'

const emit = defineEmits<{ mapa: []; unido: [] }>()
const { abierto, tipo } = useReporte()
const tipoTexto = computed({ get: () => tipo.value as string, set: (v) => (tipo.value = v as 'hogar' | 'ruta') })
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Reportar" titulo-oculto descripcion="Contá cómo está tu casa o avisá de un problema en una ruta, camino o puente.">
    <Pestanas
      v-model="tipoTexto"
      class="reportar-pestanas"
      etiqueta="Qué querés reportar"
      :opciones="[
        { valor: 'hogar', texto: 'Mi casa' },
        { valor: 'ruta', texto: 'Ruta, camino o puente' },
      ]"
    >
      <TabsContent value="hogar" class="reportar-contenido">
        <ActualizarRapido />
        <FormHogar @mapa="emit('mapa')" @listo="abierto = false" />
      </TabsContent>
      <TabsContent value="ruta" class="reportar-contenido">
        <FormRuta @mapa="emit('mapa')" @listo="(u) => { abierto = false; if (u) emit('unido') }" />
      </TabsContent>
    </Pestanas>
  </Hoja>
</template>

<style>
.reportar-pestanas > .pestanas {
  margin: 8px 52px 0 0;
}
.reportar-contenido {
  padding-top: 24px;
}
.reportar-contenido:focus-visible {
  outline: none;
}
</style>
