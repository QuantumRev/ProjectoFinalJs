# NotFlix

Aplicación web para explorar series, buscarlas, filtrarlas, ordenarlas, guardar favoritas y recibir recomendaciones según tus gustos. Tiene modo oscuro y claro, y recuerda tus preferencias. Los datos vienen de la [API de TVMaze](https://api.tvmaze.com/shows?page=0).

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Catálogo y ventana modal de detalle |
| `favoritos.html` | Series favoritas y total guardado |
| `recomendaciones.html` | 5 series recomendadas según los géneros de las favoritas |
| `css/styles.css` | Paleta de los dos modos, tipografías y estilos propios |
| `js/app.js` | Carga de la API, estado, búsqueda, filtros, favoritos, recomendaciones, preferencias y modo oscuro/claro. Lo usan las tres páginas |

Las tres páginas comparten la misma barra de navegación, la misma ventana modal y el mismo `js/app.js`. El script sabe en qué página está mirando qué lista existe: `#lista-series`, `#lista-favoritas` o `#lista-recomendaciones`.

## Cómo se conecta la API

El código está en `js/app.js`, enlazado al final del `<body>` de cada página, después de Bootstrap.

1. **Estado y elementos:** la URL va en `URL_API`, los datos en el array `series`, y con `querySelector` se guardan la lista, el indicador de carga y el mensaje de error.
2. **Petición:** `cargarSeries` es una función `async`. Muestra el indicador de carga y hace `fetch` con `await`.
3. **Comprobación:** `fetch` no falla con un 404 o un 500, así que se revisa `respuesta.ok` y, si es `false`, se lanza un error.
4. **Datos:** `respuesta.json()` convierte la respuesta en un array de objetos, que se guarda en `series`.
5. **Errores:** `catch` muestra el mensaje al usuario y `finally` oculta el indicador, vaya bien o mal.
6. **Pintado:** `pintarSeries` lee el estado (búsqueda, género y orden), usa `map` para crear el HTML de cada tarjeta y `join("")` para unirlo en un solo texto sin comas, que se asigna a `innerHTML`. Cada tarjeta guarda su `id` en `data-id`.

```js
const respuesta = await fetch(URL_API);
if (!respuesta.ok) {
  throw new Error(`Error HTTP ${respuesta.status}`);
}
series = await respuesta.json();
pintarSeries();
```

Para probar el mensaje de error, cambia `URL_API` por una dirección que no exista y recarga.

## Buscar, filtrar y ordenar

`pintarSeries` encadena tres pasos sobre el array `series`, sin modificarlo nunca:

```js
ordenarSeries(filtrarPorNombre(filtrarPorGenero(series)))
```

Los botones de género no están escritos en el HTML: cuando llegan las series, `pintarGeneros` los genera a partir de los datos. `obtenerGeneros` junta los géneros de todas las series con `flatMap`, quita los repetidos con `Set` y los ordena con `sort`:

```js
[...new Set(series.flatMap(({ genres }) => genres))].sort()
```

El listener del filtro está en el contenedor `#filtro-genero` (delegación), por eso funciona aunque los botones se creen después de cargar la página.

1. **Género:** `filtrarPorGenero` deja solo las series cuyo array `genres` incluye el género activo.
2. **Nombre:** `filtrarPorNombre` deja las series cuyo nombre, en minúsculas, contiene el texto del buscador. Así "dome" encuentra "Under the Dome".
3. **Orden:** `ordenarSeries` ordena una copia hecha con spread según la opción del desplegable.

## Eventos usados

| Evento | Dónde | Para qué |
|---|---|---|
| `click` | Lista de tarjetas (delegación), botones de género, botón de la modal y botón de tema | Abrir la modal, marcar favoritas, elegir género y cambiar entre modo oscuro y claro |
| `keydown` (teclado) | Lista de tarjetas | Abrir la modal con Enter cuando la tarjeta tiene el foco |
| `change` | Desplegable `#orden` | Cambiar el orden de las series |
| `input` | Buscador `#buscador` | Filtrar por nombre mientras se escribe |
| `submit` | Formulario `#controles` | Evitar con `preventDefault()` que Enter recargue la página |

El clic en el corazón de una tarjeta no abre la modal: el listener comprueba si el clic vino de `.btn-favorito` y sale con `return` antes de llamar a `abrirModal`.

## Favoritos y ventana modal

- **Marcar:** el corazón de cada tarjeta y el botón de la modal llaman a `alternarFavorita`. Si la serie ya es favorita (`some`), la quita con `filter`; si no, la añade con spread. En ambos casos se crea un array nuevo, sin `push` ni `splice`.
- **Guardar:** después de cada cambio, las favoritas se guardan en `localStorage` con `JSON.stringify`, en la clave `notflix-favoritas`. Al abrir cualquier página se recuperan con `leerGuardado`.
- **Pintar:** `marcarFavoritas` rellena los corazones con `classList.toggle` según el estado.
- **Modal:** `abrirModal` busca la serie por su `id` con `find` y rellena el título, la imagen, la puntuación, la información y el resumen. Funciona igual en las tres páginas.
- **Página de favoritos:** no necesita la API; pinta directamente las series guardadas, muestra el total y un mensaje si todavía no hay ninguna.

## Reto personal: preferencias guardadas

La aplicación recuerda, al recargar o al volver otro día:

- si está en **modo oscuro o claro** (botón ☀️/🌙 de la barra, en las tres páginas);
- el **último género** elegido;
- la **última ordenación** elegida.

Se guardan en `localStorage` como un JSON aparte del de favoritas, con la clave `notflix-preferencias`:

```json
{ "modoOscuro": false, "genero": "Drama", "orden": "puntuacion" }
```

Cómo funciona:

1. **Leer:** `leerGuardado` hace `JSON.parse` dentro de un `try/catch`. Si no hay nada guardado o el texto está roto, devuelve el valor por defecto, así que la app funciona igual la primera vez. Las favoritas se leen con la misma función.
2. **Completar:** `{ ...PREFERENCIAS_INICIALES, ...guardadas }`: si falta alguna preferencia, se usa la de por defecto.
3. **Estado:** los valores pasan a `modoOscuro`, `generoActivo` y `ordenActivo`.
4. **Guardar:** cada vez que cambia el tema, el género o el orden, `guardarPreferencias` crea el objeto a partir del estado y lo guarda con `JSON.stringify`.
5. **Aplicar al abrir:** `aplicarTema` cambia el atributo `data-bs-theme` de `<html>` y `marcarControles` marca el botón de género y la opción del desplegable que estaban guardados.

El modo claro tiene su propia paleta en `css/styles.css`, en el bloque `[data-bs-theme="light"]`, justo debajo de `:root`. Cambia fondo, superficie, borde, texto y el color del corazón de favorita; el rojo de acento es el mismo en los dos modos. La barra de navegación usa sus propias variables (`--color-barra`, `--color-barra-texto` y `--color-barra-borde`), que el modo claro no cambia, por eso es negra en los dos modos.

## Reto personal: recomendaciones

La página `recomendaciones.html` muestra 5 series al azar parecidas a las favoritas. Cada vez que se abre salen otras distintas.

1. **Géneros favoritos:** `obtenerRecomendaciones` junta los géneros de las favoritas con `flatMap`.
2. **Candidatas:** con `filter` se queda con las series que no son favoritas y que tienen al menos un género (`some`) que está en esa lista (`includes`).
3. **Al azar:** desordena las candidatas con `sort` y `Math.random()`, y se queda con 5 con `slice(0, 5)`:

   ```js
   .sort(() => Math.random() - 0.5)
   .slice(0, 5);
   ```

   - `Math.random()` devuelve un número al azar entre 0 y 1, por ejemplo `0.83` o `0.12`.
   - Al restarle `0.5` el resultado queda entre `-0.5` y `0.5`, así que sale al azar **positivo o negativo**.
   - `sort` usa ese número para decidir el orden de cada pareja de series: si es negativo pone la primera delante y si es positivo la segunda. Como el signo es aleatorio en cada comparación, el array queda desordenado y cada visita da 5 series distintas.
   - `sort` ordena el array nuevo que devuelve `filter`, así que las series de la API no se modifican.
4. **Explicar:** arriba se muestran los 3 géneros que más se repiten en las favoritas ("Porque te gustan: Drama, Thriller, Crime"). `contarGenerosFavoritos` los cuenta con `reduce`: `{ Drama: 3, Thriller: 2, Crime: 1 }`.

Las 5 se eligen una sola vez, al cargar la página, y se guardan en el array `recomendadas`. Así, si marcas una como favorita, las tarjetas no cambian de golpe: solo se rellena su corazón.

Si no hay favoritas, la página lo dice y enlaza al catálogo.

## Métodos de array usados

| Método | Para qué lo usé | ¿Mutable o inmutable? |
|---|---|---|
| `map` | Convertir cada serie en su tarjeta, cada género en su etiqueta y cada género en su botón de filtro | Inmutable |
| `flatMap` | Juntar en un solo array los géneros de todas las series (botones de filtro) y los de las favoritas (recomendaciones) | Inmutable |
| `reduce` | Contar cuántas veces aparece cada género en las favoritas | Inmutable |
| `slice` | Quedarse con 5 recomendaciones y con los 3 géneros favoritos más repetidos | Inmutable |
| `join` | Unir esos textos en uno solo | Inmutable |
| `filter` | Obtener las series del género seleccionado, las que coinciden con la búsqueda, las candidatas a recomendación y quitar una serie de favoritas | Inmutable |
| `includes` | Comprobar si una serie tiene el género seleccionado o si un género está entre los favoritos (en el buscador se usa el `includes` de texto, no el de array) | Inmutable |
| `sort` | Ordenar por nombre, puntuación o estreno, sobre una copia hecha con spread; ordenar alfabéticamente los géneros; y desordenar al azar las recomendaciones (siempre sobre arrays nuevos) | **Mutable** |
| `some` | Saber si una serie ya es favorita y si una serie comparte algún género con las favoritas | Inmutable |
| `find` | Buscar por su `id` la serie pulsada, para la modal y los favoritos | Inmutable |
| `forEach` (de `NodeList`, no de array) | Marcar los corazones de las favoritas y el botón de género activo | Inmutable: no modifica la lista por sí mismo |

## Justificación del diseño

> Diseño inicial hecho con IA

- **Paleta:** inspirada en Netflix: fondo casi negro, para que destaquen las portadas, y rojo como color de acento, con texto blanco encima. Todos los colores se cambian desde la sección 1 de `css/styles.css`: `:root` para el modo oscuro y `[data-bs-theme="light"]` para el claro.
- **Modo claro:** blanco y rojo en lugar de negro y rojo. Los fondos son blancos con un toque rosado, y el texto es rojo vino muy oscuro (`#5c0a0e`) en lugar de negro, para mantener el tono rojo sin perder legibilidad.
- **Barra de navegación:** negra en los dos modos, con la línea roja debajo, para que la identidad de la marca no cambie al cambiar de modo.
- **Tipografía:** Bebas Neue en los títulos, con aire de cartel, y DM Sans en el texto, por legibilidad.
- **Composición:** rejilla de tarjetas que pasa de 1 columna en móvil a 2, 3 y 4 en pantallas más anchas. En recomendaciones caben las 5 en una fila en pantallas grandes.
- **Detalles:** la puntuación y el botón de favorito van sobre la portada, y las tarjetas se elevan al pasar el ratón.

## Uso de inteligencia artificial

| Dónde | Para qué |
|---|---|
| `index.html`, `favoritos.html`, `css/styles.css` | Claude Code generó el layout inicial Y el diseño |
| `js/app.js` | Claude Code explicó cómo conectar la API y dio el código de ejemplo |
| `js/app.js` | Claude Code añadió el objeto `comparadores` (las funciones para ordenar por nombre, puntuación y estreno) y explicó cómo usarlo en `ordenarSeries` |
| `js/app.js` | Claude Code hizo la parte de guardar los favoritos en `localStorage` con JSON |
| `js/app.js` | Claude Code me explicó cómo usar `flatMap` y lo implementó para generar los botones de género a partir de los datos |
| `js/app.js` | Le pregunté a Claude Code cómo hacer que las series de recomendaciones salieran al azar cada vez, y me explicó cómo usar `Math.random()` dentro de `sort` |
| `js/app.js` | Usé Claude Code para organizar algunos comentarios y separar el código en bloques mediante comentarios |
| `README.md` | Claude Code generó el documento, incluida la explicación de la API |
