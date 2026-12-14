# Tape Itapúa

Mapa ciudadano de emergencias del departamento de Itapúa. Los vecinos avisan cómo están las rutas, caminos y puentes, y cómo están sus casas (luz, agua, señal, agua adentro). Todo se ve en un mapa que se actualiza solo.

**https://tape-itapua.vercel.app**

Es una iniciativa independiente, **no es un sitio oficial y no reemplaza al 911**.

"Tape" quiere decir camino en guaraní.

## Qué hace hoy (fase 1)

- Mapa de los 30 distritos de Itapúa, con selector de distrito y límites de barrios y localidades del INE (Censo 2022).
- Reporte del hogar: luz (y desde cuándo), agua, agua de la inundación, señal y operadora. Actualización de un toque: "volvió la luz", "se cortó el agua", "bajó el agua", "sigue igual".
- Reporte de rutas, caminos y puentes. Cada aviso vence a las 3 horas si nadie lo confirma. "Sigue así" lo renueva y "ya está libre" lo acorta y, con varios votos, lo cierra.
- Puntos de riesgo conocidos como capa fija.
- Botón de emergencia siempre visible con el 911 y los teléfonos del distrito.
- Actualización en vivo (Supabase Realtime) y, si falla, consulta cada 30 s.
- Antiabuso en el servidor: 1 envío por minuto por celular, tope por IP, campo trampa y hora del servidor.
- Si no hay señal, el reporte queda guardado en el celular y se manda solo cuando vuelve.

## Cómo está armado

| Parte | Qué se usa |
|---|---|
| Web | Nuxt 4 (Vue 3, TypeScript estricto), desplegado en Vercel (región `gru1`, São Paulo) |
| Base | Postgres en Supabase (São Paulo), con Drizzle como ORM |
| Validación | Zod, con los mismos esquemas en el formulario y en el servidor (`shared/esquemas.ts`) |
| En vivo | Supabase Realtime, Broadcast en canal privado. Solo el servidor publica |
| Mapa | Leaflet 1.9 con teselas de OpenStreetMap (y OSM Humanitario si fallan) |
| Interfaz | Reka UI (diálogos, pestañas y opciones accesibles), motion-v, iconos Phosphor |

Los vecinos nunca hablan directo con la base. Todo pasa por las rutas de `server/api`, que validan con Zod, controlan el límite de envíos y escriben con una conexión de servidor. Todas las tablas tienen RLS activo y ninguna política para la clave pública, así que con esa clave no se puede leer ni escribir nada.

### Carpetas

- `app/`: páginas, componentes y composables de Vue.
- `server/api/`: `estado` (lectura cacheada 10 s en la CDN), `hogar`, `hogar/rapido`, `rutas`, `rutas/[id]/voto`.
- `server/db/schema.ts`: esquema de Drizzle. Las migraciones están en `drizzle/`.
- `server/datos/riesgo.json`: puntos de riesgo conocidos (el seed).
- `shared/`: lo que usan el cliente y el servidor. `telefonos.ts` es **el único archivo para editar teléfonos**, organizado por distrito.
- `public/geo/` y `server/geo/`: límites simplificados, uno por distrito.
- `scripts/`: generar límites, migrar y cargar el seed.
- `tests/`: pruebas con Vitest.

## Levantarlo de cero

### 1. Requisitos

- Node 22.21 o superior.
- Cuentas en GitHub, Vercel y Supabase.

```powershell
npm install
```

### 2. Supabase (desde el navegador)

1. En https://supabase.com/dashboard, entrar a la organización y tocar **New project**.
2. Nombre `tape-itapua`. En contraseña de la base, tocar **Generate a password** (no hace falta anotarla: la integración con Vercel pasa la conexión sola).
3. En **Region** tocar **Need a specific region?** y elegir **South America (São Paulo) sa-east-1**.
4. En **Data access**: destildar **Enable Data API** (la web no la usa) y tildar **Enable RLS on new tables automatically**.
5. **Create new project** y esperar a que diga *Healthy*.
6. **Realtime → Settings**: apagar **Allow public access to channels** y guardar. Así solo funcionan los canales privados.
7. **Authentication → Sign In / Providers**: apagar **Allow new users to sign up** y guardar (solo entran los moderadores que se creen a mano).
8. **Authentication → URL Configuration**: Site URL `https://tape-itapua.vercel.app` y en Redirect URLs agregar `https://tape-itapua.vercel.app/**` y `http://localhost:3000/**`.

### 3. GitHub

Crear el repositorio `tape-itapua` y subir el código:

```powershell
git remote add origin https://github.com/<usuario>/tape-itapua.git
```

```powershell
git push -u origin main
```

### 4. Vercel (desde el navegador)

1. En https://vercel.com/new, importar el repo `tape-itapua`. Vercel detecta Nuxt solo. Tocar **Deploy**.
2. En **Settings → Domains** verificar que esté `tape-itapua.vercel.app`.

### 5. Conectar Supabase con Vercel

1. En Supabase, **Project Settings → Integrations → Vercel → Install Vercel integration**.
2. En Vercel elegir **Link Existing Supabase Account**, el equipo, **Specific Projects → tape-itapua**, y **Connect Account**. Autorizar en la ventana de Supabase.
3. De vuelta en Supabase, **Add new project connection**: `tape-itapua` (Supabase) → `tape-itapua` (Vercel) → **Connect project**.

La integración carga sola estas variables en Vercel: `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` y otras. Nadie tiene que copiar claves a mano. Quedan como *sensibles* y solo en **Production**.

### 6. Migraciones y seed

Corren solas en cada deploy de producción, antes del build (`vercel-build` en `package.json`):

```
node scripts/migrar.mjs && node scripts/seed.mjs && nuxt build
```

`migrar.mjs` aplica lo que haya en `drizzle/` y muestra en el log de Vercel que cada tabla tenga RLS activo. `seed.mjs` carga o actualiza los puntos de riesgo (se puede correr muchas veces). Si no hay URL de base (por ejemplo en un deploy de preview), los dos se saltean sin error.

Para cambiar la base:

```powershell
npm run db:generate
```

Eso crea una migración nueva en `drizzle/`. Al subirla a `main`, el próximo deploy la aplica.

### 7. Desarrollo local

```powershell
npx vercel login
```

```powershell
npx vercel link --yes --project tape-itapua
```

Como las variables de Supabase son sensibles, `vercel env pull` no las baja. Para trabajar contra la base, copiá `.env.example` a `.env.local` y completá a mano `DATABASE_URL` (Supabase → **Connect** → *Transaction pooler*) y las claves de Supabase. `.env.local` está en `.gitignore`.

```powershell
npm run dev
```

Sin base configurada, el mapa abre igual y muestra "No pudimos traer datos nuevos".

### 8. Pruebas

```powershell
npm test
```

## Límites y teléfonos

- Los límites salen de la **cartografía digital del INE, Censo 2022** (formato GeoJSON, departamento 07 Itapúa). Para regenerarlos, bajá el archivo de https://www.ine.gov.py/microdatos/cartografia-digital-2022.php, descomprimilo y corré:

```powershell
npm run geo -- "C:\ruta\a\07 ITAPUA"
```

- Los teléfonos están en `shared/telefonos.ts`, con la fuente de cada uno. Si un distrito no tiene número confirmado, queda vacío y la web muestra solo el 911.

## Créditos y licencias

- Basado en las ideas y la lógica del [Mapa de emergencia de Asunción](https://github.com/guidoboselli/mapaemergencia), de Guido Boselli (MIT): semáforo por barrio, antiabuso, vencimiento de puntos, cola sin conexión y datos abiertos.
- Código: MIT. Datos de los reportes: CC BY 4.0.
- Límites: Instituto Nacional de Estadística (INE), Censo 2022.
- Mapa base: © colaboradores de OpenStreetMap.
- Tipografías Switzer y Tanker (Fontshare, ITF Free Font License). Iconos Phosphor (MIT).
