<script setup lang="ts">
import { PhMapTrifold } from '@phosphor-icons/vue'
import { horaPy, textoCompartirTramo } from '#shared/resumen'
import { haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_RUTA, type RutaPublica } from '#shared/tipos'
import { ICONO_RUTA } from '~/utils/iconos'

const id = String(useRoute().params.id)
const { data } = await useFetch<{ tramo: RutaPublica | null; distrito: string }>(`/api/resumen/tramo/${id}`)
const t = computed(() => data.value?.tramo ?? null)
const distrito = computed(() => data.value?.distrito ?? 'Itapúa')
const sitio = useRuntimeConfig().public.siteUrl
const url = `${sitio}/t/${id}`
const ahora = new Date()
const texto = computed(() => (t.value ? textoCompartirTramo(t.value, distrito.value, url, ahora) : url))
useSeoMeta({
  title: t.value ? `${NOMBRE_TIPO_RUTA[t.value.tipo]} · ${distrito.value} · Tape Itapúa` : 'Aviso vencido · Tape Itapúa',
  ogTitle: t.value ? `${NOMBRE_TIPO_RUTA[t.value.tipo]} · ${distrito.value}` : 'Este aviso ya venció o se cerró',
  ogDescription: t.value ? `Último aviso ${horaPy(t.value.actualizado)}. Aviso de vecinos, sin verificar.` : 'Mirá el mapa para ver cómo está el camino ahora.',
  ogImage: `${sitio}/og/tramo/${id}.png?t=${Math.floor(Date.now() / 300_000)}`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogUrl: url,
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <main class="resumen">
    <header class="resumen-cabeza">
      <NuxtLink to="/" class="marca">
        <span class="cartel marca-tape">Tape</span>
        <span class="marca-lugar">Itapúa</span>
      </NuxtLink>
    </header>

    <template v-if="t">
      <div class="tramo-cabeza">
        <span class="senal-vial senal-grande" aria-hidden="true"><component :is="ICONO_RUTA[t.tipo]" :size="24" /></span>
        <h1 class="resumen-titulo">{{ NOMBRE_TIPO_RUTA[t.tipo] }}</h1>
      </div>
      <p class="resumen-hora">
        {{ distrito }} · último aviso <strong>{{ haceTexto(t.actualizado, ahora) }}</strong> ({{ horaPy(t.actualizado) }}) ·
        {{ t.confirmaciones + 1 === 1 ? 'lo avisó 1 vecino' : `lo avisaron ${t.confirmaciones + 1} vecinos` }}
      </p>
      <p v-if="t.comentario" class="detalle-comentario">“{{ t.comentario }}”</p>
      <p v-if="t.libres" class="detalle-libres">{{ t.libres === 1 ? '1 vecino dice' : `${t.libres} vecinos dicen` }} que ya está libre.</p>
      <p class="secundario">Es un aviso de vecinos, sin verificar. No te metas al agua ni cruces un puente cubierto. Ante una emergencia, llamá al 911.</p>
      <Compartir :texto="texto" :url="url" etiqueta="Compartir por WhatsApp" />
      <NuxtLink :to="`/?t=${t.id}`" class="btn btn-suave"><PhMapTrifold :size="20" aria-hidden="true" /> Ver en el mapa y confirmar</NuxtLink>
    </template>
    <template v-else>
      <h1 class="resumen-titulo">Este aviso ya venció o se cerró</h1>
      <p>Los avisos de rutas duran 3 horas si nadie los confirma. Mirá el mapa para ver cómo está el camino ahora.</p>
      <NuxtLink to="/" class="btn btn-tinta"><PhMapTrifold :size="20" aria-hidden="true" /> Abrir el mapa</NuxtLink>
    </template>
  </main>
</template>

<style>
.tramo-cabeza {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.tramo-cabeza .resumen-titulo {
  margin: 0;
}
.detalle-libres {
  margin: 0;
  font-weight: 600;
}
</style>
