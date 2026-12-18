import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'

// Lee secretos solo en tiempo de ejecución (no quedan embebidos en el build), aceptando NUXT_* y los nombres de Vercel-Supabase.
export function claveServicio(event?: H3Event): string {
  const cfg = useRuntimeConfig(event)
  return cfg.supabaseServiceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
}

export function salIp(event?: H3Event): string {
  const cfg = useRuntimeConfig(event)
  if (cfg.ipSalt) return cfg.ipSalt
  if (process.env.NUXT_IP_SALT) return process.env.NUXT_IP_SALT
  const semilla = process.env.SUPABASE_JWT_SECRET || claveServicio(event)
  if (semilla) return createHash('sha256').update(`tape-ip-salt-v1:${semilla}`).digest('hex')
  return 'tape-itapua'
}
