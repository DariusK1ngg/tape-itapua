export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  return { email: m.email, rol: m.rol, debeCambiarClave: m.debeCambiarClave }
})
