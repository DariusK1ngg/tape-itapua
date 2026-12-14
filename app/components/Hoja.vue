<script setup lang="ts">
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { PhX } from '@phosphor-icons/vue'

const abierto = defineModel<boolean>('abierto', { required: true })
defineProps<{ titulo: string; tituloOculto?: boolean; descripcion?: string; ancha?: boolean; fija?: boolean }>()

// Con el teclado abierto la hoja se apoya encima de él y no debajo (iPhone no achica la página al abrir el teclado)
function ajustarAlTeclado() {
  const vv = window.visualViewport
  if (!vv) return
  const raiz = document.documentElement.style
  raiz.setProperty('--teclado', `${Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))}px`)
  raiz.setProperty('--alto-visible', `${Math.round(vv.height)}px`)
}
watch(abierto, (a) => {
  const vv = window.visualViewport
  if (!vv) return
  if (a) {
    ajustarAlTeclado()
    vv.addEventListener('resize', ajustarAlTeclado)
    vv.addEventListener('scroll', ajustarAlTeclado)
  } else {
    vv.removeEventListener('resize', ajustarAlTeclado)
    vv.removeEventListener('scroll', ajustarAlTeclado)
  }
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', ajustarAlTeclado)
  window.visualViewport?.removeEventListener('scroll', ajustarAlTeclado)
})
// Al escribir, el campo queda a la vista aunque el teclado haya tapado parte de la hoja
function alEnfocar(e: FocusEvent) {
  const el = e.target as HTMLElement
  if (!el.matches('input, textarea')) return
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}

// El foco va a la hoja (no al botón de cerrar): con teclado se sigue con Tab, y al tocar no aparece el aro
function enfocarHoja(e: Event) {
  e.preventDefault()
  ;(e.target as HTMLElement | null)?.focus?.()
}
</script>

<template>
  <DialogRoot v-model:open="abierto">
    <DialogPortal>
      <Transition name="velo" appear>
        <DialogOverlay class="velo" />
      </Transition>
      <Transition name="hoja" appear>
        <DialogContent class="hoja" :class="{ ancha, fija }" @open-auto-focus="enfocarHoja" @focusin="alEnfocar">
          <div class="manija" aria-hidden="true" />
          <div class="hoja-cabeza" :class="{ oculta: tituloOculto }">
            <DialogTitle :class="tituloOculto ? 'solo-lector' : 'hoja-titulo'">{{ titulo }}</DialogTitle>
            <DialogClose class="cerrar" aria-label="Cerrar">
              <PhX :size="22" />
            </DialogClose>
          </div>
          <DialogDescription v-if="descripcion" class="solo-lector">{{ descripcion }}</DialogDescription>
          <div class="hoja-cuerpo">
            <slot />
          </div>
          <div v-if="$slots.pie" class="hoja-pie">
            <slot name="pie" />
          </div>
        </DialogContent>
      </Transition>
    </DialogPortal>
  </DialogRoot>
</template>

<style>
.velo {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgb(19 36 26 / 0.32);
}
.hoja {
  position: fixed;
  z-index: 1001;
  left: 0;
  right: 0;
  bottom: var(--teclado, 0px);
  max-height: min(calc(var(--alto-visible, 100dvh) * 0.88), 820px);
  display: flex;
  flex-direction: column;
  background: var(--superficie);
  border-radius: var(--radio) var(--radio) 0 0;
  box-shadow: 0 -8px 32px rgb(19 36 26 / 0.2);
  padding-bottom: var(--abajo);
}
.hoja:focus {
  outline: none;
}
/* Alto fijo: la hoja no se achica mientras se filtra la lista */
.hoja.fija {
  height: min(calc(var(--alto-visible, 100dvh) * 0.88), 820px);
}
.manija {
  width: 44px;
  height: 5px;
  border-radius: 3px;
  background: var(--fondo-3);
  margin: 10px auto 0;
  flex: none;
}
.hoja-cabeza {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px 4px 20px;
  flex: none;
}
.hoja-cabeza.oculta {
  position: absolute;
  right: 0;
  top: 4px;
  padding: 8px;
}
.hoja-titulo {
  margin: 6px 0 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}
.cerrar {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radio);
  flex: none;
  transition: background-color var(--t-corta) var(--ease);
}
.cerrar:hover {
  background: var(--fondo-2);
}
.hoja-cuerpo {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 20px 20px;
  flex: 1 1 auto;
}
.hoja-pie {
  flex: none;
  padding: 12px 20px 16px;
  background: var(--superficie);
  box-shadow: 0 -10px 20px -12px rgb(19 36 26 / 0.18);
}

.velo-enter-active,
.velo-leave-active {
  transition: opacity var(--t-corta) var(--ease);
}
.velo-enter-from,
.velo-leave-to {
  opacity: 0;
}
/* Entra rápido y frena al final: se ve en movimiento desde el primer cuadro */
.hoja-enter-active {
  transition: transform 260ms var(--ease);
}
.hoja-leave-active {
  transition: transform var(--t-corta) cubic-bezier(0.4, 0, 1, 1), opacity var(--t-corta) var(--ease);
}
.hoja-enter-from,
.hoja-leave-to {
  transform: translateY(100%);
}

@media (min-width: 900px) {
  .hoja {
    left: 16px;
    right: auto;
    top: 16px;
    bottom: 16px;
    width: 420px;
    max-height: none;
    border-radius: var(--radio);
    box-shadow: var(--sombra);
  }
  .hoja.ancha {
    width: 480px;
  }
  .hoja.fija {
    height: auto;
  }
  .manija {
    display: none;
  }
  .velo {
    background: rgb(19 36 26 / 0.12);
  }
  .hoja-enter-active {
    transition: transform var(--t-corta) var(--ease), opacity var(--t-corta) var(--ease);
  }
  .hoja-enter-from,
  .hoja-leave-to {
    transform: translateX(-16px);
    opacity: 0;
  }
}
</style>
