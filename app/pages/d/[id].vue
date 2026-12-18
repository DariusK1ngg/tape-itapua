<script setup lang="ts">
import { lineaSemaforo, lineaTramos, type ResumenZona } from '#shared/resumen'

const ruta = useRoute()
const id = String(ruta.params.id ?? '')
if (!/^07\d{2}$/.test(id)) throw createError({ statusCode: 404, statusMessage: 'No existe ese distrito de Itapúa', fatal: true })
const { data: r, error } = await useFetch<ResumenZona>(`/api/resumen/distrito/${encodeURIComponent(id)}`)
if (error.value || !r.value) throw createError({ statusCode: 404, statusMessage: 'No existe ese distrito de Itapúa', fatal: true })

const sitio = useRuntimeConfig().public.siteUrl
const url = `${sitio}/d/${id}`
// La imagen cambia cada 5 minutos: así WhatsApp no muestra una vieja
const imagen = `${sitio}/og/distrito/${id}.png?t=${Math.floor(Date.now() / 300_000)}`
const ahora = new Date(r.value.generado)
useSeoMeta({
  title: `${r.value.nombre} · Tape Itapúa`,
  description: `${lineaTramos(r.value.tramos, ahora)} ${lineaSemaforo(r.value.semaforo)}`,
  ogTitle: `${r.value.nombre}: ${r.value.tramos.length ? `${r.value.tramos.length} ${r.value.tramos.length === 1 ? 'tramo' : 'tramos'} con problemas` : 'sin reportes recientes de rutas'}`,
  ogDescription: `${lineaTramos(r.value.tramos, ahora)} Avisos de vecinos, sin verificar.`,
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
