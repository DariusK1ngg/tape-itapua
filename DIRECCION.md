# Dirección de diseño · Tape Itapúa

## Concepto: cartel de ruta sobre tierra colorada

Tape es camino. En Itapúa los caminos son de dos tipos: asfalto con carteles verdes y amarillos (PY01, PY06, PY08) y tierra colorada que con la lluvia se vuelve barro. El sitio toma su lenguaje de la **señalización vial** y del **papel de un mapa de colonia**:

- El aviso de peligro en una ruta se dibuja como una **señal vial**: rombo amarillo con borde negro y el icono adentro. Cualquier persona que maneja por la PY06 lo reconoce sin leer.
- Lo oficial (Municipalidad, COE, ANDE, Patrulla Caminera) va en un **escudo cuadrado oscuro**, como el cartel de número de ruta. Se distingue por forma, no solo por color.
- Los hogares son **puntos chicos**; los barrios y localidades se pintan con el semáforo, con un rayado cuando hay pocos datos.
- La interfaz es papel de arcilla clara con tinta oscura. El color fuerte (tierra colorada) aparece poco: la marca, el indicador de pestaña activa y el foco.

Lo primero que se ve es el mapa del departamento y el botón de reportar al alcance del pulgar. No hay portada.

## Paleta

| Rol | Nombre | Valor | Uso |
|---|---|---|---|
| Base | Arcilla | `#EFE9DF` | Superficies, hojas inferiores, barra superior |
| Base 2 | Arcilla honda | `#E3DACB` | Campos, grupos de opciones, fondo de filas |
| Texto | Tinta de río | `#16201E` | Texto, botón principal (Reportar), escudo oficial |
| Acento | Tierra colorada | `#A8441E` | Marca, indicador activo, foco, enlaces. Uso escaso |

Neutros: `#5B6461` (texto secundario, AA sobre arcilla: 5,4:1), `#FFFFFF` (sobre tinta).

Funcionales (no son marca):
- Señal vial: amarillo `#F2B200` con negro `#111111`.
- Semáforo: rojo `#C62D2D`, amarillo `#D99A00`, verde `#3F8A3A`, gris `#8C918F` + rayado.
- El rojo del semáforo es más frío y saturado que la tierra colorada, y nunca se usa en botones.

## Tipografías (Fontshare)

- **Switzer** (400, 500, 600) para todo el texto y los números. Grotesca neutra, cifras tabulares (`tnum`), el 0 es una elipse limpia, sin punto ni barra. Se lee bien chica y al sol.
- **Tanker** solo para el nombre "Tape" y los números grandes del semáforo. Condensada y pesada, recuerda las letras pintadas de los carteles de ruta y de los camiones.

Máximo dos familias, `font-display: swap`, solo latín.

Escala (móvil → escritorio): 13 / 15 / 17 / 22 / 30 / 44 px. Cuerpo de 15–17 px, interlineado 1,45.

## Espacio y forma

- Unidad de 4 px. Separaciones comunes: 8, 12, 16, 24, 32, 48.
- **Un solo radio: 14 px** para hojas, botones, campos y paneles. Los marcadores tienen su propia forma (rombo, escudo, punto) porque son símbolos, no cajas.
- Sin bordes de color. Los bloques se separan con espacio, con el cambio arcilla → arcilla honda y con una sombra baja y cálida (`0 6px 24px rgb(22 32 30 / .14)`) en lo que flota sobre el mapa.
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
