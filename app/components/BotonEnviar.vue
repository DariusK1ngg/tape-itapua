<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { PhCheck, PhCloudArrowUp } from '@phosphor-icons/vue'

export type EstadoEnvio = 'listo' | 'enviando' | 'enviado' | 'pendiente'

const props = defineProps<{ estado: EstadoEnvio; texto: string; deshabilitado?: boolean }>()

const textos = computed(() => ({
  listo: props.texto,
  enviando: 'Enviando…',
  enviado: 'Enviado',
  pendiente: 'Guardado. Se envía cuando vuelva la señal',
}))
const reducir = useReducirMovimiento()
</script>

<template>
  <button
    type="submit"
    class="btn btn-tinta enviar"
    :class="`es-${estado}`"
    :disabled="deshabilitado || estado === 'enviando'"
    :aria-busy="estado === 'enviando'"
  >
    <AnimatePresence mode="wait" :initial="false">
      <motion.span
        :key="estado"
        class="enviar-texto"
        :initial="reducir ? { opacity: 0 } : { opacity: 0, y: 8 }"
        :animate="{ opacity: 1, y: 0 }"
        :exit="reducir ? { opacity: 0 } : { opacity: 0, y: -8 }"
        :transition="{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }"
      >
        <span v-if="estado === 'enviando'" class="girando" aria-hidden="true" />
        <PhCheck v-else-if="estado === 'enviado'" :size="22" aria-hidden="true" />
        <PhCloudArrowUp v-else-if="estado === 'pendiente'" :size="22" aria-hidden="true" />
        {{ textos[estado] }}
      </motion.span>
    </AnimatePresence>
    <span class="solo-lector" aria-live="polite">{{ estado === 'listo' ? '' : textos[estado] }}</span>
  </button>
</template>

<style>
.enviar {
  width: 100%;
  min-height: 56px;
  overflow: hidden;
}
.enviar.es-enviado {
  background: var(--sem-verde);
}
.enviar.es-pendiente {
  background: var(--arcilla-marcada);
  color: var(--tinta);
  font-size: 15px;
}
.enviar-texto {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.girando {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2.5px solid rgb(239 233 223 / 0.35);
  border-top-color: var(--arcilla);
  animation: girar 700ms linear infinite;
}
@keyframes girar {
  to { transform: rotate(360deg); }
}
</style>
