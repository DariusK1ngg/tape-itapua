<script setup lang="ts">
import { PhPhoneCall, PhWhatsappLogo } from '@phosphor-icons/vue'
import type { VehiculoPublico } from '#shared/tipos'
import { NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { faltaTexto, haceTexto, VEHICULO } from '#shared/reglas'
import { EMBARCACIONES, MOTIVOS_DENUNCIA } from '#shared/constantes'
import { ICONO_VEHICULO } from '~/utils/iconos'

const props = defineProps<{ v: VehiculoPublico; mio: boolean }>()
const ahora = useAhora()
const { enviar } = useEnvios()

const telefono = ref<string | null>(null)
const pidiendo = ref(false)
const error = ref<string | null>(null)
const denunciando = ref(false)
const denunciado = ref(false)
const renovado = ref(false)

const fotos = useFotos('vehiculo', () => props.v.id)
const distritos = computed(() => props.v.distritos.map((d) => distritoPorId(d)?.nombre).filter(Boolean).join(', '))
const enlace = computed(() => {
  if (!telefono.value) return null
  const n = telefono.value.replace(/^0/, '595')
  return props.v.contacto === 'whatsapp' ? `https://wa.me/${n}` : `tel:${telefono.value}`
})
const ver = (n: string) => (n.startsWith('09') ? `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}` : n)

// El teléfono se pide recién acá: no viaja en el mapa ni en la lista
async function contactar() {
  if (telefono.value) return
  pidiendo.value = true
  error.value = null
  try {
    const r = await $fetch<{ telefono: string }>(`/api/vehiculos/${props.v.id}/contacto`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'tape' },
      body: { dispositivo: useDispositivo() },
    })
    telefono.value = r.telefono
  } catch (e) {
    error.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'No se pudo traer el contacto. Revisá la señal.'
  } finally {
    pidiendo.value = false
  }
}

async function denunciar(motivo: (typeof MOTIVOS_DENUNCIA)[number]) {
  const r = await enviar(`/api/vehiculos/${props.v.id}/denuncia`, { dispositivo: useDispositivo(), motivo })
  if (r.tipo === 'error') error.value = r.mensaje
  else denunciado.value = true
  denunciando.value = false
}

async function renovar() {
  const r = await enviar(`/api/vehiculos/${props.v.id}/renovar`, { dispositivo: useDispositivo() })
  if (r.tipo === 'error') error.value = r.mensaje
  else renovado.value = true
}
</script>

<template>
  <article class="vehiculo">
    <div class="vehiculo-cabeza">
      <span class="vehiculo-icono" aria-hidden="true"><component :is="ICONO_VEHICULO[v.tipo]" :size="26" /></span>
      <div>
        <p class="vehiculo-tipo">{{ NOMBRE_TIPO_VEHICULO[v.tipo] }}</p>
        <p class="secundario vehiculo-sub">{{ v.capacidad }}</p>
      </div>
    </div>
    <FotosAviso :ids="fotos" :titulo="NOMBRE_TIPO_VEHICULO[v.tipo]" />
    <dl class="vehiculo-datos">
      <div><dt>Va a</dt><dd>{{ v.zona }}<span v-if="distritos" class="secundario"> ({{ distritos }})</span></dd></div>
      <div><dt>Horario</dt><dd>{{ v.horario }}</dd></div>
    </dl>
    <p class="secundario vehiculo-pie">
      {{ v.verificado ? 'Verificado por la moderación.' : 'Sin verificar.' }}
      Publicado {{ haceTexto(v.renovado, ahora) }}, vence {{ faltaTexto(v.vence, ahora) }}.
    </p>

    <p v-if="EMBARCACIONES.includes(v.tipo)" class="vehiculo-agua">
      Para traslados y donaciones. Los rescates en corriente los coordinan los bomberos: llamá al 911.
    </p>

    <div class="vehiculo-acciones">
      <a v-if="enlace" :href="enlace" class="btn btn-tinta" target="_blank" rel="noopener noreferrer">
        <PhWhatsappLogo v-if="v.contacto === 'whatsapp'" :size="22" aria-hidden="true" />
        <PhPhoneCall v-else :size="22" aria-hidden="true" />
        {{ ver(telefono!) }}
      </a>
      <button v-else type="button" class="btn btn-tinta" :disabled="pidiendo" @click="contactar">
        {{ pidiendo ? 'Buscando…' : v.contacto === 'whatsapp' ? 'Contactar por WhatsApp' : 'Contactar por llamada' }}
      </button>
      <button v-if="mio" type="button" class="btn btn-suave" :disabled="renovado" @click="renovar">
        {{ renovado ? `Renovado por ${VEHICULO.vidaHoras} h` : 'Sigo disponible' }}
      </button>
      <button v-else-if="!denunciado" type="button" class="btn btn-suave" :aria-expanded="denunciando" @click="denunciando = !denunciando">
        Denunciar
      </button>
      <p v-else class="secundario vehiculo-msg" role="status">Recibimos tu denuncia.</p>
    </div>
    <Despliegue :abierto="denunciando && !denunciado">
      <div class="vehiculo-denuncia">
        <p class="etiqueta-chica">¿Qué pasó?</p>
        <button type="button" class="btn btn-suave" @click="denunciar('cobra')">Cobra por la ayuda</button>
        <button type="button" class="btn btn-suave" @click="denunciar('no_responde')">No responde</button>
        <button type="button" class="btn btn-suave" @click="denunciar('otro')">Otra cosa</button>
      </div>
    </Despliegue>
    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
  </article>
</template>

<style>
.vehiculo {
  display: grid;
  gap: 12px;
  padding: 16px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.vehiculo-cabeza {
  display: flex;
  gap: 12px;
  align-items: center;
}
.vehiculo-icono {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--superficie);
  box-shadow: var(--sombra-baja);
}
.vehiculo-tipo {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.vehiculo-sub,
.vehiculo-pie,
.vehiculo-msg {
  margin: 0;
}
.vehiculo-pie {
  font-size: 14px;
}
.vehiculo-datos {
  margin: 0;
  display: grid;
  gap: 6px;
}
.vehiculo-datos div {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 8px;
}
.vehiculo-datos dt {
  color: var(--tinta-suave);
}
.vehiculo-datos dd {
  margin: 0;
}
.vehiculo-agua {
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #fff3cc;
  font-size: 15px;
}
.vehiculo-acciones {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  align-items: center;
}
.vehiculo-acciones .btn {
  padding: 0 16px;
  font-size: 16px;
}
.vehiculo-denuncia {
  display: grid;
  gap: 8px;
  padding-top: 4px;
}
</style>
