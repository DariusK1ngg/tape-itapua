export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event, { permitirCambioClave: true })
  return { email: m.email, rol: m.rol, debeCambiarClave: m.debeCambiarClave }
})
