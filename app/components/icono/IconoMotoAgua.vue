<script setup lang="ts">
// Moto de agua, mismo trazo que Phosphor Regular (16 sobre 256)
defineProps<{ size?: number | string }>()
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width="size ?? 22" :height="size ?? 22" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M24 176h176a32 32 0 0 0 32-32l-48-8-24-32h-32l-16 24H56Z" />
    <path d="m160 104 16-40h24" />
    <path d="M24 216c16 0 24-8 40-8s24 8 40 8 24-8 40-8 24 8 40 8 24-8 40-8" />
  </svg>
</template>
