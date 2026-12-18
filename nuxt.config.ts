const supabaseUrlBuild = process.env.NUXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || ''
let supabaseHost = ''
try {
  if (supabaseUrlBuild) supabaseHost = new URL(supabaseUrlBuild).host
} catch {}
const cspSupabaseHttp = supabaseHost ? `https://${supabaseHost}` : 'https://*.supabase.co'
const cspSupabaseWs = supabaseHost ? `wss://${supabaseHost}` : 'wss://*.supabase.co'
const teselasUrlBuild = process.env.NUXT_PUBLIC_TESELAS_URL || ''
let cspTeselasExtra = ''
try {
  if (teselasUrlBuild) cspTeselasExtra = ` ${new URL(teselasUrlBuild.replace(/\{[^}]+\}/g, 'x')).origin}`
} catch {}
const cspTeselas = `https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://*.tile.openstreetmap.fr${cspTeselasExtra}`

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  modules: ['@vite-pwa/nuxt', '@vercel/analytics/nuxt'],
  typescript: { strict: true },
  css: ['leaflet/dist/leaflet.css', '~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'es-PY' },
      title: 'Tape Itapúa · rutas, caminos y barrios en la emergencia',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'theme-color', content: '#00733A' },
        { name: 'description', content: 'Mapa ciudadano de Itapúa: rutas cortadas, puentes, arroyos desbordados y barrios sin luz ni agua, reportado por vecinos. No reemplaza al 911.' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg', sizes: 'any' },
        { rel: 'icon', type: 'image/png', href: '/pwa-192x192.png', sizes: '192x192' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
        { rel: 'preload', href: '/fonts/switzer-400.woff2', as: 'font', type: 'font/woff2', crossorigin: '' },
        { rel: 'preconnect', href: 'https://tile.openstreetmap.org', crossorigin: '' },
      ],
    },
  },

  // Los secretos se leen en runtime (server/utils/config.ts) para que nunca queden embebidos en el build.
  runtimeConfig: {
    supabaseServiceRoleKey: '',
    ipSalt: '',
    public: {
      supabaseUrl: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      siteUrl: 'https://tapeitapua.site',
      teselasUrl: '',
      teselasAtribucion: '',
    },
  },

  nitro: {
    preset: 'vercel',
    serverAssets: [
      { baseName: 'geo', dir: './server/geo' },
      { baseName: 'fuentes', dir: './server/fuentes' },
    ],
    // Binario nativo: se copia tal cual en la función de Vercel
    externals: { external: ['@resvg/resvg-js'] },
  },

  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'SAMEORIGIN',
        'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
        'Content-Security-Policy': [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline'",
          `img-src 'self' data: blob: ${cspTeselas} ${cspSupabaseHttp}`,
          "font-src 'self'",
          `connect-src 'self' ${cspSupabaseHttp} ${cspSupabaseWs} ${cspTeselas} https://vitals.vercel-insights.com`,
          "worker-src 'self'",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'self'",
        ].join('; '),
        // La ubicación y la cámara (fotos) solo para esta página
        'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=(), payment=()',
      },
    },
    '/panel': { headers: { 'X-Robots-Tag': 'noindex, nofollow' } },
    // Páginas para compartir: Vercel las guarda 60 s y las rehace en segundo plano
    '/d': { isr: 60 },
    '/d/**': { isr: 60 },
    '/b/**': { isr: 60 },
    '/t/**': { isr: 60 },
    '/geo/**': { headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' } },
    '/fonts/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
  },

  // Sin conexión: la app abre con lo último que se bajó (página, JS, fuentes, límites y teselas ya vistas)
  pwa: {
    // Sin recarga automática: una versión nueva se aplica la próxima vez que se abre, nunca a mitad de un formulario
    registerType: 'prompt',
    manifest: {
      name: 'Tape Itapúa',
      short_name: 'Tape Itapúa',
      description: 'Rutas, caminos, puentes y barrios de Itapúa en la emergencia, reportado por vecinos.',
      lang: 'es-PY',
      theme_color: '#00733A',
      background_color: '#F3F5F2',
      display: 'standalone',
      start_url: '/',
      icons: [
        { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    generateSW: {
      skipWaiting: true,
      clientsClaim: true,
      navigateFallback: null,
      globPatterns: ['**/*.{js,css,woff2,svg,png,ico}', 'geo/distritos.json'],
      globIgnores: ['geo/b/**'],
      runtimeCaching: [
        {
          urlPattern: ({ request }) => request.mode === 'navigate',
          handler: 'NetworkFirst',
          options: { cacheName: 'paginas', networkTimeoutSeconds: 5, expiration: { maxEntries: 8 } },
        },
        {
          urlPattern: /\/api\/estado/,
          handler: 'NetworkFirst',
          options: { cacheName: 'estado', networkTimeoutSeconds: 8, expiration: { maxEntries: 2 } },
        },
        {
          urlPattern: /\/geo\/b\//,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'barrios', expiration: { maxEntries: 40 } },
        },
        {
          // Teselas ya vistas, hasta 7 días: así el mapa se ve sin señal. Solo cachea 200 reales (nunca errores).
          urlPattern: /^https:\/\/(tile\.openstreetmap\.org|[abc]\.tile\.openstreetmap\.fr)\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'teselas-v2',
            expiration: { maxEntries: 600, maxAgeSeconds: 7 * 24 * 3600 },
            cacheableResponse: { statuses: [200] },
          },
        },
      ],
    },
    client: { installPrompt: false },
    devOptions: { enabled: false },
  },

  vite: {
    optimizeDeps: { include: ['leaflet', 'idb-keyval', '@supabase/realtime-js'] },
  },
})
