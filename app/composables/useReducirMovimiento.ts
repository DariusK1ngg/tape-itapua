export function useReducirMovimiento() {
  const reducir = ref(false)
  onMounted(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    reducir.value = mq.matches
    mq.addEventListener('change', (e) => (reducir.value = e.matches))
  })
  return reducir
}
