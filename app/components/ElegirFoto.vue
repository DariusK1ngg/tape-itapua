<script setup lang="ts">
import { PhCamera, PhX } from '@phosphor-icons/vue'

// Foto opcional para un reporte. Se achica al elegirla; el padre la manda después de crear el aviso.
const foto = defineModel<Blob | null>({ required: true })
defineProps<{ nota?: string }>()

const vista = ref<string | null>(null)
const preparando = ref(false)
const error = ref<string | null>(null)
const entrada = ref<HTMLInputElement>()

watch(foto, (f) => {
  if (vista.value) URL.revokeObjectURL(vista.value)
  vista.value = f ? URL.createObjectURL(f) : null
})
onBeforeUnmount(() => vista.value && URL.revokeObjectURL(vista.value))

async function elegir(e: Event) {
  const archivo = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = ''
  if (!archivo) return
  error.value = null
  preparando.value = true
  try {
    foto.value = await achicarFoto(archivo)
  } catch {
    error.value = 'No se pudo usar esa foto. Probá con otra.'
  } finally {
    preparando.value = false
  }
}
</script>

<template>
  <div class="foto-elegir">
    <input ref="entrada" class="solo-lector" type="file" accept="image/*" tabindex="-1" @change="elegir">
    <Transition name="cambia" mode="out-in">
      <div v-if="vista" key="con" class="foto-vista">
        <img :src="vista" alt="Foto elegida para el reporte">
        <div class="foto-vista-texto">
          <strong>Foto lista</strong>
          <span class="secundario">Se publica cuando la revise la moderación.</span>
          <button type="button" class="foto-cambiar" @click="entrada?.click()">Cambiar</button>
        </div>
        <button type="button" class="foto-quitar" aria-label="Quitar la foto" @click="foto = null"><PhX :size="20" /></button>
      </div>
      <button v-else key="sin" type="button" class="btn btn-suave foto-boton" :disabled="preparando" @click="entrada?.click()">
        <PhCamera :size="22" aria-hidden="true" />
        {{ preparando ? 'Preparando la foto…' : 'Agregar una foto (opcional)' }}
      </button>
    </Transition>
    <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
    <p class="secundario foto-nota">
      {{ nota ?? 'Que no se vean caras, patentes ni el frente de una casa.' }}<template v-if="!vista"> Antes de publicarla la revisa alguien de moderación.</template>
    </p>
  </div>
</template>

<style>
.foto-elegir {
  display: grid;
  gap: 8px;
}
.foto-boton {
  width: 100%;
}
.foto-vista {
  display: grid;
  grid-template-columns: 88px 1fr auto;
  gap: 14px;
  align-items: center;
  padding: 8px;
  border-radius: var(--radio);
  background: var(--fondo-2);
}
.foto-vista img {
  width: 88px;
  height: 88px;
  object-fit: cover;
  border-radius: 10px;
}
.foto-vista-texto {
  display: grid;
  gap: 2px;
  font-size: 15px;
  line-height: 1.3;
}
.foto-cambiar {
  justify-self: start;
  min-height: 36px;
  font-weight: 600;
  color: var(--verde);
}
.foto-quitar {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  transition: background-color var(--t-corta) var(--ease);
}
.foto-quitar:hover,
.foto-quitar:active {
  background: var(--fondo-3);
}
.foto-nota {
  margin: 0;
  font-size: 14px;
}
</style>
