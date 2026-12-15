const pedidos = new Set<string>()

// Nombres de barrio sacados de los límites de cada distrito; el mapa ya pide esos mismos archivos
export function useBarrios() {
  const nombres = useState<Record<string, string>>('barrios:nombres', () => ({}))

  function pedir(barrios: (string | null | undefined)[]) {
    const distritos = new Set(barrios.filter((b): b is string => !!b).map((b) => b.slice(0, 4)))
    for (const d of distritos) {
      if (pedidos.has(d)) continue
      pedidos.add(d)
      $fetch<{ features: { properties: { id: string; n?: string } }[] }>(`/geo/b/${d}.json`)
        .then((fc) => {
          const nuevos = { ...nombres.value }
          for (const f of fc.features) if (f.properties.n) nuevos[f.properties.id] = f.properties.n
          nombres.value = nuevos
        })
        .catch(() => pedidos.delete(d))
    }
  }

  return { nombres, pedir }
}
