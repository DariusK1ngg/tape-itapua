<script setup lang="ts">
const abierto = defineModel<boolean>('abierto', { required: true })
defineProps<{ distritoId?: string | null }>()
</script>

<template>
  <Despliegue :abierto="abierto">
    <div class="aviso-peligro" role="alert">
      <p class="aviso-peligro-texto">
        Si hay alguien atrapado, herido o en peligro, <strong>llamá ahora</strong>. Este mapa no avisa a los bomberos ni a la policía.
      </p>
      <Llamadas :distrito-id="distritoId" compacto />
      <p class="secundario aviso-peligro-pie">Si igual querés dejar el reporte, tocá enviar otra vez.</p>
    </div>
  </Despliegue>
</template>

<style>
.aviso-peligro {
  display: grid;
  gap: 12px;
  padding: 16px;
  border-radius: var(--radio);
  background: #fff3cc;
}
.aviso-peligro-texto {
  margin: 0;
  font-size: 17px;
}
.aviso-peligro-pie {
  margin: 0;
  font-size: 14px;
}
</style>
