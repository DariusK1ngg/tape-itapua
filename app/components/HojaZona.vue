<script setup lang="ts">
import { PhCaretDown } from '@phosphor-icons/vue'
import { haceTexto } from '#shared/reglas'
import { resumirZona, textoCompartirZona } from '#shared/resumen'
import type { HogarPublico } from '#shared/tipos'
import { COLOR_SEMAFORO, semaforoPorZona, VENTANA_HORAS } from '~/utils/semaforo'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ zona: { tipo: 'barrio' | 'distrito'; id: string; nombre: string } | null; hogares: HogarPublico[] }>()
const emit = defineEmits<{ reportar: []; hogar: [id: number] }>()
const ahora = useAhora()
const verCalculo = ref(false)
const { estado } = useEstado()
const sitio = useRuntimeConfig().public.siteUrl
const url = computed(() => (props.zona ? `${sitio}/${props.zona.tipo === 'barrio' ? 'b' : 'd'}/${props.zona.id}` : sitio))
const textoCompartir = computed(() => {
  const z = props.zona
  if (!z || !estado.value) return url.value
  const distritoId = z.id.slice(0, 4)
  const nombreDistrito = distritoPorId(distritoId)?.nombre ?? 'Itapúa'
  const r = resumirZona(estado.value, { tipo: z.tipo, id: z.id, nombre: z.nombre, distrito: nombreDistrito, distritoId }, new Map(), ahora.value)
  return textoCompartirZona(r, url.value, ahora.value)
})

const resultado = computed(() => {
  if (!props.zona) return null
  const z = semaforoPorZona(props.hogares, ahora.value)
  return (props.zona.tipo === 'barrio' ? z.barrios : z.distritos).get(props.zona.id) ?? null
})
const ultimo = computed(() => {
  if (!props.zona) return null
  const campo = props.zona.tipo === 'barrio' ? 'b' : 'd'
  return props.hogares.filter((h) => h[campo] === props.zona!.id).reduce<string | null>((m, h) => (!m || h.t > m ? h.t : m), null)
})
// Fotos que mandaron los hogares de esta zona (solo las aprobadas)
const fotos = useFotos('hogar', () => {
  const z = props.zona
  if (!z) return null
  const campo = z.tipo === 'barrio' ? 'b' : 'd'
  return props.hogares.filter((h) => h[campo] === z.id).map((h) => h.id)
})
// Comentarios y números aprobados por la moderación, el más nuevo primero
const comentarios = computed(() => {
  const z = props.zona
  if (!z) return []
  const campo = z.tipo === 'barrio' ? 'b' : 'd'
  return props.hogares.filter((h) => h[campo] === z.id && (h.comentario || h.contacto)).sort((a, b) => b.t.localeCompare(a.t))
})
const distrito = computed(() => (props.zona?.tipo === 'barrio' ? distritoPorId(props.zona.id.slice(0, 4))?.nombre : null))

const TEXTO = {
  rojo: 'La mayoría de los que reportaron está sin servicios o con agua.',
  amarillo: 'Situación complicada o mezclada.',
  verde: 'La mayoría de los que reportaron está bien.',
  gris: 'Hay pocos reportes para pintar la zona.',
} as const
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="zona ? (distrito ? `${zona.nombre} · ${distrito}` : zona.nombre) : 'Zona'">
    <div v-if="zona" class="zona">
      <div class="zona-estado" :style="{ '--c': COLOR_SEMAFORO[resultado?.color ?? 'gris'] }">
        <span class="zona-punto" aria-hidden="true" />
        <p>
          <strong>{{ TEXTO[resultado?.color ?? 'gris'] }}</strong>
          <span class="secundario">
            {{ resultado?.reportes ?? 0 }} {{ (resultado?.reportes ?? 0) === 1 ? 'hogar reportó' : 'hogares reportaron' }} en las últimas {{ VENTANA_HORAS }} h<template v-if="ultimo"> · el último {{ haceTexto(ultimo, ahora) }}</template>.
          </span>
        </p>
      </div>

      <div v-if="resultado && resultado.reportes > 0" class="zona-barras">
        <BarraPorcentaje etiqueta="Sin luz" :valor="resultado.sinLuz" color="#13241a" />
        <BarraPorcentaje etiqueta="Sin agua de la canilla" :valor="resultado.sinAgua" color="#13241a" />
        <BarraPorcentaje etiqueta="Con agua de la inundación" :valor="resultado.aguaCasa" color="#13241a" />
        <BarraPorcentaje etiqueta="Con problemas de señal" :valor="resultado.senalMala" color="#13241a" />
      </div>

      <div v-if="comentarios.length" class="zona-comentarios">
        <p class="etiqueta">{{ comentarios.length === 1 ? 'Lo que cuenta una familia' : `Lo que cuentan ${comentarios.length} familias` }}</p>
        <ListaComentarios :hogares="comentarios" :con-lugar="zona.tipo === 'distrito'" @elegir="emit('hogar', $event)" />
      </div>

      <FotosAviso :ids="fotos" :titulo="zona.nombre" />
      <button type="button" class="btn btn-tinta" @click="emit('reportar')">Contar cómo está mi casa</button>
      <Compartir :texto="textoCompartir" :url="url" secundario />

      <button type="button" class="zona-calculo-btn" :aria-expanded="verCalculo" @click="verCalculo = !verCalculo">
        Cómo se calcula el color
        <PhCaretDown :size="18" aria-hidden="true" :class="{ girado: verCalculo }" />
      </button>
      <Despliegue :abierto="verCalculo">
        <div class="zona-calculo">
        <p>
          Contamos el último reporte de cada celular de las últimas {{ VENTANA_HORAS }} horas. "Sin agua" y "agua de la
          inundación" valen la mitad cuando es poca presión o el agua llegó solo a la calle; la señal que va y viene también vale la mitad.
        </p>
        <p>
          El índice suma 40 % de los sin luz, 25 % de los sin agua, 25 % de los que tienen agua de la inundación y 10 % de los que
          tienen problemas de señal. Con 60 % o más la zona va en rojo, de 30 a 59 % en amarillo y con menos de 30 % en verde.
          Con menos de 3 hogares queda en gris.
        </p>
        </div>
      </Despliegue>
    </div>
  </Hoja>
</template>

<style>
.zona {
  display: grid;
  gap: 20px;
}
.zona-estado {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.zona-estado p {
  margin: 0;
  display: grid;
  gap: 4px;
  font-size: 17px;
}
.zona-estado .secundario {
  font-size: 15px;
}
.zona-barras {
  display: grid;
  gap: 14px;
}
.zona-comentarios .etiqueta {
  margin-bottom: 8px;
}
.zona-calculo-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  margin-bottom: -12px;
  font-weight: 600;
  text-align: left;
}
.zona-calculo-btn svg {
  transition: transform var(--t-media) var(--ease);
}
.zona-calculo-btn svg.girado {
  transform: rotate(180deg);
}
.zona-calculo p {
  margin: 8px 0 0;
  font-size: 15px;
  color: var(--tinta-suave);
}
</style>
