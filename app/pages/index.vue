<script setup lang="ts">
import { PhCaretDown, PhCrosshair, PhInfo, PhPhoneCall, PhPlus, PhWifiSlash } from '@phosphor-icons/vue'
import { haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_OFICIAL } from '#shared/tipos'
import { ICONO_OFICIAL } from '~/utils/iconos'
import type { RiesgoPublico } from '#shared/tipos'
import type { Capa } from '#shared/tipos'
import type { Distrito } from '~/utils/distritos'

const { estado, descargado, conexion, iniciar: iniciarEstado, traer } = useEstado()
const { pendientes, iniciar: iniciarEnvios } = useEnvios()
const { lugar, eligiendoEnMapa, abierto: reportarAbierto, tipo: tipoReporte, errorGps, pedirGps, ubicacionAproximada } = useReporte()
const ahora = useAhora()

const mapa = ref<{
  irA: (lat: number, lng: number, zoom?: number) => void
  irAVisible: (lat: number, lng: number, zoom?: number, rutaId?: number) => void
  irADistrito: (d: Distrito) => void
  verItapua: () => void
  centro: () => { lat: number; lng: number }
  marcarYo: (lat: number, lng: number, precision: number) => void
}>()

const capa = ref<Capa>('todo')
const capaTexto = computed({ get: () => capa.value as string, set: (v) => (capa.value = v as typeof capa.value) })
// Sin distrito elegido se mira todo el departamento
const distritoActual = ref<Distrito | null>(null)
const nombreLugar = computed(() => distritoActual.value?.nombre ?? 'Itapúa')
const enDistrito = <T,>(lista: T[], campo: (x: T) => boolean) => (distritoActual.value ? lista.filter(campo) : lista)
const verDistritos = ref(false)
const verEmergencia = ref(false)
const verTramos = ref(false)
const verAcerca = ref(false)
const rutaId = ref<number | null>(null)
const riesgoId = ref<number | null>(null)
const verRuta = ref(false)
const verRiesgo = ref(false)
const zona = ref<{ tipo: 'barrio' | 'distrito'; id: string; nombre: string } | null>(null)
const verZona = ref(false)
const ayudaId = ref<number | null>(null)
const verAyuda = ref(false)
const vehiculoId = ref<number | null>(null)
const verVehiculos = ref(false)
const oficialId = ref<number | null>(null)
const verOficial = ref(false)
const hogarId = ref<number | null>(null)
const verHogar = ref(false)
const aviso = useState<string | null>('aviso', () => null)

// Cada hoja se descarga la primera vez que se abre; así la carga inicial queda liviana en 3G
const montadas = reactive({
  reportar: false, distritos: false, emergencia: false, tramos: false, ruta: false, riesgo: false, acerca: false,
  zona: false, ayuda: false, vehiculos: false, oficial: false, hogar: false,
})
watchEffect(() => {
  if (reportarAbierto.value) montadas.reportar = true
  if (verDistritos.value) montadas.distritos = true
  if (verEmergencia.value) montadas.emergencia = true
  if (verTramos.value) montadas.tramos = true
  if (verRuta.value) montadas.ruta = true
  if (verRiesgo.value) montadas.riesgo = true
  if (verAcerca.value) montadas.acerca = true
  if (verZona.value) montadas.zona = true
  if (verAyuda.value) montadas.ayuda = true
  if (verVehiculos.value) montadas.vehiculos = true
  if (verOficial.value) montadas.oficial = true
  if (verHogar.value) montadas.hogar = true
})

const rutas = computed(() => estado.value?.rutas ?? [])
const rutaElegida = computed(() => rutas.value.find((r) => r.id === rutaId.value) ?? null)
const riesgoElegido = computed(() => estado.value?.riesgo.find((r) => r.id === riesgoId.value) ?? null)
const hogarElegido = computed(() => estado.value?.hogares.find((h) => h.id === hogarId.value) ?? null)
const ayudaElegida = computed(() => estado.value?.ayuda?.find((a) => a.id === ayudaId.value) ?? null)
const ayudaDistrito = computed(() => enDistrito(estado.value?.ayuda ?? [], (a) => a.d === distritoActual.value?.id))
const vehiculos = computed(() => estado.value?.vehiculos ?? [])
const vehiculosDistrito = computed(() => enDistrito(vehiculos.value, (v) => v.distritos.includes(distritoActual.value?.id ?? '')))
const oficiales = computed(() => estado.value?.oficiales ?? [])
// Los del distrito que se mira y los de todo Itapúa: primero las alertas, después lo más nuevo
const oficialesLugar = computed(() =>
  oficiales.value
    .filter((o) => !distritoActual.value || !o.d || o.d === distritoActual.value.id)
    .sort((a, b) => Number(b.tipo === 'alerta') - Number(a.tipo === 'alerta') || b.creado.localeCompare(a.creado)),
)
const hayOficiales = computed(() => capa.value !== 'oficial' && oficialesLugar.value.length > 0)
const rutasDistrito = computed(() => enDistrito(rutas.value, (r) => r.d === distritoActual.value?.id))
// Casas con comentario o número aprobado: van en la lista de reportes junto con los caminos
const casasConMensaje = computed(() => (estado.value?.hogares ?? []).filter((h) => h.comentario || h.contacto))
const familias = computed(() => (capa.value === 'todo' ? enDistrito(casasConMensaje.value, (h) => h.d === distritoActual.value?.id).length : 0))
const textoFamilias = computed(() => (familias.value === 1 ? '1 familia contó algo' : `${familias.value} familias contaron algo`))
const conteoPorDistrito = computed(() => {
  const c: Record<string, number> = {}
  for (const r of rutas.value) if (r.d) c[r.d] = (c[r.d] ?? 0) + 1
  return c
})
const ultimoTramo = computed(() => rutasDistrito.value.reduce<string | null>((m, r) => (!m || r.actualizado > m ? r.actualizado : m), null))
const horaDatos = computed(() => (descargado.value ? haceTexto(descargado.value, ahora.value) : null))
const problemaDatos = computed(() => conexion.value === 'sin-conexion' || conexion.value === 'error')

async function irARuta(id: number) {
  const r = rutas.value.find((x) => x.id === id)
  abrirRuta(id)
  await nextTick()
  if (r) mapa.value?.irAVisible(r.lat, r.lng, 16, r.id)
}
function abrirRuta(id: number) {
  verRiesgo.value = false
  verTramos.value = false
  rutaId.value = id
  verRuta.value = true
}
function abrirRiesgo(id: number) {
  riesgoId.value = id
  verRiesgo.value = true
}
function abrirZona(z: { tipo: 'barrio' | 'distrito'; id: string; nombre: string }) {
  zona.value = z
  verZona.value = true
}
function abrirHogar(id: number) {
  hogarId.value = id
  verHogar.value = true
}
// Desde una lista: cierra la lista, lleva el mapa hasta la casa y abre su hoja
async function irAHogar(id: number) {
  verZona.value = false
  verTramos.value = false
  abrirHogar(id)
  await nextTick()
  const h = estado.value?.hogares.find((x) => x.id === id)
  if (h) mapa.value?.irAVisible(h.lat, h.lng, 17)
}
function zonaDesdeHogar(z: { tipo: 'barrio' | 'distrito'; id: string; nombre: string }) {
  verHogar.value = false
  abrirZona(z)
}
function abrirAyuda(id: number) {
  ayudaId.value = id
  verAyuda.value = true
}
function abrirVehiculos(id: number | null = null) {
  vehiculoId.value = id
  verVehiculos.value = true
}
function abrirOficial(id: number | null = null) {
  oficialId.value = id
  verOficial.value = true
}
function ofrecerVehiculo() {
  verVehiculos.value = false
  useState('reporte:ayuda').value = 'vehiculo'
  reportar('ayuda')
}
function reportarDesdeZona() {
  verZona.value = false
  reportar('hogar')
}
function abrirResumen() {
  if (capa.value === 'ayuda') abrirVehiculos()
  else if (capa.value === 'oficial') abrirOficial()
  else verTramos.value = true
}
// Lejos se ve todo el departamento; al acercarse, el distrito que queda en el centro
function alMover(c: { lat: number; lng: number; zoom: number; distritoId: string | null }) {
  if (c.zoom < 12) return void (distritoActual.value = null)
  const d = distritoPorId(c.distritoId)
  if (d) distritoActual.value = d
}
function irADistrito(d: Distrito | null) {
  distritoActual.value = d
  if (d) mapa.value?.irADistrito(d)
  else mapa.value?.verItapua()
}

function reportar(tipo: 'hogar' | 'ruta' | 'ayuda' = tipoReporte.value) {
  tipoReporte.value = tipo
  reportarAbierto.value = true
}
function elegirEnMapa() {
  reportarAbierto.value = false
  eligiendoEnMapa.value = true
  if (lugar.value) mapa.value?.irA(lugar.value.lat, lugar.value.lng, 17)
  else ubicacionAproximada().then((a) => a && eligiendoEnMapa.value && mapa.value?.irA(a.lat, a.lng, 13))
}
function confirmarLugar() {
  const c = mapa.value?.centro()
  if (c) lugar.value = { lat: c.lat, lng: c.lng, fuente: 'mapa' }
  eligiendoEnMapa.value = false
  reportarAbierto.value = true
}
function cancelarLugar() {
  eligiendoEnMapa.value = false
  reportarAbierto.value = true
}
function avisarEnRiesgo(p: RiesgoPublico) {
  verRiesgo.value = false
  lugar.value = { lat: p.lat, lng: p.lng, fuente: 'mapa' }
  reportar('ruta')
}
async function ubicarme() {
  const l = await pedirGps()
  if (l) return mapa.value?.marcarYo(l.lat, l.lng, l.precision ?? 0)
  aviso.value = errorGps.value ?? 'No se pudo leer tu ubicación.'
  const a = await ubicacionAproximada()
  if (a) mapa.value?.irA(a.lat, a.lng, 13)
}
function alUnir() {
  aviso.value = 'Ya había un aviso igual cerca: lo sumamos como confirmación.'
}
watch(aviso, (a) => a && setTimeout(() => aviso.value === a && (aviso.value = null), Math.max(4500, a.length * 60)))

// Enlaces compartidos: /?d=0701 abre el distrito y /?t=12 abre ese aviso de ruta
const ruta = useRoute()
function abrirDesdeEnlace() {
  const d = distritoPorId(String(ruta.query.d ?? ''))
  if (d) irADistrito(d)
  const en = String(ruta.query.en ?? '').split(',').map(Number)
  if (en.length === 2 && en.every(Number.isFinite)) mapa.value?.irA(en[0]!, en[1]!, 17)
  const t = Number(ruta.query.t)
  if (!t) return
  const abrir = (lista = estado.value?.rutas) => {
    const r = lista?.find((x) => x.id === t)
    if (r) irARuta(r.id)
    return !!r
  }
  if (abrir()) return
  const parar = watch(() => estado.value?.rutas, (lista) => abrir(lista) && parar())
}

onMounted(async () => {
  iniciarEstado()
  iniciarEnvios()
  // Apenas la página queda libre se cargan y montan todas las hojas (cerradas): así el primer toque abre al instante
  const despues = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 1500))
  despues(() => {
    for (const k of Object.keys(montadas) as (keyof typeof montadas)[]) montadas[k] = true
  })
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' })
    if (p?.state === 'granted') {
      const l = await pedirGps()
      // Solo se marca: el mapa sigue mostrando todos los avisos
      if (l) mapa.value?.marcarYo(l.lat, l.lng, 0)
    }
  } catch {}
})

const sitio = useRuntimeConfig().public.siteUrl
useSeoMeta({
  ogTitle: 'Tape Itapúa · rutas y caminos en la emergencia',
  ogDescription: 'Rutas cortadas, puentes y barrios sin luz ni agua en Itapúa, reportado por vecinos.',
  // Cambia cada 5 minutos: así WhatsApp no muestra una vieja
  ogImage: `${sitio}/og/itapua/estado.png?t=${Math.floor(Date.now() / 300_000)}`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Cantidad de tramos con problemas en Itapúa y en qué distritos',
  ogUrl: `${sitio}/`,
  twitterCard: 'summary_large_image',
})
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${sitio}/#sitio`,
          url: `${sitio}/`,
          name: 'Tape Itapúa',
          inLanguage: 'es-PY',
          description: 'Mapa ciudadano de Itapúa: rutas cortadas, puentes, arroyos desbordados y barrios sin luz ni agua, reportado por vecinos.',
          publisher: { '@id': `${sitio}/#org` },
        },
        {
          '@type': 'Organization',
          '@id': `${sitio}/#org`,
          name: 'Tape Itapúa',
          url: `${sitio}/`,
          logo: `${sitio}/pwa-512x512.png`,
          areaServed: { '@type': 'AdministrativeArea', name: 'Itapúa, Paraguay' },
          sameAs: ['https://github.com/DariusK1ngg/tape-itapua'],
        },
      ],
    }),
  }],
})
</script>

<template>
  <main class="pantalla" :class="{ eligiendo: eligiendoEnMapa }">
    <ClientOnly>
      <MapaItapua
        ref="mapa"
        :estado="estado"
        :capa="capa"
        :ahora="ahora"
        @ruta="abrirRuta"
        @riesgo="abrirRiesgo"
        @ayuda="abrirAyuda"
        @vehiculo="abrirVehiculos"
        @oficial="abrirOficial"
        @hogar="abrirHogar"
        @zona="abrirZona"
        @listo="abrirDesdeEnlace"
        @mueve="alMover"
      />
    </ClientOnly>

    <header class="arriba">
      <div class="barra">
        <div class="marca-bloque">
          <h1 class="marca">
            <span class="cartel marca-tape">Tape</span>
            <span class="marca-lugar">Itapúa</span>
          </h1>
          <p v-if="!problemaDatos" class="datos-hora" role="status">{{ horaDatos ? `Datos de ${horaDatos}` : 'Cargando datos…' }}</p>
        </div>
        <button type="button" class="selector" aria-haspopup="dialog" @click="verDistritos = true">
          <span class="selector-texto">{{ distritoActual?.nombre ?? 'Todos los distritos' }}</span>
          <PhCaretDown :size="18" aria-hidden="true" />
        </button>
      </div>
      <div v-if="problemaDatos || pendientes.length" class="estado-datos" role="status">
        <template v-if="conexion === 'sin-conexion'">
          <PhWifiSlash :size="16" aria-hidden="true" />
          Sin conexión. Datos de {{ horaDatos ?? 'antes' }}
        </template>
        <template v-else-if="conexion === 'error'">No pudimos traer datos nuevos{{ horaDatos ? `. Los que ves son de ${horaDatos}` : '' }}. Reintentando…</template>
        <template v-if="pendientes.length">{{ problemaDatos ? ' · ' : '' }}{{ pendientes.length }} sin enviar</template>
      </div>
      <div class="fila-capas">
        <Pestanas
          v-model="capaTexto"
          class="capas"
          flotante
          etiqueta="Qué mostrar en el mapa"
          :opciones="[
            { valor: 'todo', texto: 'Todo' },
            { valor: 'rutas', texto: 'Rutas' },
            { valor: 'ayuda', texto: 'Ayuda' },
            { valor: 'oficial', texto: 'Oficial' },
          ]"
        />
        <button type="button" class="acerca-boton" aria-label="Qué es Tape Itapúa y cómo funciona" @click="verAcerca = true">
          <PhInfo :size="24" />
        </button>
      </div>
    </header>

    <div v-if="eligiendoEnMapa" class="mira" aria-hidden="true">
      <PhPlus :size="40" />
    </div>

    <Transition name="sube">
      <div v-if="aviso" class="tostada" role="status">{{ aviso }}</div>
    </Transition>

    <footer class="abajo">
      <template v-if="!eligiendoEnMapa">
        <div class="resumen-tarjeta">
        <div class="fila-extra" :class="{ abierta: hayOficiales }">
          <div class="fila-extra-interno">
            <button type="button" class="oficial-acceso" :tabindex="hayOficiales ? 0 : -1" @click="abrirOficial(oficialesLugar[0]?.id ?? null)">
              <template v-if="oficialesLugar[0]">
                <component :is="ICONO_OFICIAL[oficialesLugar[0].tipo]" :size="20" aria-hidden="true" />
                <span class="solo-lector">{{ NOMBRE_TIPO_OFICIAL[oficialesLugar[0].tipo] }}:</span>
                <strong class="oficial-acceso-titulo">{{ oficialesLugar[0].titulo }}</strong>
                <span class="oficial-acceso-mas">{{ oficialesLugar.length > 1 ? `+${oficialesLugar.length - 1}` : 'leer' }}</span>
              </template>
            </button>
          </div>
        </div>
        <button type="button" class="tramos-resumen" @click="abrirResumen">
          <template v-if="!estado && conexion === 'cargando'">
            <span class="tramos-carga" aria-hidden="true" />
            <span>
              <strong>Cargando avisos de {{ nombreLugar }}…</strong>
              <span class="secundario"> Rutas, barrios y ayuda en camino</span>
            </span>
          </template>
          <template v-else-if="capa === 'ayuda'">
            <span class="tramos-num cartel resumen-verde">{{ ayudaDistrito.length + vehiculosDistrito.length }}</span>
            <span>
              <strong>{{ ayudaDistrito.length }} {{ ayudaDistrito.length === 1 ? 'punto de ayuda' : 'puntos de ayuda' }}</strong>
              y <strong>{{ vehiculosDistrito.length }} {{ vehiculosDistrito.length === 1 ? 'vehículo' : 'vehículos' }}</strong>
              en {{ nombreLugar }}
              <span class="secundario"> · ver vehículos</span>
            </span>
          </template>
          <template v-else-if="capa === 'oficial'">
            <span class="tramos-num cartel resumen-oficial">{{ oficiales.length }}</span>
            <span>
              <strong>{{ oficiales.length === 1 ? 'aviso oficial vigente' : 'avisos oficiales vigentes' }}</strong>
              <span class="secundario"> · Municipalidad, COE, SEN, ANDE, Patrulla Caminera</span>
            </span>
          </template>
          <template v-else-if="rutasDistrito.length">
            <span class="tramos-num cartel">{{ rutasDistrito.length }}</span>
            <span>
              <strong>{{ rutasDistrito.length === 1 ? 'tramo con problemas' : 'tramos con problemas' }}</strong>
              en {{ nombreLugar }}
              <span v-if="ultimoTramo && !familias" class="secundario"> · último aviso {{ haceTexto(ultimoTramo, ahora) }}</span>
              <span v-if="familias" class="resumen-familias"><span class="punto-comentario" aria-hidden="true" />{{ textoFamilias }}</span>
            </span>
          </template>
          <span v-else>
            <strong>Sin reportes recientes de rutas en {{ nombreLugar }}.</strong>
            <span class="secundario"> No quiere decir que estén libres.</span>
            <span v-if="familias" class="resumen-familias"><span class="punto-comentario" aria-hidden="true" />{{ textoFamilias }}</span>
          </span>
        </button>
        </div>

        <div class="acciones">
          <!-- Antes de que cargue el JS funciona como llamada directa al 911 -->
          <a href="tel:911" class="btn btn-vial emergencia" role="button" aria-haspopup="dialog" @click.prevent="verEmergencia = true">
            <PhPhoneCall :size="22" aria-hidden="true" />
            <span>Emergencia</span>
          </a>
          <button type="button" class="redondo" aria-label="Mostrar mi ubicación" @click="ubicarme">
            <PhCrosshair :size="22" />
          </button>
          <button type="button" class="btn btn-tinta reportar" @click="reportar()">Reportar</button>
        </div>
      </template>

      <div v-else class="elegir">
        <p class="elegir-texto">Mové el mapa hasta que la cruz quede justo en el lugar.</p>
        <div class="elegir-botones">
          <button type="button" class="btn btn-suave" @click="cancelarLugar">Cancelar</button>
          <button type="button" class="btn btn-tinta" @click="confirmarLugar">Es acá</button>
        </div>
      </div>
    </footer>


    <LazyHojaReportar v-if="montadas.reportar" @mapa="elegirEnMapa" @unido="alUnir" />
    <LazyHojaDistritos v-if="montadas.distritos" v-model:abierto="verDistritos" :actual="distritoActual?.id ?? null" :conteo="conteoPorDistrito" @elegir="irADistrito" />
    <LazyHojaEmergencia v-if="montadas.emergencia" v-model:abierto="verEmergencia" :distrito-id="distritoActual?.id" />
    <LazyHojaReportes v-if="montadas.tramos" v-model:abierto="verTramos" :rutas="rutas" :hogares="casasConMensaje" :distrito-id="distritoActual?.id" :inicial="capa === 'rutas' ? 'caminos' : 'todo'" @ruta="irARuta" @hogar="irAHogar" />
    <LazyHojaRuta v-if="montadas.ruta" v-model:abierto="verRuta" :ruta="rutaElegida" />
    <LazyHojaRiesgo v-if="montadas.riesgo" v-model:abierto="verRiesgo" :punto="riesgoElegido" :rutas="rutas" @avisar="avisarEnRiesgo" @ruta="abrirRuta" />
    <LazyHojaAcerca v-if="montadas.acerca" v-model:abierto="verAcerca" :distrito-id="distritoActual?.id" @actualizar="traer" />
    <LazyHojaHogar v-if="montadas.hogar" v-model:abierto="verHogar" :hogar="hogarElegido" @zona="zonaDesdeHogar" />
    <LazyHojaZona v-if="montadas.zona" v-model:abierto="verZona" :zona="zona" :hogares="estado?.hogares ?? []" @reportar="reportarDesdeZona" @hogar="irAHogar" />
    <LazyHojaAyuda v-if="montadas.ayuda" v-model:abierto="verAyuda" :punto="ayudaElegida" />
    <LazyHojaVehiculos v-if="montadas.vehiculos" v-model:abierto="verVehiculos" :vehiculos="vehiculos" :distrito-id="distritoActual?.id" :elegido="vehiculoId" @ofrecer="ofrecerVehiculo" />
    <LazyHojaOficial v-if="montadas.oficial" v-model:abierto="verOficial" :avisos="oficiales" :elegido="oficialId" :distrito-id="distritoActual?.id" />
  </main>
</template>

<style>
.pantalla {
  position: fixed;
  inset: 0;
  overflow: hidden;
}

.arriba {
  position: absolute;
  z-index: 500;
  top: calc(var(--arriba) + 10px);
  left: 10px;
  right: 10px;
  display: grid;
  gap: 8px;
  pointer-events: none;
}
.arriba > * {
  pointer-events: auto;
}
.barra {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 6px 6px 16px;
  border-radius: var(--radio);
  background: rgb(255 255 255 / 0.97);
  box-shadow: var(--sombra);
}
/* Las tres franjas de la bandera de Itapúa, finitas, en el borde superior */
.barra::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 6px;
  background: linear-gradient(var(--verde) 0 2px, var(--superficie) 2px 4px, var(--rojo) 4px 6px);
}
.selector {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 48px;
  max-width: 60%;
  padding: 0 10px 0 12px;
  border-radius: 10px;
  background: var(--fondo-2);
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease);
}
.selector:hover {
  background: var(--fondo-3);
}
.selector-texto {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.marca-bloque {
  min-width: 0;
  display: grid;
  gap: 0;
}
.datos-hora {
  margin: -2px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--tinta-suave);
}
.estado-datos {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgb(255 255 255 / 0.92);
  font-size: 13px;
  font-weight: 600;
  color: var(--tinta-suave);
}
/* Cinco capas: en pantallas chicas la fila se desliza de costado */
.fila-capas {
  display: flex;
  align-items: stretch;
  gap: 8px;
}
.capas {
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  border-radius: var(--radio);
}
.capas .pestanas {
  width: max-content;
}
.capas .pestana {
  min-height: 40px;
  font-size: 14px;
}

.abajo {
  position: absolute;
  z-index: 500;
  left: 10px;
  right: 10px;
  bottom: calc(var(--abajo) + 26px);
  display: grid;
  gap: 8px;
}
.resumen-tarjeta {
  overflow: hidden;
  border-radius: var(--radio);
  background: rgb(255 255 255 / 0.97);
  box-shadow: var(--sombra);
}
.fila-extra {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows var(--t-media) var(--ease), opacity var(--t-media) var(--ease);
}
.fila-extra.abierta {
  grid-template-rows: 1fr;
  opacity: 1;
}
.fila-extra-interno {
  min-height: 0;
  overflow: hidden;
}
.fila-extra:not(.abierta) .fila-extra-interno {
  visibility: hidden;
}
.oficial-acceso {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 8px 16px;
  background: var(--tinta);
  color: #fff;
  text-align: left;
  font-size: 14px;
  line-height: 1.3;
}
.oficial-acceso svg {
  flex: none;
}
.oficial-acceso-titulo {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.oficial-acceso-mas {
  flex: none;
  font-size: 13px;
  opacity: 0.85;
}
.tramos-resumen {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 10px 16px;
  text-align: left;
  font-size: 15px;
  line-height: 1.3;
  transition: background-color var(--t-corta) var(--ease);
}
.tramos-resumen:hover {
  background: rgb(0 0 0 / 0.04);
}
.resumen-familias {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 14px;
}
.tramos-num {
  display: grid;
  place-items: center;
  min-width: 44px;
  height: 44px;
  padding: 0 8px;
  border-radius: 10px;
  background: var(--vial);
  color: var(--vial-negro);
  font-size: 30px;
}
.resumen-verde {
  background: var(--verde);
  color: #fff;
}
.resumen-oficial {
  background: var(--tinta);
  color: #fff;
}
/* En pantallas bajas la tarjeta se achica para dejar ver el mapa */
@media (max-height: 700px) {
  .tramos-resumen {
    min-height: 44px;
    padding-block: 6px;
  }
  .tramos-num {
    min-width: 32px;
    height: 32px;
    font-size: 22px;
  }
  .tramos-num + span .secundario {
    display: none;
  }
}
.acciones {
  display: grid;
  grid-template-columns: auto 56px 1fr;
  gap: 8px;
}
.emergencia {
  padding: 0 16px;
  text-decoration: none;
  box-shadow: var(--sombra);
}
.redondo {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra);
  transition: background-color var(--t-corta) var(--ease);
}
.redondo:hover {
  background: var(--fondo-2);
}
.reportar {
  min-height: 60px;
  font-size: 19px;
  box-shadow: var(--sombra);
}

.mira {
  position: absolute;
  z-index: 450;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  color: var(--tinta);
  filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff);
  pointer-events: none;
}
.eligiendo .fila-capas,
.eligiendo .estado-datos {
  visibility: hidden;
}
.elegir {
  display: grid;
  gap: 10px;
  padding: 16px;
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra);
}
.elegir-texto {
  margin: 0;
  font-weight: 600;
}
.elegir-botones {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 8px;
}

.acerca-boton {
  display: grid;
  place-items: center;
  flex: none;
  width: 52px;
  margin-left: auto;
  border-radius: var(--radio);
  background: rgb(255 255 255 / 0.96);
  box-shadow: var(--sombra-baja);
  color: var(--tinta);
  transition: background-color var(--t-corta) var(--ease);
}
.acerca-boton:hover {
  background: var(--fondo-2);
}

.tostada {
  position: absolute;
  z-index: 600;
  left: 50%;
  bottom: calc(var(--abajo) + 160px);
  transform: translateX(-50%);
  width: min(92vw, 420px);
  padding: 14px 18px;
  border-radius: var(--radio);
  background: var(--tinta);
  color: var(--superficie);
  box-shadow: var(--sombra);
  font-weight: 600;
}
.tramos-carga {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--fondo-2);
  animation: pulso-suave 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
@keyframes pulso-suave {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
}
@media (min-width: 900px) {
  .arriba {
    left: 16px;
    right: auto;
    top: 16px;
    width: 420px;
  }
  .abajo {
    left: auto;
    right: 16px;
    bottom: 28px;
    width: 420px;
  }
}
</style>
