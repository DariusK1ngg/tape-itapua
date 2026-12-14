<script setup lang="ts">
import { PhPhoneCall } from '@phosphor-icons/vue'
import { EMERGENCIA_NACIONAL, telefonosDe, telHref, type TipoTelefono } from '#shared/telefonos'

const props = defineProps<{ distritoId?: string | null; compacto?: boolean }>()
const locales = computed(() => {
  const l = telefonosDe(props.distritoId)
  return props.compacto ? l.filter((t) => t.tipo !== 'salud') : l
})
const distrito = computed(() => distritoPorId(props.distritoId))

const NOMBRE_TIPO: Record<TipoTelefono, string> = {
  bomberos: 'Bomberos',
  policia: 'Policía',
  salud: 'Salud',
  municipalidad: 'Municipalidad',
}
// Algunos nombres de la fuente no dicen qué son ("Alemán", "Adventista"): se aclara que son de salud
const tipoVisible = (nombre: string, tipo: TipoTelefono) => tipo === 'salud' && !/salud/i.test(nombre)
</script>

<template>
  <div class="llamadas">
    <a :href="telHref(EMERGENCIA_NACIONAL[0]!.numero)" class="llamar llamar-911">
      <PhPhoneCall :size="26" aria-hidden="true" />
      <span class="llamar-num cartel">911</span>
      <span class="llamar-texto">{{ EMERGENCIA_NACIONAL[0]!.detalle }}</span>
    </a>
    <div v-for="t in locales" :key="t.nombre + t.numero" class="llamar-fila">
      <a :href="telHref(t.numero)" class="llamar">
        <PhPhoneCall :size="22" aria-hidden="true" />
        <span class="llamar-nombre">
          <span v-if="tipoVisible(t.nombre, t.tipo)" class="llamar-tipo">{{ NOMBRE_TIPO[t.tipo] }} · </span>{{ t.nombre }}
        </span>
        <span class="llamar-tel">{{ t.numero }}</span>
      </a>
      <a v-if="t.otro" :href="telHref(t.otro)" class="llamar">
        <PhPhoneCall :size="22" aria-hidden="true" />
        <span class="llamar-nombre">{{ t.nombre }} <span class="llamar-tipo">(otro número)</span></span>
        <span class="llamar-tel">{{ t.otro }}</span>
      </a>
    </div>
    <a v-if="!compacto" :href="telHref(EMERGENCIA_NACIONAL[1]!.numero)" class="llamar">
      <PhPhoneCall :size="22" aria-hidden="true" />
      <span class="llamar-nombre">{{ EMERGENCIA_NACIONAL[1]!.nombre }}</span>
      <span class="llamar-tel">132</span>
    </a>
    <p v-if="!compacto && distrito && !locales.length" class="secundario llamadas-nota">
      Todavía no tenemos números confirmados de {{ distrito.nombre }}. El 911 atiende en todo el país.
    </p>
  </div>
</template>

<style>
.llamadas,
.llamar-fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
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
  background: var(--fondo-2);
  color: var(--tinta);
  text-decoration: none;
  transition: background-color var(--t-corta) var(--ease);
}
.llamar:hover {
  background: var(--fondo-3);
}
.llamar-nombre {
  min-width: 0;
  font-weight: 600;
  line-height: 1.25;
}
.llamar-tipo {
  font-weight: 400;
  color: var(--tinta-suave);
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
