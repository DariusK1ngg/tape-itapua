<script setup lang="ts">
import { DURACION_HORAS, RUTA } from '#shared/reglas'
useSeoMeta({
  title: 'Privacidad · Tape Itapúa',
  description: 'Qué datos guarda Tape Itapúa cuando avisás de una ruta, tu casa o un vehículo, qué se publica, cuánto dura y qué nunca pedimos.',
})

const FILAS = [
  { que: 'Aviso de ruta o camino', guarda: 'Tipo de problema, lugar exacto y comentario', publica: 'Todo, porque es un camino público', dura: `${DURACION_HORAS} horas desde el último vecino que lo confirma (un choque, ${RUTA.vidaChoqueHoras}). La moderación lo puede extender` },
  { que: 'Estado de tu casa', guarda: 'Luz, agua, señal, tu comentario, tu número si lo querés dejar y el lugar redondeado a unos 10 m', publica: 'Un punto corrido unos 100 m y el color del barrio. El comentario, solo si lo aprueba la moderación, y el número, también después de la moderación y solo a quien toca "Contactar"', dura: `${DURACION_HORAS} horas en el mapa, o más si la moderación lo extiende. El color del barrio usa las últimas 12. El número se borra después de que el aviso sale del mapa` },
  { que: 'Foto de un aviso', guarda: 'La imagen, sin la ubicación ni los datos que agrega el celular', publica: 'Solo después de que la revisa alguien de moderación', dura: 'Se borra al vencer el aviso o a los 7 días' },
  { que: 'Vehículo voluntario', guarda: 'Tipo, zona, horario y tu número', publica: 'El número se muestra solo a quien toca "Contactar", con límite de pedidos', dura: `${DURACION_HORAS} horas, renovable` },
  { que: 'Punto de ayuda', guarda: 'Nombre del lugar, horario y detalle', publica: 'Todo', dura: 'Hasta que vence o los vecinos avisan que ya no está' },
]
</script>

<template>
  <PaginaPublica>
    <article class="priv">
      <h1 class="cartel priv-titulo">Privacidad</h1>
      <p class="priv-bajada">
        Para avisar no hace falta cuenta, nombre ni correo. Guardamos lo justo para mostrar el mapa y frenar a quien quiera
        llenarlo de avisos falsos.
      </p>

      <h2>Lo que guardamos y lo que se ve</h2>
      <div class="priv-tabla-caja">
        <table class="priv-tabla">
          <thead>
            <tr><th scope="col">Cuando mandás</th><th scope="col">Se guarda</th><th scope="col">Se publica</th><th scope="col">Cuánto dura</th></tr>
          </thead>
          <tbody>
            <tr v-for="f in FILAS" :key="f.que">
              <th scope="row">{{ f.que }}</th><td>{{ f.guarda }}</td><td>{{ f.publica }}</td><td>{{ f.dura }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="secundario">
        "Cuánto dura" es lo que se ve en el mapa. Los avisos vencidos quedan guardados como historial y se pueden bajar en
        <NuxtLink to="/datos">datos abiertos</NuxtLink>, con las casas a unos 100 m y sin ningún teléfono.
      </p>

      <h2>Para frenar el abuso</h2>
      <ul>
        <li>
          Tu celular guarda un código al azar que no tiene tu nombre ni tu número. Con él contamos cuántos avisos manda un mismo
          celular y evitamos que alguien confirme su propio aviso muchas veces.
        </li>
        <li>
          De tu conexión a internet guardamos solo una huella cifrada (un código que no se puede volver atrás), para el mismo
          límite. No guardamos la dirección IP.
        </li>
        <li>
          Si no das permiso de ubicación, el mapa se acerca a tu zona aproximada según tu conexión. Ese dato no se guarda.
        </li>
      </ul>

      <h2>Lo que nunca hacemos</h2>
      <ul>
        <li>No pedimos nombre, documento ni correo para avisar.</li>
        <li>No usamos cookies de publicidad ni herramientas de seguimiento como Google Analytics.</li>
        <li>No vendemos ni pasamos datos a nadie. Lo que se publica es lo mismo que cualquiera ve en el mapa.</li>
      </ul>

      <h2>Dónde están los datos</h2>
      <p>
        La página corre en Vercel y los datos se guardan en Supabase, en un servidor de São Paulo, Brasil. Las personas de
        moderación entran con su propia cuenta y lo que hacen queda registrado.
      </p>

      <h2>Si querés que se borre algo</h2>
      <p>
        Un aviso de ruta se cierra solo cuando varios vecinos tocan "Ya está libre". Tu vehículo voluntario se borra solo a las
        {{ DURACION_HORAS }} horas si no lo renovás. El código del celular se borra al limpiar los datos del navegador.
      </p>
    </article>
  </PaginaPublica>
</template>

<style>
.priv {
  max-width: 760px;
  padding: clamp(24px, 5vh, 56px) 0 64px;
  font-size: 17px;
  line-height: 1.55;
}
.priv-titulo {
  margin: 0 0 12px;
  font-size: clamp(40px, 6vw, 60px);
  color: var(--tinta);
}
.priv-bajada {
  font-size: 19px;
  margin: 0 0 32px;
}
.priv h2 {
  margin: 36px 0 10px;
  font-size: 22px;
  font-weight: 600;
}
.priv ul {
  padding-left: 20px;
  display: grid;
  gap: 8px;
}
.priv-tabla-caja {
  overflow-x: auto;
  margin: 0 0 12px;
  border-radius: var(--radio);
  background: var(--superficie);
}
.priv-tabla {
  width: 100%;
  min-width: 620px;
  border-collapse: collapse;
  font-size: 15px;
}
.priv-tabla th,
.priv-tabla td {
  padding: 12px 14px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--fondo-2);
}
.priv-tabla thead th {
  font-size: 13px;
  font-weight: 600;
  color: var(--tinta-suave);
  background: var(--fondo-2);
}
.priv-tabla tbody th {
  font-weight: 600;
}
.priv-tabla tbody tr:last-child > * {
  border-bottom: 0;
}
</style>
