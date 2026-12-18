import distritos from '#shared/datos/distritos.json'

// Resumen para asistentes de IA: qué es el sitio y dónde leer el estado actual
export default defineEventHandler((event) => {
  const sitio = useRuntimeConfig().public.siteUrl
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return `# Tape Itapúa

> Mapa ciudadano de Itapúa, Paraguay, durante temporales e inundaciones. Los vecinos avisan qué rutas, caminos y puentes están cortados o con agua, y cómo están sus casas (luz, agua, señal, agua adentro). Es independiente, no es un sitio oficial y no reemplaza al 911.

"Tape" quiere decir camino en guaraní.

## Cómo leer los datos

- Un aviso de ruta dura 48 horas (el de un choque, 6). Cada confirmación de otro vecino vuelve a empezar el plazo. Si varios avisan que ya está libre, se cierra.
- Que un tramo no tenga avisos quiere decir que nadie reportó nada reciente, no que esté libre.
- Los avisos de vecinos no están verificados. Los avisos oficiales llevan su fuente.
- En emergencias: 911 (Policía, bomberos y ambulancia) y 132 (Bomberos Voluntarios).

## Páginas principales

- [Mapa](${sitio}/): estado en vivo de rutas, barrios, puntos de ayuda y avisos oficiales.
- [Estado por distrito](${sitio}/d): resumen de los 30 distritos de Itapúa, para leer o imprimir.
- [Datos abiertos](${sitio}/datos): todos los reportes en CSV, GeoJSON y API sin clave. Licencia CC BY 4.0.
- [Privacidad](${sitio}/privacidad): qué datos se guardan y cuánto duran.

## Estado de cada distrito

${distritos.map((d) => `- [${d.nombre}](${sitio}/d/${d.id})`).join('\n')}

## Datos en formato máquina

- [Estado actual (JSON)](${sitio}/api/estado)
- [Avisos de rutas (CSV)](${sitio}/api/datos/rutas.csv)
- [Semáforo por barrio (GeoJSON)](${sitio}/api/datos/barrios.geojson)

## Código

- [Repositorio en GitHub](https://github.com/DariusK1ngg/tape-itapua) (licencia MIT)
`
})
