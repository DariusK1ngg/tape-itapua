let intervalo: ReturnType<typeof setInterval> | undefined

// Reloj compartido para los "hace 5 min". Avanza cada 20 s.
export function useAhora() {
  const ahora = useState('ahora', () => new Date())
  if (import.meta.client && !intervalo) {
    intervalo = setInterval(() => (ahora.value = new Date()), 20_000)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) ahora.value = new Date()
    })
  }
  return ahora
}
