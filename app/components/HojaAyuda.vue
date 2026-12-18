<script setup lang="ts">
import type { AyudaPublica } from '#shared/tipos'
import { NOMBRE_TIPO_AYUDA } from '#shared/tipos'
import { faltaTexto, haceTexto, AYUDA } from '#shared/reglas'
import { ICONO_AYUDA } from '~/utils/iconos'

const abierto = defineModel<boolean>('abierto', { required: true })
const props = defineProps<{ punto: AyudaPublica | null }>()
const fotos = useFotos('ayuda', () => props.punto?.id)
const ahora = useAhora()
const { enviar } = useEnvios()
const enviando = ref<'sigue' | 'no_esta' | null>(null)
const votado = ref(false)
const mensaje = ref<string | null>(null)

watch(() => props.punto?.id, () => {
  votado.value = false
  mensaje.value = null
})

async function votar(voto: 'sigue' | 'no_esta') {
  if (!props.punto || enviando.value) return
  enviando.value = voto
  mensaje.value = null
  const r = await enviar(`/api/ayuda/${props.punto.id}/voto`, { dispositivo: useDispositivo(), voto })
  enviando.value = null
  if (r.tipo === 'error') return void (mensaje.value = r.mensaje)
  votado.value = true
  mensaje.value = r.tipo === 'pendiente'
    ? 'Guardado. Se envía cuando vuelva la señal.'
    : voto === 'sigue' ? `Gracias. El punto sigue publicado ${AYUDA.vidaHoras} horas más.` : 'Gracias. Si otro vecino confirma que ya no está, se saca del mapa.'
}
</script>

<template>
  <Hoja v-model:abierto="abierto" :titulo="punto?.nombre ?? 'Punto de ayuda'">
    <div v-if="punto" class="detalle">
      <ul class="ayuda-tipos" role="list">
        <li v-for="t in punto.tipos" :key="t">
          <component :is="ICONO_AYUDA[t]" :size="22" aria-hidden="true" />
          {{ NOMBRE_TIPO_AYUDA[t] }}
        </li>
      </ul>
      <p v-if="punto.detalle" class="detalle-comentario">{{ punto.detalle }}</p>
      <FotosAviso :ids="fotos" :titulo="punto.nombre" />
      <p v-if="punto.horario" class="ayuda-horario"><strong>Horario:</strong> {{ punto.horario }}</p>

      <p v-if="punto.oficial" class="secundario ayuda-fuente">
        Cargado por la moderación con fuente oficial:
        <a v-if="punto.fuenteUrl" :href="punto.fuenteUrl" target="_blank" rel="noopener noreferrer">{{ punto.fuente }}</a>
        <template v-else>{{ punto.fuente }}</template>.
      </p>
      <template v-else>
        <p class="secundario ayuda-fuente">
          Lo cargó un vecino. Confirmado por última vez {{ haceTexto(punto.confirmado, ahora) }}; si nadie lo confirma, se borra
          {{ faltaTexto(punto.vence, ahora) }}.
        </p>
        <div class="detalle-votos">
          <p class="etiqueta">¿Pasaste por ahí?</p>
          <div class="votos">
            <button type="button" class="btn btn-tinta" :disabled="votado || !!enviando" @click="votar('sigue')">
              {{ enviando === 'sigue' ? 'Enviando…' : 'Sigue funcionando' }}
            </button>
            <button type="button" class="btn btn-suave" :disabled="votado || !!enviando" @click="votar('no_esta')">
              {{ enviando === 'no_esta' ? 'Enviando…' : 'Ya no está' }}
            </button>
          </div>
          <p v-if="mensaje" class="secundario detalle-msg" role="status">{{ mensaje }}</p>
        </div>
        <AgregarFoto objeto="ayuda" :id="punto.id" />
      </template>
    </div>
  </Hoja>
</template>

<style>
.ayuda-tipos {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ayuda-tipos li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 6px 14px 6px 10px;
  border-radius: 10px;
  background: var(--fondo-2);
  font-weight: 600;
  font-size: 15px;
}
.ayuda-tipos svg {
  color: var(--verde);
}
.ayuda-horario,
.ayuda-fuente {
  margin: 0;
}
.ayuda-fuente {
  font-size: 15px;
}
.ayuda-fuente a {
  color: var(--verde);
}
</style>
