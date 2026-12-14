<script setup lang="ts">
import { PhMapTrifold } from '@phosphor-icons/vue'

defineProps<{ seccion?: 'distritos' | 'datos' }>()
</script>

<template>
  <div class="publica">
    <header class="publica-cabeza">
      <div class="publica-ancho publica-barra">
        <NuxtLink to="/" class="marca publica-marca">
          <span class="cartel marca-tape">Tape</span>
          <span class="marca-lugar">Itapúa</span>
        </NuxtLink>
        <nav class="publica-nav no-imprimir" aria-label="Secciones">
          <NuxtLink to="/d" :aria-current="seccion === 'distritos' ? 'page' : undefined">Distritos</NuxtLink>
          <NuxtLink to="/datos" :aria-current="seccion === 'datos' ? 'page' : undefined">Datos abiertos</NuxtLink>
          <NuxtLink to="/" class="publica-mapa"><PhMapTrifold :size="20" aria-hidden="true" /> <span class="publica-largo">Abrir el mapa</span><span class="publica-corto">Mapa</span></NuxtLink>
        </nav>
      </div>
    </header>

    <main class="publica-ancho publica-cuerpo">
      <slot />
    </main>

    <footer class="publica-pie">
      <div class="publica-ancho publica-pie-grilla">
        <p class="publica-pie-marca">
          <span class="cartel">Tape Itapúa</span>
          Mapa ciudadano e independiente de los temporales en los 30 distritos de Itapúa. No es oficial y no reemplaza al 911.
        </p>
        <p>
          Reportes de vecinos bajo licencia CC BY 4.0, para descargar en <NuxtLink to="/datos">datos abiertos</NuxtLink>.
          Límites de distritos, barrios y localidades: INE, Censo 2022. Mapa: © OpenStreetMap.
        </p>
        <p>
          Código MIT, <a href="https://github.com/DariusK1ngg/tape-itapua" target="_blank" rel="noopener">abierto en GitHub</a>, basado en el
          <a href="https://github.com/guidoboselli/mapaemergencia" target="_blank" rel="noopener">Mapa de emergencia de Asunción</a>
          de Guido Boselli. <NuxtLink to="/privacidad">Privacidad</NuxtLink>.
        </p>
      </div>
    </footer>
  </div>
</template>

<style>
.publica {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--fondo);
}
.publica-ancho {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding-left: clamp(16px, 4vw, 48px);
  padding-right: clamp(16px, 4vw, 48px);
}
.publica-cabeza {
  position: relative;
  background: var(--superficie);
  box-shadow: var(--sombra-baja);
}
/* Las tres franjas de la bandera, como en la barra del mapa */
.publica-cabeza::before {
  content: '';
  display: block;
  height: 6px;
  background: linear-gradient(var(--verde) 0 2px, var(--superficie) 2px 4px, var(--rojo) 4px 6px);
}
.publica-barra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 68px;
  padding-top: calc(var(--arriba) + 4px);
}
.publica-marca {
  display: flex;
  align-items: baseline;
  gap: 6px;
  text-decoration: none;
  color: var(--tinta);
}
.publica-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.publica-nav a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  color: var(--tinta);
  font-weight: 600;
  font-size: 15px;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.publica-nav a:hover {
  background: var(--fondo-2);
}
.publica-nav a[aria-current='page'] {
  color: var(--verde);
  background: var(--fondo);
}
.publica-nav .publica-mapa {
  margin-left: 8px;
  background: var(--verde);
  color: #fff;
}
.publica-nav .publica-mapa:hover {
  background: var(--verde-oscuro);
}
.publica-corto {
  display: none;
}
.publica-cuerpo {
  flex: 1;
  padding-top: clamp(28px, 5vw, 56px);
  padding-bottom: 64px;
}
.publica-pie {
  background: var(--tinta);
  color: rgb(255 255 255 / 0.78);
  font-size: 14px;
  padding: 40px 0 calc(var(--abajo) + 40px);
}
.publica-pie a {
  color: #fff;
}
.publica-pie-grilla {
  display: grid;
  gap: 16px;
}
.publica-pie-grilla p {
  margin: 0;
  max-width: 46ch;
}
.publica-pie-marca {
  display: grid;
  gap: 8px;
}
.publica-pie-marca .cartel {
  font-size: 34px;
  color: #fff;
}

@media (min-width: 760px) {
  .publica-pie-grilla {
    grid-template-columns: 1.3fr 1fr 1fr;
    gap: 40px;
    align-items: end;
  }
}
@media (max-width: 640px) {
  .publica-barra {
    flex-wrap: wrap;
    gap: 4px;
    padding-bottom: 8px;
  }
  .publica-nav {
    width: calc(100% + 32px);
    margin: 0 -16px;
    padding: 0 12px;
  }
  .publica-nav .publica-mapa {
    margin-left: auto;
  }
  .publica-largo {
    display: none;
  }
  .publica-corto {
    display: inline;
  }
}

@media print {
  .publica,
  .publica-cabeza {
    background: #fff;
    box-shadow: none;
  }
  .publica-pie {
    background: #fff;
    color: #333;
    padding: 16px 0 0;
  }
  .publica-pie a {
    color: #333;
  }
  .publica-pie-marca .cartel {
    color: #333;
  }
}
</style>
