# Dirección de diseño · Tape Itapúa

## Concepto: cartel de ruta con los colores de Itapúa

Tape es camino. En Itapúa los caminos son de dos tipos: asfalto con carteles (PY01, PY06, PY08) y tierra colorada que con la lluvia se vuelve barro. El sitio toma su lenguaje de la **señalización vial** y sus colores de la **bandera del departamento**: verde, blanco y rojo en franjas, con el escudo dorado en el centro.

- El aviso de peligro en una ruta se dibuja como una **señal vial**: rombo amarillo con borde negro y el icono adentro. Cualquier persona que maneja por la PY06 lo reconoce sin leer. Ese amarillo es también el dorado del escudo.
- Lo oficial (Municipalidad, COE, ANDE, Patrulla Caminera) va en un **escudo cuadrado oscuro**, como el cartel de número de ruta. Se distingue por la forma, no solo por el color.
- Los hogares son **puntos chicos**; los barrios y localidades se pintan con el semáforo; con menos de 3 reportes quedan en un gris casi transparente (el lienzo de Leaflet no dibuja rayados sin costo extra).
- La interfaz es blanca, como la franja del medio de la bandera. El verde lleva las acciones (Reportar, enviar, pestaña y opción elegida). El rojo aparece poco: el foco del teclado y el distrito elegido.
- La barra superior lleva las tres franjas de la bandera, finitas, en su borde de arriba. Es el único lugar donde aparece la bandera entera.

Lo primero que se ve es el mapa del departamento y el botón de reportar al alcance del pulgar. No hay portada.

## Paleta

| Rol | Valor | Uso |
|---|---|---|
| Base (blanco de la bandera) | `#FFFFFF` | Barra superior, hojas, paneles sobre el mapa |
| Fondos | `#F3F5F2` · `#E8EDE7` · `#D8E0D6` | Página, campos y opciones, hover |
| Verde de la bandera | `#00733A` (hover `#005C2E`) | Reportar, enviar, pestaña y opción activa, palabra "Tape" |
| Rojo de la bandera | `#D21034` | Foco del teclado, distrito elegido, franja de la barra. Uso escaso |
| Texto | `#13241A` | Texto principal, un negro verdoso |

El verde de la bandera es más brillante; lo oscurecí a `#00733A` para que el texto blanco encima pase AA (5,9:1). Texto secundario `#55625A` (6,2:1 sobre blanco).

Funcionales (no son marca):
- Señal vial: amarillo `#F2B200` con negro `#111111`. También el botón Emergencia y el 911.
- Semáforo: rojo `#C62D2D`, amarillo `#D99A00`, verde `#3F8A3A`, gris `#8C918F` (casi transparente). Solo en el mapa y en los porcentajes, nunca en botones: así el verde de Reportar no se confunde con "todo bien".

## Tipografías (Fontshare)

- **Switzer** (400, 500, 600) para todo el texto y los números. Grotesca neutra, cifras tabulares (`tnum`), el 0 es una elipse limpia, sin punto ni barra. Se lee bien chica y al sol.
- **Tanker** solo para el nombre "Tape" y los números grandes del semáforo. Condensada y pesada, recuerda las letras pintadas de los carteles de ruta y de los camiones.

Máximo dos familias, `font-display: swap`, solo latín.

Escala (móvil → escritorio): 13 / 15 / 17 / 22 / 30 / 44 px. Cuerpo de 15–17 px, interlineado 1,45.

## Espacio y forma

- Unidad de 4 px. Separaciones comunes: 8, 12, 16, 24, 32, 48.
- **Un solo radio: 14 px** para hojas, botones, campos y paneles. Los marcadores tienen su propia forma (rombo, escudo, punto) porque son símbolos, no cajas.
- Sin bordes de color. Los bloques se separan con espacio, con el cambio de blanco a gris verdoso y con una sombra baja (`0 6px 24px rgb(19 36 26 / .16)`) en lo que flota sobre el mapa.
- Objetivos táctiles de 48 px como mínimo.

## Iconos

**Phosphor Regular**, un solo peso, 22 px en la interfaz y 18 px dentro de marcadores. Se eligen los que hablan de camino y agua: `Path`, `Bridge`, `Waves`, `Tree` (árbol caído), `Lightning`/`LightningSlash`, `Drop`/`DropSlash`, `CellSignalHigh`/`CellSignalSlash`, `Truck`, `Boat`, `Tractor`, `Phone`, `Crosshair`. Nada de casita, sobre, campana ni check verde.

## Movimiento

Como el agua que corre por la cuneta: sale rápido y frena suave.

- Curva base `cubic-bezier(.22,1,.36,1)` (ease-out), 180–320 ms. Hojas inferiores con spring (motion-v, `stiffness 380, damping 36`).
- Solo `transform` y `opacity`.
- Pestañas con indicador que se desliza; marcadores nuevos entran con escala desde 0,6 y opacidad; listas con TransitionGroup (FLIP).
- Botón de enviar: presionado → enviando → enviado, o → "guardado, se envía al volver la señal".
- `prefers-reduced-motion`: todo aparece sin desplazamiento.
- Ninguna animación bloquea un toque.

## Tono de los textos

Corto y directo, como se habla en Encarnación: "¿Tenés luz?", "Ruta cortada", "Sin reportes recientes en este tramo. No quiere decir que esté libre." Nombres reales: arroyo Porã, PY06, Cambyretá, Chaipé, San Pedro.

## Referencias que miré y qué tomé

- **mapaemergencia.org (Asunción):** la estructura mapa + reportar abajo a la derecha y el semáforo por barrio con gris por pocos datos. No tomé su tema oscuro ni el violeta: al sol y con brillo bajo, un fondo claro se lee mejor.
- **Municipalidad de Encarnación:** el marrón rojizo institucional y los íconos ilustrados. Tomé la idea de un tono tierra, pero en versión sobria y sin ilustración.
- **SEN:** azul y rojo institucional y la alerta de El Niño. Tomé que lo oficial se marca como sello, no como un color más.
- **Ushahidi / Google Crisis Map:** capas filtrables y la diferencia entre reporte ciudadano y fuente oficial.
- **60fps.design, cta.gallery, footer.design:** estados del botón de enviar, el indicador de pestaña deslizante y un pie mínimo con créditos y licencias.

## Marcadores del mapa

Cada capa tiene una forma propia, para distinguirlas sin depender del color:

| Qué | Forma | Colores |
|---|---|---|
| Aviso de vecino en una ruta | Rombo de señal vial | Amarillo con borde negro |
| Punto de riesgo conocido | Rombo con borde grueso | Blanco con borde e icono rojos |
| Punto de ayuda | Círculo | Verde con icono blanco |
| Vehículo voluntario | Cuadrado redondeado | Blanco con el vehículo en tinta |
| Aviso oficial | Escudo (cuadrado con la base redonda) | Tinta con icono blanco |
| Hogar | Punto chico | Color del semáforo |

Todos llevan un aro blanco y sombra para despegarse del mapa. Cuando varias marcas se tocan se juntan en una sola con la cantidad adentro, y esa marca toma la forma de lo más importante que tiene: rombo amarillo si hay avisos de ruta, escudo si hay avisos oficiales, rombo rojo si solo hay puntos de riesgo, círculo verde para ayuda. Al tocarla, el mapa se acerca y las marcas se separan (300 ms, transform y opacidad).

Al abrir, el mapa se encuadra para mostrar todos los avisos. Si no hay ninguno, muestra el departamento entero.

Los iconos de bote a remo y moto de agua no existen en Phosphor: están dibujados a mano en `app/components/icono/`, con el mismo trazo (16 sobre 256) y los mismos extremos redondeados.
