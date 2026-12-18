<script setup lang="ts">
import { RUTA } from '#shared/reglas'
import { PhCaretRight, PhRadio, PhTable } from '@phosphor-icons/vue'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ distritoId?: string | null }>()
const emit = defineEmits<{ actualizar: [] }>()
const distrito = computed(() => distritoPorId(props.distritoId))
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Qué es Tape Itapúa">
    <div class="acerca">
      <p>
        Un mapa que arman los vecinos de Itapúa durante los temporales: qué rutas, caminos y puentes tienen problemas y cómo
        están las casas de cada barrio. <strong>No es un sitio oficial y no reemplaza al 911.</strong>
      </p>

      <nav class="enlaces" aria-label="Páginas públicas">
        <NuxtLink :to="distrito ? `/d/${distrito.id}` : '/d'" class="enlace-fila">
          <PhRadio :size="24" aria-hidden="true" />
          <span class="enlace-texto">
            <strong>{{ distrito ? `Estado de ${distrito.nombre}` : 'Estado por distrito' }}</strong>
            <span class="secundario">Para leer en la radio o imprimir. Se actualiza solo.</span>
          </span>
          <PhCaretRight :size="18" aria-hidden="true" />
        </NuxtLink>
        <NuxtLink v-if="distrito" to="/d" class="enlace-fila">
          <PhRadio :size="24" aria-hidden="true" />
          <span class="enlace-texto">
            <strong>Los 30 distritos</strong>
            <span class="secundario">Tramos con problemas y hogares de cada uno.</span>
          </span>
          <PhCaretRight :size="18" aria-hidden="true" />
        </NuxtLink>
        <NuxtLink to="/datos" class="enlace-fila">
          <PhTable :size="24" aria-hidden="true" />
          <span class="enlace-texto">
            <strong>Datos abiertos</strong>
            <span class="secundario">Todos los reportes en CSV, GeoJSON y una API sin clave.</span>
          </span>
          <PhCaretRight :size="18" aria-hidden="true" />
        </NuxtLink>
      </nav>

      <p>
        Un aviso de ruta dura {{ RUTA.vidaHoras }} horas, y el de un choque {{ RUTA.vidaChoqueHoras }}. Cada vez que alguien confirma que sigue igual, el plazo vuelve a empezar. Si varios avisan que ya
        está libre, se cierra. Si se ve que va para largo, la moderación lo puede dejar más tiempo. Cuando un tramo no tiene avisos, quiere decir que nadie reportó nada reciente, no que se pueda pasar.
      </p>
      <p>
        No pedimos nombre, y dejar un teléfono es opcional. Las casas se muestran a unos 100 m de su lugar real. Los comentarios de los hogares y las
        fotos se publican solo después de que los revisa alguien de moderación. Las fotos salen sin la ubicación que guarda el
        celular y se borran cuando vence el aviso o a los 7 días. <NuxtLink to="/privacidad">Todo sobre privacidad</NuxtLink>.
      </p>
      <button type="button" class="btn btn-suave" @click="emit('actualizar')">Actualizar datos ahora</button>

      <div class="creditos secundario">
        <p>
          Basado en las ideas y el código del
          <a href="https://github.com/guidoboselli/mapaemergencia" target="_blank" rel="noopener">Mapa de emergencia de Asunción</a>
          de Guido Boselli (licencia MIT).
        </p>
        <p>
          Límites de distritos, barrios y localidades: INE, Censo 2022. Mapa: © OpenStreetMap.
          Datos de los reportes: CC BY 4.0. Código MIT, <a href="https://github.com/DariusK1ngg/tape-itapua" target="_blank" rel="noopener">abierto en GitHub</a>.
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
.enlaces {
  display: grid;
  gap: 6px;
  margin: 4px 0;
}
.enlace-fila {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 14px;
  min-height: 64px;
  padding: 10px 14px 10px 16px;
  border-radius: var(--radio);
  background: var(--fondo-2);
  color: var(--tinta);
  text-decoration: none;
  transition: background-color var(--t-corta) var(--ease);
}
.enlace-fila:hover {
  background: var(--fondo-3);
}
.enlace-fila > svg:first-child {
  color: var(--verde);
}
.enlace-texto {
  display: grid;
  gap: 2px;
  line-height: 1.3;
}
.enlace-texto .secundario {
  font-size: 14px;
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
