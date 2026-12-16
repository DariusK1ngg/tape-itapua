<script setup lang="ts">
import { PhCaretRight } from '@phosphor-icons/vue'
import { haceTexto } from '#shared/reglas'
import type { HogarPublico } from '#shared/tipos'

const props = defineProps<{ hogares: HogarPublico[]; conLugar?: boolean }>()
const emit = defineEmits<{ elegir: [id: number] }>()
const ahora = useAhora()
const { nombres, pedir } = useBarrios()
watch(() => props.conLugar && props.hogares.map((h) => h.b), (b) => b && pedir(b), { immediate: true })

function lugar(h: HogarPublico) {
  const d = distritoPorId(h.d)?.nombre
  return [h.b ? nombres.value[h.b] : null, d].filter(Boolean).join(', ')
}

// Solo lo que está mal: es lo que mira quien quiere ayudar
function problemas(h: HogarPublico) {
  return [
    h.luz ? null : 'sin luz',
    h.agua === 'no' ? 'sin agua' : h.agua === 'poca' ? 'poca agua' : null,
    h.aguaCasa === 'adentro' ? 'agua adentro de la casa' : h.aguaCasa === 'calle' ? 'agua en la calle' : null,
    h.senal === 'sin' ? 'sin señal' : null,
  ].filter(Boolean).join(', ')
}
</script>

<template>
  <TransitionGroup tag="ul" name="lista" class="comentarios" role="list">
    <li v-for="h in hogares" :key="h.id">
      <button type="button" class="comentario" @click="emit('elegir', h.id)">
        <span class="comentario-texto">
          <span class="comentario-cita">{{ h.comentario ? `“${h.comentario}”` : 'Dejó su número para que la contacten' }}</span>
          <span class="secundario">
            <template v-if="conLugar && lugar(h)">{{ lugar(h) }} · </template>{{ haceTexto(h.t, ahora) }}<template v-if="problemas(h)"> · {{ problemas(h) }}</template><template v-if="h.comentario && h.contacto"> · dejó un número</template>
          </span>
        </span>
        <PhCaretRight :size="18" aria-hidden="true" />
      </button>
    </li>
  </TransitionGroup>
</template>

<style>
.comentarios {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.comentario {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px 12px 16px;
  border-radius: var(--radio);
  background: var(--fondo-2);
  text-align: left;
  transition: background-color var(--t-corta) var(--ease);
}
.comentario:hover {
  background: var(--fondo-3);
}
.comentario > svg {
  flex: none;
  color: var(--tinta-suave);
}
.comentario-texto {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.comentario-cita {
  font-size: 16px;
}
.comentario-texto .secundario {
  font-size: 14px;
}
</style>
