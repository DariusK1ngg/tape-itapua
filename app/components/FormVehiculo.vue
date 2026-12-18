<script setup lang="ts">
import { VEHICULO } from '#shared/reglas'
import { CheckboxRoot } from 'reka-ui'
import { PhCheck } from '@phosphor-icons/vue'
import { vehiculoSchema } from '#shared/esquemas'
import { NOMBRE_TIPO_VEHICULO, type VehiculoPublico } from '#shared/tipos'
import { EMBARCACIONES, TIPOS_VEHICULO, type TipoVehiculo } from '#shared/constantes'
import { telefonosDe, telHref } from '#shared/telefonos'
import { ICONO_VEHICULO } from '~/utils/iconos'
import { DISTRITOS } from '~/utils/distritos'
import type { EstadoEnvio } from './BotonEnviar.vue'

const emit = defineEmits<{ mapa: []; listo: [] }>()
const { lugar } = useReporte()
const { enviar } = useEnvios()

const f = useState('form:vehiculo', () => ({
  tipo: undefined as TipoVehiculo | undefined,
  capacidad: '',
  zona: '',
  distritos: [] as string[],
  horario: '',
  contacto: 'whatsapp' as 'whatsapp' | 'llamada',
  telefono: '',
  gratis: false,
}))
const web = ref('')
const estadoEnvio = ref<EstadoEnvio>('listo')
const foto = ref<Blob | null>(null)
const error = ref<string | null>(null)
const tipos = TIPOS_VEHICULO.map((t) => ({ valor: t, texto: NOMBRE_TIPO_VEHICULO[t], icono: ICONO_VEHICULO[t] }))
const esAgua = computed(() => !!f.value.tipo && EMBARCACIONES.includes(f.value.tipo))
const distritoLugar = computed(() => (lugar.value ? distritoEn(lugar.value.lat, lugar.value.lng)?.id : null))
const bomberos = computed(() => telefonosDe(distritoLugar.value ?? '0701').find((t) => t.tipo === 'bomberos'))

function alternarDistrito(id: string) {
  const l = f.value.distritos
  f.value.distritos = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]
}

async function mandar() {
  error.value = null
  const cuerpo = {
    dispositivo: useDispositivo(),
    tipo: f.value.tipo,
    capacidad: f.value.capacidad,
    zona: f.value.zona,
    distritos: f.value.distritos,
    horario: f.value.horario,
    contacto: f.value.contacto,
    telefono: f.value.telefono,
    lat: lugar.value?.lat,
    lng: lugar.value?.lng,
    gratis: f.value.gratis,
    web: web.value || undefined,
  }
  if (!f.value.tipo) return void (error.value = 'Elegí el tipo de vehículo.')
  const v = vehiculoSchema.safeParse(cuerpo)
  if (!v.success) return void (error.value = v.error.issues[0]?.message ?? 'Revisá los datos.')
  estadoEnvio.value = 'enviando'
  const r = await enviar('/api/vehiculos', cuerpo)
  const mensajeFoto = r.tipo === 'error' ? null : await fotoDespues('vehiculo', foto.value, r, r.tipo === 'enviado' ? r.datos.vehiculo?.id : undefined)
  if (r.tipo === 'error') {
    estadoEnvio.value = 'listo'
    error.value = r.mensaje
    return
  }
  // Se recuerda en este celular para poder renovarlo con un toque
  if (r.tipo === 'enviado' && r.datos.vehiculo) {
    const mios = JSON.parse(localStorage.getItem('tape:misVehiculos') ?? '[]') as number[]
    localStorage.setItem('tape:misVehiculos', JSON.stringify([...mios, (r.datos.vehiculo as VehiculoPublico).id].slice(-10)))
  }
  estadoEnvio.value = r.tipo
  setTimeout(() => {
    f.value = { ...f.value, gratis: false }
    estadoEnvio.value = 'listo'
    foto.value = null
    if (mensajeFoto) avisarEnMapa(mensajeFoto)
    emit('listo')
  }, r.tipo === 'pendiente' ? 2600 : 1400)
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="mandar">
    <fieldset class="grupo">
      <legend class="etiqueta">¿Qué vehículo ofrecés?</legend>
      <Opciones v-model="f.tipo" etiqueta="Tipo de vehículo" :opciones="tipos" :columnas="2" />
    </fieldset>

    <Despliegue :abierto="esAgua">
      <div class="aviso-peligro">
        <p class="aviso-peligro-texto">
          Los rescates en corriente los coordinan los bomberos. Si tenés una embarcación, ofrecésela primero a ellos.
          Acá sirve para traslados de gente evacuada, donaciones y logística.
        </p>
        <a v-if="bomberos" :href="telHref(bomberos.numero)" class="llamar">
          <span class="llamar-nombre">{{ bomberos.nombre }}</span>
          <span class="llamar-tel">{{ bomberos.numero }}</span>
        </a>
      </div>
    </Despliegue>

    <label class="grupo">
      <span class="etiqueta">¿Cuánto lleva?</span>
      <input v-model="f.capacidad" class="campo" maxlength="60" placeholder="Ej.: 4 personas, o 1500 kg de carga" autocomplete="off">
    </label>

    <label class="grupo">
      <span class="etiqueta">¿Hasta dónde podés ir?</span>
      <input v-model="f.zona" class="campo" maxlength="120" placeholder="Ej.: Encarnación, Cambyretá y la PY06 hasta el km 20" autocomplete="off">
    </label>

    <fieldset class="grupo">
      <legend class="etiqueta">Distritos</legend>
      <div class="distritos-elegir" role="group" aria-label="Distritos donde podés ir">
        <CheckboxRoot
          v-for="d in DISTRITOS"
          :key="d.id"
          :model-value="f.distritos.includes(d.id)"
          class="chip"
          @update:model-value="alternarDistrito(d.id)"
        >
          {{ d.nombre }}
        </CheckboxRoot>
      </div>
    </fieldset>

    <label class="grupo">
      <span class="etiqueta">¿En qué horario?</span>
      <input v-model="f.horario" class="campo" maxlength="80" placeholder="Ej.: de 6 a 18, o cualquier hora" autocomplete="off">
    </label>

    <fieldset class="grupo">
      <legend class="etiqueta">¿Cómo te contactan?</legend>
      <Opciones
        v-model="f.contacto"
        etiqueta="Forma de contacto"
        :opciones="[
          { valor: 'whatsapp', texto: 'WhatsApp' },
          { valor: 'llamada', texto: 'Llamada' },
        ]"
      />
      <input v-model="f.telefono" class="campo" type="tel" inputmode="tel" maxlength="20" placeholder="0981 123 456" autocomplete="tel" aria-label="Tu número">
      <p class="secundario nota-chica">Tu número no se ve en el mapa ni en la lista. Aparece solo cuando alguien toca "contactar".</p>
    </fieldset>

    <div class="grupo">
      <LugarReporte pregunta="¿Desde dónde salís? (opcional)" @mapa="emit('mapa')" />
      <p class="secundario nota-chica">Sirve para que el vehículo aparezca en el mapa. Se muestra a 1 km, nunca tu casa exacta.</p>
    </div>

    <CheckboxRoot v-model="f.gratis" class="acepto">
      <span class="acepto-caja" aria-hidden="true"><PhCheck v-if="f.gratis" :size="18" /></span>
      <span>Ofrezco esta ayuda gratis. Entiendo que si cobro o no respondo, los vecinos pueden denunciarlo y se oculta.</span>
    </CheckboxRoot>

    <input v-model="web" class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
    <ElegirFoto v-model="foto" />

    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <p class="nota secundario">El ofrecimiento dura {{ VEHICULO.vidaHoras }} horas. Lo renovás con un toque desde este mismo celular.</p>
    <BotonEnviar :estado="estadoEnvio" texto="Publicar mi vehículo" />
  </form>
</template>

<style>
.distritos-elegir {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 10px;
  background: var(--fondo-2);
  font-size: 14px;
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.chip:hover {
  background: var(--fondo-3);
}
.chip[data-state='checked'] {
  background: var(--verde);
  color: #fff;
}
.acepto {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  text-align: left;
  font-size: 15px;
}
.acepto-caja {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--fondo-2);
  color: #fff;
  transition: background-color var(--t-corta) var(--ease);
}
.acepto[data-state='checked'] .acepto-caja {
  background: var(--verde);
}
</style>
