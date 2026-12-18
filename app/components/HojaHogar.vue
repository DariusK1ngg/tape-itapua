<script setup lang="ts">
import {
  PhCellSignalHigh, PhCellSignalMedium, PhCellSignalSlash, PhDrop, PhDropHalf, PhDropSlash, PhLightning, PhLightningSlash, PhPhoneCall, PhWaves,
  PhWhatsappLogo,
} from '@phosphor-icons/vue'
import type { Component } from 'vue'
import { calcularSemaforo, haceTexto, SEMAFORO } from '#shared/reglas'
import type { HogarPublico } from '#shared/tipos'
import { COLOR_SEMAFORO } from '~/utils/semaforo'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ hogar: HogarPublico | null }>()
const emit = defineEmits<{ zona: [z: { tipo: 'barrio' | 'distrito'; id: string; nombre: string }] }>()
const ahora = useAhora()
const fotos = useFotos('hogar', () => props.hogar?.id)
const { nombres, pedir } = useBarrios()
watch(() => props.hogar?.b, (b) => pedir([b]), { immediate: true })

const barrio = computed(() => (props.hogar?.b ? nombres.value[props.hogar.b] ?? null : null))
const distrito = computed(() => distritoPorId(props.hogar?.d)?.nombre ?? null)
const titulo = computed(() => [barrio.value, distrito.value].filter(Boolean).join(' · ') || 'Itapúa')
const color = computed(() => {
  if (!props.hogar) return COLOR_SEMAFORO.gris
  const { indice } = calcularSemaforo([props.hogar])
  return indice >= SEMAFORO.rojo ? COLOR_SEMAFORO.rojo : indice >= SEMAFORO.amarillo ? COLOR_SEMAFORO.amarillo : COLOR_SEMAFORO.verde
})

const telefono = ref<string | null>(null)
const pidiendo = ref(false)
const error = ref<string | null>(null)
watch(() => props.hogar?.id, () => {
  telefono.value = null
  error.value = null
})
const enlace = computed(() => {
  if (!telefono.value) return null
  return props.hogar?.contacto === 'whatsapp' ? `https://wa.me/${telefono.value.replace(/^0/, '595')}` : `tel:${telefono.value}`
})
const ver = (n: string) => (n.startsWith('09') ? `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}` : n)

async function contactar() {
  const id = props.hogar?.id
  if (!id || pidiendo.value) return
  pidiendo.value = true
  error.value = null
  try {
    const r = await $fetch<{ telefono: string }>(`/api/hogar/${id}/contacto`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'tape' },
      body: { dispositivo: useDispositivo() },
    })
    if (props.hogar?.id === id) telefono.value = r.telefono
  } catch (e) {
    if (props.hogar?.id === id) error.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'No se pudo traer el número. Revisá la señal.'
  } finally {
    pidiendo.value = false
  }
}

const DESDE: Record<string, string> = { horas: 'desde hace unas horas', hoy: 'desde hoy', ayer: 'desde ayer', dias: 'desde hace días' }

const estados = computed<{ icono: Component; texto: string; mal: boolean }[]>(() => {
  const h = props.hogar
  if (!h) return []
  return [
    h.luz
      ? { icono: PhLightning, texto: 'Hay luz', mal: false }
      : { icono: PhLightningSlash, texto: `Sin luz ${h.luzDesde ? DESDE[h.luzDesde] ?? '' : ''}`.trim(), mal: true },
    h.agua === 'si'
      ? { icono: PhDrop, texto: 'Hay agua de la canilla', mal: false }
      : h.agua === 'poca'
        ? { icono: PhDropHalf, texto: 'Sale poca agua de la canilla', mal: true }
        : { icono: PhDropSlash, texto: 'Sin agua de la canilla', mal: true },
    h.aguaCasa === 'adentro'
      ? { icono: PhWaves, texto: 'El agua de la inundación entró a la casa', mal: true }
      : h.aguaCasa === 'calle'
        ? { icono: PhWaves, texto: 'El agua de la inundación llegó a la calle', mal: true }
        : { icono: PhWaves, texto: 'No le llegó agua de la inundación', mal: false },
    h.senal === 'buena'
      ? { icono: PhCellSignalHigh, texto: `Señal buena de ${h.op}`, mal: false }
      : h.senal === 'intermitente'
        ? { icono: PhCellSignalMedium, texto: `La señal de ${h.op} va y viene`, mal: true }
        : { icono: PhCellSignalSlash, texto: `Sin señal de ${h.op}`, mal: true },
  ]
})

// Sin el nombre del barrio (límites sin cargar todavía) se muestra el distrito
const zona = computed(() => {
  const h = props.hogar
  if (h?.b && barrio.value) return { tipo: 'barrio' as const, id: h.b, nombre: barrio.value }
  if (h?.d && distrito.value) return { tipo: 'distrito' as const, id: h.d, nombre: distrito.value }
  return null
})
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="titulo">
    <div v-if="hogar" class="detalle hogar">
      <p class="hogar-cuando" :style="{ '--c': color }">
        <span class="zona-punto" aria-hidden="true" />
        <span>Una familia contó cómo está su casa <strong>{{ haceTexto(hogar.t, ahora) }}</strong></span>
      </p>

      <blockquote v-if="hogar.comentario" class="detalle-comentario hogar-comentario">“{{ hogar.comentario }}”</blockquote>

      <div v-if="hogar.contacto" class="hogar-contacto">
        <Transition name="hogar-numero" mode="out-in">
          <a v-if="enlace" :href="enlace" class="btn btn-tinta" target="_blank" rel="noopener noreferrer">
            <PhWhatsappLogo v-if="hogar.contacto === 'whatsapp'" :size="22" aria-hidden="true" />
            <PhPhoneCall v-else :size="22" aria-hidden="true" />
            {{ ver(telefono!) }}
          </a>
          <button v-else type="button" class="btn btn-tinta" :disabled="pidiendo" @click="contactar">
            <PhWhatsappLogo v-if="hogar.contacto === 'whatsapp'" :size="22" aria-hidden="true" />
            <PhPhoneCall v-else :size="22" aria-hidden="true" />
            {{ pidiendo ? 'Buscando…' : hogar.contacto === 'whatsapp' ? 'Contactar por WhatsApp' : 'Contactar por llamada' }}
          </button>
        </Transition>
        <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
        <p class="secundario hogar-aclara">La familia dejó su número para que la ayuden. No está verificado: no mandes plata ni des datos tuyos.</p>
      </div>

      <ul class="hogar-estados" role="list">
        <li v-for="e in estados" :key="e.texto" :class="{ mal: e.mal }">
          <component :is="e.icono" :size="22" aria-hidden="true" />
          {{ e.texto }}
        </li>
      </ul>

      <FotosAviso :ids="fotos" :titulo="titulo" />

      <p class="secundario hogar-aclara">
        <template v-if="hogar.comentario">El comentario lo leyó alguien de moderación antes de publicarlo.</template>
        El punto está corrido unos 100 m de la casa, para cuidar a la familia.
      </p>

      <button v-if="zona" type="button" class="btn btn-suave" @click="emit('zona', zona)">
        Ver cómo está {{ zona.tipo === 'barrio' ? 'el barrio' : 'el distrito' }}
      </button>
    </div>
  </Hoja>
</template>

<style>
.hogar-cuando {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin: 0;
  font-size: 17px;
}
.hogar-comentario {
  font-size: 19px;
  line-height: 1.4;
}
.hogar-estados {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
}
.hogar-estados li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  font-size: 16px;
}
.hogar-estados svg {
  flex: none;
  color: var(--tinta-suave);
}
.hogar-estados li.mal {
  font-weight: 600;
}
.hogar-estados li.mal svg {
  color: var(--tinta);
}
.hogar-contacto {
  display: grid;
  gap: 8px;
}
.hogar-numero-enter-active,
.hogar-numero-leave-active {
  transition: opacity var(--t-corta) var(--ease);
}
.hogar-numero-enter-from,
.hogar-numero-leave-to {
  opacity: 0;
}
.hogar-aclara {
  margin: 0;
  font-size: 15px;
}
</style>
