<script setup lang="ts">
import { AYUDA } from '#shared/reglas'
import { CheckboxGroupRoot, CheckboxRoot } from 'reka-ui'
import { ayudaSchema } from '#shared/esquemas'
import { NOMBRE_TIPO_AYUDA } from '#shared/tipos'
import type { TipoAyuda } from '#shared/constantes'
import { ICONO_AYUDA } from '~/utils/iconos'
import type { EstadoEnvio } from './BotonEnviar.vue'

const emit = defineEmits<{ mapa: []; listo: [] }>()
const { lugar } = useReporte()
const { enviar } = useEnvios()

const f = useState('form:ayuda', () => ({ nombre: '', tipos: [] as TipoAyuda[], detalle: '', horario: '' }))
const web = ref('')
const estadoEnvio = ref<EstadoEnvio>('listo')
const foto = ref<Blob | null>(null)
const error = ref<string | null>(null)
const tipos = (Object.keys(NOMBRE_TIPO_AYUDA) as TipoAyuda[]).filter((t) => t !== 'albergue')

async function mandar() {
  error.value = null
  if (!lugar.value) return void (error.value = 'Falta marcar dónde queda.')
  const cuerpo = {
    dispositivo: useDispositivo(),
    lat: lugar.value.lat,
    lng: lugar.value.lng,
    nombre: f.value.nombre,
    tipos: f.value.tipos,
    detalle: f.value.detalle || undefined,
    horario: f.value.horario || undefined,
    web: web.value || undefined,
  }
  const v = ayudaSchema.safeParse(cuerpo)
  if (!v.success) return void (error.value = v.error.issues[0]?.message ?? 'Revisá los datos.')
  estadoEnvio.value = 'enviando'
  const r = await enviar('/api/ayuda', cuerpo)
  const mensajeFoto = r.tipo === 'error' ? null : await fotoDespues('ayuda', foto.value, r, r.tipo === 'enviado' ? r.datos.ayuda?.id : undefined)
  if (r.tipo === 'error') {
    estadoEnvio.value = 'listo'
    error.value = r.mensaje
    return
  }
  estadoEnvio.value = r.tipo
  setTimeout(() => {
    f.value = { nombre: '', tipos: [], detalle: '', horario: '' }
    estadoEnvio.value = 'listo'
    foto.value = null
    if (mensajeFoto) avisarEnMapa(mensajeFoto)
    emit('listo')
  }, r.tipo === 'pendiente' ? 2600 : 1400)
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="mandar">
    <LugarReporte pregunta="¿Dónde queda?" @mapa="emit('mapa')" />

    <label class="grupo">
      <span class="etiqueta">Nombre del lugar</span>
      <input v-model="f.nombre" class="campo" maxlength="80" placeholder="Ej.: Parroquia San Roque, Copetín de Doña Rosa" autocomplete="off">
    </label>

    <fieldset class="grupo">
      <legend class="etiqueta">¿Qué se ofrece?</legend>
      <CheckboxGroupRoot v-model="f.tipos" class="casillas" aria-label="Qué se ofrece">
        <CheckboxRoot v-for="t in tipos" :key="t" :value="t" class="casilla">
          <component :is="ICONO_AYUDA[t]" :size="22" aria-hidden="true" />
          {{ NOMBRE_TIPO_AYUDA[t] }}
        </CheckboxRoot>
      </CheckboxGroupRoot>
      <p class="secundario nota-chica">Los albergues los carga solo la moderación, con la fuente oficial.</p>
    </fieldset>

    <label class="grupo">
      <span class="etiqueta">Horario <span class="secundario">(opcional)</span></span>
      <input v-model="f.horario" class="campo" maxlength="80" placeholder="Ej.: todo el día, de 8 a 20" autocomplete="off">
    </label>

    <label class="grupo">
      <span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span>
      <textarea v-model="f.detalle" class="campo" rows="2" maxlength="200" placeholder="Ej.: hay enchufes en la galería, traer cargador" />
    </label>

    <input v-model="web" class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
    <ElegirFoto v-model="foto" />

    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <p class="nota secundario">Si nadie lo confirma en {{ AYUDA.vidaHoras }} horas, el punto se borra solo.</p>
    <BotonEnviar :estado="estadoEnvio" texto="Publicar punto de ayuda" />
  </form>
</template>

<style>
.casillas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.casilla {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 10px 12px;
  border-radius: var(--radio);
  background: var(--fondo-2);
  font-weight: 600;
  font-size: 15px;
  text-align: left;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.casilla:hover {
  background: var(--fondo-3);
}
.casilla[data-state='checked'] {
  background: var(--verde);
  color: #fff;
}
.nota-chica {
  margin: 2px 0 0;
  font-size: 14px;
}
</style>
