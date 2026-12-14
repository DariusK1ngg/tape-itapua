<script setup lang="ts">
const abierto = defineModel<boolean>('abierto', { required: true })
const emit = defineEmits<{ actualizar: [] }>()
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Qué es Tape Itapúa">
    <div class="acerca">
      <p>
        Un mapa que arman los vecinos de Itapúa durante los temporales: qué rutas, caminos y puentes tienen problemas y cómo
        están las casas de cada barrio. <strong>No es un sitio oficial y no reemplaza al 911.</strong>
      </p>
      <p>
        Un aviso de ruta dura 3 horas. Cada vez que alguien confirma que sigue igual, dura 3 horas más. Si varios avisan que ya
        está libre, se cierra. Cuando un tramo no tiene avisos, quiere decir que nadie reportó nada reciente, no que se pueda pasar.
      </p>
      <p>
        No pedimos nombre ni teléfono. Las casas se muestran a unos 100 m de su lugar real y los comentarios de los hogares no se
        publican.
      </p>
      <button type="button" class="btn btn-suave" @click="emit('actualizar')">Actualizar datos ahora</button>

      <div class="creditos secundario">
        <p>
          Basado en las ideas y el código del
          <a href="https://github.com/guidoboselli/mapaemergencia" target="_blank" rel="noopener">Mapa de emergencia de Asunción</a>
          de Guido Boselli (licencia MIT).
        </p>
        <p>
          Límites de distritos, barrios y localidades: INE, Censo 2022. Mapa: © OpenStreetMap y CARTO.
          Datos de los reportes: CC BY 4.0, para descargar en <NuxtLink to="/datos">datos abiertos</NuxtLink>. Código: MIT.
        </p>
      </div>
    </div>
  </Hoja>
</template>

<style>
.acerca {
  display: grid;
  gap: 14px;
  font-size: 16px;
}
.acerca p {
  margin: 0;
}
.creditos {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  font-size: 14px;
}
.creditos a {
  color: var(--verde);
}
</style>
