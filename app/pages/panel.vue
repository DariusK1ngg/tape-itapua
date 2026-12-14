<script setup lang="ts">
import { haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA, NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { FUENTES_OFICIALES, TIPOS_OFICIAL, type TipoAyuda, type TipoOficial, type TipoRuta, type TipoVehiculo } from '#shared/constantes'
import { DISTRITOS } from '~/utils/distritos'

useHead({ title: 'Moderación · Tape Itapúa', meta: [{ name: 'robots', content: 'noindex' }] })

interface VehiculoMod {
  id: number; tipo: TipoVehiculo; capacidad: string; zona: string; horario: string; contacto: string; telefono: string
  denuncias: number; creado: string; motivos?: { motivo: string; detalle: string | null; creado: string }[]
}
interface Cola {
  revision: VehiculoMod[]
  sinVerificar: VehiculoMod[]
  riesgo: { id: number; nombre: string; detalle: string; lat: number; lng: number; fuente: string; aVerificar: boolean }[]
  rutas: { id: number; tipo: TipoRuta; comentario: string | null; distritoId: string | null; actualizado: string; confirmaciones: number; libres: number }[]
  ayuda: { id: number; nombre: string; tipos: TipoAyuda[]; detalle: string | null; oficial: boolean; distritoId: string | null }[]
  oficiales: { id: number; tipo: TipoOficial; titulo: string; fuente: string; fuenteUrl: string; vigenteHasta: string }[]
  registro: { creado: string; accion: string; objeto: string; objetoId: string; detalle: string | null }[]
}

const { sesion, cargar, pedirEnlace, api, salir } = useSesion()
const ahora = useAhora()
const yo = ref<{ email: string; rol: string } | null>(null)
const cola = ref<Cola | null>(null)
const email = ref('')
const enlaceEnviado = ref(false)
const error = ref<string | null>(null)
const ocupado = ref<string | null>(null)
const hecho = ref<string | null>(null)

const MOTIVO: Record<string, string> = { cobra: 'Cobra por la ayuda', no_responde: 'No responde', otro: 'Otra cosa' }
const mensajeDe = (e: unknown) => (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? (e as Error).message

async function refrescar() {
  error.value = null
  try {
    yo.value = await api('/api/mod/yo')
    cola.value = await api<Cola>('/api/mod/cola')
  } catch (e) {
    yo.value = null
    error.value = sesion.value ? mensajeDe(e) : null
  }
}

async function entrar() {
  error.value = null
  try {
    await pedirEnlace(email.value.trim())
    enlaceEnviado.value = true
  } catch (e) {
    error.value = 'No se pudo mandar el enlace. Revisá el correo o probá en un rato.'
    console.warn(mensajeDe(e))
  }
}

async function accion(objeto: string, id: number, que: string) {
  const k = `${objeto}:${id}:${que}`
  ocupado.value = k
  try {
    await api('/api/mod/accion', { method: 'POST', body: { objeto, id, accion: que } })
    hecho.value = k
    setTimeout(() => (hecho.value = null), 1500)
    await refrescar()
  } catch (e) {
    error.value = mensajeDe(e)
  } finally {
    ocupado.value = null
  }
}

function leerCoordenadas(texto: string) {
  const m = texto.match(/(-?\d+[.,]\d+)\s*[,;\s]\s*(-?\d+[.,]\d+)/)
  if (!m) return null
  return { lat: Number(m[1]!.replace(',', '.')), lng: Number(m[2]!.replace(',', '.')) }
}

const aviso = reactive({ tipo: 'alerta' as TipoOficial, titulo: '', detalle: '', fuente: 'COE' as (typeof FUENTES_OFICIALES)[number], fuenteUrl: '', lugar: '', distritoId: '', horas: 24 })
const albergue = reactive({ nombre: '', detalle: '', fuente: 'Municipalidad' as (typeof FUENTES_OFICIALES)[number], fuenteUrl: '', lugar: '' })
const tipoOficialTexto = computed({ get: () => aviso.tipo as string, set: (v) => (aviso.tipo = v as TipoOficial) })

async function publicarAviso() {
  error.value = null
  const c = aviso.lugar ? leerCoordenadas(aviso.lugar) : null
  if (aviso.lugar && !c) return void (error.value = 'No entiendo la ubicación. Pegala como -27.33, -55.86')
  ocupado.value = 'aviso'
  try {
    await api('/api/mod/oficial', {
      method: 'POST',
      body: {
        tipo: aviso.tipo, titulo: aviso.titulo, detalle: aviso.detalle || undefined, fuente: aviso.fuente, fuenteUrl: aviso.fuenteUrl,
        lat: c?.lat, lng: c?.lng, distritoId: aviso.distritoId || undefined, horasVigencia: aviso.horas,
      },
    })
    Object.assign(aviso, { titulo: '', detalle: '', fuenteUrl: '', lugar: '' })
    hecho.value = 'aviso'
    setTimeout(() => (hecho.value = null), 1500)
    await refrescar()
  } catch (e) {
    error.value = mensajeDe(e)
  } finally {
    ocupado.value = null
  }
}

async function publicarAlbergue() {
  error.value = null
  const c = leerCoordenadas(albergue.lugar)
  if (!c) return void (error.value = 'Falta la ubicación del albergue. Pegala como -27.33, -55.86')
  ocupado.value = 'albergue'
  try {
    await api('/api/mod/albergue', {
      method: 'POST',
      body: { nombre: albergue.nombre, detalle: albergue.detalle || undefined, fuente: albergue.fuente, fuenteUrl: albergue.fuenteUrl, ...c },
    })
    Object.assign(albergue, { nombre: '', detalle: '', fuenteUrl: '', lugar: '' })
    hecho.value = 'albergue'
    setTimeout(() => (hecho.value = null), 1500)
    await refrescar()
  } catch (e) {
    error.value = mensajeDe(e)
  } finally {
    ocupado.value = null
  }
}

async function cerrarSesion() {
  await salir()
  yo.value = null
  cola.value = null
}

onMounted(async () => {
  cargar()
  if (sesion.value) await refrescar()
})
</script>

<template>
  <main class="panel">
    <header class="panel-cabeza">
      <NuxtLink to="/" class="marca">
        <span class="cartel marca-tape">Tape</span>
        <span class="marca-lugar">Moderación</span>
      </NuxtLink>
      <button v-if="yo" type="button" class="btn btn-suave" @click="cerrarSesion">Salir</button>
    </header>

    <p v-if="error" class="aviso-error panel-error" role="alert">{{ error }}</p>

    <section v-if="!yo" class="panel-entrar">
      <template v-if="!enlaceEnviado">
        <p>Entrá con tu correo de moderación. Te llega un enlace; no hace falta contraseña.</p>
        <form class="form" @submit.prevent="entrar">
          <label class="grupo">
            <span class="etiqueta">Correo</span>
            <input v-model="email" class="campo" type="email" required autocomplete="email" inputmode="email">
          </label>
          <button type="submit" class="btn btn-tinta">Mandarme el enlace</button>
        </form>
      </template>
      <p v-else>Listo. Abrí el correo desde este mismo celular y tocá el enlace. Si no llega en unos minutos, mirá en spam.</p>
    </section>

    <template v-else-if="cola">
      <p class="secundario panel-yo">{{ yo.email }} · {{ yo.rol }}</p>

      <section class="panel-seccion">
        <h2>Denuncias ({{ cola.revision.length }})</h2>
        <p v-if="!cola.revision.length" class="secundario">No hay vehículos ocultos por denuncias.</p>
        <article v-for="v in cola.revision" :key="v.id" class="panel-item">
          <strong>{{ NOMBRE_TIPO_VEHICULO[v.tipo] }} · {{ v.denuncias }} denuncias</strong>
          <span>{{ v.capacidad }} · {{ v.zona }}</span>
          <ul class="panel-motivos">
            <li v-for="(m, i) in v.motivos" :key="i">{{ MOTIVO[m.motivo] }}<template v-if="m.detalle">: “{{ m.detalle }}”</template> · {{ haceTexto(m.creado, ahora) }}</li>
          </ul>
          <a :href="`tel:${v.telefono}`" class="secundario">Llamar al voluntario: {{ v.telefono }}</a>
          <div class="panel-botones">
            <button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('vehiculo', v.id, 'restaurar')">Volver a publicar</button>
            <button type="button" class="btn btn-tinta" :disabled="!!ocupado" @click="accion('vehiculo', v.id, 'ocultar')">Ocultar</button>
          </div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Vehículos sin verificar ({{ cola.sinVerificar.length }})</h2>
        <p v-if="!cola.sinVerificar.length" class="secundario">Nada pendiente.</p>
        <article v-for="v in cola.sinVerificar" :key="v.id" class="panel-item">
          <strong>{{ NOMBRE_TIPO_VEHICULO[v.tipo] }} · {{ v.capacidad }}</strong>
          <span>{{ v.zona }} · {{ v.horario }}</span>
          <a :href="`tel:${v.telefono}`" class="secundario">{{ v.contacto === 'whatsapp' ? 'WhatsApp' : 'Llamada' }}: {{ v.telefono }} · publicado {{ haceTexto(v.creado, ahora) }}</a>
          <div class="panel-botones">
            <button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('vehiculo', v.id, 'ocultar')">Ocultar</button>
            <button type="button" class="btn btn-tinta" :disabled="!!ocupado" @click="accion('vehiculo', v.id, 'verificar')">
              {{ hecho === `vehiculo:${v.id}:verificar` ? 'Verificado' : 'Verificar' }}
            </button>
          </div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Puntos de riesgo</h2>
        <article v-for="p in cola.riesgo" :key="p.id" class="panel-item">
          <strong>{{ p.nombre }}<span v-if="p.aVerificar" class="secundario"> · a verificar</span></strong>
          <span class="secundario">{{ p.fuente }}</span>
          <a :href="`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`" target="_blank" rel="noopener">Ver en el mapa ({{ p.lat }}, {{ p.lng }})</a>
          <div class="panel-botones">
            <button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('riesgo', p.id, 'ocultar')">Sacar</button>
            <button v-if="p.aVerificar" type="button" class="btn btn-tinta" :disabled="!!ocupado" @click="accion('riesgo', p.id, 'confirmar')">Ubicación confirmada</button>
          </div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Publicar aviso oficial</h2>
        <form class="form" @submit.prevent="publicarAviso">
          <Opciones
            v-model="tipoOficialTexto"
            etiqueta="Tipo de aviso"
            :columnas="2"
            :opciones="TIPOS_OFICIAL.map((t) => ({ valor: t, texto: NOMBRE_TIPO_OFICIAL[t] }))"
          />
          <label class="grupo"><span class="etiqueta">Título</span>
            <input v-model="aviso.titulo" class="campo" maxlength="120" required placeholder="Ej.: PY06 cerrada en el km 12,5 por el arroyo Porã">
          </label>
          <label class="grupo"><span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span>
            <textarea v-model="aviso.detalle" class="campo" rows="3" maxlength="400" />
          </label>
          <label class="grupo"><span class="etiqueta">Fuente</span>
            <select v-model="aviso.fuente" class="campo"><option v-for="f in FUENTES_OFICIALES" :key="f">{{ f }}</option></select>
          </label>
          <label class="grupo"><span class="etiqueta">Enlace a la publicación oficial</span>
            <input v-model="aviso.fuenteUrl" class="campo" type="url" required placeholder="https://…">
          </label>
          <label class="grupo"><span class="etiqueta">Ubicación <span class="secundario">(opcional, lat, lng)</span></span>
            <input v-model="aviso.lugar" class="campo" inputmode="decimal" placeholder="-27.2894, -55.8232">
          </label>
          <label class="grupo"><span class="etiqueta">Distrito <span class="secundario">(si no hay ubicación)</span></span>
            <select v-model="aviso.distritoId" class="campo"><option value="">Todo Itapúa</option><option v-for="d in DISTRITOS" :key="d.id" :value="d.id">{{ d.nombre }}</option></select>
          </label>
          <label class="grupo"><span class="etiqueta">Vigente por (horas)</span>
            <input v-model.number="aviso.horas" class="campo" type="number" min="1" max="336">
          </label>
          <button type="submit" class="btn btn-tinta" :disabled="ocupado === 'aviso'">{{ hecho === 'aviso' ? 'Publicado' : ocupado === 'aviso' ? 'Publicando…' : 'Publicar aviso' }}</button>
        </form>
      </section>

      <section class="panel-seccion">
        <h2>Cargar albergue oficial</h2>
        <form class="form" @submit.prevent="publicarAlbergue">
          <label class="grupo"><span class="etiqueta">Nombre</span><input v-model="albergue.nombre" class="campo" maxlength="80" required></label>
          <label class="grupo"><span class="etiqueta">Ubicación (lat, lng)</span><input v-model="albergue.lugar" class="campo" required inputmode="decimal" placeholder="-27.3306, -55.8664"></label>
          <label class="grupo"><span class="etiqueta">Detalle <span class="secundario">(opcional)</span></span><textarea v-model="albergue.detalle" class="campo" rows="2" maxlength="200" /></label>
          <label class="grupo"><span class="etiqueta">Fuente</span>
            <select v-model="albergue.fuente" class="campo"><option v-for="f in FUENTES_OFICIALES" :key="f">{{ f }}</option></select>
          </label>
          <label class="grupo"><span class="etiqueta">Enlace a la fuente</span><input v-model="albergue.fuenteUrl" class="campo" type="url" required placeholder="https://…"></label>
          <button type="submit" class="btn btn-tinta" :disabled="ocupado === 'albergue'">{{ hecho === 'albergue' ? 'Cargado' : 'Cargar albergue' }}</button>
        </form>
      </section>

      <section class="panel-seccion">
        <h2>Avisos vigentes ({{ cola.oficiales.length }})</h2>
        <article v-for="o in cola.oficiales" :key="o.id" class="panel-item">
          <strong>{{ o.titulo }}</strong>
          <span class="secundario">{{ NOMBRE_TIPO_OFICIAL[o.tipo] }} · {{ o.fuente }} · hasta {{ new Date(o.vigenteHasta).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' }) }}</span>
          <div class="panel-botones"><button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('oficial', o.id, 'ocultar')">Retirar</button></div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Reportes de ruta vigentes ({{ cola.rutas.length }})</h2>
        <article v-for="r in cola.rutas" :key="r.id" class="panel-item">
          <strong>{{ NOMBRE_TIPO_RUTA[r.tipo] }} · {{ distritoPorId(r.distritoId)?.nombre ?? 'Itapúa' }}</strong>
          <span v-if="r.comentario">“{{ r.comentario }}”</span>
          <span class="secundario">{{ haceTexto(r.actualizado, ahora) }} · {{ r.confirmaciones + 1 }} avisos · {{ r.libres }} dicen libre</span>
          <div class="panel-botones"><button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('ruta', r.id, 'ocultar')">Ocultar</button></div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Puntos de ayuda ({{ cola.ayuda.length }})</h2>
        <article v-for="a in cola.ayuda" :key="a.id" class="panel-item">
          <strong>{{ a.nombre }}<span v-if="a.oficial" class="secundario"> · oficial</span></strong>
          <span class="secundario">{{ a.tipos.map((t) => NOMBRE_TIPO_AYUDA[t]).join(', ') }} · {{ distritoPorId(a.distritoId)?.nombre ?? 'Itapúa' }}</span>
          <span v-if="a.detalle">{{ a.detalle }}</span>
          <div class="panel-botones"><button type="button" class="btn btn-suave" :disabled="!!ocupado" @click="accion('ayuda', a.id, 'ocultar')">Ocultar</button></div>
        </article>
      </section>

      <section class="panel-seccion">
        <h2>Registro</h2>
        <ul class="panel-registro">
          <li v-for="(r, i) in cola.registro" :key="i">
            <span class="secundario">{{ new Date(r.creado).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' }) }}</span>
            {{ r.accion }} {{ r.objeto }} #{{ r.objetoId }}<template v-if="r.detalle"> · {{ r.detalle }}</template>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style>
.panel {
  max-width: 640px;
  margin: 0 auto;
  padding: calc(var(--arriba) + 16px) 16px calc(var(--abajo) + 48px);
  display: grid;
  align-content: start;
  gap: 24px;
  background: var(--superficie);
  min-height: 100%;
}
.panel .marca {
  text-decoration: none;
  color: var(--tinta);
}
.panel-cabeza {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.panel-error,
.panel-yo {
  margin: 0;
}
.panel-entrar p {
  margin: 0 0 16px;
}
.panel-seccion {
  display: grid;
  gap: 10px;
}
.panel-seccion h2 {
  margin: 0;
  font-size: 22px;
}
.panel-item {
  display: grid;
  gap: 4px;
  padding: 14px 16px;
  border-radius: var(--radio);
  background: var(--fondo);
}
.panel-item a {
  color: var(--verde);
}
.panel-motivos {
  margin: 4px 0;
  padding-left: 18px;
}
.panel-botones {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.panel-botones .btn {
  flex: 1;
  min-height: 48px;
  font-size: 15px;
}
.panel-registro {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  font-size: 14px;
}
</style>
