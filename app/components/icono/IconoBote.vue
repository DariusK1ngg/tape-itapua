<script setup lang="ts">
// Bote a remo, dibujado con el mismo trazo que Phosphor Regular (16 sobre 256)
defineProps<{ size?: number | string }>()
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width="size ?? 22" :height="size ?? 22" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M24 136h208l-28 48H52Z" />
    <path d="M96 136 64 64" />
    <path d="m160 136 32-72" />
    <path d="M24 216c16 0 24-8 40-8s24 8 40 8 24-8 40-8 24 8 40 8 24-8 40-8" />
  </svg>
</template>
