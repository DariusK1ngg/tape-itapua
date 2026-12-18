<p align="center">
  <img src="docs/img/banner.svg" alt="Tape Itapúa, mapa ciudadano de emergencias" width="100%">
</p>

# Tape Itapúa

Mapa ciudadano de emergencias del departamento de Itapúa. Los vecinos avisan cómo están las rutas, los caminos y los puentes, y cómo están sus casas: luz, agua, señal y si entró agua de la inundación. Todo se ve en un mapa que se actualiza solo.

**https://tapeitapua.site**

Es una iniciativa independiente. **No es un sitio oficial y no reemplaza al 911.** "Tape" quiere decir camino en guaraní.

Cubre los 30 distritos de Itapúa, con límites de barrios y localidades del INE (Censo 2022).

<table>
  <tr>
    <td align="center"><img src="docs/img/home.jpg" alt="Mapa de los 30 distritos de Itapúa con los avisos agrupados" width="260"></td>
    <td align="center"><img src="docs/img/distrito.jpg" alt="Mapa de Encarnación con límites de barrios" width="260"></td>
    <td align="center"><img src="docs/img/reportar.jpg" alt="Formulario para reportar un camino" width="260"></td>
  </tr>
  <tr>
    <td align="center">Todo el departamento</td>
    <td align="center">Un distrito</td>
    <td align="center">Reportar un camino</td>
  </tr>
</table>

---

## Cómo se usa

1. Abrí el mapa desde el celular y elegí tu distrito.
2. Tocá **Reportar** y contá cómo está tu casa o el tramo de ruta que conocés.
3. Cuando algo cambie ("volvió la luz", "bajó el agua", "ya está libre"), actualizalo con un toque.

Qué vas a encontrar:

- **Semáforo por barrio y por distrito**, con el detalle de cada zona y cómo se calcula.
- **Rutas, caminos y puentes.** Cada aviso vence a las 48 horas si nadie lo confirma (un choque, a las 6).
- **Puntos de ayuda** (agua, carga de celular, internet, comida, baño, donaciones) y **albergues** cargados por la moderación.
- **Vehículos y embarcaciones voluntarias.** El teléfono solo aparece al tocar "contactar".
- **Avisos oficiales** de la Municipalidad, COE, Gobernación, SEN, ANDE, ESSAP, Patrulla Caminera o DMH, siempre con enlace a la fuente.
- **Fotos** en los avisos, revisadas por la moderación antes de mostrarse.
- **Botón de emergencia** siempre visible con el 911 y los teléfonos de cada distrito.
- **Sin señal**, el reporte queda guardado en el celular y se manda solo cuando vuelve. También se puede instalar como app (PWA).
- **Compartir por WhatsApp** el estado de un distrito, un barrio o un tramo, con imagen de vista previa.

> Esto no es un servicio de emergencias. Ante una urgencia llamá al 911.

<img src="docs/img/escritorio.jpg" alt="Tape Itapúa en computadora, con Encarnación seleccionada" width="100%">

## Los datos son de todos

Los reportes son anónimos y las ubicaciones, aproximadas. Los datos se publican bajo licencia CC BY 4.0 en CSV, GeoJSON y una API de solo lectura, en [tapeitapua.site/datos](https://tapeitapua.site/datos). Los reportes no están verificados.

## Cómo está hecho

Nuxt 4 (Vue 3 y TypeScript), Postgres en Supabase con Drizzle, Zod para validar en el formulario y en el servidor, Supabase Realtime para las actualizaciones en vivo, Leaflet con OpenStreetMap para el mapa y Vercel para el despliegue.

Los vecinos nunca hablan directo con la base: todo pasa por `server/api`, que valida, limita los envíos y escribe con una conexión de servidor. Todas las tablas tienen RLS activo y ninguna política para la clave pública.

## Correrlo en local

Necesitás Node 22.21 o superior.

```powershell
npm install
npm run dev
```

Sin base de datos configurada, el mapa abre igual y muestra "No pudimos traer datos nuevos". Para conectarlo a una base copiá `.env.example` a `.env.local` y completá las claves.

```powershell
npm test
```

El despliegue, la base, el dominio, los moderadores y los datos abiertos están explicados en [TECNICO.md](TECNICO.md).

## Cómo ayudar

- Compartí el link en los grupos de WhatsApp de tu barrio.
- Actualizá tu estado cuando cambie.
- Mandá código o ideas por [Issues](https://github.com/DariusK1ngg/tape-itapua/issues).
- Armá una copia para otro departamento: el código es libre.

## Créditos y licencias

- Basado en las ideas y la lógica del [Mapa de emergencia de Asunción](https://github.com/guidoboselli/mapaemergencia), de Guido Boselli (MIT).
- Código: MIT. Datos de los reportes: CC BY 4.0.
- Límites: Instituto Nacional de Estadística (INE), Censo 2022. Mapa base: © colaboradores de OpenStreetMap.
- Tipografías Switzer y Tanker (Fontshare). Iconos Phosphor (MIT).
