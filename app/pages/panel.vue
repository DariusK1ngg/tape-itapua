<script setup lang="ts">
import {
  PhArrowClockwise, PhArrowLeft, PhClockCounterClockwise, PhEye, PhEyeSlash, PhKey, PhMapPin, PhMegaphone, PhPhoneCall, PhSignOut, PhTray,
} from '@phosphor-icons/vue'
import { faltaTexto, haceTexto } from '#shared/reglas'
import { NOMBRE_TIPO_AYUDA, NOMBRE_TIPO_OFICIAL, NOMBRE_TIPO_RUTA, NOMBRE_TIPO_VEHICULO } from '#shared/tipos'
import { FUENTES_OFICIALES, TIPOS_OFICIAL, type OPERADORAS, type TipoAyuda, type TipoOficial, type TipoRuta, type TipoVehiculo } from '#shared/constantes'
import { mensajeErrorClave, mensajeErrorEnlace, mensajeErrorIngreso, reglasClave, validarClaveNueva } from '~/utils/auth'
import { DISTRITOS } from '~/utils/distritos'
import { ICONO_OFICIAL, ICONO_RUTA, ICONO_VEHICULO } from '~/utils/iconos'
import { ajustarPagina, paginar } from '~/utils/paginacion'
import type { ItemEditable } from '~/components/PanelEditar.vue'

useHead({ title: 'Moderación · Tape Itapúa', meta: [{ name: 'robots', content: 'noindex' }] })

interface VehiculoMod {
  id: number; tipo: TipoVehiculo; capacidad: string; zona: string; horario: string; contacto: 'whatsapp' | 'llamada'; telefono: string
  denuncias: number; creado: string; vence: string; motivos?: { motivo: string; detalle: string | null; creado: string }[]
}
interface VehiculoActivo {
  id: number; tipo: TipoVehiculo; capacidad: string; zona: string; horario: string; contacto: 'whatsapp' | 'llamada'; telefono: string
  lat: number | null; lng: number | null; verificado: boolean; creado: string; renovado: string; vence: string
}
interface HogarMod {
  id: number; creado: string; lat: number; lng: number; distritoId: string | null; barrioId: string | null
  luz: boolean; luzDesde: string | null; agua: 'si' | 'poca' | 'no'; aguaCasa: 'no' | 'calle' | 'adentro'
  senal: 'buena' | 'intermitente' | 'sin'; operadora: (typeof OPERADORAS)[number]; comentario: string | null
  comentarioEstado: 'pendiente' | 'aprobada' | 'rechazada' | null
  telefono: string | null; vence: string
}
interface Cola {
  revision: VehiculoMod[]
  sinVerificar: VehiculoMod[]
  vehiculos: VehiculoActivo[]
  hogares: HogarMod[]
  riesgo: { id: number; nombre: string; detalle: string; lat: number; lng: number; fuente: string; aVerificar: boolean }[]
  rutas: { id: number; tipo: TipoRuta; comentario: string | null; lat: number; lng: number; distritoId: string | null; actualizado: string; vence: string; confirmaciones: number; libres: number }[]
  ayuda: { id: number; nombre: string; tipos: TipoAyuda[]; detalle: string | null; horario: string | null; oficial: boolean; lat: number; lng: number; distritoId: string | null; vence: string }[]
  oficiales: { id: number; tipo: TipoOficial; titulo: string; detalle: string | null; fuente: string; fuenteUrl: string; lat: number | null; lng: number | null; distritoId: string | null; vigenteHasta: string }[]
  registro: { creado: string; accion: string; objeto: string; objetoId: string; detalle: string | null }[]
  registroTotal?: number
  fotos: FotoMod[]
}
interface RespuestaCola extends Partial<Cola> {
  yo?: { email: string; rol: string; debeCambiarClave?: boolean }
  cola?: Cola | null
}
interface FotoMod {
  id: number; objeto: 'ruta' | 'hogar' | 'ayuda' | 'vehiculo'; objetoId: number; estado: 'pendiente' | 'aprobada'; creado: string
  distritoId: string | null; detalle: string | null; url: string | null
}
type Objeto = 'vehiculo' | 'ruta' | 'ayuda' | 'hogar' | 'riesgo' | 'oficial' | 'foto' | 'comentario'
const SECCIONES = ['revisar', 'publicar', 'mapa', 'registro'] as const
const CAPAS = ['rutas', 'ayuda', 'vehiculos', 'hogares', 'oficiales', 'riesgo', 'fotos'] as const
type Seccion = (typeof SECCIONES)[number]
type CapaMod = (typeof CAPAS)[number]

const { sesion, conClave, debeCambiarClave, cargar, pedirEnlace, entrarConClave, ponerClave, api, salir } = useSesion()
const route = useRoute()
const router = useRouter()
const ahora = useAhora()
const yo = ref<{ email: string; rol: string } | null>(null)
const cola = ref<Cola | null>(null)
const iniciando = ref(true)
const cargando = ref(false)
const email = ref('')
const claveIngreso = ref('')
const verClaveIngreso = ref(false)
const inputEmail = ref<HTMLInputElement | null>(null)
const enlaceEnviado = ref(false)
const error = ref<string | null>(null)
const leerSeccion = (v: unknown): Seccion => (SECCIONES.includes(v as Seccion) ? (v as Seccion) : 'revisar')
const leerCapa = (v: unknown): CapaMod => (CAPAS.includes(v as CapaMod) ? (v as CapaMod) : 'rutas')
const leerPagina = (v: unknown): number => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 ? n : 1
}
const POR_PAGINA_REVISAR = 12
const POR_PAGINA_MAPA = 15
const POR_PAGINA_FOTOS = 12
const POR_PAGINA_REGISTRO = 20

const seccion = ref<Seccion>(leerSeccion(route.query.s))
const seccionTexto = computed({ get: () => seccion.value as string, set: (v) => (seccion.value = v as Seccion) })
const capa = ref<CapaMod>(leerCapa(route.query.c))
const capaTexto = computed({ get: () => capa.value as string, set: (v) => (capa.value = v as CapaMod) })
const pagina = ref<number>(leerPagina(route.query.p))
const registroItems = ref<Cola['registro']>([])
const registroTotal = ref(0)
const cargandoRegistro = ref(false)

let sincronizandoRuta = false
watch([seccion, capa], () => {
  if (!sincronizandoRuta) pagina.value = 1
})
watch([seccion, capa, pagina], ([s, c, p]) => {
  if (!import.meta.client) return
  const query: Record<string, string> = {}
  if (s !== 'revisar') query.s = s
  if (s === 'mapa' && c !== 'rutas') query.c = c
  if (p > 1 && s !== 'publicar') query.p = String(p)
  if (route.query.s !== query.s || route.query.c !== query.c || route.query.p !== query.p) {
    router.replace({ query })
  }
})
watch(() => [route.query.s, route.query.c, route.query.p], ([s, c, p]) => {
  sincronizandoRuta = true
  seccion.value = leerSeccion(s)
  capa.value = leerCapa(c)
  pagina.value = leerPagina(p)
  nextTick(() => (sincronizandoRuta = false))
})

const MOTIVO: Record<string, string> = { cobra: 'Cobra por la ayuda', no_responde: 'No responde', otro: 'Otra cosa' }
const mensajeDe = (e: unknown) => (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? (e as Error).message
const nombreDistrito = (id: string | null) => distritoPorId(id)?.nombre ?? 'Itapúa'
const enMapa = (lat: number | null, lng: number | null) => (lat === null || lng === null ? null : `/?en=${lat},${lng}`)

// Lo que se acaba de tocar desaparece al instante; si el servidor falla, vuelve
const ocultos = reactive(new Set<string>())
const resueltos = reactive(new Set<string>())
const clave = (o: Objeto, id: number) => `${o}:${id}`

const denuncias = computed(() => (cola.value?.revision ?? []).filter((v) => !ocultos.has(clave('vehiculo', v.id)) && !resueltos.has(clave('vehiculo', v.id))))
const sinVerificar = computed(() => (cola.value?.sinVerificar ?? []).filter((v) => !ocultos.has(clave('vehiculo', v.id)) && !resueltos.has(clave('vehiculo', v.id))))
const riesgoPendiente = computed(() => (cola.value?.riesgo ?? []).filter((p) => p.aVerificar && !ocultos.has(clave('riesgo', p.id)) && !resueltos.has(clave('riesgo', p.id))))
const fotosPendientes = computed(() => (cola.value?.fotos ?? []).filter((f) => f.estado === 'pendiente' && !ocultos.has(clave('foto', f.id)) && !resueltos.has(clave('foto', f.id))))
const comentariosPendientes = computed(() => (cola.value?.hogares ?? []).filter((h) => (h.comentario || h.telefono) && h.comentarioEstado === 'pendiente' && !ocultos.has(clave('hogar', h.id)) && !ocultos.has(clave('comentario', h.id)) && !resueltos.has(clave('comentario', h.id))))
const pendientes = computed(() => fotosPendientes.value.length + comentariosPendientes.value.length + denuncias.value.length + sinVerificar.value.length + riesgoPendiente.value.length)

type ItemRevisar =
  | { tipo: 'foto'; key: string; dato: FotoMod }
  | { tipo: 'comentario'; key: string; dato: HogarMod }
  | { tipo: 'denuncia'; key: string; dato: VehiculoMod }
  | { tipo: 'vehiculo'; key: string; dato: VehiculoMod }
  | { tipo: 'riesgo'; key: string; dato: Cola['riesgo'][number] }

const pendientesLista = computed<ItemRevisar[]>(() => [
  ...fotosPendientes.value.map((dato) => ({ tipo: 'foto' as const, key: `f${dato.id}`, dato })),
  ...comentariosPendientes.value.map((dato) => ({ tipo: 'comentario' as const, key: `c${dato.id}`, dato })),
  ...denuncias.value.map((dato) => ({ tipo: 'denuncia' as const, key: `d${dato.id}`, dato })),
  ...sinVerificar.value.map((dato) => ({ tipo: 'vehiculo' as const, key: `v${dato.id}`, dato })),
  ...riesgoPendiente.value.map((dato) => ({ tipo: 'riesgo' as const, key: `r${dato.id}`, dato })),
])
const revisarPagina = computed(() => paginar(pendientesLista.value, pagina.value, POR_PAGINA_REVISAR))

// Qué muestra la foto, en palabras, para decidir rápido
function deQueEs(f: FotoMod) {
  const lugar = f.distritoId ? ` · ${nombreDistrito(f.distritoId)}` : ''
  if (f.objeto === 'ruta') return `Aviso de ruta: ${f.detalle ? NOMBRE_TIPO_RUTA[f.detalle as TipoRuta].toLowerCase() : 'sin datos'}${lugar}`
  if (f.objeto === 'ayuda') return `Punto de ayuda “${f.detalle ?? ''}”${lugar}`
  if (f.objeto === 'vehiculo') return `Vehículo: ${f.detalle ? NOMBRE_TIPO_VEHICULO[f.detalle as TipoVehiculo].toLowerCase() : ''}`
  return `Un hogar${lugar}`
}
const TEXTO_AGUA = { si: 'Con agua', poca: 'Poca agua', no: 'Sin agua' } as const
const TEXTO_INUNDACION = { no: null, calle: 'Agua en la calle', adentro: 'Agua adentro' } as const
const TEXTO_SENAL = { buena: 'Señal buena', intermitente: 'Va y viene', sin: 'Sin señal' } as const
function resumenHogar(h: HogarMod) {
  const partes = [h.luz ? 'Con luz' : 'Sin luz', TEXTO_AGUA[h.agua], TEXTO_INUNDACION[h.aguaCasa], `${TEXTO_SENAL[h.senal]} (${h.operadora})`]
  return partes.filter(Boolean).join(' · ')
}

const vigentes = computed(() => ({
  rutas: (cola.value?.rutas ?? []).filter((x) => !ocultos.has(clave('ruta', x.id))),
  ayuda: (cola.value?.ayuda ?? []).filter((x) => !ocultos.has(clave('ayuda', x.id))),
  vehiculos: (cola.value?.vehiculos ?? []).filter((x) => !ocultos.has(clave('vehiculo', x.id))),
  hogares: (cola.value?.hogares ?? []).filter((x) => !ocultos.has(clave('hogar', x.id))),
  oficiales: (cola.value?.oficiales ?? []).filter((x) => !ocultos.has(clave('oficial', x.id))),
  riesgo: (cola.value?.riesgo ?? []).filter((x) => !ocultos.has(clave('riesgo', x.id))),
  fotos: (cola.value?.fotos ?? []).filter((x) => x.estado === 'aprobada' && !ocultos.has(clave('foto', x.id))),
}))
const totalVigentes = computed(
  () => vigentes.value.rutas.length + vigentes.value.ayuda.length + vigentes.value.vehiculos.length + vigentes.value.hogares.length + vigentes.value.oficiales.length + vigentes.value.fotos.length,
)
const porPaginaMapa = computed(() => (capa.value === 'fotos' ? POR_PAGINA_FOTOS : POR_PAGINA_MAPA))
const mapaPagina = computed(() => ({
  rutas: paginar(vigentes.value.rutas, pagina.value, POR_PAGINA_MAPA),
  ayuda: paginar(vigentes.value.ayuda, pagina.value, POR_PAGINA_MAPA),
  vehiculos: paginar(vigentes.value.vehiculos, pagina.value, POR_PAGINA_MAPA),
  hogares: paginar(vigentes.value.hogares, pagina.value, POR_PAGINA_MAPA),
  oficiales: paginar(vigentes.value.oficiales, pagina.value, POR_PAGINA_MAPA),
  riesgo: paginar(vigentes.value.riesgo, pagina.value, POR_PAGINA_MAPA),
  fotos: paginar(vigentes.value.fotos, pagina.value, POR_PAGINA_FOTOS),
}))

watch([pendientes, seccion], () => {
  if (seccion.value === 'revisar' && cola.value) {
    pagina.value = ajustarPagina(pagina.value, pendientes.value, POR_PAGINA_REVISAR)
  }
})
watch([() => vigentes.value[capa.value].length, seccion, capa], () => {
  if (seccion.value === 'mapa' && cola.value) {
    pagina.value = ajustarPagina(pagina.value, vigentes.value[capa.value].length, porPaginaMapa.value)
  }
})

async function cargarRegistro(p: number) {
  if (!yo.value || debeCambiarClave.value) return
  cargandoRegistro.value = true
  try {
    const r = await api<{ items: Cola['registro']; total: number; pagina: number }>(
      `/api/mod/registro?pagina=${p}&porPagina=${POR_PAGINA_REGISTRO}`,
    )
    registroItems.value = r.items
    registroTotal.value = r.total
    const ajustada = ajustarPagina(p, r.total, POR_PAGINA_REGISTRO)
    if (ajustada !== p) pagina.value = ajustada
  } catch (e) {
    error.value = mensajeDe(e)
  } finally {
    cargandoRegistro.value = false
  }
}

watch([seccion, pagina], ([s, p]) => {
  if (s !== 'registro' || !cola.value) return
  if (p === 1 && registroItems.value.length && registroItems.value === cola.value.registro) return
  cargarRegistro(p)
})

const tostada = ref<{ texto: string; deshacer?: () => void } | null>(null)
let tTostada: ReturnType<typeof setTimeout> | undefined
function avisar(texto: string, deshacer?: () => void) {
  clearTimeout(tTostada)
  tostada.value = { texto, deshacer }
  tTostada = setTimeout(() => (tostada.value = null), 6000)
}

async function refrescar(silencioso?: boolean | Event) {
  const callado = silencioso === true
  error.value = null
  cargando.value = true
  try {
    const r = await api<RespuestaCola>('/api/mod/cola')
    sesion.value = true
    if (r.yo) {
      yo.value = { email: r.yo.email, rol: r.yo.rol }
      debeCambiarClave.value = Boolean(r.yo.debeCambiarClave)
      if (r.yo.debeCambiarClave) {
        cola.value = null
        return
      }
    } else {
      const u = await api<{ email: string; rol: string; debeCambiarClave?: boolean }>('/api/mod/yo')
      yo.value = { email: u.email, rol: u.rol }
      debeCambiarClave.value = Boolean(u.debeCambiarClave)
      if (u.debeCambiarClave) {
        cola.value = null
        return
      }
    }
    const datos = r.cola ?? r
    cola.value = {
      revision: datos.revision ?? [],
      sinVerificar: datos.sinVerificar ?? [],
      vehiculos: datos.vehiculos ?? [],
      hogares: datos.hogares ?? [],
      riesgo: datos.riesgo ?? [],
      rutas: datos.rutas ?? [],
      ayuda: datos.ayuda ?? [],
      oficiales: datos.oficiales ?? [],
      registro: datos.registro ?? [],
      registroTotal: datos.registroTotal ?? (datos.registro ?? []).length,
      fotos: datos.fotos ?? [],
    }
    registroItems.value = cola.value.registro
    registroTotal.value = cola.value.registroTotal ?? cola.value.registro.length
    ocultos.clear()
    resueltos.clear()
    if (seccion.value === 'registro' && pagina.value > 1) {
      await cargarRegistro(pagina.value)
    }
  } catch (e) {
    yo.value = null
    const estado = (e as { statusCode?: number; status?: number }).statusCode ?? (e as { status?: number }).status
    if (estado === 401) sesion.value = false
    error.value = callado && estado === 401 ? null : mensajeDe(e)
  } finally {
    cargando.value = false
  }
}

const editandoAbierto = ref(false)
const itemEditable = ref<ItemEditable | null>(null)
const guardandoEdicion = ref(false)
const errorEdicion = ref<string | null>(null)

function abrirEdicion(item: ItemEditable) {
  errorEdicion.value = null
  itemEditable.value = item
  editandoAbierto.value = true
}

async function guardarEdicion(payload: Record<string, unknown>) {
  if (guardandoEdicion.value) return
  errorEdicion.value = null
  guardandoEdicion.value = true
  try {
    const r = await api<{ ok: true; item: Record<string, unknown> }>('/api/mod/editar', { method: 'POST', body: payload })
    const obj = payload.objeto as ItemEditable['objeto']
    const id = Number(payload.id)
    if (cola.value) {
      const actualizar = (lista: { id: number }[] | undefined) => {
        const target = lista?.find((x) => Number(x.id) === id)
        if (target) Object.assign(target, r.item)
      }
      if (obj === 'ruta') actualizar(cola.value.rutas)
      else if (obj === 'ayuda') actualizar(cola.value.ayuda)
      else if (obj === 'vehiculo') {
        actualizar(cola.value.vehiculos)
        actualizar(cola.value.revision)
        actualizar(cola.value.sinVerificar)
      } else if (obj === 'hogar') actualizar(cola.value.hogares)
      else if (obj === 'oficial') actualizar(cola.value.oficiales)
      else if (obj === 'riesgo') actualizar(cola.value.riesgo)
    }
    editandoAbierto.value = false
    avisar('Cambios guardados.')
  } catch (e) {
    errorEdicion.value = mensajeDe(e)
  } finally {
    guardandoEdicion.value = false
  }
}

const entrando = ref(false)
const pidiendo = ref(false)
const enviando = computed(() => entrando.value || pidiendo.value)

async function entrar() {
  if (enviando.value) return
  error.value = null
  entrando.value = true
  try {
    const r = await entrarConClave(email.value.trim(), claveIngreso.value)
    if (!r.ok) {
      error.value = mensajeErrorIngreso(r.error_code)
      return
    }
    claveIngreso.value = ''
    verClaveIngreso.value = false
    await refrescar()
  } finally {
    entrando.value = false
  }
}

async function mandarEnlace() {
  if (enviando.value) return
  error.value = null
  const correo = email.value.trim()
  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    error.value = 'Escribí tu correo arriba para mandarte el enlace.'
    inputEmail.value?.focus()
    return
  }
  pidiendo.value = true
  try {
    const r = await pedirEnlace(correo)
    if (!r.ok) {
      error.value = mensajeErrorEnlace(r.error_code)
      return
    }
    enlaceEnviado.value = true
  } finally {
    pidiendo.value = false
  }
}

const editandoClave = ref(false)
const nuevaClave = ref('')
const repetirClave = ref('')
const verClaveNueva = ref(false)
const guardandoClave = ref(false)
const errorClave = ref<string | null>(null)
const inputClaveNueva = ref<HTMLInputElement | null>(null)
const estadoReglas = computed(() => reglasClave(nuevaClave.value))
const mostrarRecuadroClave = computed(() => editandoClave.value || (!conClave.value && seccion.value === 'revisar'))

function abrirCambioClave() {
  errorClave.value = null
  editandoClave.value = conClave.value ? !editandoClave.value : true
  if (mostrarRecuadroClave.value) {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' })
    nextTick(() => inputClaveNueva.value?.focus())
  }
}

function cerrarCambioClave() {
  editandoClave.value = false
  errorClave.value = null
  nuevaClave.value = ''
  repetirClave.value = ''
  verClaveNueva.value = false
}

async function guardarClave() {
  if (guardandoClave.value) return
  errorClave.value = null
  const fallo = validarClaveNueva(nuevaClave.value, repetirClave.value)
  if (fallo) {
    errorClave.value = fallo
    return
  }
  guardandoClave.value = true
  const yaTenia = conClave.value
  const eraObligatoria = debeCambiarClave.value
  try {
    const r = await ponerClave(nuevaClave.value, repetirClave.value)
    if (!r.ok) {
      errorClave.value = mensajeErrorClave(r.error_code)
      return
    }
    cerrarCambioClave()
    if (eraObligatoria) await refrescar()
    avisar(yaTenia || eraObligatoria ? 'Contraseña actualizada.' : 'Contraseña guardada. La próxima vez entrás directo.')
  } finally {
    guardandoClave.value = false
  }
}

const ESTADO_COMENTARIO = { pendiente: 'sin revisar', aprobada: 'se ve en el mapa', rechazada: 'rechazado' } as const

const TEXTO_HECHO: Record<string, string> = {
  ocultar: 'Oculto del mapa.', restaurar: 'Publicado de nuevo.', verificar: 'Vehículo verificado.', confirmar: 'Ubicación confirmada.',
  aprobar: 'Foto publicada.',
}

async function accion(objeto: Objeto, id: number, que: 'ocultar' | 'restaurar' | 'verificar' | 'confirmar' | 'aprobar') {
  const k = clave(objeto, id)
  const conjunto = que === 'ocultar' ? ocultos : resueltos
  conjunto.add(k)
  try {
    await api('/api/mod/accion', { method: 'POST', body: { objeto, id: Number(id), accion: que } })
    // Una foto rechazada se borra al momento: no tiene vuelta atrás
    if (objeto === 'foto') {
      if (que === 'aprobar') {
        const f = cola.value?.fotos.find((x) => x.id === id)
        if (f) f.estado = 'aprobada'
        resueltos.delete(k)
      }
      return avisar(que === 'aprobar' ? 'Foto publicada.' : 'Foto borrada.')
    }
    // El reporte del hogar sigue en el mapa; solo cambia si se ve el comentario
    if (objeto === 'comentario') {
      const h = cola.value?.hogares.find((x) => x.id === id)
      if (h) h.comentarioEstado = que === 'aprobar' ? 'aprobada' : 'rechazada'
      ocultos.delete(k)
      return avisar(que === 'aprobar' ? 'Comentario publicado.' : 'Comentario sacado del mapa.')
    }
    if (objeto === 'vehiculo' && que === 'verificar') {
      const v = cola.value?.vehiculos.find((x) => x.id === id)
      if (v) v.verificado = true
    } else if (objeto === 'riesgo' && que === 'confirmar') {
      const p = cola.value?.riesgo.find((x) => x.id === id)
      if (p) p.aVerificar = false
    }
    avisar(TEXTO_HECHO[que]!, que === 'ocultar' ? () => deshacer(objeto, id) : undefined)
  } catch (e) {
    conjunto.delete(k)
    error.value = mensajeDe(e)
  }
}

async function deshacer(objeto: Objeto, id: number) {
  tostada.value = null
  try {
    await api('/api/mod/accion', { method: 'POST', body: { objeto, id, accion: 'restaurar' } })
    ocultos.delete(clave(objeto, id))
    avisar('Listo, volvió al mapa.')
  } catch (e) {
    error.value = mensajeDe(e)
  }
}

// Publicar: aviso oficial, albergue o punto de riesgo, con el lugar marcado en el mapa
const que = ref<'aviso' | 'albergue' | 'riesgo'>('aviso')
const queTexto = computed({ get: () => que.value as string, set: (v) => (que.value = v as typeof que.value) })
const punto = ref<{ lat: number; lng: number } | null>(null)
const fuenteGuardada = import.meta.client ? (localStorage.getItem('tape:fuente') as (typeof FUENTES_OFICIALES)[number] | null) : null
const form = reactive({
  tipo: 'alerta' as TipoOficial,
  titulo: '',
  nombre: '',
  detalle: '',
  fuente: (fuenteGuardada && FUENTES_OFICIALES.includes(fuenteGuardada) ? fuenteGuardada : 'COE') as (typeof FUENTES_OFICIALES)[number],
  fuenteUrl: '',
  distritoId: '',
  horas: '48',
  origen: '',
})
const BOTON = { aviso: 'Publicar aviso', albergue: 'Cargar albergue', riesgo: 'Marcar punto de riesgo' }
const PUBLICADO = { aviso: 'Aviso publicado. Ya se ve en el mapa.', albergue: 'Albergue cargado. Ya se ve en el mapa.', riesgo: 'Punto de riesgo marcado. Ya se ve en el mapa.' }
// Los albergues van por la otra opción, que los pone como punto en el mapa
const TIPOS_AVISO = TIPOS_OFICIAL.filter((t) => t !== 'albergue')
const tipoTexto = computed({ get: () => form.tipo as string, set: (v) => (form.tipo = v as TipoOficial) })
const VIGENCIA = [
  { valor: '6', texto: '6 h' }, { valor: '12', texto: '12 h' }, { valor: '48', texto: '2 días' }, { valor: '72', texto: '3 días' }, { valor: '168', texto: '1 semana' },
]
const publicando = ref(false)
const publicado = ref(false)
watch(punto, (p) => {
  if (p) form.distritoId = distritoEn(p.lat, p.lng)?.id ?? ''
})
watch(() => form.fuente, (f) => localStorage.setItem('tape:fuente', f))

async function publicar() {
  error.value = null
  if (que.value !== 'aviso' && !punto.value) return void (error.value = 'Marcá en el mapa dónde queda.')
  publicando.value = true
  try {
    if (que.value === 'aviso') {
      const r = await api<{ ok: true; oficial?: { id: number; tipo: TipoOficial; titulo: string; detalle: string | null; fuente: string; fuenteUrl: string; lat: number | null; lng: number | null; d: string | null; vigenteHasta: string } }>('/api/mod/oficial', {
        method: 'POST',
        body: {
          tipo: form.tipo, titulo: form.titulo, detalle: form.detalle || undefined, fuente: form.fuente, fuenteUrl: form.fuenteUrl,
          lat: punto.value?.lat, lng: punto.value?.lng, distritoId: form.distritoId || undefined, horasVigencia: Number(form.horas),
        },
      })
      if (r.oficial && cola.value) {
        const o = r.oficial
        cola.value.oficiales.unshift({
          id: Number(o.id), tipo: o.tipo, titulo: o.titulo, detalle: o.detalle, fuente: o.fuente, fuenteUrl: o.fuenteUrl,
          lat: o.lat, lng: o.lng, distritoId: o.d, vigenteHasta: o.vigenteHasta,
        })
      }
    } else if (que.value === 'riesgo') {
      const r = await api<{ ok: true; riesgo?: Cola['riesgo'][number] }>('/api/mod/riesgo', {
        method: 'POST',
        body: { nombre: form.nombre, detalle: form.detalle, fuente: form.origen || undefined, ...punto.value },
      })
      if (r.riesgo && cola.value) cola.value.riesgo.push(r.riesgo)
    } else {
      const r = await api<{ ok: true; ayuda?: { id: number; nombre: string; tipos: TipoAyuda[]; detalle: string | null; horario: string | null; oficial: boolean; lat: number; lng: number; d: string | null; vence: string } }>('/api/mod/albergue', {
        method: 'POST',
        body: { nombre: form.nombre, detalle: form.detalle || undefined, fuente: form.fuente, fuenteUrl: form.fuenteUrl, ...punto.value },
      })
      if (r.ayuda && cola.value) {
        const a = r.ayuda
        cola.value.ayuda.unshift({
          id: Number(a.id), nombre: a.nombre, tipos: a.tipos, detalle: a.detalle, horario: a.horario, oficial: a.oficial,
          lat: a.lat, lng: a.lng, distritoId: a.d, vence: a.vence,
        })
      }
    }
    Object.assign(form, { titulo: '', nombre: '', detalle: '', fuenteUrl: '', origen: '' })
    punto.value = null
    publicado.value = true
    setTimeout(() => (publicado.value = false), 1800)
    avisar(PUBLICADO[que.value])
  } catch (e) {
    error.value = mensajeDe(e)
  } finally {
    publicando.value = false
  }
}

const VERBO: Record<string, string> = {
  ocultar: 'Ocultó', restaurar: 'Volvió a publicar', verificar: 'Verificó', confirmar: 'Confirmó', publicar: 'Publicó',
  aprobar: 'Aprobó', rechazar: 'Rechazó', quitar: 'Quitó', editar: 'Editó', cambiar_clave: 'Cambió la contraseña de',
}
const COSA: Record<string, string> = {
  foto: 'la foto', vehiculo: 'el vehículo', ruta: 'el aviso de ruta', ayuda: 'el punto de ayuda', hogar: 'el reporte de hogar',
  riesgo: 'el punto de riesgo', oficial: 'el aviso oficial', albergue: 'el albergue', comentario: 'el comentario de un hogar', usuario: 'su cuenta',
}
const hora = (f: string) => new Date(f).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' })

async function cerrarSesion() {
  await salir()
  cerrarCambioClave()
  editandoAbierto.value = false
  claveIngreso.value = ''
  verClaveIngreso.value = false
  enlaceEnviado.value = false
  error.value = null
  yo.value = null
  cola.value = null
  iniciando.value = false
}

onMounted(async () => {
  await cargar()
  await refrescar(true)
  iniciando.value = false
})
</script>

<template>
  <div class="panel" :class="{ 'panel-fuera': !iniciando && (!yo || debeCambiarClave) }">
    <div v-if="iniciando || cargando || cargandoRegistro" class="panel-progreso" aria-hidden="true"><span /></div>

    <!-- Carga inicial con sesión guardada: esqueleto con la misma estructura del panel -->
    <template v-if="iniciando">
      <aside class="panel-lado" aria-hidden="true">
        <span class="marca publica-marca">
          <span class="cartel marca-tape">Tape</span>
          <span class="marca-lugar">Moderación</span>
        </span>
        <div class="esq-nav">
          <span class="esq-linea" />
          <span class="esq-linea d1" />
          <span class="esq-linea d2" />
          <span class="esq-linea d1" />
        </div>
      </aside>
      <div class="panel-movil" aria-hidden="true">
        <div class="panel-movil-barra">
          <span class="marca publica-marca">
            <span class="cartel marca-tape">Tape</span>
            <span class="marca-lugar">Moderación</span>
          </span>
        </div>
        <div class="esq-barra" />
      </div>
      <main class="panel-cuerpo" role="status" aria-label="Cargando el panel">
        <div class="esq-cabeza">
          <span class="esq-titulo" />
          <span class="secundario esq-texto">Cargando el panel…</span>
        </div>
        <div class="esq-tarjetas">
          <div class="esq-tarjeta" />
          <div class="esq-tarjeta d1" />
          <div class="esq-tarjeta d2" />
        </div>
      </main>
    </template>

    <!-- Sin sesión: una tarjeta sola en el medio -->
    <main v-else-if="!yo" class="panel-entrar">
      <div class="panel-entrar-tarjeta">
        <NuxtLink to="/" class="marca publica-marca">
          <span class="cartel marca-tape">Tape</span>
          <span class="marca-lugar">Moderación</span>
        </NuxtLink>
        <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>
        <template v-if="!enlaceEnviado">
          <form class="form panel-entrar-form" @submit.prevent="entrar">
            <label class="grupo">
              <span class="etiqueta">Correo</span>
              <input ref="inputEmail" v-model="email" class="campo" type="email" required autocomplete="email" inputmode="email">
            </label>
            <div class="grupo">
              <label class="etiqueta" for="panel-clave-ingreso">Contraseña</label>
              <div class="campo-clave con-ojo">
                <input
                  id="panel-clave-ingreso"
                  v-model="claveIngreso"
                  class="campo"
                  :type="verClaveIngreso ? 'text' : 'password'"
                  required
                  autocomplete="current-password"
                >
                <button
                  type="button"
                  class="campo-clave-ver"
                  :aria-label="verClaveIngreso ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  :aria-pressed="verClaveIngreso"
                  @click="verClaveIngreso = !verClaveIngreso"
                >
                  <component :is="verClaveIngreso ? PhEyeSlash : PhEye" :size="20" aria-hidden="true" />
                </button>
              </div>
            </div>
            <button type="submit" class="btn btn-tinta" :disabled="enviando">{{ entrando ? 'Entrando…' : 'Entrar' }}</button>
          </form>
          <div class="panel-entrar-enlace">
            <p class="secundario panel-entrar-nota">Para la primera vez o si te olvidaste la contraseña.</p>
            <button type="button" class="btn btn-suave" :disabled="enviando" @click="mandarEnlace">
              {{ pidiendo ? 'Mandando…' : 'Mandarme un enlace por correo' }}
            </button>
          </div>
        </template>
        <template v-else>
          <p>Listo. Abrí el correo en este mismo equipo y tocá el enlace. Si no llega en unos minutos, mirá en spam.</p>
          <button type="button" class="btn btn-suave" @click="enlaceEnviado = false; error = null">Volver al ingreso</button>
        </template>
        <NuxtLink to="/" class="panel-volver">
          <PhArrowLeft :size="18" aria-hidden="true" /> Volver al mapa
        </NuxtLink>
      </div>
    </main>

    <!-- Cambio obligatorio: bloquea el panel hasta actualizar la clave temporal -->
    <main v-else-if="debeCambiarClave" class="panel-entrar">
      <div class="panel-entrar-tarjeta">
        <NuxtLink to="/" class="marca publica-marca">
          <span class="cartel marca-tape">Tape</span>
          <span class="marca-lugar">Moderación</span>
        </NuxtLink>
        <h1 class="panel-entrar-titulo">Actualizá tu contraseña</h1>
        <p class="secundario">Entraste con una clave temporal. Elegí una nueva para entrar al panel.</p>
        <p v-if="errorClave" class="aviso-error" role="alert">{{ errorClave }}</p>
        <form class="form panel-entrar-form" novalidate @submit.prevent="guardarClave">
          <input type="email" :value="yo.email" autocomplete="username" class="solo-lector" tabindex="-1" aria-hidden="true">
          <div class="grupo">
            <label class="etiqueta" for="clave-obligatoria">Nueva contraseña</label>
            <div class="campo-clave con-ojo">
              <input
                id="clave-obligatoria"
                v-model="nuevaClave"
                class="campo"
                :type="verClaveNueva ? 'text' : 'password'"
                minlength="8"
                maxlength="30"
                required
                autocomplete="new-password"
                placeholder="Entre 8 y 30 caracteres"
              >
              <button
                type="button"
                class="campo-clave-ver"
                :aria-label="verClaveNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                :aria-pressed="verClaveNueva"
                @click="verClaveNueva = !verClaveNueva"
              >
                <component :is="verClaveNueva ? PhEyeSlash : PhEye" :size="20" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div class="grupo">
            <label class="etiqueta" for="clave-obligatoria-rep">Repetir contraseña</label>
            <input
              id="clave-obligatoria-rep"
              v-model="repetirClave"
              class="campo"
              :type="verClaveNueva ? 'text' : 'password'"
              minlength="8"
              maxlength="30"
              required
              autocomplete="new-password"
            >
          </div>
          <ul class="reglas-clave" aria-label="Reglas de la contraseña">
            <li v-for="r in estadoReglas" :key="r.id" :class="{ cumple: r.cumple }">{{ r.texto }}</li>
          </ul>
          <button type="submit" class="btn btn-tinta" :disabled="guardandoClave">
            {{ guardandoClave ? 'Guardando…' : 'Guardar contraseña' }}
          </button>
        </form>
        <button type="button" class="btn btn-suave" :disabled="guardandoClave" @click="cerrarSesion">Salir</button>
      </div>
    </main>

    <template v-else>
      <aside class="panel-lado">
        <NuxtLink to="/" class="marca publica-marca">
          <span class="cartel marca-tape">Tape</span>
          <span class="marca-lugar">Moderación</span>
        </NuxtLink>
        <nav class="panel-nav" aria-label="Secciones del panel">
          <button type="button" :aria-current="seccion === 'revisar' ? 'page' : undefined" @click="seccion = 'revisar'">
            <PhTray :size="22" aria-hidden="true" /> Para revisar <span v-if="pendientes" class="panel-cuenta">{{ pendientes }}</span>
          </button>
          <button type="button" :aria-current="seccion === 'publicar' ? 'page' : undefined" @click="seccion = 'publicar'">
            <PhMegaphone :size="22" aria-hidden="true" /> Publicar
          </button>
          <button type="button" :aria-current="seccion === 'mapa' ? 'page' : undefined" @click="seccion = 'mapa'">
            <PhMapPin :size="22" aria-hidden="true" /> En el mapa <span class="panel-cuenta suave">{{ totalVigentes }}</span>
          </button>
          <button type="button" :aria-current="seccion === 'registro' ? 'page' : undefined" @click="seccion = 'registro'">
            <PhClockCounterClockwise :size="22" aria-hidden="true" /> Registro
          </button>
        </nav>
        <div class="panel-yo">
          <span>{{ yo.email }}</span>
          <span class="secundario">{{ yo.rol === 'admin' ? 'Administración' : 'Moderación' }}</span>
          <div class="panel-yo-acciones">
            <button type="button" class="panel-salir" :aria-expanded="mostrarRecuadroClave" @click="abrirCambioClave">
              <PhKey :size="18" aria-hidden="true" /> Cambiar contraseña
            </button>
            <button type="button" class="panel-salir" @click="cerrarSesion">
              <PhSignOut :size="18" aria-hidden="true" /> Salir
            </button>
          </div>
        </div>
      </aside>

      <!-- En el celular las secciones van como pestañas arriba -->
      <div class="panel-movil">
        <div class="panel-movil-barra">
          <NuxtLink to="/" class="marca publica-marca">
            <span class="cartel marca-tape">Tape</span>
            <span class="marca-lugar">Moderación</span>
          </NuxtLink>
          <div class="panel-movil-acciones">
            <button type="button" class="panel-salir" :aria-expanded="mostrarRecuadroClave" aria-label="Cambiar contraseña" @click="abrirCambioClave">
              <PhKey :size="18" aria-hidden="true" />
              <span class="panel-clave-largo">Cambiar contraseña</span>
              <span class="panel-clave-corto">Contraseña</span>
            </button>
            <button type="button" class="panel-salir" @click="cerrarSesion"><PhSignOut :size="18" aria-hidden="true" /> Salir</button>
          </div>
        </div>
        <Pestanas
          v-model="seccionTexto"
          class="panel-pestanas"
          etiqueta="Secciones del panel"
          :opciones="[
            { valor: 'revisar', texto: pendientes ? `Revisar (${pendientes})` : 'Revisar' },
            { valor: 'publicar', texto: 'Publicar' },
            { valor: 'mapa', texto: 'En el mapa' },
            { valor: 'registro', texto: 'Registro' },
          ]"
        />
      </div>

      <main class="panel-cuerpo">
        <p v-if="error" class="aviso-error" role="alert">{{ error }}</p>

        <Despliegue :abierto="mostrarRecuadroClave">
          <div class="panel-clave-marco">
            <section class="panel-clave" aria-labelledby="t-clave">
              <h2 id="t-clave">{{ conClave ? 'Cambiar contraseña' : 'Poné una contraseña para entrar sin esperar el correo' }}</h2>
              <p v-if="errorClave" class="aviso-error" role="alert">{{ errorClave }}</p>
              <form class="panel-clave-form" novalidate @submit.prevent="guardarClave">
                <input type="email" :value="yo.email" autocomplete="username" class="solo-lector" tabindex="-1" aria-hidden="true">
                <div class="panel-dos">
                  <div class="grupo">
                    <label class="etiqueta" for="clave-nueva">Nueva contraseña</label>
                    <div class="campo-clave con-ojo">
                      <input
                        id="clave-nueva"
                        ref="inputClaveNueva"
                        v-model="nuevaClave"
                        class="campo"
                        :type="verClaveNueva ? 'text' : 'password'"
                        minlength="8"
                        maxlength="30"
                        required
                        autocomplete="new-password"
                        placeholder="Entre 8 y 30 caracteres"
                      >
                      <button
                        type="button"
                        class="campo-clave-ver"
                        :aria-label="verClaveNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                        :aria-pressed="verClaveNueva"
                        @click="verClaveNueva = !verClaveNueva"
                      >
                        <component :is="verClaveNueva ? PhEyeSlash : PhEye" :size="20" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div class="grupo">
                    <label class="etiqueta" for="clave-repetir">Repetir contraseña</label>
                    <input
                      id="clave-repetir"
                      v-model="repetirClave"
                      class="campo"
                      :type="verClaveNueva ? 'text' : 'password'"
                      minlength="8"
                      maxlength="30"
                      required
                      autocomplete="new-password"
                    >
                  </div>
                </div>
                <ul class="reglas-clave" aria-label="Reglas de la contraseña">
                  <li v-for="r in estadoReglas" :key="r.id" :class="{ cumple: r.cumple }">{{ r.texto }}</li>
                </ul>
                <div class="panel-clave-acciones">
                  <button type="submit" class="btn btn-tinta" :disabled="guardandoClave">
                    {{ guardandoClave ? 'Guardando…' : 'Guardar contraseña' }}
                  </button>
                  <button v-if="editandoClave" type="button" class="btn btn-suave" :disabled="guardandoClave" @click="cerrarCambioClave">
                    Cancelar
                  </button>
                </div>
              </form>
            </section>
          </div>
        </Despliegue>

        <section v-if="seccion === 'revisar'" class="panel-seccion" aria-labelledby="t-revisar">
          <div class="panel-titulo">
            <h1 id="t-revisar">Para revisar</h1>
            <button type="button" class="btn btn-suave panel-actualizar" :disabled="cargando" @click="refrescar">
              <PhArrowClockwise :size="18" :class="{ girando: cargando }" aria-hidden="true" /> {{ cargando ? 'Actualizando…' : 'Actualizar' }}
            </button>
          </div>
          <p v-if="cola && !pendientes" class="panel-vacio">
            Nada pendiente. Acá aparecen las fotos y los comentarios que mandan los vecinos, los vehículos que se ofrecen, los que reciben denuncias y los puntos de riesgo sin confirmar.
          </p>
          <TransitionGroup tag="div" name="lista" class="panel-tarjetas">
            <template v-for="item in revisarPagina" :key="item.key">
              <article v-if="item.tipo === 'foto'" class="panel-tarjeta panel-foto">
                <a v-if="item.dato.url" :href="item.dato.url" target="_blank" rel="noopener noreferrer" class="panel-foto-img" aria-label="Abrir la foto en grande">
                  <img :src="item.dato.url" alt="Foto mandada por un vecino, sin revisar" loading="lazy">
                </a>
                <p class="panel-tipo">Foto nueva · {{ haceTexto(item.dato.creado, ahora) }}</p>
                <h2>{{ deQueEs(item.dato) }}</h2>
                <p class="secundario">Rechazá si se ven caras, patentes, el frente de una casa o algo que no tenga que ver.</p>
                <div class="panel-botones">
                  <button type="button" class="btn btn-suave" @click="accion('foto', item.dato.id, 'ocultar')">Rechazar</button>
                  <button type="button" class="btn btn-tinta" @click="accion('foto', item.dato.id, 'aprobar')">Publicar</button>
                </div>
              </article>
              <article v-else-if="item.tipo === 'comentario'" class="panel-tarjeta">
                <p class="panel-tipo">{{ item.dato.comentario ? 'Comentario' : 'Número de contacto' }} de un hogar · {{ nombreDistrito(item.dato.distritoId) }} · {{ haceTexto(item.dato.creado, ahora) }}</p>
                <h2>{{ item.dato.comentario ? `“${item.dato.comentario}”` : 'Dejó su número, sin comentario' }}</h2>
                <p class="secundario">{{ resumenHogar(item.dato) }}</p>
                <a v-if="item.dato.telefono" :href="`tel:${item.dato.telefono}`" class="panel-tel"><PhPhoneCall :size="18" aria-hidden="true" /> {{ item.dato.telefono }}</a>
                <p class="secundario">Si el texto trae teléfono, apellido o dirección exacta, editalo antes de publicar. Rechazá insultos o cosas que no tengan que ver.<template v-if="item.dato.telefono"> Al publicar, los vecinos van a poder pedir ese número: si parece de otra persona, borralo desde Editar.</template></p>
                <div class="panel-botones tres">
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'hogar', id: item.dato.id, luz: item.dato.luz, luzDesde: item.dato.luzDesde, agua: item.dato.agua, aguaCasa: item.dato.aguaCasa, senal: item.dato.senal, operadora: item.dato.operadora, comentario: item.dato.comentario, telefono: item.dato.telefono, vence: item.dato.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('comentario', item.dato.id, 'ocultar')">Rechazar</button>
                  <button type="button" class="btn btn-tinta" @click="accion('comentario', item.dato.id, 'aprobar')">Publicar</button>
                </div>
              </article>
              <article v-else-if="item.tipo === 'denuncia'" class="panel-tarjeta alerta">
                <p class="panel-tipo">Denuncia · oculto hasta que lo revises</p>
                <h2>{{ NOMBRE_TIPO_VEHICULO[item.dato.tipo] }}, {{ item.dato.capacidad }}</h2>
                <p>{{ item.dato.zona }}</p>
                <ul class="panel-motivos">
                  <li v-for="(m, i) in item.dato.motivos" :key="i">{{ MOTIVO[m.motivo] }}<template v-if="m.detalle">: “{{ m.detalle }}”</template> · {{ haceTexto(m.creado, ahora) }}</li>
                </ul>
                <a :href="`tel:${item.dato.telefono}`" class="panel-tel"><PhPhoneCall :size="18" aria-hidden="true" /> {{ item.dato.telefono }}</a>
                <div class="panel-botones tres">
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'vehiculo', id: item.dato.id, tipo: item.dato.tipo, capacidad: item.dato.capacidad, zona: item.dato.zona, horario: item.dato.horario, contacto: item.dato.contacto, telefono: item.dato.telefono, vence: item.dato.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('vehiculo', item.dato.id, 'restaurar')">Volver a publicar</button>
                  <button type="button" class="btn btn-tinta" @click="accion('vehiculo', item.dato.id, 'ocultar')">Sacar</button>
                </div>
              </article>
              <article v-else-if="item.tipo === 'vehiculo'" class="panel-tarjeta">
                <p class="panel-tipo">Vehículo nuevo · {{ haceTexto(item.dato.creado, ahora) }}</p>
                <h2>{{ NOMBRE_TIPO_VEHICULO[item.dato.tipo] }}, {{ item.dato.capacidad }}</h2>
                <p>{{ item.dato.zona }} · {{ item.dato.horario }}</p>
                <a :href="`tel:${item.dato.telefono}`" class="panel-tel"><PhPhoneCall :size="18" aria-hidden="true" /> {{ item.dato.contacto === 'whatsapp' ? 'WhatsApp' : 'Llamada' }}: {{ item.dato.telefono }}</a>
                <div class="panel-botones tres">
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'vehiculo', id: item.dato.id, tipo: item.dato.tipo, capacidad: item.dato.capacidad, zona: item.dato.zona, horario: item.dato.horario, contacto: item.dato.contacto, telefono: item.dato.telefono, vence: item.dato.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('vehiculo', item.dato.id, 'ocultar')">Sacar</button>
                  <button type="button" class="btn btn-tinta" @click="accion('vehiculo', item.dato.id, 'verificar')">Verificar</button>
                </div>
              </article>
              <article v-else class="panel-tarjeta">
                <p class="panel-tipo">Punto de riesgo sin confirmar</p>
                <h2>{{ item.dato.nombre }}</h2>
                <p class="secundario">{{ item.dato.fuente }}</p>
                <NuxtLink :to="enMapa(item.dato.lat, item.dato.lng)!" target="_blank" class="panel-tel"><PhMapPin :size="18" aria-hidden="true" /> Ver dónde está</NuxtLink>
                <div class="panel-botones tres">
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'riesgo', id: item.dato.id, nombre: item.dato.nombre, detalle: item.dato.detalle, fuente: item.dato.fuente })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('riesgo', item.dato.id, 'ocultar')">Sacar</button>
                  <button type="button" class="btn btn-tinta" @click="accion('riesgo', item.dato.id, 'confirmar')">Confirmar</button>
                </div>
              </article>
            </template>
          </TransitionGroup>
          <Paginacion v-model="pagina" :total="pendientes" :por-pagina="POR_PAGINA_REVISAR" />
        </section>

        <section v-else-if="seccion === 'publicar'" class="panel-seccion" aria-labelledby="t-publicar">
          <div class="panel-titulo">
            <h1 id="t-publicar">Publicar</h1>
          </div>
          <form class="panel-publicar" @submit.prevent="publicar">
            <div class="form">
              <Opciones
                v-model="queTexto"
                etiqueta="Qué publicar"
                :opciones="[{ valor: 'aviso', texto: 'Aviso oficial' }, { valor: 'albergue', texto: 'Albergue' }, { valor: 'riesgo', texto: 'Riesgo' }]"
              />
              <template v-if="que === 'aviso'">
                <Opciones
                  v-model="tipoTexto"
                  etiqueta="Tipo de aviso"
                  :columnas="2"
                  :opciones="TIPOS_AVISO.map((t) => ({ valor: t, texto: NOMBRE_TIPO_OFICIAL[t], icono: ICONO_OFICIAL[t] }))"
                />
                <label class="grupo"><span class="etiqueta">Título</span>
                  <input v-model="form.titulo" class="campo" maxlength="120" required minlength="5" placeholder="PY06 cerrada en el km 12,5 por el arroyo Porã">
                </label>
              </template>
              <label v-else class="grupo"><span class="etiqueta">{{ que === 'albergue' ? 'Nombre del albergue' : 'Nombre del lugar' }}</span>
                <input v-model="form.nombre" class="campo" :maxlength="que === 'albergue' ? 80 : 120" required minlength="3" :placeholder="que === 'albergue' ? 'Escuela Básica 1234, barrio San Pedro' : 'Arroyo Porã · PY06'">
              </label>
              <label class="grupo"><span class="etiqueta">{{ que === 'riesgo' ? 'Qué pasa ahí' : 'Detalle' }} <span v-if="que !== 'riesgo'" class="secundario">(opcional)</span></span>
                <textarea v-model="form.detalle" class="campo" rows="3" :required="que === 'riesgo'" :maxlength="que === 'albergue' ? 200 : 400" />
              </label>
              <label v-if="que === 'riesgo'" class="grupo"><span class="etiqueta">Cómo se sabe <span class="secundario">(opcional)</span></span>
                <input v-model="form.origen" class="campo" maxlength="200" placeholder="Vecinos de la zona, temporal de 2019">
              </label>
              <div v-if="que !== 'riesgo'" class="panel-dos">
                <label class="grupo"><span class="etiqueta">Fuente</span>
                  <select v-model="form.fuente" class="campo"><option v-for="f in FUENTES_OFICIALES" :key="f">{{ f }}</option></select>
                </label>
                <label v-if="que === 'aviso'" class="grupo"><span class="etiqueta">Distrito</span>
                  <select v-model="form.distritoId" class="campo"><option value="">Todo Itapúa</option><option v-for="d in DISTRITOS" :key="d.id" :value="d.id">{{ d.nombre }}</option></select>
                </label>
              </div>
              <label v-if="que !== 'riesgo'" class="grupo"><span class="etiqueta">Enlace a la publicación oficial</span>
                <input v-model="form.fuenteUrl" class="campo" type="url" required placeholder="https://www.facebook.com/…">
              </label>
              <div v-if="que === 'aviso'" class="grupo">
                <span class="etiqueta">Se ve durante</span>
                <Opciones v-model="form.horas" etiqueta="Se ve durante" :opciones="VIGENCIA" />
              </div>
              <button type="submit" class="btn btn-tinta" :disabled="publicando">
                {{ publicado ? 'Publicado' : publicando ? 'Publicando…' : BOTON[que] }}
              </button>
            </div>
            <ClientOnly>
              <ElegirPunto v-model="punto" class="panel-punto" :etiqueta="que === 'aviso' ? 'Lugar (opcional)' : que === 'albergue' ? 'Lugar del albergue' : 'Lugar del riesgo'" />
            </ClientOnly>
          </form>
        </section>

        <section v-else-if="seccion === 'mapa'" class="panel-seccion" aria-labelledby="t-mapa">
          <div class="panel-titulo">
            <h1 id="t-mapa">En el mapa ahora</h1>
            <button type="button" class="btn btn-suave panel-actualizar" :disabled="cargando" @click="refrescar">
              <PhArrowClockwise :size="18" :class="{ girando: cargando }" aria-hidden="true" /> {{ cargando ? 'Actualizando…' : 'Actualizar' }}
            </button>
          </div>
          <Pestanas
            v-model="capaTexto"
            class="panel-capas"
            etiqueta="Qué mirar"
            :opciones="[
              { valor: 'rutas', texto: `Rutas (${vigentes.rutas.length})` },
              { valor: 'ayuda', texto: `Ayuda (${vigentes.ayuda.length})` },
              { valor: 'vehiculos', texto: `Vehículos (${vigentes.vehiculos.length})` },
              { valor: 'hogares', texto: `Hogares (${vigentes.hogares.length})` },
              { valor: 'oficiales', texto: `Oficiales (${vigentes.oficiales.length})` },
              { valor: 'riesgo', texto: `Riesgo (${vigentes.riesgo.length})` },
              { valor: 'fotos', texto: `Fotos (${vigentes.fotos.length})` },
            ]"
          />
          <TransitionGroup v-if="capa === 'fotos'" tag="div" name="lista" class="panel-tarjetas">
            <article v-for="f in mapaPagina.fotos" :key="`fa${f.id}`" class="panel-tarjeta panel-foto">
              <a v-if="f.url" :href="f.url" target="_blank" rel="noopener noreferrer" class="panel-foto-img" aria-label="Abrir la foto en grande">
                <img :src="f.url" alt="Foto publicada" loading="lazy">
              </a>
              <h2>{{ deQueEs(f) }}</h2>
              <p class="secundario">Publicada {{ haceTexto(f.creado, ahora) }}</p>
              <div class="panel-botones una">
                <button type="button" class="btn btn-suave" @click="accion('foto', f.id, 'ocultar')">Quitar y borrar</button>
              </div>
            </article>
          </TransitionGroup>
          <TransitionGroup v-else tag="ul" name="lista" class="panel-filas" role="list">
            <template v-if="capa === 'rutas'">
              <li v-for="r in mapaPagina.rutas" :key="`r${r.id}`" class="panel-fila">
                <span class="senal-vial" aria-hidden="true"><component :is="ICONO_RUTA[r.tipo]" :size="18" /></span>
                <div class="panel-fila-texto">
                  <strong>{{ NOMBRE_TIPO_RUTA[r.tipo] }} · {{ nombreDistrito(r.distritoId) }}</strong>
                  <span v-if="r.comentario">“{{ r.comentario }}”</span>
                  <span class="secundario">{{ haceTexto(r.actualizado, ahora) }} · {{ r.confirmaciones + 1 }} {{ r.confirmaciones ? 'avisos' : 'aviso' }}<template v-if="r.libres"> · {{ r.libres }} {{ r.libres === 1 ? 'dice' : 'dicen' }} que está libre</template> · se borra {{ faltaTexto(r.vence, ahora) }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink :to="enMapa(r.lat, r.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'ruta', id: r.id, tipo: r.tipo, comentario: r.comentario, vence: r.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('ruta', r.id, 'ocultar')">Quitar</button>
                </div>
              </li>
            </template>
            <template v-else-if="capa === 'ayuda'">
              <li v-for="a in mapaPagina.ayuda" :key="`a${a.id}`" class="panel-fila">
                <span class="marca-ayuda chica" aria-hidden="true" />
                <div class="panel-fila-texto">
                  <strong>{{ a.nombre }}<template v-if="a.oficial"> · oficial</template></strong>
                  <span class="secundario">{{ a.tipos.map((t) => NOMBRE_TIPO_AYUDA[t]).join(', ') }} · {{ nombreDistrito(a.distritoId) }}<template v-if="a.horario"> · {{ a.horario }}</template> · se borra {{ faltaTexto(a.vence, ahora) }}</span>
                  <span v-if="a.detalle">{{ a.detalle }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink :to="enMapa(a.lat, a.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'ayuda', id: a.id, nombre: a.nombre, tipos: a.tipos, detalle: a.detalle, horario: a.horario, vence: a.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('ayuda', a.id, 'ocultar')">Quitar</button>
                </div>
              </li>
            </template>
            <template v-else-if="capa === 'vehiculos'">
              <li v-for="v in mapaPagina.vehiculos" :key="`v${v.id}`" class="panel-fila">
                <span class="marca-vehiculo chico" aria-hidden="true"><component :is="ICONO_VEHICULO[v.tipo]" :size="18" /></span>
                <div class="panel-fila-texto">
                  <strong>{{ NOMBRE_TIPO_VEHICULO[v.tipo] }}, {{ v.capacidad }}</strong>
                  <span>{{ v.zona }} · {{ v.horario }}</span>
                  <span class="secundario">{{ v.verificado ? 'Verificado' : 'Sin verificar' }} · {{ v.contacto === 'whatsapp' ? 'WhatsApp' : 'Llamada' }} {{ v.telefono }} · {{ haceTexto(v.renovado, ahora) }} · se borra {{ faltaTexto(v.vence, ahora) }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink v-if="enMapa(v.lat, v.lng)" :to="enMapa(v.lat, v.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'vehiculo', id: v.id, tipo: v.tipo, capacidad: v.capacidad, zona: v.zona, horario: v.horario, contacto: v.contacto, telefono: v.telefono, vence: v.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('vehiculo', v.id, 'ocultar')">Quitar</button>
                </div>
              </li>
            </template>
            <template v-else-if="capa === 'hogares'">
              <li v-for="h in mapaPagina.hogares" :key="`h${h.id}`" class="panel-fila">
                <span class="marca-hogar" :class="{ alerta: !h.luz || h.aguaCasa === 'adentro' || h.agua === 'no' }" aria-hidden="true" />
                <div class="panel-fila-texto">
                  <strong>{{ nombreDistrito(h.distritoId) }} · {{ haceTexto(h.creado, ahora) }} · se borra {{ faltaTexto(h.vence, ahora) }}</strong>
                  <span>{{ resumenHogar(h) }}</span>
                  <span v-if="h.comentario || h.telefono" class="secundario"><template v-if="h.comentario">“{{ h.comentario }}” · </template><template v-if="h.telefono">{{ h.telefono }} · </template>{{ ESTADO_COMENTARIO[h.comentarioEstado ?? 'pendiente'] }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink :to="enMapa(h.lat, h.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'hogar', id: h.id, luz: h.luz, luzDesde: h.luzDesde, agua: h.agua, aguaCasa: h.aguaCasa, senal: h.senal, operadora: h.operadora, comentario: h.comentario, telefono: h.telefono, vence: h.vence })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('hogar', h.id, 'ocultar')">Quitar</button>
                </div>
              </li>
            </template>
            <template v-else-if="capa === 'oficiales'">
              <li v-for="o in mapaPagina.oficiales" :key="`o${o.id}`" class="panel-fila">
                <span class="marca-oficial chica" aria-hidden="true"><component :is="ICONO_OFICIAL[o.tipo]" :size="18" /></span>
                <div class="panel-fila-texto">
                  <strong>{{ o.titulo }}</strong>
                  <span v-if="o.detalle">{{ o.detalle }}</span>
                  <span class="secundario">{{ NOMBRE_TIPO_OFICIAL[o.tipo] }} · {{ o.fuente }} · {{ nombreDistrito(o.distritoId) }} · hasta {{ hora(o.vigenteHasta) }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink v-if="enMapa(o.lat, o.lng)" :to="enMapa(o.lat, o.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'oficial', id: o.id, tipo: o.tipo, titulo: o.titulo, detalle: o.detalle, fuente: o.fuente, fuenteUrl: o.fuenteUrl, vence: o.vigenteHasta })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('oficial', o.id, 'ocultar')">Retirar</button>
                </div>
              </li>
            </template>
            <template v-else>
              <li v-for="p in mapaPagina.riesgo" :key="`p${p.id}`" class="panel-fila">
                <span class="riesgo-fijo chico" aria-hidden="true" />
                <div class="panel-fila-texto">
                  <strong>{{ p.nombre }}</strong>
                  <span class="secundario">{{ p.aVerificar ? 'Sin confirmar' : 'Ubicación confirmada' }} · {{ p.fuente }}</span>
                </div>
                <div class="panel-fila-acciones">
                  <NuxtLink :to="enMapa(p.lat, p.lng)!" target="_blank" class="btn btn-suave">Ver</NuxtLink>
                  <button type="button" class="btn btn-suave" @click="abrirEdicion({ objeto: 'riesgo', id: p.id, nombre: p.nombre, detalle: p.detalle, fuente: p.fuente })">Editar</button>
                  <button type="button" class="btn btn-suave" @click="accion('riesgo', p.id, 'ocultar')">Quitar</button>
                </div>
              </li>
            </template>
          </TransitionGroup>
          <Paginacion v-model="pagina" :total="vigentes[capa].length" :por-pagina="porPaginaMapa" />
          <p v-if="cola && !vigentes[capa].length" class="panel-vacio">No hay nada de esto en el mapa ahora.</p>
        </section>

        <section v-else class="panel-seccion" aria-labelledby="t-registro">
          <div class="panel-titulo">
            <h1 id="t-registro">Registro</h1>
            <button type="button" class="btn btn-suave panel-actualizar" :disabled="cargandoRegistro" @click="cargarRegistro(pagina)">
              <PhArrowClockwise :size="18" :class="{ girando: cargandoRegistro }" aria-hidden="true" /> {{ cargandoRegistro ? 'Actualizando…' : 'Actualizar' }}
            </button>
          </div>
          <ol v-if="registroItems.length" class="panel-registro" :class="{ 'panel-registro-carga': cargandoRegistro }">
            <li v-for="(r, i) in registroItems" :key="`${pagina}-${i}`">
              <span class="secundario">{{ hora(r.creado) }}</span>
              <span>{{ VERBO[r.accion] ?? r.accion }} {{ COSA[r.objeto] ?? r.objeto }} n.º {{ r.objetoId }}<template v-if="r.detalle">: {{ r.detalle }}</template></span>
            </li>
          </ol>
          <Paginacion v-model="pagina" :total="registroTotal" :por-pagina="POR_PAGINA_REGISTRO" :cargando="cargandoRegistro" />
          <p v-if="cola && !registroTotal" class="panel-vacio">Todavía no hay acciones registradas.</p>
        </section>
      </main>

      <PanelEditar
        v-model:abierto="editandoAbierto"
        :item="itemEditable"
        :guardando="guardandoEdicion"
        :error="errorEdicion"
        @guardar="guardarEdicion"
      />

      <Transition name="sube">
        <div v-if="tostada" class="panel-tostada" role="status">
          <span>{{ tostada.texto }}</span>
          <button v-if="tostada.deshacer" type="button" @click="tostada.deshacer">Deshacer</button>
        </div>
      </Transition>
    </template>
  </div>
</template>

<style>
.panel {
  min-height: 100%;
  background: var(--fondo);
}
.panel-progreso {
  position: fixed;
  z-index: 60;
  inset: 0 0 auto;
  height: 3px;
  overflow: hidden;
  background: var(--fondo-2);
}
.panel-progreso span {
  display: block;
  width: 36%;
  height: 100%;
  background: var(--verde);
  border-radius: 0 3px 3px 0;
  animation: barra-carga 1.15s var(--ease) infinite;
}
@keyframes barra-carga {
  from { transform: translateX(-110%); }
  to { transform: translateX(310%); }
}
.girando {
  animation: girar 750ms linear infinite;
}
@keyframes girar {
  to { transform: rotate(360deg); }
}
.esq-nav {
  display: grid;
  gap: 10px;
}
.esq-linea,
.esq-barra,
.esq-titulo,
.esq-tarjeta {
  display: block;
  border-radius: var(--radio);
  background: var(--fondo-2);
  animation: pulso-panel 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
.esq-linea {
  height: 44px;
}
.esq-barra {
  height: 42px;
}
.esq-cabeza {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}
.esq-titulo {
  width: 180px;
  height: 32px;
}
.esq-texto {
  font-size: 14px;
}
.esq-tarjetas {
  display: grid;
  gap: 12px;
}
.esq-tarjeta {
  height: 92px;
  background: var(--superficie);
}
.esq-linea.d1,
.esq-tarjeta.d1 {
  animation-delay: 140ms;
}
.esq-linea.d2,
.esq-tarjeta.d2 {
  animation-delay: 280ms;
}
@keyframes pulso-panel {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .panel-progreso span {
    width: 100%;
    animation: none;
  }
}
.panel .marca {
  text-decoration: none;
  color: var(--tinta);
}

.panel-entrar {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
}
.panel-entrar-tarjeta {
  position: relative;
  overflow: hidden;
  width: min(100%, 440px);
  display: grid;
  gap: 18px;
  padding: 36px 28px 28px;
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra);
}
.panel-entrar-tarjeta::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 6px;
  background: linear-gradient(var(--verde) 0 2px, var(--superficie) 2px 4px, var(--rojo) 4px 6px);
}
.panel-entrar-tarjeta p {
  margin: 0;
}
.panel-entrar-titulo {
  margin: 0;
  font-size: 22px;
  line-height: 1.25;
}
.reglas-clave {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  font-size: 14px;
  color: var(--tinta-suave);
}
.reglas-clave li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  transition: color var(--t-corta) var(--ease);
}
.reglas-clave li::before {
  content: '';
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--fondo-3);
  transition: background-color var(--t-corta) var(--ease);
}
.reglas-clave li.cumple {
  color: var(--verde);
  font-weight: 600;
}
.reglas-clave li.cumple::before {
  background: var(--verde);
}
.panel-entrar-form {
  gap: 18px;
}
.panel-entrar-enlace {
  display: grid;
  gap: 10px;
  padding-top: 18px;
  box-shadow: inset 0 1px 0 var(--fondo-2);
}
.panel-entrar-nota {
  font-size: 14px;
}
.panel-entrar-enlace .btn {
  width: 100%;
  font-size: 16px;
}
.panel-volver {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--radio);
  color: var(--tinta-suave);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.panel-volver:hover {
  background: var(--fondo);
  color: var(--tinta);
}
.campo-clave {
  position: relative;
  display: flex;
  align-items: center;
}
.campo-clave.con-ojo .campo {
  padding-right: 52px;
}
.campo-clave-ver {
  position: absolute;
  right: 4px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  color: var(--tinta-suave);
  transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
}
.campo-clave-ver:hover {
  background: var(--fondo-3);
  color: var(--tinta);
}

.panel-lado {
  display: none;
}
.panel-movil {
  position: sticky;
  top: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: calc(var(--arriba) + 10px) 12px 10px;
  background: var(--superficie);
  box-shadow: var(--sombra-baja);
}
.panel-movil-barra {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 0 4px;
}
.panel-movil-acciones {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.panel-clave-largo {
  display: none;
}
@media (min-width: 520px) {
  .panel-clave-largo {
    display: inline;
  }
  .panel-clave-corto {
    display: none;
  }
}
.panel-pestanas,
.panel-capas {
  min-width: 0;
}
.panel-pestanas .pestanas {
  overflow-x: auto;
  scrollbar-width: none;
}
.panel-salir {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 10px;
  border-radius: 10px;
  font-weight: 600;
  color: var(--tinta-suave);
  transition: background-color var(--t-corta) var(--ease);
}
.panel-salir:hover {
  background: var(--fondo-2);
}

.panel-cuerpo {
  padding: 24px 16px calc(var(--abajo) + 96px);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
  align-content: start;
}
.panel-cuerpo > .aviso-error {
  margin-bottom: 16px;
}
.panel-clave-marco {
  padding-bottom: 18px;
}
.panel-clave {
  display: grid;
  gap: 16px;
  padding: 20px clamp(18px, 3vw, 24px);
  border-radius: var(--radio);
  background: var(--superficie);
}
.panel-clave h2 {
  margin: 0;
  font-size: 19px;
  line-height: 1.3;
}
.panel-clave .aviso-error {
  margin: 0;
}
.panel-clave-form {
  display: grid;
  gap: 16px;
}
.panel-clave-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.panel-clave-acciones .btn {
  min-height: 48px;
  font-size: 15px;
  padding: 0 20px;
}
.panel-seccion {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
.panel-titulo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.panel-titulo h1 {
  margin: 0;
  font-size: clamp(26px, 4vw, 34px);
  line-height: 1.15;
}
.panel-actualizar {
  min-height: 44px;
  font-size: 15px;
  padding: 0 14px;
  background: var(--superficie);
}
.panel-vacio {
  margin: 0;
  padding: 28px 24px;
  border-radius: var(--radio);
  background: var(--superficie);
  color: var(--tinta-suave);
  max-width: 64ch;
}

.panel-tarjetas {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  align-items: start;
  gap: 12px;
}
.panel-tarjeta {
  display: grid;
  gap: 6px;
  align-content: start;
  padding: 18px 20px;
  border-radius: var(--radio);
  background: var(--superficie);
}
.panel-tarjeta h2 {
  margin: 0;
  font-size: 19px;
  line-height: 1.25;
}
.panel-tarjeta p {
  margin: 0;
}
.panel-tipo {
  font-size: 14px;
  font-weight: 600;
  color: var(--tinta-suave);
}
.panel-tarjeta.alerta .panel-tipo {
  color: var(--rojo);
}
.panel-motivos {
  margin: 4px 0;
  padding-left: 18px;
  font-size: 15px;
}
.panel-tel {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-self: start;
  margin-top: 2px;
  font-weight: 600;
  color: var(--verde);
  text-decoration: none;
}
.panel-tel:hover {
  text-decoration: underline;
}
.panel-botones {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 10px;
}
.panel-botones.tres {
  grid-template-columns: auto 1fr 1fr;
}
.panel-botones.una {
  grid-template-columns: 1fr;
}
.panel-foto-img {
  display: block;
  margin: -6px -8px 8px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--fondo-2);
  aspect-ratio: 4 / 3;
}
.panel-foto-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.panel-botones .btn {
  min-height: 46px;
  font-size: 15px;
  padding: 0 12px;
}

.panel-publicar {
  display: grid;
  gap: 24px;
  padding: clamp(18px, 3vw, 28px);
  border-radius: var(--radio);
  background: var(--superficie);
}
.panel-dos {
  display: grid;
  gap: 16px;
}

.panel-capas .pestanas {
  overflow-x: auto;
  scrollbar-width: none;
  background: var(--superficie);
}
.panel-filas {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.panel-fila {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 10px 14px;
  align-items: center;
  padding: 12px 14px 12px 10px;
  border-radius: var(--radio);
  background: var(--superficie);
}
.panel-fila-texto {
  display: grid;
  gap: 2px;
  font-size: 15px;
}
.panel-fila-acciones {
  grid-column: 1 / -1;
  display: flex;
  gap: 6px;
  justify-content: flex-end;
}
.panel-fila-acciones .btn {
  min-height: 40px;
  font-size: 14px;
  padding: 0 14px;
}
.marca-oficial.chica {
  width: 34px;
  height: 34px;
  margin: 0 4px;
  box-shadow: none;
}
.marca-ayuda.chica {
  width: 18px;
  height: 18px;
  margin: 0 12px;
  box-shadow: none;
}
.marca-vehiculo.chico {
  width: 34px;
  height: 34px;
  margin: 0 4px;
  background: var(--fondo-2);
  box-shadow: none;
}
.marca-hogar {
  width: 14px;
  height: 14px;
  margin: 0 14px;
  border-radius: 50%;
  background: var(--sem-verde);
}
.marca-hogar.alerta {
  background: var(--sem-rojo);
}
.riesgo-fijo.chico {
  width: 38px;
  height: 38px;
}
.riesgo-fijo.chico::before {
  box-shadow: none;
}

.panel-registro {
  list-style: none;
  margin: 0;
  padding: 8px 0;
  border-radius: var(--radio);
  background: var(--superficie);
  transition: opacity var(--t-corta) var(--ease);
}
.panel-registro-carga {
  opacity: 0.55;
}
.panel-registro li {
  display: grid;
  gap: 2px;
  padding: 10px 20px;
  font-size: 15px;
}
.panel-registro li + li {
  box-shadow: inset 0 1px 0 var(--fondo-2);
}

.panel-tostada {
  position: fixed;
  z-index: 50;
  left: 50%;
  bottom: calc(var(--abajo) + 20px);
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 16px;
  width: max-content;
  max-width: calc(100vw - 32px);
  padding: 12px 12px 12px 20px;
  border-radius: var(--radio);
  background: var(--tinta);
  color: #fff;
  box-shadow: var(--sombra);
  font-weight: 600;
}
.panel-tostada button {
  min-height: 40px;
  padding: 0 14px;
  border-radius: 10px;
  background: rgb(255 255 255 / 0.12);
  color: #fff;
  font-weight: 600;
  transition: background-color var(--t-corta) var(--ease);
}
.panel-tostada button:hover {
  background: rgb(255 255 255 / 0.2);
}

@media (min-width: 700px) {
  .panel-dos {
    grid-template-columns: 1fr 1fr;
  }
  .panel-clave .reglas-clave {
    grid-template-columns: 1fr 1fr;
    gap: 6px 24px;
  }
  .panel-fila {
    grid-template-columns: auto minmax(0, 1fr) auto;
  }
  .panel-fila-acciones {
    grid-column: auto;
  }
}

/* Escritorio: barra lateral fija y el trabajo a la derecha */
@media (min-width: 1000px) {
  .panel:not(.panel-fuera) {
    display: grid;
    grid-template-columns: 272px minmax(0, 1fr);
    min-height: 100dvh;
  }
  .panel-movil {
    display: none;
  }
  .panel-lado {
    position: sticky;
    top: 0;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    gap: 28px;
    padding: 0 16px 20px;
    background: var(--superficie);
    box-shadow: var(--sombra-baja);
  }
  .panel-lado::before {
    content: '';
    display: block;
    height: 6px;
    margin: 0 -16px;
    background: linear-gradient(var(--verde) 0 2px, var(--superficie) 2px 4px, var(--rojo) 4px 6px);
  }
  .panel-lado > .marca {
    padding: 14px 10px 0;
  }
  .panel-nav {
    display: grid;
    gap: 4px;
  }
  .panel-nav button {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 0 12px;
    border-radius: 10px;
    font-weight: 600;
    text-align: left;
    transition: background-color var(--t-corta) var(--ease), color var(--t-corta) var(--ease);
  }
  .panel-nav button:hover {
    background: var(--fondo);
  }
  .panel-nav button[aria-current='page'] {
    background: var(--fondo-2);
    color: var(--verde);
  }
  .panel-cuenta {
    margin-left: auto;
    min-width: 26px;
    padding: 2px 8px;
    border-radius: 8px;
    background: var(--rojo);
    color: #fff;
    font-size: 13px;
    text-align: center;
  }
  .panel-cuenta.suave {
    background: var(--fondo-2);
    color: var(--tinta-suave);
  }
  .panel-yo {
    margin-top: auto;
    display: grid;
    gap: 2px;
    padding: 0 10px;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .panel-yo-acciones {
    display: grid;
    gap: 2px;
    justify-items: start;
    margin: 8px 0 0 -10px;
  }
  .panel-yo .panel-salir {
    margin: 0;
  }
  .panel-cuerpo {
    padding: 40px clamp(24px, 4vw, 56px) 96px;
    max-width: 1240px;
  }
  .panel-publicar {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 36px;
    align-items: start;
  }
  .panel-punto {
    position: sticky;
    top: 24px;
  }
  .panel-punto .punto-mapa {
    height: 460px;
  }
}
</style>
