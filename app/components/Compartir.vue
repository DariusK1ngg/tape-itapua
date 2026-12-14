<script setup lang="ts">
import { PhCheck, PhLink, PhWhatsappLogo } from '@phosphor-icons/vue'
import { enlaceWhatsApp } from '#shared/resumen'

const props = defineProps<{ texto: string; url: string; etiqueta?: string; secundario?: boolean }>()
const copiado = ref(false)

async function copiar() {
  try {
    await navigator.clipboard.writeText(props.url)
  } catch {
    const t = document.createElement('textarea')
    t.value = props.url
    document.body.append(t)
    t.select()
    document.execCommand('copy')
    t.remove()
  }
  copiado.value = true
  setTimeout(() => (copiado.value = false), 1800)
}
</script>

<template>
  <div class="compartir">
    <a :href="enlaceWhatsApp(texto)" class="btn" :class="secundario ? 'btn-suave' : 'btn-tinta'" target="_blank" rel="noopener">
      <PhWhatsappLogo :size="22" aria-hidden="true" />
      {{ etiqueta ?? 'Compartir por WhatsApp' }}
    </a>
    <button type="button" class="btn btn-suave compartir-copiar" :class="{ hecho: copiado }" @click="copiar">
      <Transition name="cambia" mode="out-in">
        <span v-if="copiado" key="si" class="compartir-texto"><PhCheck :size="20" aria-hidden="true" /> Copiado</span>
        <span v-else key="no" class="compartir-texto"><PhLink :size="20" aria-hidden="true" /> Copiar enlace</span>
      </Transition>
      <span class="solo-lector" aria-live="polite">{{ copiado ? 'Enlace copiado' : '' }}</span>
    </button>
  </div>
</template>

<style>
.compartir {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}
.compartir .btn {
  font-size: 16px;
  padding: 0 16px;
}
.compartir-copiar {
  min-width: 150px;
}
@media (max-width: 420px) {
  .compartir {
    grid-template-columns: 1fr;
  }
}
.compartir-copiar.hecho {
  background: var(--fondo-3);
}
.compartir-texto {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.cambia-enter-active,
.cambia-leave-active {
  transition: opacity var(--t-corta) var(--ease), transform var(--t-corta) var(--ease);
}
.cambia-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.cambia-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
