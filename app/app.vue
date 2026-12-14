<script setup lang="ts">
const sitio = useRuntimeConfig().public.siteUrl
const ruta = useRoute()
// Una sola dirección por página para los buscadores: sin parámetros ni barra final
const canonica = computed(() => `${sitio}${ruta.path === '/' ? '/' : ruta.path.replace(/\/+$/, '')}`)
useHead({ link: [{ rel: 'canonical', href: canonica }] })
useSeoMeta({ ogSiteName: 'Tape Itapúa', ogLocale: 'es_PY', ogType: 'website' })
</script>

<template>
  <NuxtPwaManifest />
  <NuxtPage />
</template>
