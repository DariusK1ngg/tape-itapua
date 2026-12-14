<script setup lang="ts">
import type { RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { haceTexto } from '#shared/reglas'
import { resumirZona, textoCompartirZona } from '#shared/resumen'
import { ICONO_RUTA } from '~/utils/iconos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ rutas: RutaPublica[]; distritoId?: string | null }>()
const emit = defineEmits<{ ruta: [id: number] }>()
const ahora = useAhora()
const alcance = ref<'distrito' | 'todo'>('distrito')

const verTodo = computed(() => !props.distritoId || alcance.value === 'todo')
const nombre = computed(() => distritoPorId(props.distritoId)?.nombre ?? 'esta zona')
const lista = computed(() =>
  [...props.rutas]
    .filter((r) => verTodo.value || r.d === props.distritoId)
    .sort((a, b) => +new Date(b.actualizado) - +new Date(a.actualizado)),
)
const { estado } = useEstado()
const sitio = useRuntimeConfig().public.siteUrl
const url = computed(() => `${sitio}/d/${props.distritoId}`)
const textoCompartir = computed(() => {
  const d = distritoPorId(props.distritoId)
  if (!d || !estado.value) return url.value
  const r = resumirZona(estado.value, { tipo: 'distrito', id: d.id, nombre: d.nombre, distrito: d.nombre, distritoId: d.id }, new Map(), ahora.value)
  return textoCompartirZona(r, url.value, ahora.value)
})
const alcanceTexto = computed({ get: () => alcance.value as string, set: (v) => (alcance.value = v as 'distrito' | 'todo') })
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Tramos con problemas">
    <Pestanas
      v-if="distritoId"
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
      Sin reportes recientes de rutas o caminos en {{ verTodo ? 'Itapúa' : nombre }}.
      <strong>No quiere decir que estén libres.</strong>
    </p>
    <template #pie>
      <Compartir v-if="distritoId" :texto="textoCompartir" :url="url" :etiqueta="`Compartir ${nombre}`" />
    </template>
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
  background: var(--fondo-2);
  text-align: left;
  transition: background-color var(--t-corta) var(--ease);
}
.tramo:hover {
  background: var(--fondo-3);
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
</style>
