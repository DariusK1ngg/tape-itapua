import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Resvg } from '@resvg/resvg-js'
import { haceTexto } from '#shared/reglas'
import { horaPy, type DistritoResumen, type ResumenZona } from '#shared/resumen'
import { NOMBRE_TIPO_RUTA, type RutaPublica } from '#shared/tipos'
import { TAPE_PATH } from './marca'

const C = {
  fondo: '#f3f5f2', blanco: '#ffffff', verde: '#00733a', rojo: '#d21034', tinta: '#13241a', suave: '#55625a', vial: '#f2b200',
  sem: { rojo: '#c62d2d', amarillo: '#d99a00', verde: '#3f8a3a', gris: '#8c918f' },
} as const

let fuentes: string[] | undefined

// resvg necesita rutas de archivo: las fuentes se copian una vez a /tmp desde los assets del servidor
async function rutasFuentes(): Promise<string[]> {
  if (fuentes && fuentes.every(existsSync)) return fuentes
  const dir = join(tmpdir(), 'tape-fuentes')
  mkdirSync(dir, { recursive: true })
  const lista: string[] = []
  for (const n of ['switzer-400.ttf', 'switzer-600.ttf']) {
    const destino = join(dir, n)
    if (!existsSync(destino)) {
      const raw = await useStorage('assets:fuentes').getItemRaw<Buffer | Uint8Array>(n)
      if (!raw) throw new Error(`Falta la fuente ${n}`)
      writeFileSync(destino, Buffer.from(raw))
    }
    lista.push(destino)
  }
  fuentes = lista
  return lista
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function cortar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max - 1).trimEnd()}…` : texto
}

function marco(contenido: string, pie: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.fondo}"/>
  <rect y="0" width="1200" height="10" fill="${C.verde}"/>
  <rect y="10" width="1200" height="10" fill="${C.blanco}"/>
  <rect y="20" width="1200" height="10" fill="${C.rojo}"/>
  <g transform="translate(64 52) scale(0.62)"><path d="${TAPE_PATH}" transform="translate(0 -25)" fill="${C.verde}"/></g>
  <text x="172" y="96" font-family="Switzer" font-weight="600" font-size="30" fill="${C.tinta}">Itapúa</text>
  ${contenido}
  <rect y="550" width="1200" height="80" fill="${C.tinta}"/>
  <text x="64" y="600" font-family="Switzer" font-size="26" fill="#ffffff">${xml(pie)}</text>
  <rect x="980" y="568" width="156" height="46" rx="12" fill="${C.vial}"/>
  <text x="1058" y="600" text-anchor="middle" font-family="Switzer" font-weight="600" font-size="24" fill="#111111">Llamá al 911</text>
</svg>`
}

function rombo(x: number, y: number, tam: number) {
  return `<rect x="${x}" y="${y}" width="${tam}" height="${tam}" rx="4" fill="${C.vial}" stroke="#111" stroke-width="3" transform="rotate(45 ${x + tam / 2} ${y + tam / 2})"/>`
}

export function svgZona(r: ResumenZona, ahora: Date): string {
  const titulo = r.tipo === 'barrio' ? `${r.nombre} · ${r.distrito}` : r.nombre
  let cuerpo = `<text x="64" y="190" font-family="Switzer" font-weight="600" font-size="64" fill="${C.tinta}">${xml(cortar(titulo, 30))}</text>`
  if (r.tramos.length) {
    cuerpo += `<rect x="64" y="232" width="84" height="84" rx="14" fill="${C.vial}"/>
      <text x="106" y="294" text-anchor="middle" font-family="Switzer" font-weight="600" font-size="52" fill="#111">${r.tramos.length}</text>
      <text x="172" y="268" font-family="Switzer" font-weight="600" font-size="38" fill="${C.tinta}">${r.tramos.length === 1 ? 'tramo con problemas' : 'tramos con problemas'}</text>
      <text x="172" y="306" font-family="Switzer" font-size="26" fill="${C.suave}">Último aviso ${xml(haceTexto(r.tramos[0]!.actualizado, ahora))}</text>`
    r.tramos.slice(0, 3).forEach((t, i) => {
      const y = 366 + i * 52
      cuerpo += `${rombo(72, y - 26, 26)}<text x="124" y="${y}" font-family="Switzer" font-size="30" fill="${C.tinta}">${xml(cortar(`${NOMBRE_TIPO_RUTA[t.tipo]}${t.comentario ? ` · ${t.comentario}` : ''}`, 58))}</text>`
    })
  } else {
    cuerpo += `<text x="64" y="270" font-family="Switzer" font-weight="600" font-size="40" fill="${C.tinta}">Sin reportes recientes de rutas o caminos</text>
      <text x="64" y="316" font-family="Switzer" font-size="30" fill="${C.suave}">No quiere decir que estén libres: puede que nadie haya pasado.</text>`
  }
  const s = r.semaforo
  const textoSem = s.reportes === 0
    ? 'Sin reportes de hogares en las últimas 12 horas'
    : s.color === 'gris'
      ? `${s.reportes} ${s.reportes === 1 ? 'hogar reportó' : 'hogares reportaron'}: todavía son pocos para pintar la zona`
      : `${s.reportes} hogares · sin luz ${Math.round(s.sinLuz * 100)} % · sin agua ${Math.round(s.sinAgua * 100)} % · agua adentro ${Math.round(s.aguaCasa * 100)} %`
  cuerpo += `<circle cx="80" cy="${r.tramos.length ? 512 : 420}" r="14" fill="${C.sem[s.color]}"/>
    <text x="108" y="${r.tramos.length ? 522 : 430}" font-family="Switzer" font-size="28" fill="${C.tinta}">${xml(textoSem)}</text>`
  return marco(cuerpo, `${horaPy(ahora)} · avisos de vecinos, sin verificar · tapeitapua.site`)
}

export function svgTramo(t: RutaPublica | null, distrito: string, ahora: Date): string {
  if (!t) {
    return marco(`<text x="64" y="250" font-family="Switzer" font-weight="600" font-size="56" fill="${C.tinta}">Este aviso ya venció o se cerró</text>
      <text x="64" y="310" font-family="Switzer" font-size="30" fill="${C.suave}">Mirá el mapa para ver cómo está el camino ahora.</text>`, `${horaPy(ahora)} · tapeitapua.site`)
  }
  const avisos = t.confirmaciones + 1
  let cuerpo = `${rombo(80, 160, 70)}
    <text x="200" y="210" font-family="Switzer" font-weight="600" font-size="56" fill="${C.tinta}">${xml(NOMBRE_TIPO_RUTA[t.tipo])}</text>
    <text x="200" y="262" font-family="Switzer" font-size="34" fill="${C.suave}">${xml(distrito)} · ${avisos === 1 ? 'lo avisó 1 vecino' : `lo avisaron ${avisos} vecinos`}</text>
    <text x="64" y="350" font-family="Switzer" font-weight="600" font-size="40" fill="${C.tinta}">Último aviso ${xml(haceTexto(t.actualizado, ahora))} (${horaPy(t.actualizado)})</text>`
  if (t.comentario) cuerpo += `<text x="64" y="420" font-family="Switzer" font-size="32" fill="${C.tinta}">“${xml(cortar(t.comentario, 64))}”</text>`
  if (t.libres) cuerpo += `<text x="64" y="480" font-family="Switzer" font-size="28" fill="${C.suave}">${t.libres === 1 ? '1 vecino dice' : `${t.libres} vecinos dicen`} que ya está libre</text>`
  return marco(cuerpo, `${horaPy(ahora)} · aviso de vecinos, sin verificar · tapeitapua.site`)
}

// Portada: cuántos tramos con problemas hay en todo el departamento y en qué distritos
export function svgItapua(lista: DistritoResumen[], ahora: Date): string {
  const conTramos = lista.filter((d) => d.tramos > 0).sort((a, b) => b.tramos - a.tramos || a.nombre.localeCompare(b.nombre, 'es'))
  const total = conTramos.reduce((s, d) => s + d.tramos, 0)
  let cuerpo = `<text x="64" y="190" font-family="Switzer" font-weight="600" font-size="60" fill="${C.tinta}">Rutas y caminos de Itapúa</text>`
  if (total) {
    cuerpo += `<rect x="64" y="232" width="84" height="84" rx="14" fill="${C.vial}"/>
      <text x="106" y="294" text-anchor="middle" font-family="Switzer" font-weight="600" font-size="52" fill="#111">${total}</text>
      <text x="172" y="268" font-family="Switzer" font-weight="600" font-size="38" fill="${C.tinta}">${total === 1 ? 'tramo con problemas' : 'tramos con problemas'}</text>
      <text x="172" y="306" font-family="Switzer" font-size="26" fill="${C.suave}">en ${conTramos.length === 1 ? '1 distrito' : `${conTramos.length} distritos`}, avisado por vecinos</text>`
    conTramos.slice(0, 3).forEach((d, i) => {
      const y = 380 + i * 52
      cuerpo += `${rombo(72, y - 26, 26)}<text x="124" y="${y}" font-family="Switzer" font-size="30" fill="${C.tinta}">${xml(d.nombre)}: ${d.tramos === 1 ? '1 tramo' : `${d.tramos} tramos`}</text>`
    })
  } else {
    cuerpo += `<text x="64" y="270" font-family="Switzer" font-weight="600" font-size="40" fill="${C.tinta}">Sin reportes recientes de rutas o caminos</text>
      <text x="64" y="316" font-family="Switzer" font-size="30" fill="${C.suave}">No quiere decir que estén libres: puede que nadie haya pasado.</text>
      <text x="64" y="400" font-family="Switzer" font-size="30" fill="${C.tinta}">Los 30 distritos, reportado por vecinos.</text>`
  }
  return marco(cuerpo, `${horaPy(ahora)} · avisos de vecinos, sin verificar · tapeitapua.site`)
}

export async function aPng(svg: string): Promise<Buffer> {
  const r = new Resvg(svg, { font: { fontFiles: await rutasFuentes(), loadSystemFonts: false, defaultFontFamily: 'Switzer' }, fitTo: { mode: 'width', value: 1200 } })
  return r.render().asPng()
}
