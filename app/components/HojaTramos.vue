<script setup lang="ts">
import type { RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { haceTexto } from '#shared/reglas'
import { ICONO_RUTA } from '~/utils/iconos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ rutas: RutaPublica[]; distritoId?: string | null }>()
const emit = defineEmits<{ ruta: [id: number] }>()
const ahora = useAhora()
const alcance = ref<'distrito' | 'todo'>('distrito')

const nombre = computed(() => distritoPorId(props.distritoId)?.nombre ?? 'esta zona')
const lista = computed(() =>
  [...props.rutas]
    .filter((r) => alcance.value === 'todo' || r.d === props.distritoId)
    .sort((a, b) => +new Date(b.actualizado) - +new Date(a.actualizado)),
)
const alcanceTexto = computed({ get: () => alcance.value as string, set: (v) => (alcance.value = v as 'distrito' | 'todo') })
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Tramos con problemas">
    <Pestanas
      v-model="alcanceTexto"
      etiqueta="Dónde mirar"
      :opciones="[
        { valor: 'distrito', texto: nombre.charAt(0).toUpperCase() + nombre.slice(1) },
        { valor: 'todo', texto: 'Todo Itapúa' },
      ]"
    />
    <TransitionGroup tag="ul" name="lista" class="tramos" role="list">
      <li v-for="r in lista" :key="r.id">
        <button type="button" class="tramo" @click="emit('ruta', r.id)">
          <span class="senal-vial" aria-hidden="true"><component :is="ICONO_RUTA[r.tipo]" :size="18" /></span>
          <span class="tramo-texto">
            <strong>{{ NOMBRE_TIPO_RUTA[r.tipo] }}</strong>
            <span class="secundario">
              {{ distritoPorId(r.d)?.nombre ?? 'Itapúa' }} · {{ haceTexto(r.actualizado, ahora) }}
              <template v-if="r.confirmaciones"> · {{ r.confirmaciones + 1 }} avisos</template>
            </span>
          </span>
        </button>
      </li>
    </TransitionGroup>
    <p v-if="!lista.length" class="sin-reportes tramos-vacio">
      Sin reportes recientes de rutas o caminos en {{ alcance === 'todo' ? 'Itapúa' : nombre }}.
      <strong>No quiere decir que estén libres.</strong>
    </p>
  </Hoja>
</template>

<style>
.tramos {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: grid;
  gap: 8px;
  position: relative;
}
.tramo {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 64px;
  padding: 10px 14px 10px 8px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
  text-align: left;
  transition: background-color var(--t-corta) var(--ease);
}
.tramo:hover {
  background: var(--arcilla-marcada);
}
.tramo-texto {
  display: grid;
  gap: 2px;
  font-size: 16px;
}
.tramo-texto .secundario {
  font-size: 14px;
}
.tramos-vacio {
  margin-top: 16px;
}
.lista-move,
.lista-enter-active,
.lista-leave-active {
  transition: transform var(--t-media) var(--ease), opacity var(--t-media) var(--ease);
}
.lista-enter-from,
.lista-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
.lista-leave-active {
  position: absolute;
  width: 100%;
}
</style>
