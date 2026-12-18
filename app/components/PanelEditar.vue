<script setup lang="ts">
import {
  FUENTES_OFICIALES, LUZ_DESDE, OPERADORAS, TIPOS_AYUDA, TIPOS_OFICIAL, TIPOS_RUTA, TIPOS_VEHICULO,
  type TipoAyuda, type TipoOficial, type TipoRuta, type TipoVehiculo,
} from '#shared/constantes'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA, NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { faltaTexto, HORA } from '#shared/reglas'
import { ICONO_OFICIAL, ICONO_RUTA, ICONO_VEHICULO } from '~/utils/iconos'

export type ItemEditable =
  | { objeto: 'ruta'; id: number; tipo: TipoRuta; comentario: string | null; vence: string }
  | { objeto: 'ayuda'; id: number; nombre: string; tipos: TipoAyuda[]; detalle: string | null; horario: string | null; vence: string }
  | { objeto: 'vehiculo'; id: number; tipo: TipoVehiculo; capacidad: string; zona: string; horario: string; contacto: 'whatsapp' | 'llamada'; telefono: string; vence: string }
  | { objeto: 'hogar'; id: number; luz: boolean; luzDesde: string | null; agua: 'si' | 'poca' | 'no'; aguaCasa: 'no' | 'calle' | 'adentro'; senal: 'buena' | 'intermitente' | 'sin'; operadora: (typeof OPERADORAS)[number]; comentario: string | null; telefono?: string | null; vence: string }
  | { objeto: 'oficial'; id: number; tipo: TipoOficial; titulo: string; detalle: string | null; fuente: string; fuenteUrl: string; vence: string }
  | { objeto: 'riesgo'; id: number; nombre: string; detalle: string; fuente: string }

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ item: ItemEditable | null; guardando: boolean; error: string | null }>()
const emit = defineEmits<{ guardar: [payload: Record<string, unknown>] }>()

const TITULOS: Record<ItemEditable['objeto'], string> = {
  ruta: 'Editar aviso de ruta',
  ayuda: 'Editar punto de ayuda',
  vehiculo: 'Editar vehículo',
  hogar: 'Editar reporte de hogar',
  oficial: 'Editar aviso oficial',
  riesgo: 'Editar punto de riesgo',
}
const DURACIONES = [
  { valor: 'igual', texto: 'Como está' }, { valor: '6', texto: '6 h' }, { valor: '12', texto: '12 h' },
  { valor: '48', texto: '2 días' }, { valor: '72', texto: '3 días' }, { valor: '168', texto: '1 semana' },
]
const ahora = useAhora()
const vence = computed(() => (props.item && 'vence' in props.item ? props.item.vence : null))
const textoVence = computed(() => {
  if (!vence.value) return ''
  if (d.horas === 'igual') {
    return new Date(vence.value) > ahora.value ? `Ahora se borra solo ${faltaTexto(vence.value, ahora.value)}.` : 'Ya venció.'
  }
  const fin = new Date(ahora.value.getTime() + Number(d.horas) * HORA)
  return `Se va a ver hasta el ${fin.toLocaleString('es-PY', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Asuncion' })}.`
})
const titulo = computed(() => (props.item ? TITULOS[props.item.objeto] : 'Editar'))

const d = reactive({
  tipoRuta: 'agua' as TipoRuta,
  comentario: '',
  nombre: '',
  tiposAyuda: [] as TipoAyuda[],
  detalle: '',
  horario: '',
  tipoVehiculo: 'camioneta' as TipoVehiculo,
  capacidad: '',
  zona: '',
  contacto: 'whatsapp' as 'whatsapp' | 'llamada',
  telefono: '',
  quitarTelefono: false,
  horas: 'igual',
  luz: 'si' as 'si' | 'no',
  luzDesde: 'hoy' as (typeof LUZ_DESDE)[number],
  agua: 'si' as 'si' | 'poca' | 'no',
  aguaCasa: 'no' as 'no' | 'calle' | 'adentro',
  senal: 'buena' as 'buena' | 'intermitente' | 'sin',
  operadora: 'Tigo' as (typeof OPERADORAS)[number],
  tipoOficial: 'alerta' as TipoOficial,
  tituloOficial: '',
  fuente: 'COE' as string,
  fuenteUrl: '',
})

watch(() => props.item, (it) => {
  if (!it) return
  d.horas = 'igual'
  if (it.objeto === 'ruta') {
    d.tipoRuta = it.tipo
    d.comentario = it.comentario ?? ''
  } else if (it.objeto === 'ayuda') {
    d.nombre = it.nombre
    d.tiposAyuda = [...it.tipos]
    d.detalle = it.detalle ?? ''
    d.horario = it.horario ?? ''
  } else if (it.objeto === 'vehiculo') {
    d.tipoVehiculo = it.tipo
    d.capacidad = it.capacidad
    d.zona = it.zona
    d.horario = it.horario
    d.contacto = it.contacto
    d.telefono = it.telefono
  } else if (it.objeto === 'hogar') {
    d.luz = it.luz ? 'si' : 'no'
    d.luzDesde = (LUZ_DESDE.includes(it.luzDesde as (typeof LUZ_DESDE)[number]) ? it.luzDesde : 'hoy') as (typeof LUZ_DESDE)[number]
    d.agua = it.agua
    d.aguaCasa = it.aguaCasa
    d.senal = it.senal
    d.operadora = it.operadora
    d.comentario = it.comentario ?? ''
    d.quitarTelefono = false
  } else if (it.objeto === 'oficial') {
    d.tipoOficial = it.tipo
    d.tituloOficial = it.titulo
    d.detalle = it.detalle ?? ''
    d.fuente = it.fuente
    d.fuenteUrl = it.fuenteUrl
  } else if (it.objeto === 'riesgo') {
    d.nombre = it.nombre
    d.detalle = it.detalle
    d.fuente = it.fuente
  }
}, { immediate: true })

function alternarTipoAyuda(t: TipoAyuda) {
  const i = d.tiposAyuda.indexOf(t)
  if (i >= 0) {
    if (d.tiposAyuda.length > 1) d.tiposAyuda.splice(i, 1)
  } else {
    d.tiposAyuda.push(t)
  }
}

function enviar() {
  if (!props.item || props.guardando) return
  const { objeto, id } = props.item
  const horas = d.horas === 'igual' ? undefined : Number(d.horas)
  if (objeto === 'ruta') {
    emit('guardar', { objeto, id, horas, tipo: d.tipoRuta, comentario: d.comentario })
  } else if (objeto === 'ayuda') {
    emit('guardar', { objeto, id, horas, nombre: d.nombre, tipos: d.tiposAyuda, detalle: d.detalle, horario: d.horario })
  } else if (objeto === 'vehiculo') {
    emit('guardar', {
      objeto, id, horas, tipo: d.tipoVehiculo, capacidad: d.capacidad, zona: d.zona,
      horario: d.horario, contacto: d.contacto, telefono: d.telefono,
    })
  } else if (objeto === 'hogar') {
    emit('guardar', {
      objeto, id, horas, luz: d.luz === 'si', luzDesde: d.luz === 'si' ? null : d.luzDesde,
      agua: d.agua, aguaCasa: d.aguaCasa, senal: d.senal, operadora: d.operadora, comentario: d.comentario,
      quitarTelefono: d.quitarTelefono || undefined,
    })
  } else if (objeto === 'oficial') {
    emit('guardar', {
      objeto, id, horas, tipo: d.tipoOficial, titulo: d.tituloOficial, detalle: d.detalle,
      fuente: d.fuente, fuenteUrl: d.fuenteUrl,
    })
  } else {
    emit('guardar', { objeto, id, nombre: d.nombre, detalle: d.detalle, fuente: d.fuente })
  }
}

const tipoRutaTexto = computed({ get: () => d.tipoRuta as string, set: (v) => (d.tipoRuta = v as TipoRuta) })
const tipoVehiculoTexto = computed({ get: () => d.tipoVehiculo as string, set: (v) => (d.tipoVehiculo = v as TipoVehiculo) })
const contactoTexto = computed({ get: () => d.contacto as string, set: (v) => (d.contacto = v as 'whatsapp' | 'llamada') })
const tipoOficialTexto = computed({ get: () => d.tipoOficial as string, set: (v) => (d.tipoOficial = v as TipoOficial) })
const luzTexto = computed({ get: () => d.luz as string, set: (v) => (d.luz = v as 'si' | 'no') })
const luzDesdeTexto = computed({ get: () => d.luzDesde as string, set: (v) => (d.luzDesde = v as (typeof LUZ_DESDE)[number]) })
const aguaTexto = computed({ get: () => d.agua as string, set: (v) => (d.agua = v as 'si' | 'poca' | 'no') })
const aguaCasaTexto = computed({ get: () => d.aguaCasa as string, set: (v) => (d.aguaCasa = v as 'no' | 'calle' | 'adentro') })
const senalTexto = computed({ get: () => d.senal as string, set: (v) => (d.senal = v as 'buena' | 'intermitente' | 'sin') })
const operadoraTexto = computed({ get: () => d.operadora as string, set: (v) => (d.operadora = v as (typeof OPERADORAS)[number]) })
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="titulo" ancha>
    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>

    <form v-if="item" id="form-editar-mod" class="form editar-form" @submit.prevent="enviar">
      <template v-if="item.objeto === 'ruta'">
        <div class="grupo">
          <span class="etiqueta">Tipo de problema</span>
          <Opciones
            v-model="tipoRutaTexto"
            etiqueta="Tipo de problema"
            :columnas="1"
            :opciones="TIPOS_RUTA.map((t) => ({ valor: t, texto: NOMBRE_TIPO_RUTA[t], icono: ICONO_RUTA[t] }))"
          />
        </div>
        <label class="grupo">
          <span class="etiqueta">Comentario <span class="secundario">(opcional)</span></span>
          <textarea v-model="d.comentario" class="campo" rows="3" maxlength="140" />
        </label>
      </template>

      <template v-else-if="item.objeto === 'ayuda'">
        <label class="grupo">
          <span class="etiqueta">Nombre</span>
          <input v-model="d.nombre" class="campo" minlength="3" maxlength="80" required>
        </label>
        <div class="grupo">
          <span class="etiqueta">Qué ofrece</span>
          <div class="editar-chips" role="group" aria-label="Qué ofrece">
            <button
              v-for="t in TIPOS_AYUDA"
              :key="t"
              type="button"
              class="editar-chip"
              :aria-pressed="d.tiposAyuda.includes(t)"
              @click="alternarTipoAyuda(t)"
            >
              {{ NOMBRE_TIPO_AYUDA[t] }}
            </button>
          </div>
        </div>
        <label class="grupo">
          <span class="etiqueta">Horario <span class="secundario">(opcional)</span></span>
          <input v-model="d.horario" class="campo" maxlength="80">
        </label>
        <label class="grupo">
          <span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span>
          <textarea v-model="d.detalle" class="campo" rows="3" maxlength="200" />
        </label>
      </template>

      <template v-else-if="item.objeto === 'vehiculo'">
        <div class="grupo">
          <span class="etiqueta">Tipo</span>
          <Opciones
            v-model="tipoVehiculoTexto"
            etiqueta="Tipo de vehículo"
            :columnas="2"
            :opciones="TIPOS_VEHICULO.map((t) => ({ valor: t, texto: NOMBRE_TIPO_VEHICULO[t], icono: ICONO_VEHICULO[t] }))"
          />
        </div>
        <label class="grupo">
          <span class="etiqueta">Capacidad</span>
          <input v-model="d.capacidad" class="campo" minlength="1" maxlength="60" required>
        </label>
        <label class="grupo">
          <span class="etiqueta">Zona</span>
          <input v-model="d.zona" class="campo" minlength="3" maxlength="120" required>
        </label>
        <label class="grupo">
          <span class="etiqueta">Horario</span>
          <input v-model="d.horario" class="campo" minlength="2" maxlength="80" required>
        </label>
        <div class="grupo">
          <span class="etiqueta">Contacto</span>
          <Opciones
            v-model="contactoTexto"
            etiqueta="Medio de contacto"
            :opciones="[{ valor: 'whatsapp', texto: 'WhatsApp' }, { valor: 'llamada', texto: 'Llamada' }]"
          />
        </div>
        <label class="grupo">
          <span class="etiqueta">Teléfono</span>
          <input v-model="d.telefono" class="campo" type="tel" required>
        </label>
      </template>

      <template v-else-if="item.objeto === 'hogar'">
        <div class="grupo">
          <span class="etiqueta">Luz</span>
          <Opciones v-model="luzTexto" etiqueta="Luz" :opciones="[{ valor: 'si', texto: 'Hay luz' }, { valor: 'no', texto: 'Sin luz' }]" />
        </div>
        <Despliegue :abierto="d.luz === 'no'">
          <div class="grupo">
            <span class="etiqueta">Sin luz desde</span>
            <Opciones
              v-model="luzDesdeTexto"
              etiqueta="Sin luz desde"
              :opciones="[{ valor: 'horas', texto: 'Horas' }, { valor: 'hoy', texto: 'Hoy' }, { valor: 'ayer', texto: 'Ayer' }, { valor: 'dias', texto: 'Días' }]"
            />
          </div>
        </Despliegue>
        <div class="grupo">
          <span class="etiqueta">Agua</span>
          <Opciones v-model="aguaTexto" etiqueta="Agua" :opciones="[{ valor: 'si', texto: 'Normal' }, { valor: 'poca', texto: 'Poca' }, { valor: 'no', texto: 'Sin agua' }]" />
        </div>
        <div class="grupo">
          <span class="etiqueta">Agua de inundación</span>
          <Opciones v-model="aguaCasaTexto" etiqueta="Agua de inundación" :opciones="[{ valor: 'no', texto: 'No' }, { valor: 'calle', texto: 'En la calle' }, { valor: 'adentro', texto: 'Adentro' }]" />
        </div>
        <div class="grupo">
          <span class="etiqueta">Señal</span>
          <Opciones v-model="senalTexto" etiqueta="Señal" :opciones="[{ valor: 'buena', texto: 'Buena' }, { valor: 'intermitente', texto: 'Va y viene' }, { valor: 'sin', texto: 'Sin señal' }]" />
        </div>
        <div class="grupo">
          <span class="etiqueta">Operadora</span>
          <Opciones v-model="operadoraTexto" etiqueta="Operadora" :opciones="OPERADORAS.map((o) => ({ valor: o, texto: o }))" />
        </div>
        <label class="grupo">
          <span class="etiqueta">Comentario <span class="secundario">(opcional)</span></span>
          <textarea v-model="d.comentario" class="campo" rows="3" maxlength="140" />
        </label>
        <label v-if="item.telefono" class="editar-quitar">
          <input v-model="d.quitarTelefono" type="checkbox">
          <span>Borrar el número de contacto ({{ item.telefono }})</span>
        </label>
      </template>

      <template v-else-if="item.objeto === 'oficial'">
        <div class="grupo">
          <span class="etiqueta">Tipo</span>
          <Opciones
            v-model="tipoOficialTexto"
            etiqueta="Tipo de aviso oficial"
            :columnas="2"
            :opciones="TIPOS_OFICIAL.map((t) => ({ valor: t, texto: NOMBRE_TIPO_OFICIAL[t], icono: ICONO_OFICIAL[t] }))"
          />
        </div>
        <label class="grupo">
          <span class="etiqueta">Título</span>
          <input v-model="d.tituloOficial" class="campo" minlength="5" maxlength="120" required>
        </label>
        <label class="grupo">
          <span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span>
          <textarea v-model="d.detalle" class="campo" rows="3" maxlength="400" />
        </label>
        <label class="grupo">
          <span class="etiqueta">Fuente</span>
          <select v-model="d.fuente" class="campo">
            <option v-for="f in FUENTES_OFICIALES" :key="f">{{ f }}</option>
          </select>
        </label>
        <label class="grupo">
          <span class="etiqueta">Enlace a la publicación oficial</span>
          <input v-model="d.fuenteUrl" class="campo" type="url" required>
        </label>
      </template>

      <template v-else-if="item.objeto === 'riesgo'">
        <label class="grupo">
          <span class="etiqueta">Nombre</span>
          <input v-model="d.nombre" class="campo" minlength="3" maxlength="120" required>
        </label>
        <label class="grupo">
          <span class="etiqueta">Detalle</span>
          <textarea v-model="d.detalle" class="campo" rows="3" maxlength="400" />
        </label>
        <label class="grupo">
          <span class="etiqueta">Fuente</span>
          <input v-model="d.fuente" class="campo" maxlength="200">
        </label>
      </template>
      <div v-if="vence" class="grupo">
        <span class="etiqueta">Cuánto más se ve</span>
        <Opciones v-model="d.horas" etiqueta="Cuánto más se ve" :columnas="3" :opciones="DURACIONES" />
        <p class="secundario editar-vence" aria-live="polite">{{ textoVence }}</p>
      </div>
    </form>

    <template #pie>
      <div class="editar-pie">
        <button type="button" class="btn btn-suave" :disabled="guardando" @click="abierto = false">Cancelar</button>
        <button type="submit" form="form-editar-mod" class="btn btn-tinta" :disabled="guardando">
          {{ guardando ? 'Guardando…' : 'Guardar cambios' }}
        </button>
      </div>
    </template>
  </Hoja>
</template>

<style>
.editar-form {
  gap: 18px;
}
.editar-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.editar-chip {
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--radio);
  background: var(--fondo-2);
  color: var(--tinta);
  font-size: 15px;
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.editar-chip:hover {
  background: var(--fondo-3);
}
.editar-chip[aria-pressed='true'] {
  background: var(--verde);
  color: var(--superficie);
}
.editar-chip[aria-pressed='true']:hover {
  background: var(--verde-oscuro);
}
.editar-pie {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 10px;
}
.editar-pie .btn {
  min-height: 48px;
  font-size: 16px;
}
</style>

<style>
.editar-vence {
  margin: 0;
  font-size: 14px;
}
.editar-quitar {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}
.editar-quitar input {
  width: 22px;
  height: 22px;
  accent-color: var(--verde);
}
</style>
