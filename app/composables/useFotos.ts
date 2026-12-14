import type { FotoPublica } from '#shared/tipos'

// Ids de las fotos aprobadas de un aviso (o de varios, para los hogares de una zona)
export function useFotos(objeto: FotoPublica['o'], ids: () => number | number[] | null | undefined) {
  const { estado } = useEstado()
  return computed(() => {
    const v = ids()
    if (v === null || v === undefined) return []
    const lista = new Set(Array.isArray(v) ? v : [v])
    return (estado.value?.fotos ?? []).filter((f) => f.o === objeto && lista.has(f.oid)).map((f) => f.id)
  })
}
