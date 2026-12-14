export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  typescript: { strict: true },
  css: ['~/assets/css/main.css', 'leaflet/dist/leaflet.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'es-PY' },
      title: 'Tape Itapúa · rutas, caminos y barrios en la emergencia',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#EFE9DF' },
        { name: 'description', content: 'Mapa ciudadano de Itapúa: rutas cortadas, puentes, arroyos desbordados y barrios sin luz ni agua, reportado por vecinos. No reemplaza al 911.' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preload', href: '/fonts/switzer-400.woff2', as: 'font', type: 'font/woff2', crossorigin: '' },
        { rel: 'preconnect', href: 'https://tile.openstreetmap.org', crossorigin: '' },
      ],
    },
  },

  // Acepta los nombres que crea la integración Supabase de Vercel; NUXT_* tiene prioridad en tiempo de ejecución.
  runtimeConfig: {
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    ipSalt: process.env.SUPABASE_JWT_SECRET ?? '',
    public: {
      supabaseUrl: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      siteUrl: 'https://tape-itapua.vercel.app',
      teselasUrl: '',
      teselasAtribucion: '',
    },
  },

  nitro: {
    preset: 'vercel',
    serverAssets: [{ baseName: 'geo', dir: './server/geo' }],
  },

  routeRules: {
    '/geo/**': { headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' } },
    '/fonts/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
  },

  vite: {
    optimizeDeps: { include: ['leaflet', 'idb-keyval', '@supabase/realtime-js'] },
  },
})
