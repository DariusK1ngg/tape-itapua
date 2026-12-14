<script setup lang="ts">
import { CollapsibleContent, CollapsibleRoot } from 'reka-ui'

defineProps<{ abierto: boolean }>()
</script>

<template>
  <CollapsibleRoot :open="abierto">
    <CollapsibleContent class="despliegue">
      <div class="despliegue-adentro">
        <slot />
      </div>
    </CollapsibleContent>
  </CollapsibleRoot>
</template>

<style>
.despliegue {
  overflow: hidden;
}
.despliegue[data-state='open'] {
  animation: abrir-alto var(--t-media) var(--ease);
}
.despliegue[data-state='closed'] {
  animation: cerrar-alto var(--t-corta) var(--ease);
}
.despliegue[data-state='open'] .despliegue-adentro {
  animation: entra-suave var(--t-media) var(--ease);
}
@keyframes abrir-alto {
  from { height: 0; }
  to { height: var(--reka-collapsible-content-height); }
}
@keyframes cerrar-alto {
  from { height: var(--reka-collapsible-content-height); }
  to { height: 0; }
}
@keyframes entra-suave {
  from { opacity: 0; transform: translateY(-4px); }
}
</style>
