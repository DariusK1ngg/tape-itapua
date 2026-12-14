<script setup lang="ts">
import { PhPhoneCall } from '@phosphor-icons/vue'
import { EMERGENCIA_NACIONAL, formatoTelefono, telefonosDe } from '#shared/telefonos'

const props = defineProps<{ distritoId?: string | null; compacto?: boolean }>()
const locales = computed(() => telefonosDe(props.distritoId))
const distrito = computed(() => distritoPorId(props.distritoId))
</script>

<template>
  <div class="llamadas">
    <a :href="`tel:${EMERGENCIA_NACIONAL[0]!.numero}`" class="llamar llamar-911">
      <PhPhoneCall :size="26" aria-hidden="true" />
      <span class="llamar-num cartel">911</span>
      <span class="llamar-texto">{{ EMERGENCIA_NACIONAL[0]!.detalle }}</span>
    </a>
    <a v-for="t in locales" :key="t.numero" :href="`tel:${t.numero}`" class="llamar">
      <PhPhoneCall :size="22" aria-hidden="true" />
      <span class="llamar-nombre">{{ t.nombre }}</span>
      <span class="llamar-tel">{{ formatoTelefono(t.numero) }}</span>
    </a>
    <a v-if="!compacto" :href="`tel:${EMERGENCIA_NACIONAL[1]!.numero}`" class="llamar">
      <PhPhoneCall :size="22" aria-hidden="true" />
      <span class="llamar-nombre">{{ EMERGENCIA_NACIONAL[1]!.nombre }}</span>
      <span class="llamar-tel">132</span>
    </a>
    <p v-if="!compacto && distrito && !locales.length" class="secundario llamadas-nota">
      Todavía no tenemos un número confirmado de la Municipalidad ni de bomberos de {{ distrito.nombre }}. El 911 atiende en todo el país.
    </p>
  </div>
</template>

<style>
.llamadas {
  display: grid;
  gap: 8px;
}
.llamar {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 10px 16px;
  border-radius: var(--radio);
  background: var(--arcilla-honda);
  color: var(--tinta);
  text-decoration: none;
  transition: background-color var(--t-corta) var(--ease);
}
.llamar:hover {
  background: var(--arcilla-marcada);
}
.llamar-nombre {
  font-weight: 600;
  line-height: 1.25;
}
.llamar-tel {
  font-weight: 600;
  white-space: nowrap;
}
.llamar-911 {
  grid-template-columns: auto auto 1fr;
  background: var(--vial);
  color: var(--vial-negro);
  min-height: 68px;
}
.llamar-911:hover {
  background: #e3a700;
}
.llamar-num {
  font-size: 34px;
}
.llamar-texto {
  font-size: 14px;
  line-height: 1.3;
}
.llamadas-nota {
  margin: 4px 0 0;
  font-size: 14px;
}
</style>
