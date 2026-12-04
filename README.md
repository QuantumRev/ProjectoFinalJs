# NotFlix

Aplicación web para explorar series, buscarlas, filtrarlas, ordenarlas y guardar favoritas. Los datos vendrán de la [API de TVMaze](https://api.tvmaze.com/shows?page=0).

## Cómo abrirlo

Abre `index.html` en el navegador (o con Live Server). Hace falta internet para cargar Bootstrap y las fuentes.

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Catálogo y ventana modal de detalle |
| `favoritos.html` | Series favoritas, total y puntuación media |
| `css/styles.css` | Paleta, tipografías y estilos propios |
| `js/app.js` | Carga de la API y pintado de las tarjetas |

## Cómo se conecta la API

El código está en `js/app.js`, enlazado al final del `<body>` de `index.html`, después de Bootstrap.

1. **Estado y elementos:** la URL va en `URL_API`, los datos en el array `series`, y con `querySelector` se guardan la lista, el indicador de carga y el mensaje de error.
2. **Petición:** `cargarSeries` es una función `async`. Muestra el indicador de carga y hace `fetch` con `await`.
3. **Comprobación:** `fetch` no falla con un 404 o un 500, así que se revisa `respuesta.ok` y, si es `false`, se lanza un error.
4. **Datos:** `respuesta.json()` convierte la respuesta en un array de objetos, que se guarda en `series`.
5. **Errores:** `catch` muestra el mensaje al usuario y `finally` oculta el indicador, vaya bien o mal.
6. **Pintado:** `pintarSeries` usa `map` para crear el HTML de cada tarjeta y `join("")` para unirlo en un solo texto sin comas, que se asigna a `innerHTML`. Cada tarjeta guarda su `id` en `data-id`.

```js
const respuesta = await fetch(URL_API);
if (!respuesta.ok) {
  throw new Error(`Error HTTP ${respuesta.status}`);
}
series = await respuesta.json();
pintarSeries(series);
```

Para probar el mensaje de error, cambia `URL_API` por una dirección que no exista y recarga.

## Métodos de array usados

| Método | Para qué lo usé | ¿Mutable o inmutable? |
|---|---|---|
| `map` | Convertir cada serie en su tarjeta y cada género en su etiqueta | Inmutable |
| `join` | Unir esos textos en uno solo | Inmutable |
| `filter` | Obtener las series del género seleccionado y quitar una serie de favoritas | Inmutable |
| `includes` | Comprobar si una serie tiene el género seleccionado | Inmutable |
| `sort` | Ordenar por nombre, puntuación o estreno, sobre una copia hecha con spread | **Mutable** |
| `some` | Saber si una serie ya es favorita | Inmutable |
| `find` | Buscar por su `id` la serie pulsada, para la modal y los favoritos | Inmutable |
| `forEach` (de `NodeList`, no de array) | Marcar los corazones de las favoritas y el botón de género activo | Inmutable: no modifica la lista por sí mismo |

## Justificación del diseño

> Diseño inicial hecho con IA

- **Paleta:** inspirada en Netflix: fondo casi negro, para que destaquen las portadas, y rojo como color de acento, con texto blanco encima. Todos los colores se cambian desde `:root` en `css/styles.css`.
- **Tipografía:** Bebas Neue en los títulos, con aire de cartel, y DM Sans en el texto, por legibilidad.
- **Composición:** rejilla de tarjetas que pasa de 1 columna en móvil a 2, 3 y 4 en pantallas más anchas.
- **Detalles:** la puntuación y el botón de favorito van sobre la portada, y las tarjetas se elevan al pasar el ratón.

## Uso de inteligencia artificial

| Dónde | Para qué |
|---|---|
| `index.html`, `favoritos.html`, `css/styles.css` | Claude Code generó el layout inicial Y el diseño |
| `js/app.js` | Claude Code explicó cómo conectar la API y dio el código de ejemplo
| `README.md` | Claude Code generó el documento, incluida la explicación de la API |
