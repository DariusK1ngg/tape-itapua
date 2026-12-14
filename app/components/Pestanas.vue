<script setup lang="ts">
import { TabsIndicator, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

const valor = defineModel<string>({ required: true })
defineProps<{ opciones: { valor: string; texto: string }[]; etiqueta: string; flotante?: boolean }>()
</script>

<template>
  <TabsRoot v-model="valor" activation-mode="manual">
    <TabsList class="pestanas" :class="{ flotante }" :aria-label="etiqueta">
      <TabsIndicator class="pestanas-indicador" />
      <TabsTrigger v-for="o in opciones" :key="o.valor" :value="o.valor" class="pestana">
        {{ o.texto }}
      </TabsTrigger>
    </TabsList>
    <slot />
  </TabsRoot>
</template>

<style>
.pestanas {
  position: relative;
  display: flex;
  padding: 4px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
}
.pestanas.flotante {
  background: rgb(239 233 223 / 0.96);
  box-shadow: var(--sombra-baja);
}
.pestanas-indicador {
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: var(--reka-tabs-indicator-size);
  transform: translateX(var(--reka-tabs-indicator-position));
  border-radius: 10px;
  background: var(--tinta);
  transition: transform var(--t-media) var(--ease), width var(--t-media) var(--ease);
}
.pestana {
  position: relative;
  flex: 1;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 15px;
  white-space: nowrap;
  transition: color var(--t-media) var(--ease);
}
.pestana[data-state='active'] {
  color: var(--arcilla);
}
.pestana[data-state='inactive']:hover {
  color: var(--tierra);
}
</style>
