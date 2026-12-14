<script setup lang="ts">
import type { RutaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { faltaTexto, haceTexto } from '#shared/reglas'
import { ICONO_RUTA } from '~/utils/iconos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ ruta: RutaPublica | null }>()
const ahora = useAhora()
const { enviar } = useEnvios()
const enviando = ref<'sigue' | 'libre' | null>(null)
const mensaje = ref<string | null>(null)
const votado = ref<'sigue' | 'libre' | null>(null)

watch(() => props.ruta?.id, () => {
  mensaje.value = null
  votado.value = null
})

const distrito = computed(() => distritoPorId(props.ruta?.d)?.nombre)
const titulo = computed(() => (props.ruta ? NOMBRE_TIPO_RUTA[props.ruta.tipo] : 'Reporte'))
const vecinos = computed(() => (props.ruta ? props.ruta.confirmaciones + 1 : 0))

async function votar(voto: 'sigue' | 'libre') {
  if (!props.ruta || enviando.value) return
  enviando.value = voto
  mensaje.value = null
  const r = await enviar(`/api/rutas/${props.ruta.id}/voto`, { dispositivo: useDispositivo(), voto })
  enviando.value = null
  if (r.tipo === 'error') return void (mensaje.value = r.mensaje)
  votado.value = voto
  if (r.tipo === 'pendiente') mensaje.value = 'Guardado. Se envía cuando vuelva la señal.'
  else if (r.datos.cerrado) mensaje.value = 'Gracias. Con tu aviso, este reporte se cerró.'
  else mensaje.value = voto === 'sigue' ? 'Gracias. El reporte sigue vigente 3 horas más.' : 'Gracias. Si otros vecinos confirman que está libre, se cierra.'
}
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="titulo">
    <div v-if="ruta" class="detalle">
      <div class="detalle-cabeza">
        <span class="senal-vial senal-grande" aria-hidden="true">
          <component :is="ICONO_RUTA[ruta.tipo]" :size="24" />
        </span>
        <div>
          <p class="detalle-hora"><strong>{{ haceTexto(ruta.actualizado, ahora) }}</strong> fue el último aviso</p>
          <p class="secundario detalle-lugar">{{ distrito ?? 'Itapúa' }} · {{ vecinos === 1 ? 'lo avisó 1 vecino' : `lo avisaron ${vecinos} vecinos` }}</p>
        </div>
      </div>

      <p v-if="ruta.comentario" class="detalle-comentario">“{{ ruta.comentario }}”</p>
      <p v-if="ruta.libres > 0" class="detalle-libres">
        {{ ruta.libres === 1 ? '1 vecino dice' : `${ruta.libres} vecinos dicen` }} que ya está libre.
      </p>

      <p class="detalle-aclara secundario">
        Es un aviso de vecinos, sin verificar. Si nadie lo confirma, se borra solo {{ faltaTexto(ruta.vence, ahora) }}.
      </p>

      <div class="detalle-votos">
        <p class="etiqueta">¿Pasaste por ahí?</p>
        <div class="votos">
          <button type="button" class="btn btn-tinta" :disabled="!!votado || !!enviando" @click="votar('sigue')">
            {{ enviando === 'sigue' ? 'Enviando…' : 'Sigue así' }}
          </button>
          <button type="button" class="btn btn-suave" :disabled="!!votado || !!enviando" @click="votar('libre')">
            {{ enviando === 'libre' ? 'Enviando…' : 'Ya está libre' }}
          </button>
        </div>
        <p v-if="mensaje" class="secundario detalle-msg" role="status">{{ mensaje }}</p>
      </div>
    </div>
  </Hoja>
</template>

<style>
.detalle {
  display: grid;
  gap: 16px;
}
.detalle-cabeza {
  display: flex;
  gap: 14px;
  align-items: center;
}
.senal-grande {
  width: 52px;
  height: 52px;
  flex: none;
}
.senal-grande::before {
  inset: 8px;
}
.detalle-hora,
.detalle-lugar {
  margin: 0;
}
.detalle-hora {
  font-size: 18px;
}
.detalle-comentario {
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
  font-size: 17px;
}
.detalle-libres {
  margin: 0;
  font-weight: 600;
}
.detalle-aclara {
  margin: 0;
  font-size: 15px;
}
.detalle-votos {
  padding-top: 8px;
}
.votos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.detalle-msg {
  margin: 10px 0 0;
}
</style>
