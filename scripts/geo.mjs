// Genera los límites simplificados a partir de la cartografía del INE (Censo 2022).
// Uso: node scripts/geo.mjs "<carpeta con Distritos_Itapua.geojson y Barrios Localidades_Itapua.geojson>"
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import mapshaper from 'mapshaper'

const origen = process.argv[2]
if (!origen) throw new Error('Falta la carpeta del INE')

const NOMBRES = {
  '0701': 'Encarnación', '0702': 'Bella Vista', '0703': 'Cambyretá', '0704': 'Capitán Meza',
  '0705': 'Capitán Miranda', '0706': 'Nueva Alborada', '0707': 'Carmen del Paraná', '0708': 'Coronel Bogado',
  '0709': 'Carlos Antonio López', '0710': 'Natalio', '0711': 'Fram', '0712': 'General Artigas',
  '0713': 'General Delgado', '0714': 'Hohenau', '0715': 'Jesús', '0716': 'José Leandro Oviedo',
  '0717': 'Obligado', '0718': 'Mayor Otaño', '0719': 'San Cosme y Damián', '0720': 'San Pedro del Paraná',
  '0721': 'San Rafael del Paraná', '0722': 'Trinidad', '0723': 'Edelira', '0724': 'Tomás Romero Pereira',
  '0725': 'Alto Verá', '0726': 'La Paz', '0727': 'Yatytay', '0728': 'San Juan del Paraná',
  '0729': 'Pirapó', '0730': 'Itapúa Poty',
}

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el', 'en', 'a'])
function titulo(s) {
  return s
    .replace(/\?\?/g, 'Ñ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ')
    .replace(/\s*-?\s*sub[\s-]?urbano\b/gi, '')
    .replace(/\s+-\s*$/, '')
    .trim()
}

async function correr(cmd, entrada) {
  return mapshaper.applyCommands(cmd, entrada)
}

const distritosIn = readFileSync(join(origen, 'Distritos_Itapua.geojson'), 'utf8')
const barriosIn = readFileSync(join(origen, 'Barrios Localidades_Itapua.geojson'), 'utf8')

const outD = await correr(
  `-i d.json -proj wgs84 -simplify 6% keep-shapes -filter-fields CLAVE -rename-fields id=CLAVE -o distritos.json precision=0.0001 format=geojson`,
  { 'd.json': distritosIn },
)
const distritos = JSON.parse(outD['distritos.json'])
for (const f of distritos.features) f.properties.nombre = NOMBRES[f.properties.id]

const outC = await correr(
  `-i d.json -proj wgs84 -points inner -filter-fields CLAVE -o c.json precision=0.0001 format=geojson`,
  { 'd.json': distritosIn },
)
const centros = Object.fromEntries(JSON.parse(outC['c.json']).features.map((f) => [f.properties.CLAVE, f.geometry.coordinates]))
// Centro de la ciudad cabecera (INE) cuando existe; si no, un punto interior del distrito
const ciudades = JSON.parse(readFileSync(join(origen, 'Ciudades_Itapua.geojson'), 'utf8'))
for (const c of ciudades.features) centros[c.properties.COD_DIST] = c.geometry.coordinates.map((v) => +v.toFixed(4))

function bbox(geom) {
  let [x0, y0, x1, y1] = [180, 90, -180, -90]
  const w = (a) => {
    if (typeof a[0] === 'number') { x0 = Math.min(x0, a[0]); y0 = Math.min(y0, a[1]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]) }
    else a.forEach(w)
  }
  w(geom.coordinates)
  return [+x0.toFixed(4), +y0.toFixed(4), +x1.toFixed(4), +y1.toFixed(4)]
}

const lista = distritos.features
  .map((f) => ({ id: f.properties.id, nombre: f.properties.nombre, centro: [centros[f.properties.id][1], centros[f.properties.id][0]], bbox: bbox(f.geometry) }))
  .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

const outB = await correr(
  `-i b.json -proj wgs84 -simplify 10% keep-shapes -filter-fields CLAVE_BAR,BARLO_DESC,CLAVE,AREA -split CLAVE -o precision=0.0001 format=geojson`,
  { 'b.json': barriosIn },
)

for (const dir of ['public/geo/b', 'server/geo/b', 'shared/datos']) mkdirSync(dir, { recursive: true })
writeFileSync('public/geo/distritos.json', JSON.stringify(distritos))
writeFileSync('server/geo/distritos.json', JSON.stringify(distritos))
writeFileSync('shared/datos/distritos.json', JSON.stringify(lista, null, 1))

let total = 0
for (const [nombre, contenido] of Object.entries(outB)) {
  const fc = JSON.parse(contenido)
  const id = fc.features[0].properties.CLAVE
  for (const f of fc.features) {
    const p = f.properties
    f.properties = { id: p.CLAVE_BAR, n: titulo(p.BARLO_DESC), a: Number(p.AREA) }
  }
  total += fc.features.length
  const json = JSON.stringify({ type: 'FeatureCollection', features: fc.features })
  writeFileSync(`public/geo/b/${id}.json`, json)
  writeFileSync(`server/geo/b/${id}.json`, json)
  console.log(nombre, id, fc.features.length, (json.length / 1024).toFixed(0) + ' KB')
}
console.log('distritos', distritos.features.length, (JSON.stringify(distritos).length / 1024).toFixed(0) + ' KB', 'barrios', total)
