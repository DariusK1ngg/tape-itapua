<script setup lang="ts">
import {
  PhCellSignalHigh, PhCellSignalLow, PhCellSignalSlash, PhDrop, PhDropHalf, PhDropSlash, PhLightning, PhLightningSlash,
} from '@phosphor-icons/vue'
import { hogarSchema, pidePeligro } from '#shared/esquemas'
import type { EstadoEnvio } from './BotonEnviar.vue'

const emit = defineEmits<{ mapa: []; listo: [] }>()
const { lugar } = useReporte()
const { enviar } = useEnvios()

const f = useState('form:hogar', () => ({
  luz: undefined as 'si' | 'no' | undefined,
  luzDesde: undefined as 'horas' | 'hoy' | 'ayer' | 'dias' | undefined,
  agua: undefined as 'si' | 'poca' | 'no' | undefined,
  aguaCasa: undefined as 'no' | 'calle' | 'adentro' | undefined,
  senal: undefined as 'buena' | 'intermitente' | 'sin' | undefined,
  operadora: undefined as 'Tigo' | 'Personal' | 'Claro' | undefined,
  comentario: '',
  contacto: 'whatsapp' as 'whatsapp' | 'llamada',
  telefono: '',
}))
const conTelefono = computed(() => !!f.value.telefono.trim())
const web = ref('')
const estadoEnvio = ref<EstadoEnvio>('listo')
const foto = ref<Blob | null>(null)
const error = ref<string | null>(null)
const avisoPeligro = ref(false)
const avisoVisto = ref(false)

watch(() => f.value.comentario, () => (avisoVisto.value = false))

async function mandar() {
  error.value = null
  if (!lugar.value) {
    error.value = 'Falta marcar dónde está tu casa.'
    return
  }
  const cuerpo = {
    dispositivo: useDispositivo(),
    lat: lugar.value.lat,
    lng: lugar.value.lng,
    luz: f.value.luz === 'si',
    luzDesde: f.value.luz === 'no' ? f.value.luzDesde : undefined,
    agua: f.value.agua,
    aguaCasa: f.value.aguaCasa,
    senal: f.value.senal,
    operadora: f.value.operadora,
    comentario: f.value.comentario || undefined,
    telefono: conTelefono.value ? f.value.telefono : undefined,
    contacto: conTelefono.value ? f.value.contacto : undefined,
    web: web.value || undefined,
  }
  if (!f.value.luz || !f.value.agua || !f.value.aguaCasa || !f.value.senal || !f.value.operadora) {
    error.value = 'Respondé luz, agua, agua en la casa, señal y operadora.'
    return
  }
  const v = hogarSchema.safeParse(cuerpo)
  if (!v.success) {
    error.value = v.error.issues[0]?.message ?? 'Revisá los datos.'
    return
  }
  if (pidePeligro(f.value.comentario) && !avisoVisto.value) {
    avisoPeligro.value = true
    avisoVisto.value = true
    return
  }
  estadoEnvio.value = 'enviando'
  const r = await enviar('/api/hogar', cuerpo)
  const mensajeFoto = r.tipo === 'error' ? null : await fotoDespues('hogar', foto.value, r, r.tipo === 'enviado' ? r.datos.hogar?.id : undefined)
  if (r.tipo === 'error') {
    estadoEnvio.value = 'listo'
    error.value = r.mensaje
    return
  }
  estadoEnvio.value = r.tipo
  localStorage.setItem('tape:ultimoHogar', String(Date.now()))
  setTimeout(() => {
    f.value.comentario = ''
    f.value.telefono = ''
    estadoEnvio.value = 'listo'
    foto.value = null
    if (mensajeFoto) avisarEnMapa(mensajeFoto)
    emit('listo')
  }, r.tipo === 'pendiente' ? 2600 : 1400)
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="mandar">
    <LugarReporte pregunta="¿Dónde está tu casa?" @mapa="emit('mapa')" />

    <fieldset class="grupo">
      <legend class="etiqueta">¿Tenés luz?</legend>
      <Opciones
        v-model="f.luz"
        etiqueta="¿Tenés luz?"
        :opciones="[
          { valor: 'si', texto: 'Hay luz', icono: PhLightning },
          { valor: 'no', texto: 'No hay luz', icono: PhLightningSlash },
        ]"
      />
      <Despliegue :abierto="f.luz === 'no'">
        <div class="sub">
          <p class="etiqueta-chica">¿Desde cuándo?</p>
          <Opciones
            v-model="f.luzDesde"
            etiqueta="¿Desde cuándo no hay luz?"
            :opciones="[
              { valor: 'horas', texto: 'Unas horas' },
              { valor: 'hoy', texto: 'Desde hoy' },
              { valor: 'ayer', texto: 'Desde ayer' },
              { valor: 'dias', texto: 'Más días' },
            ]"
          />
        </div>
      </Despliegue>
    </fieldset>

    <fieldset class="grupo">
      <legend class="etiqueta">¿Y agua de la canilla?</legend>
      <Opciones
        v-model="f.agua"
        etiqueta="¿Hay agua de la canilla?"
        :opciones="[
          { valor: 'si', texto: 'Hay', icono: PhDrop },
          { valor: 'poca', texto: 'Poca presión', icono: PhDropHalf },
          { valor: 'no', texto: 'No hay', icono: PhDropSlash },
        ]"
      />
    </fieldset>

    <fieldset class="grupo">
      <legend class="etiqueta">¿Hay agua de la inundación?</legend>
      <Opciones
        v-model="f.aguaCasa"
        etiqueta="¿Hay agua de la inundación?"
        :opciones="[
          { valor: 'no', texto: 'No' },
          { valor: 'calle', texto: 'En la calle' },
          { valor: 'adentro', texto: 'Entró a la casa' },
        ]"
      />
    </fieldset>

    <fieldset class="grupo">
      <legend class="etiqueta">¿Cómo anda la señal?</legend>
      <Opciones
        v-model="f.senal"
        etiqueta="¿Cómo anda la señal del celular?"
        :opciones="[
          { valor: 'buena', texto: 'Buena', icono: PhCellSignalHigh },
          { valor: 'intermitente', texto: 'Va y viene', icono: PhCellSignalLow },
          { valor: 'sin', texto: 'Sin señal', icono: PhCellSignalSlash },
        ]"
      />
      <Opciones
        v-model="f.operadora"
        class="operadoras"
        etiqueta="Operadora"
        :opciones="[
          { valor: 'Tigo', texto: 'Tigo' },
          { valor: 'Personal', texto: 'Personal' },
          { valor: 'Claro', texto: 'Claro' },
        ]"
      />
    </fieldset>

    <label class="grupo">
      <span class="etiqueta">¿Necesitás algo o querés contar algo? <span class="secundario">(opcional)</span></span>
      <textarea v-model="f.comentario" class="campo" rows="2" maxlength="140" placeholder="Ej.: el agua llegó a la vereda en la calle Mallorquín" />
      <span class="contador secundario" aria-live="polite">{{ f.comentario.length }}/140</span>
      <span class="secundario comentario-aviso">Otros vecinos lo pueden leer en el mapa después de que lo revisa la moderación. No escribas acá tu número ni tu dirección exacta.</span>
    </label>

    <fieldset class="grupo">
      <legend class="etiqueta">Si necesitás ayuda, ¿a qué número te contactan? <span class="secundario">(opcional)</span></legend>
      <Opciones
        v-model="f.contacto"
        etiqueta="Forma de contacto"
        :opciones="[
          { valor: 'whatsapp', texto: 'WhatsApp' },
          { valor: 'llamada', texto: 'Llamada' },
        ]"
      />
      <input v-model="f.telefono" class="campo" type="tel" inputmode="tel" maxlength="20" placeholder="0981 123 456" autocomplete="tel" aria-label="Tu número">
      <p class="secundario comentario-aviso">No se ve en el mapa. Después de que lo revisa la moderación, aparece solo cuando alguien toca "Contactar" en tu casa. Se borra después de que tu aviso sale del mapa.</p>
    </fieldset>

    <input v-model="web" class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">

    <AvisoPeligro v-model:abierto="avisoPeligro" :distrito-id="lugar ? distritoEn(lugar.lat, lugar.lng)?.id : null" />

    <ElegirFoto v-model="foto" />

    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <p class="nota secundario">No pedimos nombre, y el teléfono es opcional. En el mapa tu casa se ve como un punto aproximado (unos 100 m).</p>
    <BotonEnviar :estado="estadoEnvio" texto="Enviar cómo estoy" />
  </form>
</template>

<style>
.sub {
  padding-top: 4px;
}
.operadoras {
  margin-top: 4px;
}
.comentario-aviso {
  margin: 0;
  font-size: 14px;
}
</style>
