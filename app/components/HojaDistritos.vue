<script setup lang="ts">
import { PhMagnifyingGlass } from '@phosphor-icons/vue'
import type { Distrito } from '~/utils/distritos'
import { DISTRITOS } from '~/utils/distritos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ actual?: string | null; conteo: Record<string, number> }>()
const emit = defineEmits<{ elegir: [d: Distrito | null] }>()
const filtro = ref('')

const sinTilde = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const lista = computed(() => {
  const f = sinTilde(filtro.value.trim())
  return DISTRITOS.filter((d) => !f || sinTilde(d.nombre).includes(f))
})

const total = computed(() => Object.values(props.conteo).reduce((a, b) => a + b, 0))

function elegir(d: Distrito | null) {
  emit('elegir', d)
  abierto.value = false
  filtro.value = ''
}
</script>

<template>
  <Hoja v-model:abierto="abierto" titulo="Ir a un distrito" fija>
    <label class="buscar">
      <PhMagnifyingGlass :size="22" aria-hidden="true" />
      <span class="solo-lector">Buscar distrito</span>
      <input v-model="filtro" class="campo buscar-campo" type="search" placeholder="Hohenau, Cambyretá, Coronel Bogado…" autocomplete="off">
    </label>
    <ul class="distritos" role="list">
      <li v-if="!filtro.trim()">
        <button type="button" class="distrito" :aria-current="!props.actual ? 'true' : undefined" @click="elegir(null)">
          <span>Todos los distritos</span>
          <span v-if="total" class="distrito-conteo">{{ total === 1 ? '1 tramo con problemas' : `${total} tramos con problemas` }}</span>
        </button>
      </li>
      <li v-for="d in lista" :key="d.id">
        <button type="button" class="distrito" :aria-current="d.id === props.actual ? 'true' : undefined" @click="elegir(d)">
          <span>{{ d.nombre }}</span>
          <span v-if="conteo[d.id]" class="distrito-conteo">
            {{ conteo[d.id] === 1 ? '1 tramo con problemas' : `${conteo[d.id]} tramos con problemas` }}
          </span>
        </button>
      </li>
    </ul>
    <p v-if="!lista.length" class="secundario">No hay un distrito de Itapúa con ese nombre.</p>
  </Hoja>
</template>

<style>
.buscar {
  position: relative;
  display: block;
  margin-bottom: 12px;
}
.buscar > svg {
  position: absolute;
  left: 14px;
  top: 15px;
  color: var(--tinta-suave);
}
.buscar-campo {
  padding-left: 46px;
}
.distritos {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
}
.distrito {
  display: flex;
  width: 100%;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 14px;
  border-radius: var(--radio);
  text-align: left;
  font-size: 17px;
  transition: background-color var(--t-corta) var(--ease);
}
.distrito:hover {
  background: var(--fondo-2);
}
.distrito[aria-current='true'] {
  background: var(--fondo-2);
  font-weight: 600;
}
.distrito-conteo {
  font-size: 14px;
  font-weight: 600;
  color: #7a5200;
  white-space: nowrap;
}
</style>
