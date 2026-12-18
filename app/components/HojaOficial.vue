<script setup lang="ts">
import { PhArrowSquareOut } from '@phosphor-icons/vue'
import type { OficialPublico } from '#shared/tipos'
import { NOMBRE_TIPO_OFICIAL } from '#shared/tipos'
import { faltaTexto, haceTexto } from '#shared/reglas'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ avisos: OficialPublico[]; elegido: number | null; distritoId?: string | null }>()
const ahora = useAhora()

// Primero el aviso tocado en el mapa, después los del distrito y después el resto
const lista = computed(() =>
  [...props.avisos].sort((a, b) => {
    const pa = a.id === props.elegido ? 0 : a.d === props.distritoId ? 1 : 2
    const pb = b.id === props.elegido ? 0 : b.d === props.distritoId ? 1 : 2
    return pa - pb || +new Date(b.creado) - +new Date(a.creado)
  }),
)
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Avisos oficiales">
    <TransitionGroup tag="ul" name="lista" class="oficiales" role="list">
      <li v-for="o in lista" :key="o.id" class="oficial">
        <h3 class="oficial-titulo">{{ o.titulo }}</h3>
        <p v-if="o.detalle" class="oficial-detalle">{{ o.detalle }}</p>
        <p class="secundario oficial-pie">
          {{ NOMBRE_TIPO_OFICIAL[o.tipo] }} · {{ o.fuente }} · publicado {{ haceTexto(o.creado, ahora) }}<template v-if="o.d"> · {{ distritoPorId(o.d)?.nombre }}</template> · vigente {{ faltaTexto(o.vigenteHasta, ahora).replace('en ', 'por ') }} más
        </p>
        <a :href="o.fuenteUrl" target="_blank" rel="noopener noreferrer" class="oficial-fuente">
          Ver la fuente <PhArrowSquareOut :size="18" aria-hidden="true" />
        </a>
      </li>
    </TransitionGroup>
    <p v-if="!lista.length" class="sin-reportes">
      No hay avisos oficiales vigentes. Los que publican la Municipalidad, el COE, la SEN, ANDE o la Patrulla Caminera se suman acá con su fuente.
    </p>
  </Hoja>
</template>

<style>
.oficiales {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
  position: relative;
}
.oficial {
  display: grid;
  gap: 6px;
  padding: 16px;
  border-radius: var(--radio);
  background: var(--tinta);
  color: #fff;
}
.oficial-titulo {
  margin: 0;
  font-size: 18px;
}
.oficial-detalle {
  margin: 0;
}
.oficial-pie {
  margin: 0;
  font-size: 14px;
  color: rgb(255 255 255 / 0.75);
}
.oficial-fuente {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  color: #fff;
  font-weight: 600;
}
</style>
