export type ElementoPagina = number | '…'

export function totalDePaginas(total: number, porPagina: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, porPagina)))
}

export function ajustarPagina(pagina: number, total: number, porPagina: number): number {
  const max = totalDePaginas(total, porPagina)
  if (!Number.isFinite(pagina) || pagina < 1) return 1
  return Math.min(Math.floor(pagina), max)
}

export function paginar<T>(lista: readonly T[], pagina: number, porPagina: number): T[] {
  const p = ajustarPagina(pagina, lista.length, porPagina)
  const inicio = (p - 1) * porPagina
  return lista.slice(inicio, inicio + porPagina)
}

// Genera secuencia compacta con puntos suspensivos (ej: 1 … 5 6 7 … 12)
export function paginasVisibles(actual: number, total: number): ElementoPagina[] {
  if (total <= 1) return [1]
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const a = Math.min(Math.max(1, Math.floor(actual)), total)
  if (a <= 3) return [1, 2, 3, 4, '…', total]
  if (a >= total - 2) return [1, '…', total - 3, total - 2, total - 1, total]
  return [1, '…', a - 1, a, a + 1, '…', total]
}
