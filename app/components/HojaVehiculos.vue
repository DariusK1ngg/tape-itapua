<script setup lang="ts">
import { PhPhoneCall } from '@phosphor-icons/vue'
import type { VehiculoPublico } from '#shared/tipos'
import { NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { TIPOS_VEHICULO, type TipoVehiculo } from '#shared/constantes'
import { telefonosDe, telHref } from '#shared/telefonos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ vehiculos: VehiculoPublico[]; distritoId?: string | null; elegido?: number | null }>()
const emit = defineEmits<{ ofrecer: [] }>()

const tipo = ref<'todos' | TipoVehiculo>('todos')
const alcance = ref<'distrito' | 'todo'>('distrito')
const mios = ref<number[]>([])
onMounted(() => {
  try {
    mios.value = JSON.parse(localStorage.getItem('tape:misVehiculos') ?? '[]')
  } catch {}
})

const nombreDistrito = computed(() => distritoPorId(props.distritoId)?.nombre ?? 'esta zona')
const lista = computed(() => {
  const l = props.vehiculos.filter(
    (v) => (tipo.value === 'todos' || v.tipo === tipo.value) && (alcance.value === 'todo' || !props.distritoId || v.distritos.includes(props.distritoId)),
  )
  // El vehículo que se tocó en el mapa va primero
  return props.elegido ? [...l].sort((a, b) => Number(b.id === props.elegido) - Number(a.id === props.elegido)) : l
})
const bomberos = computed(() => telefonosDe(props.distritoId).find((t) => t.tipo === 'bomberos'))
const tipoTexto = computed({ get: () => tipo.value as string, set: (v) => (tipo.value = v as typeof tipo.value) })
const alcanceTexto = computed({ get: () => alcance.value as string, set: (v) => (alcance.value = v as typeof alcance.value) })
const opcionesTipo = [{ valor: 'todos', texto: 'Todos' }, ...TIPOS_VEHICULO.map((t) => ({ valor: t, texto: NOMBRE_TIPO_VEHICULO[t].replace(' o vehículo grande', '') }))]
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Vehículos y embarcaciones voluntarias" ancha>
    <p class="vehiculos-intro">
      Vecinos que ponen su vehículo para trasladar gente evacuada, llevar donaciones o hacer logística. La ayuda es gratis.
    </p>
    <Opciones v-model="tipoTexto" class="filtro-tipo" etiqueta="Tipo de vehículo" :columnas="4" :opciones="opcionesTipo" />
    <Pestanas
      v-model="alcanceTexto"
      class="filtro-alcance"
      etiqueta="Dónde"
      :opciones="[
        { valor: 'distrito', texto: `Van a ${nombreDistrito}` },
        { valor: 'todo', texto: 'Todo Itapúa' },
      ]"
    />

    <TransitionGroup tag="div" name="lista" class="vehiculos-lista">
      <TarjetaVehiculo v-for="v in lista" :key="v.id" :v="v" :mio="mios.includes(v.id)" />
    </TransitionGroup>
    <p v-if="!lista.length" class="sin-reportes vehiculos-vacio">
      No hay vehículos de ese tipo ofrecidos para {{ alcance === 'todo' ? 'Itapúa' : nombreDistrito }} ahora.
    </p>

    <div class="vehiculos-bomberos">
      <p>
        <strong>¿Tenés una lancha, bote o moto de agua?</strong> Ponela a disposición de los bomberos de tu zona: ellos coordinan los
        rescates en el agua.
      </p>
      <a v-if="bomberos" :href="telHref(bomberos.numero)" class="llamar">
        <PhPhoneCall :size="22" aria-hidden="true" />
        <span class="llamar-nombre">{{ bomberos.nombre }}</span>
        <span class="llamar-tel">{{ bomberos.numero }}</span>
      </a>
      <a v-else href="tel:132" class="llamar">
        <PhPhoneCall :size="22" aria-hidden="true" />
        <span class="llamar-nombre">Bomberos Voluntarios (CBVP)</span>
        <span class="llamar-tel">132</span>
      </a>
    </div>

    <template #pie>
      <button type="button" class="btn btn-tinta pie-ancho" @click="emit('ofrecer')">Ofrecer mi vehículo</button>
    </template>
  </Hoja>
</template>

<style>
.vehiculos-intro {
  margin: 0 0 16px;
}
.filtro-tipo {
  margin-bottom: 8px;
}
.filtro-tipo .opcion {
  justify-content: center;
  min-height: 44px;
  padding: 6px 4px;
  font-size: 14px;
  line-height: 1.2;
  text-align: center;
}
.filtro-alcance {
  margin-bottom: 16px;
}
.vehiculos-lista {
  display: grid;
  gap: 12px;
  position: relative;
}
.vehiculos-vacio {
  margin-top: 4px;
}
.vehiculos-bomberos {
  display: grid;
  gap: 10px;
  margin-top: 24px;
}
.vehiculos-bomberos p {
  margin: 0;
}
.pie-ancho {
  width: 100%;
}
</style>
