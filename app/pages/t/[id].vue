<script setup lang="ts">
import { PhMapTrifold } from '@phosphor-icons/vue'
import { horaPy, textoCompartirTramo } from '#shared/resumen'
import { haceTexto, RUTA } from '#shared/reglas'
import { NOMBRE_TIPO_RUTA, type RutaPublica } from '#shared/tipos'
import { ICONO_RUTA } from '~/utils/iconos'

const id = String(useRoute().params.id ?? '')
if (!/^\d{1,10}$/.test(id)) throw createError({ statusCode: 404, statusMessage: 'Aviso inválido', fatal: true })
const { data } = await useFetch<{ tramo: RutaPublica | null; distrito: string; fotos: number[] }>(`/api/resumen/tramo/${encodeURIComponent(id)}`)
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
  <PaginaPublica>
    <article v-if="t" class="tra">
      <div class="tra-texto">
        <p v-if="t.d" class="res-migas"><NuxtLink :to="`/d/${t.d}`">{{ distrito }}</NuxtLink></p>
        <div class="tra-cabeza">
          <span class="senal-vial senal-grande" aria-hidden="true"><component :is="ICONO_RUTA[t.tipo]" :size="24" /></span>
          <h1 class="tra-titulo">{{ NOMBRE_TIPO_RUTA[t.tipo] }}</h1>
        </div>
        <p class="res-hora">
          Último aviso <strong>{{ haceTexto(t.actualizado, ahora) }}</strong> ({{ horaPy(t.actualizado) }}) ·
          {{ t.confirmaciones + 1 === 1 ? 'lo avisó 1 vecino' : `lo avisaron ${t.confirmaciones + 1} vecinos` }}
        </p>
        <p v-if="t.comentario" class="detalle-comentario">“{{ t.comentario }}”</p>
        <FotosAviso :ids="data?.fotos ?? []" :titulo="NOMBRE_TIPO_RUTA[t.tipo]" />
        <p v-if="t.libres" class="tra-libres">{{ t.libres === 1 ? '1 vecino dice' : `${t.libres} vecinos dicen` }} que ya está libre.</p>
        <p class="secundario tra-nota">Es un aviso de vecinos, sin verificar. No te metas al agua ni cruces un puente cubierto. Ante una emergencia, llamá al 911.</p>
      </div>
      <div class="tra-acciones">
        <Compartir :texto="texto" :url="url" etiqueta="Compartir por WhatsApp" />
        <NuxtLink :to="`/?t=${t.id}`" class="btn btn-suave"><PhMapTrifold :size="20" aria-hidden="true" /> Ver en el mapa y confirmar</NuxtLink>
      </div>
    </article>
    <article v-else class="tra">
      <div class="tra-texto">
        <h1 class="tra-titulo">Este aviso ya venció o se cerró</h1>
        <p class="res-hora">Los avisos de rutas duran {{ RUTA.vidaHoras }} horas si nadie los confirma, y los de choques {{ RUTA.vidaChoqueHoras }}. Mirá el mapa para ver cómo está el camino ahora.</p>
      </div>
      <div class="tra-acciones">
        <NuxtLink to="/" class="btn btn-tinta"><PhMapTrifold :size="20" aria-hidden="true" /> Abrir el mapa</NuxtLink>
      </div>
    </article>
  </PaginaPublica>
</template>

<style>
.tra {
  display: grid;
  gap: 24px;
  max-width: 1000px;
  padding: clamp(20px, 4vw, 40px);
  border-radius: var(--radio);
  background: var(--superficie);
}
.tra-texto {
  display: grid;
  gap: 14px;
  align-content: start;
}
.tra-texto p {
  margin: 0;
}
.tra-cabeza {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tra-titulo {
  margin: 0;
  font-size: clamp(30px, 5vw, 44px);
  line-height: 1.1;
}
.tra-libres {
  font-weight: 600;
}
.tra-nota {
  font-size: 15px;
}
.tra-acciones {
  display: grid;
  gap: 8px;
  align-content: start;
}
@media (min-width: 900px) {
  .tra {
    grid-template-columns: 1fr 340px;
    gap: 48px;
  }
}
</style>
