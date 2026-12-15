# Guía técnica

Detalle de arquitectura, despliegue y operación de Tape Itapúa. El resumen está en el [README](README.md).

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

## Carpetas

- `app/`: páginas, componentes y composables de Vue.
- `server/api/`: `estado` (lectura cacheada 10 s en la CDN, una sola consulta), `hogar`, `hogar/rapido`, `rutas`, `rutas/[id]/voto`, `ayuda`, `ayuda/[id]/voto`, `vehiculos`, `vehiculos/[id]/contacto|renovar|denuncia`, `mod/*` (moderación) y `cron/latido`.
- `server/db/schema.ts`: esquema de Drizzle. Las migraciones están en `drizzle/`.
- `server/datos/riesgo.json`: puntos de riesgo conocidos (el seed).
- `shared/`: lo que usan el cliente y el servidor. `telefonos.ts` es **el único archivo para editar teléfonos**, organizado por distrito.
- `public/geo/` y `server/geo/`: límites simplificados, uno por distrito.
- `scripts/`: generar límites, migrar y cargar el seed.
- `tests/`: pruebas con Vitest.

## Levantarlo de cero

## 1. Requisitos

- Node 22.21 o superior.
- Cuentas en GitHub, Vercel y Supabase.

```powershell
npm install
```

## 2. Supabase (desde el navegador)

1. En https://supabase.com/dashboard, entrar a la organización y tocar **New project**.
2. Nombre `tape-itapua`. En contraseña de la base, tocar **Generate a password** (no hace falta anotarla: la integración con Vercel pasa la conexión sola).
3. En **Region** tocar **Need a specific region?** y elegir **South America (São Paulo) sa-east-1**.
4. En **Data access**: destildar **Enable Data API** (la web no la usa) y tildar **Enable RLS on new tables automatically**.
5. **Create new project** y esperar a que diga *Healthy*.
6. **Realtime → Settings**: apagar **Allow public access to channels** y guardar. Así solo funcionan los canales privados.
7. **Authentication → Sign In / Providers**: apagar **Allow new users to sign up** y guardar (solo entran los moderadores que se creen a mano).
8. **Authentication → URL Configuration**: Site URL `https://tapeitapua.site` y en Redirect URLs agregar `https://tapeitapua.site/**`, `https://tape-itapua.vercel.app/**` y `http://localhost:3000/**`.

## 3. GitHub

Crear el repositorio `tape-itapua` y subir el código:

```powershell
git remote add origin https://github.com/<usuario>/tape-itapua.git
```

```powershell
git push -u origin main
```

## 4. Vercel (desde el navegador)

1. En https://vercel.com/new, importar el repo `tape-itapua`. Vercel detecta Nuxt solo. Tocar **Deploy**.
2. En **Settings → Domains** verificar que esté `tape-itapua.vercel.app`.
3. Agregar el dominio propio (ver [Dominio propio](#dominio-propio)).

## Dominio propio

El dominio es `tapeitapua.site`, comprado en Hostinger. La web sigue corriendo en Vercel; Hostinger solo maneja el DNS.

1. Vercel → proyecto `tape-itapua` → **Settings → Domains → Add Domain**: escribir `tapeitapua.site` y elegir la opción recomendada (agrega también `www.tapeitapua.site` redirigiendo al dominio sin www).
2. Vercel muestra los registros que hay que cargar. Anotarlos tal cual.
3. Hostinger → **Dominios → tapeitapua.site → DNS / Nameservers → Administrar registros DNS**:
   - Borrar los registros `A` de `@` y el `CNAME` de `www` que Hostinger crea por defecto (apuntan a su hosting y chocan con Vercel).
   - Agregar `A` · nombre `@` · valor: la IP que muestra Vercel (suele ser `76.76.21.21`).
   - Agregar `CNAME` · nombre `www` · valor: el que muestra Vercel (suele ser `cname.vercel-dns.com`).
4. Esperar a que Vercel marque los dos como *Valid Configuration*. Suele tardar minutos, a veces hasta unas horas. El certificado HTTPS lo saca Vercel solo.
5. En **Settings → Domains**, editar `tape-itapua.vercel.app` y ponerle **Redirect to** `tapeitapua.site` (308), así los enlaces viejos siguen funcionando.
6. En **Settings → Environment Variables** (Production): `NUXT_PUBLIC_SITE_URL=https://tapeitapua.site`. Hacer **Redeploy** para que las páginas para compartir y las imágenes de vista previa usen el dominio nuevo.
7. Supabase → **Authentication → URL Configuration**: Site URL `https://tapeitapua.site` y Redirect URL `https://tapeitapua.site/**` (sin esto, el enlace por correo del panel manda a la URL vieja).

## 5. Conectar Supabase con Vercel

1. En Supabase, **Project Settings → Integrations → Vercel → Install Vercel integration**.
2. En Vercel elegir **Link Existing Supabase Account**, el equipo, **Specific Projects → tape-itapua**, y **Connect Account**. Autorizar en la ventana de Supabase.
3. De vuelta en Supabase, **Add new project connection**: `tape-itapua` (Supabase) → `tape-itapua` (Vercel) → **Connect project**.

La integración carga sola estas variables en Vercel: `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` y otras. Nadie tiene que copiar claves a mano. Quedan como *sensibles* y solo en **Production**.

## 6. Migraciones y seed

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

## 7. Desarrollo local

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

## 8. Pruebas

```powershell
npm test
```

## 9. Moderadores

El registro público está apagado. Para sumar a alguien:

1. Supabase → **Authentication → Users → Add user → Send invitation**, con su correo.
2. Supabase → **SQL Editor**:

```sql
insert into roles (usuario_id, rol)
select id, 'moderador' from auth.users where email = 'correo@ejemplo.com';
```

3. La primera vez, esa persona abre la invitación que le llegó o entra a https://tapeitapua.site/panel, escribe su correo y toca **Mandarme un enlace por correo**.
4. Ya adentro del panel, arriba de **Para revisar**, le aparece un recuadro para poner una contraseña (entre 8 y 30 caracteres, al menos 1 mayúscula, 2 minúsculas, 1 número y 1 símbolo de `. - _ $ % # + ! * ? =`, sin espacios, Ñ ni acentos). A partir de ahí entra directo con correo y contraseña, sin depender del límite de envíos de correo de Supabase.
5. Si el correo de Supabase está al límite, se puede cargar una contraseña temporal por SQL en `auth.users` marcando `debe_cambiar_clave: true` en `raw_user_meta_data`: al entrar con esa clave, el panel obliga a cambiarla antes de mostrar nada.
6. Si alguien se olvida la contraseña, usa **Mandarme un enlace por correo** para volver a entrar y cargar una nueva. También se puede cambiar en cualquier momento desde **Cambiar contraseña** dentro del panel.

Para sacarlo: `delete from roles where usuario_id = '...'`. Cada acción del panel queda en `registro_moderacion`.

## 10. Compartir y datos abiertos

- Páginas para compartir: `/d`, `/d/<distrito>`, `/b/<barrio>` y `/t/<aviso>`. Vercel las guarda 60 s (ISR).
- Para revisar las páginas en local sin base de datos: `TAPE_ESTADO_PRUEBA=<ruta a un JSON con la forma de /api/estado> npm run dev`. Solo funciona en desarrollo.
- Imagen de vista previa: `/og/distrito/0701.png`, `/og/barrio/<id>.png` y `/og/tramo/<id>.png`. Se dibuja en el servidor con resvg (`server/utils/imagen.ts`) y la fuente Switzer (`server/fuentes`). La palabra "TAPE" va como trazo (`server/utils/marca.ts`), porque el TTF de Tanker de Fontshare trae mal su nombre interno.
- Datos abiertos: `/api/datos/<conjunto>.<csv|geojson|json>`, donde el conjunto es `rutas`, `hogares`, `barrios`, `ayuda`, `vehiculos`, `oficiales` o `riesgo`. Acepta `?desde=` (fecha ISO, hasta 31 días) y `?distrito=` (código INE). Caché de 60 s y 60 pedidos cada 10 minutos por conexión. Las columnas permitidas están en `shared/datos.ts`.
- Los enlaces `/?d=0701` y `/?t=12` abren el mapa en ese distrito o en ese aviso.

## 11. Tareas programadas

`vercel.json` corre `/api/cron/latido` una vez por día. Limpia contadores viejos del antiabuso y hace una consulta a la base para que el plan gratis de Supabase no la pause por inactividad.

## Límites y teléfonos

- Los límites salen de la **cartografía digital del INE, Censo 2022** (formato GeoJSON, departamento 07 Itapúa). Para regenerarlos, bajá el archivo de https://www.ine.gov.py/microdatos/cartografia-digital-2022.php, descomprimilo y corré:

```powershell
npm run geo -- "C:\ruta\a\07 ITAPUA"
```

- Los teléfonos están en `shared/telefonos.ts`, con la fuente de cada uno. Si un distrito no tiene número confirmado, queda vacío y la web muestra solo el 911.
