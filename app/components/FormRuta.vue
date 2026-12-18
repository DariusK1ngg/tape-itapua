<script setup lang="ts">
import { vidaRuta } from '#shared/reglas'
import { pidePeligro, rutaSchema, type TipoRuta } from '#shared/esquemas'
import { NOMBRE_TIPO_RUTA } from '#shared/tipos'
import { ICONO_RUTA } from '~/utils/iconos'
import type { EstadoEnvio } from './BotonEnviar.vue'

const emit = defineEmits<{ mapa: []; listo: [unido: boolean] }>()
const { lugar } = useReporte()
const { enviar } = useEnvios()

const f = useState('form:ruta', () => ({ tipo: undefined as TipoRuta | undefined, comentario: '' }))
const web = ref('')
const estadoEnvio = ref<EstadoEnvio>('listo')
const foto = ref<Blob | null>(null)
const error = ref<string | null>(null)
const avisoPeligro = ref(false)
const avisoVisto = ref(false)
watch(() => f.value.comentario, () => (avisoVisto.value = false))

const tipos = (Object.keys(NOMBRE_TIPO_RUTA) as TipoRuta[]).map((t) => ({ valor: t, texto: NOMBRE_TIPO_RUTA[t], icono: ICONO_RUTA[t] }))

async function mandar() {
  error.value = null
  if (!lugar.value) return void (error.value = 'Falta marcar dónde está el problema.')
  if (!f.value.tipo) return void (error.value = 'Elegí qué pasa en el camino.')
  const cuerpo = {
    dispositivo: useDispositivo(),
    lat: lugar.value.lat,
    lng: lugar.value.lng,
    tipo: f.value.tipo,
    comentario: f.value.comentario || undefined,
    web: web.value || undefined,
  }
  const v = rutaSchema.safeParse(cuerpo)
  if (!v.success) return void (error.value = v.error.issues[0]?.message ?? 'Revisá los datos.')
  if (pidePeligro(f.value.comentario) && !avisoVisto.value) {
    avisoPeligro.value = true
    avisoVisto.value = true
    return
  }
  estadoEnvio.value = 'enviando'
  const r = await enviar('/api/rutas', cuerpo)
  const mensajeFoto = r.tipo === 'error' ? null : await fotoDespues('ruta', foto.value, r, r.tipo === 'enviado' ? r.datos.ruta?.id : undefined)
  if (r.tipo === 'error') {
    estadoEnvio.value = 'listo'
    error.value = r.mensaje
    return
  }
  estadoEnvio.value = r.tipo
  setTimeout(() => {
    f.value = { tipo: undefined, comentario: '' }
    estadoEnvio.value = 'listo'
    foto.value = null
    const unido = r.tipo === 'enviado' && !!r.datos.unido
    emit('listo', unido)
    // Si se sumó a un aviso que ya estaba, el mensaje de la foto va junto con ese
    if (mensajeFoto) avisarEnMapa(unido ? `Ya había un aviso igual cerca: lo sumamos como confirmación. ${mensajeFoto}` : mensajeFoto)
  }, r.tipo === 'pendiente' ? 2600 : 1400)
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="mandar">
    <LugarReporte pregunta="¿Dónde está el problema?" @mapa="emit('mapa')" />

    <fieldset class="grupo">
      <legend class="etiqueta">¿Qué pasa?</legend>
      <Opciones v-model="f.tipo" etiqueta="¿Qué pasa en el camino?" :opciones="tipos" :columnas="1" />
    </fieldset>

    <Despliegue :abierto="f.tipo === 'choque'">
      <div class="aviso-peligro">
        <p class="aviso-peligro-texto">
          Si hay alguien herido o atrapado, <strong>llamá primero</strong>. Este mapa no avisa a los bomberos ni a la policía.
        </p>
        <Llamadas :distrito-id="lugar ? distritoEn(lugar.lat, lugar.lng)?.id : null" compacto />
      </div>
    </Despliegue>

    <label class="grupo">
      <span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span>
      <textarea
        v-model="f.comentario"
        class="campo"
        rows="2"
        maxlength="140"
        placeholder="Ej.: el agua tapa la ruta frente a la entrada al hospital"
      />
      <span class="contador secundario" aria-live="polite">{{ f.comentario.length }}/140</span>
    </label>

    <input v-model="web" class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">

    <AvisoPeligro v-model:abierto="avisoPeligro" :distrito-id="lugar ? distritoEn(lugar.lat, lugar.lng)?.id : null" />

    <ElegirFoto v-model="foto" />

    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <p class="nota secundario">
      Avisá solo lo que viste vos. Si nadie lo confirma, el reporte se borra solo a las {{ vidaRuta(f.tipo) }} horas.
    </p>
    <BotonEnviar :estado="estadoEnvio" texto="Avisar del camino" />
  </form>
</template>
