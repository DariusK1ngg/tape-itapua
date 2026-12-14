<script setup lang="ts">
import { TabsContent } from 'reka-ui'

const emit = defineEmits<{ mapa: []; unido: [] }>()
const { abierto, tipo } = useReporte()
const tipoTexto = computed({ get: () => tipo.value as string, set: (v) => (tipo.value = v as typeof tipo.value) })
const ayuda = useState<'punto' | 'vehiculo'>('reporte:ayuda', () => 'punto')
const ayudaTexto = computed({ get: () => ayuda.value as string, set: (v) => (ayuda.value = v as typeof ayuda.value) })
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Reportar" titulo-oculto descripcion="Contá cómo está tu casa, avisá de un problema en un camino u ofrecé ayuda.">
    <Pestanas
      v-model="tipoTexto"
      class="reportar-pestanas"
      etiqueta="Qué querés hacer"
      :opciones="[
        { valor: 'hogar', texto: 'Mi casa' },
        { valor: 'ruta', texto: 'Camino' },
        { valor: 'ayuda', texto: 'Ayudar' },
      ]"
    >
      <TabsContent value="hogar" class="reportar-contenido">
        <ActualizarRapido />
        <FormHogar @mapa="emit('mapa')" @listo="abierto = false" />
      </TabsContent>
      <TabsContent value="ruta" class="reportar-contenido">
        <FormRuta @mapa="emit('mapa')" @listo="(u) => { abierto = false; if (u) emit('unido') }" />
      </TabsContent>
      <TabsContent value="ayuda" class="reportar-contenido">
        <Opciones
          v-model="ayudaTexto"
          class="ayuda-que"
          etiqueta="Qué ofrecés"
          :opciones="[
            { valor: 'punto', texto: 'Un lugar con ayuda' },
            { valor: 'vehiculo', texto: 'Mi vehículo' },
          ]"
        />
        <FormAyuda v-if="ayuda === 'punto'" @mapa="emit('mapa')" @listo="abierto = false" />
        <FormVehiculo v-else @mapa="emit('mapa')" @listo="abierto = false" />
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
.ayuda-que {
  margin-bottom: 24px;
}
</style>
