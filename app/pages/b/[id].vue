<script setup lang="ts">
import { lineaSemaforo, type ResumenZona } from '#shared/resumen'

const ruta = useRoute()
const id = String(ruta.params.id ?? '')
if (!/^07\d{6}$/.test(id)) throw createError({ statusCode: 404, statusMessage: 'No existe ese barrio', fatal: true })
const { data: r, error } = await useFetch<ResumenZona>(`/api/resumen/barrio/${encodeURIComponent(id)}`)
if (error.value || !r.value) throw createError({ statusCode: 404, statusMessage: 'No existe ese barrio', fatal: true })

const sitio = useRuntimeConfig().public.siteUrl
const url = `${sitio}/b/${id}`
const imagen = `${sitio}/og/barrio/${id}.png?t=${Math.floor(Date.now() / 300_000)}`
useSeoMeta({
  title: `${r.value.nombre}, ${r.value.distrito} · Tape Itapúa`,
  description: lineaSemaforo(r.value.semaforo),
  ogTitle: `${r.value.nombre}, ${r.value.distrito}`,
  ogDescription: `${lineaSemaforo(r.value.semaforo)} Avisos de vecinos, sin verificar.`,
  ogImage: imagen,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogUrl: url,
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <PaginaResumen v-if="r" :r="r" :url="url" />
</template>
