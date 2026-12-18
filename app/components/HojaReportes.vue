<script setup lang="ts">
import type { HogarPublico, RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { haceTexto } from '#shared/reglas'
import { resumirZona, textoCompartirZona } from '#shared/resumen'
import { ICONO_RUTA } from '~/utils/iconos'

const abierto = defineModel<boolean>('abierto', { required: true })
// `hogares`: solo las casas con comentario o número aprobado, de todo Itapúa
const props = defineProps<{ rutas: RutaPublica[]; hogares: HogarPublico[]; distritoId?: string | null; inicial: 'todo' | 'caminos' }>()
const emit = defineEmits<{ ruta: [id: number]; hogar: [id: number] }>()
const ahora = useAhora()
const alcance = ref<'distrito' | 'todo'>('distrito')
const que = ref<'todo' | 'caminos' | 'familias'>('todo')
watch(abierto, (a) => a && (que.value = props.inicial), { immediate: true })

const verTodo = computed(() => !props.distritoId || alcance.value === 'todo')
const nombre = computed(() => distritoPorId(props.distritoId)?.nombre ?? 'esta zona')
const casas = computed(() => props.hogares.filter((h) => verTodo.value || h.d === props.distritoId))

const { nombres, pedir } = useBarrios()
watch(() => casas.value.map((h) => h.b), (b) => abierto.value && pedir(b), { immediate: true })
watch(abierto, (a) => a && pedir(casas.value.map((h) => h.b)))
const lugar = (h: HogarPublico) => [h.b ? nombres.value[h.b] : null, distritoPorId(h.d)?.nombre].filter(Boolean).join(', ')
// Solo lo que está mal: es lo que mira quien quiere ayudar
const problemas = (h: HogarPublico) => [
  h.luz ? null : 'sin luz',
  h.agua === 'no' ? 'sin agua' : h.agua === 'poca' ? 'poca agua' : null,
  h.aguaCasa === 'adentro' ? 'agua adentro de la casa' : h.aguaCasa === 'calle' ? 'agua en la calle' : null,
  h.senal === 'sin' ? 'sin señal' : null,
].filter(Boolean).join(', ')

type Reporte = { clave: string; cuando: string } & ({ ruta: RutaPublica; casa?: never } | { casa: HogarPublico; ruta?: never })
const lista = computed<Reporte[]>(() => [
  ...(que.value === 'familias' ? [] : props.rutas.filter((r) => verTodo.value || r.d === props.distritoId).map((r) => ({ clave: `r${r.id}`, cuando: r.actualizado, ruta: r }))),
  ...(que.value === 'caminos' ? [] : casas.value.map((h) => ({ clave: `h${h.id}`, cuando: h.t, casa: h }))),
].sort((a, b) => +new Date(b.cuando) - +new Date(a.cuando)))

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
const queTexto = computed({ get: () => que.value as string, set: (v) => (que.value = v as typeof que.value) })
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Reportes recientes">
    <Pestanas
      v-model="queTexto"
      etiqueta="Qué reportes"
      :opciones="[{ valor: 'todo', texto: 'Todo' }, { valor: 'caminos', texto: 'Caminos' }, { valor: 'familias', texto: 'Familias' }]"
    />
    <Pestanas
      v-if="distritoId"
      v-model="alcanceTexto"
      class="reportes-alcance"
      etiqueta="Dónde mirar"
      :opciones="[
        { valor: 'distrito', texto: nombre.charAt(0).toUpperCase() + nombre.slice(1) },
        { valor: 'todo', texto: 'Todo Itapúa' },
      ]"
    />
    <TransitionGroup tag="ul" name="lista" class="tramos" role="list">
      <li v-for="r in lista" :key="r.clave">
        <button v-if="r.ruta" type="button" class="tramo" @click="emit('ruta', r.ruta.id)">
          <span class="senal-vial" aria-hidden="true"><component :is="ICONO_RUTA[r.ruta.tipo]" :size="18" /></span>
          <span class="tramo-texto">
            <strong>{{ NOMBRE_TIPO_RUTA[r.ruta.tipo] }}</strong>
            <span class="secundario">
              {{ distritoPorId(r.ruta.d)?.nombre ?? 'Itapúa' }} · {{ haceTexto(r.ruta.actualizado, ahora) }}
              <template v-if="r.ruta.confirmaciones"> · {{ r.ruta.confirmaciones + 1 }} avisos</template>
            </span>
          </span>
        </button>
        <button v-else-if="r.casa" type="button" class="tramo tramo-casa" @click="emit('hogar', r.casa.id)">
          <span class="tramo-marca" aria-hidden="true"><span class="punto-comentario" /></span>
          <span class="tramo-texto">
            <strong>{{ r.casa.comentario ? `“${r.casa.comentario}”` : 'Dejó su número para que la contacten' }}</strong>
            <span class="secundario">
              <template v-if="lugar(r.casa)">{{ lugar(r.casa) }} · </template>{{ haceTexto(r.casa.t, ahora) }}<template v-if="problemas(r.casa)"> · {{ problemas(r.casa) }}</template><template v-if="r.casa.comentario && r.casa.contacto"> · dejó un número</template>
            </span>
          </span>
        </button>
      </li>
    </TransitionGroup>
    <p v-if="!lista.length" class="sin-reportes tramos-vacio">
      <template v-if="que === 'familias'">Ninguna familia dejó un mensaje en {{ verTodo ? 'Itapúa' : nombre }}.</template>
      <template v-else>
        Sin reportes recientes de rutas o caminos en {{ verTodo ? 'Itapúa' : nombre }}.
        <strong>No quiere decir que estén libres.</strong>
      </template>
    </p>
    <p v-if="que !== 'caminos' && casas.length" class="secundario reportes-aclara">
      Las familias son las casas con borde oscuro en el mapa. La moderación revisa cada mensaje y cada número antes de publicarlo.
    </p>
    <template #pie>
      <Compartir v-if="distritoId" :texto="textoCompartir" :url="url" :etiqueta="`Compartir ${nombre}`" />
    </template>
  </Hoja>
</template>

<style>
.reportes-alcance {
  margin-top: 8px;
}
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
  min-width: 0;
  font-size: 16px;
}
.tramo-texto .secundario {
  font-size: 14px;
}
.tramo-casa strong {
  font-weight: 400;
}
/* Ocupa lo mismo que la señal vial, para que los textos queden alineados */
.tramo-marca {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
}
.tramos-vacio {
  margin-top: 16px;
}
.reportes-aclara {
  margin: 16px 0 0;
  font-size: 14px;
}
</style>
