<script setup lang="ts">
import { PhArrowsClockwise, PhCheck } from '@phosphor-icons/vue'
import type { Rapido } from '#shared/esquemas'

const { enviar } = useEnvios()
const visible = ref(false)
const enviandoCual = ref<Rapido | null>(null)
const hecho = ref<Rapido | null>(null)
const mensaje = ref<string | null>(null)

onMounted(() => {
  const t = Number(localStorage.getItem('tape:ultimoHogar') ?? 0)
  visible.value = Date.now() - t < 48 * 3600_000
})

const OPCIONES: { valor: Rapido; texto: string }[] = [
  { valor: 'volvio_luz', texto: 'Volvió la luz' },
  { valor: 'corto_agua', texto: 'Se cortó el agua' },
  { valor: 'bajo_agua', texto: 'Bajó el agua' },
  { valor: 'sigue_igual', texto: 'Sigue igual' },
]

async function tocar(cambio: Rapido) {
  if (enviandoCual.value) return
  mensaje.value = null
  enviandoCual.value = cambio
  const r = await enviar('/api/hogar/rapido', { dispositivo: useDispositivo(), cambio })
  enviandoCual.value = null
  if (r.tipo === 'error') {
    mensaje.value = r.mensaje
    return
  }
  localStorage.setItem('tape:ultimoHogar', String(Date.now()))
  hecho.value = cambio
  mensaje.value = r.tipo === 'pendiente' ? 'Guardado. Se envía cuando vuelva la señal.' : null
  setTimeout(() => (hecho.value = null), 2200)
}
</script>

<template>
  <section v-if="visible" class="rapido" aria-labelledby="rapido-titulo">
    <h3 id="rapido-titulo" class="etiqueta">¿Cambió algo en tu casa?</h3>
    <div class="rapido-botones">
      <button
        v-for="o in OPCIONES"
        :key="o.valor"
        type="button"
        class="btn btn-suave rapido-btn"
        :class="{ hecho: hecho === o.valor }"
        :disabled="!!enviandoCual && enviandoCual !== o.valor"
        @click="tocar(o.valor)"
      >
        <PhCheck v-if="hecho === o.valor" :size="20" aria-hidden="true" />
        <PhArrowsClockwise v-else-if="enviandoCual === o.valor" :size="20" class="rota" aria-hidden="true" />
        {{ o.texto }}
      </button>
    </div>
    <p v-if="mensaje" class="secundario rapido-msg" role="status">{{ mensaje }}</p>
  </section>
</template>

<style>
.rapido {
  margin-bottom: 28px;
}
.rapido-botones {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.rapido-btn {
  font-size: 15px;
  padding: 0 10px;
}
.rapido-btn.hecho {
  background: var(--sem-verde);
  color: #fff;
}
.rapido-msg {
  margin: 8px 0 0;
  font-size: 14px;
}
.rota {
  animation: girar 900ms linear infinite;
}
</style>
