const URL_API = "https://api.tvmaze.com/shows?page=0";
const CLAVE = "notflix-favoritas";
const CLAVE_PREFERENCIAS = "notflix-preferencias";

// ===== Leer lo guardado en localStorage =====
// Decisión: una función con try/catch para leer cualquier JSON guardado, porque si el texto
// está roto JSON.parse lanza un error y la app no arrancaría (y no JSON.parse suelto,
// porque no se protege de eso). La uso para las favoritas y para las preferencias.
const leerGuardado = (clave, valorPorDefecto) => {
  try {
    return JSON.parse(localStorage.getItem(clave)) ?? valorPorDefecto;
  } catch {
    return valorPorDefecto;
  }
};

// Decisión: las preferencias en su propia clave, separadas de las favoritas, porque son
// ajustes de la app y no series (y no en la misma clave, porque mezclaría datos distintos)
// Decisión: spread de los valores por defecto primero y luego los guardados, para que si
// falta alguna preferencia (por ejemplo la primera vez) se use la de por defecto
const PREFERENCIAS_INICIALES = { modoOscuro: true, genero: "", orden: "nombre" };
const preferencias = { ...PREFERENCIAS_INICIALES, ...leerGuardado(CLAVE_PREFERENCIAS, {}) };

// ===== Estado: los datos viven aquí, no en el HTML =====
let series = [];
let recomendadas = []; // las 5 elegidas al azar en recomendaciones.html
let favoritas = leerGuardado(CLAVE, []);
let generoActivo = preferencias.genero;
let ordenActivo = preferencias.orden;
let modoOscuro = preferencias.modoOscuro;
let textoBusqueda = "";

// Decisión: guardar un objeto creado a partir del estado, porque así el JSON siempre
// coincide con lo que se ve en pantalla (las propiedades abreviadas, { modoOscuro },
// equivalen a { modoOscuro: modoOscuro })
const guardarPreferencias = () => {
  const nuevas = { modoOscuro, genero: generoActivo, orden: ordenActivo };
  localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify(nuevas));
};

// ===== Elementos: app.js se usa en las tres páginas =====
// Cada página tiene su propia lista, así se sabe en cuál estamos
const listaFavoritas = document.querySelector("#lista-favoritas");
const listaRecomendaciones = document.querySelector("#lista-recomendaciones");
const esPaginaFavoritos = listaFavoritas !== null;
const esPaginaRecomendaciones = listaRecomendaciones !== null;
const lista = listaFavoritas ?? listaRecomendaciones ?? document.querySelector("#lista-series");

// ===== Datos de la API =====
// Decisión: async/await con try/catch, porque se lee de arriba abajo y junta los errores
// en un solo sitio (y no .then(), porque encadenado me cuesta más seguirlo)
const cargarSeries = async () => {
  const cargando = document.querySelector("#cargando");
  const error = document.querySelector("#error");
  cargando.classList.remove("d-none"); // muestra el spinner
  // ?. porque recomendaciones.html no tiene mensaje de error
  error?.classList.add("d-none");

  try {
    const respuesta = await fetch(URL_API);
    // fetch no falla con un 404 o un 500, por eso se comprueba ok
    if (!respuesta.ok) throw new Error(`Error HTTP ${respuesta.status}`);
    series = await respuesta.json(); // convierte la respuesta en un array de objetos
    pintarGeneros(); // los géneros solo se conocen cuando llegan las series
    // las recomendaciones se eligen una sola vez al cargar: si se eligieran en cada
    // pintarSeries, al marcar un corazón cambiarían todas las tarjetas
    if (esPaginaRecomendaciones) recomendadas = obtenerRecomendaciones();
    pintarSeries();
  } catch (e) {
    error?.classList.remove("d-none"); // el usuario se entera
  } finally {
    cargando.classList.add("d-none"); // se oculta vaya bien o mal
  }
};

// ===== Filtrar y ordenar =====
// Decisión: filter, porque devuelve un array nuevo y no modifica los datos de la API
const filtrarPorGenero = (listado) =>
  generoActivo === "" ? listado : listado.filter(({ genres }) => genres.includes(generoActivo));

// Decisión: filter con el texto en minúsculas, para que "dome" encuentre "Under the Dome"
// (y no find, porque puede haber varias series que coincidan)
const filtrarPorNombre = (listado) =>
  textoBusqueda === ""
    ? listado
    : listado.filter(({ name }) => name.toLowerCase().includes(textoBusqueda));

// Decisión: un objeto con funciones comparadoras, guardo cada tipo de orden en una
// propiedad y luego lo uso en ordenarSeries según el ordenActivo
const comparadores = {
  nombre: (a, b) => a.name.localeCompare(b.name),
  nombreDesc: (a, b) => b.name.localeCompare(a.name),
  puntuacion: (a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0),
  estreno: (a, b) => (b.premiered ?? "").localeCompare(a.premiered ?? ""),
};

// Decisión: sort sobre una copia hecha con spread, porque sort modifica el array
function ordenarSeries(listado) {
  return [...listado].sort(comparadores[ordenActivo]);
}

// ===== Favoritos =====
// Decisión: some, porque solo necesito un true o false
const esFavorita = (id) => favoritas.some((serie) => serie.id === id);

// Decisión: spread y filter, porque crean un array nuevo (y no push/splice, que modifican)
// Decisión: localStorage con JSON, porque se conserva al recargar y solo guarda texto
// (y no sessionStorage, porque se borra al cerrar la pestaña)
const alternarFavorita = (nueva) => {
  favoritas = esFavorita(nueva.id)
    ? favoritas.filter((serie) => serie.id !== nueva.id)
    : [...favoritas, nueva];
  localStorage.setItem(CLAVE, JSON.stringify(favoritas));
};

// Decisión: find, porque solo quiero la primera serie con ese id (y no filter, que da un array)
// En favoritos.html "series" está vacío, por eso se unen los dos arrays con spread
const buscarSerie = (id) => [...series, ...favoritas].find((serie) => serie.id === id);

// ===== Recomendaciones =====
// Decisión: reduce, porque convierte un array (todos los géneros de mis favoritas) en un
// solo valor: un objeto que cuenta cuántas veces aparece cada género, por ejemplo
// { Drama: 3, Thriller: 2 } (y no forEach, porque necesitaría una variable de fuera)
const contarGenerosFavoritos = () =>
  favoritas
    .flatMap(({ genres }) => genres)
    .reduce((cuenta, genero) => {
      cuenta[genero] = (cuenta[genero] ?? 0) + 1;
      return cuenta;
    }, {});

// Decisión: 5 series al azar entre las que comparten algún género con mis favoritas, para
// que cada visita muestre recomendaciones distintas (y no siempre las mismas 5)
const obtenerRecomendaciones = () => {
  const generosFavoritos = favoritas.flatMap(({ genres }) => genres);
  return series
    // no es favorita y tiene al menos un género (some) que está en mis favoritas (includes)
    .filter(({ id, genres }) => !esFavorita(id) && genres.some((genero) => generosFavoritos.includes(genero)))
    // Decisión: sort con Math.random() - 0.5 para desordenar, porque es lo más corto: cada
    // comparación da al azar un número positivo o negativo (y no un bucle que intercambie
    // posiciones, que es más largo). sort modifica, pero el array es el nuevo que sale de filter
    .sort(() => Math.random() - 0.5)
    // Decisión: slice para quedarme con 5 sin tocar el array (y no splice, que lo modifica)
    .slice(0, 5);
};

// Texto con los 3 géneros que más se repiten en mis favoritas.
// Object.entries convierte el objeto { Drama: 3 } en un array [["Drama", 3]] para poder
// ordenarlo; en el sort desestructuro cada par para quedarme solo con el número
const resumirGenerosFavoritos = () =>
  Object.entries(contarGenerosFavoritos())
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([genero]) => genero)
    .join(", ");

// ===== Pintar =====
// Decisión: template literals, porque puedo escribir el HTML en varias líneas y meter
// los datos con ${} (y no concatenar con +, porque se vuelve ilegible)
// Decisión: desestructuro la serie en el parámetro, para usar name en vez de serie.name
// Decisión: map, porque devuelve un array nuevo con el HTML de cada elemento
// (y no forEach, porque no devuelve nada)
const crearTarjeta = ({ id, name, genres, rating, image, premiered }) => `
    <div class="col">
      <article class="card tarjeta-serie h-100" data-id="${id}" tabindex="0">
        <div class="position-relative">
          <img class="poster card-img-top" src="${image?.medium ?? ""}" alt="${name}">
          <span class="badge puntuacion position-absolute top-0 start-0 m-2">
            <i class="bi bi-star-fill"></i> ${rating.average ?? "–"}
          </span>
          <button class="btn btn-favorito rounded-circle position-absolute top-0 end-0 m-2"
            type="button" aria-label="Marcar como favorita">
            <i class="bi bi-heart"></i>
          </button>
        </div>
        <div class="card-body">
          <h2 class="card-title h4">${name}</h2>
          <p class="text-secondary small mb-2">
            <i class="bi bi-calendar-event me-1"></i>Estreno: ${premiered ?? "Sin fecha"}
          </p>
          ${genres.map((genero) => `<span class="badge text-bg-secondary me-1">${genero}</span>`).join("")}
        </div>
      </article>
    </div>
  `;

// ===== Géneros: se sacan de las series, no están escritos en el HTML =====
// Decisión: flatMap, porque cada serie tiene un array de géneros y necesito todos en un
// solo array (y no map, que daría un array de arrays)
// Decisión: Set, porque elimina los repetidos solo (y no filter + indexOf, que es más largo).
// El spread lo vuelve a convertir en array y sort lo ordena: sort modifica, pero ese array
// es nuevo, así que los datos de la API no se tocan
const obtenerGeneros = () => [...new Set(series.flatMap(({ genres }) => genres))].sort();

// Mismo sistema que las tarjetas: map + template literal + join. "" es el botón "Todos".
// La clase active sale del estado, así el género guardado en preferencias ya aparece marcado
const pintarGeneros = () => {
  if (generos === null) return; // solo el catálogo tiene botones de género
  const botones = ["", ...obtenerGeneros()].map((genero) => `
    <button type="button" class="btn btn-genero rounded-pill ${genero === generoActivo ? "active" : ""}"
      data-genero="${genero}">${genero === "" ? "Todos" : genero}</button>
  `);
  generos.innerHTML = botones.join("");
};

// Decisión: classList.toggle, porque pone o quita una clase según sea true o false
// (y no className, porque borraría las demás clases)
const marcarFavoritas = () => {
  lista.querySelectorAll(".tarjeta-serie").forEach((tarjeta) => {
    const activa = esFavorita(Number(tarjeta.dataset.id));
    const boton = tarjeta.querySelector(".btn-favorito");
    boton.classList.toggle("es-favorita", activa);
    boton.setAttribute("aria-label", activa ? "Quitar de favoritas" : "Marcar como favorita");
    boton.querySelector("i").classList.toggle("bi-heart-fill", activa);
    boton.querySelector("i").classList.toggle("bi-heart", !activa);
  });
};

// Decisión: una sola función vuelve a pintar todo a partir del estado cada vez que cambia
// (y no retocar tarjeta por tarjeta, porque es fácil que pantalla y datos no coincidan)
// Qué series se ven depende de la página
const obtenerListado = () => {
  if (esPaginaFavoritos) return favoritas;
  if (esPaginaRecomendaciones) return recomendadas;
  return ordenarSeries(filtrarPorNombre(filtrarPorGenero(series)));
};

function pintarSeries() {
  const listado = obtenerListado();
  lista.innerHTML = listado.map(crearTarjeta).join("");
  marcarFavoritas(); // las tarjetas son nuevas: hay que marcar los corazones

  if (esPaginaFavoritos) {
    document.querySelector("#total-favoritas").textContent = favoritas.length;
    document.querySelector("#sin-favoritas").classList.toggle("d-none", favoritas.length > 0);
  }

  if (esPaginaRecomendaciones) {
    const hayFavoritas = favoritas.length > 0;
    document.querySelector("#sin-favoritas").classList.toggle("d-none", hayFavoritas);
    document.querySelector("#generos-favoritos").textContent = hayFavoritas
      ? `Porque te gustan: ${resumirGenerosFavoritos()}`
      : "";
  }
}

// ===== Ventana modal =====
let serieAbierta = null; // la serie que se está viendo en la modal

const marcarBotonModal = () => {
  const activa = esFavorita(serieAbierta.id);
  document.querySelector("#modal-texto").textContent = activa ? "Quitar de favoritos" : "Añadir a favoritos";
  document.querySelector("#modal-icono").classList.toggle("bi-heart-fill", activa);
  document.querySelector("#modal-icono").classList.toggle("bi-heart", !activa);
};

const abrirModal = (id) => {
  serieAbierta = buscarSerie(id);
  const { name, image, rating, premiered, language, summary } = serieAbierta;

  document.querySelector("#modal-titulo").textContent = name;
  document.querySelector("#modal-imagen").src = image?.medium ?? "";
  document.querySelector("#modal-imagen").alt = name;
  document.querySelector("#modal-puntuacion").textContent = rating.average ?? "–";
  document.querySelector("#modal-info").textContent = `Estreno: ${premiered ?? "Sin fecha"} · Idioma: ${language}`;
  // innerHTML, porque la API envía el resumen con etiquetas HTML
  document.querySelector("#modal-resumen").innerHTML = summary ?? "Sin resumen";
  marcarBotonModal();

  bootstrap.Modal.getOrCreateInstance("#modal-detalle").show();
};

document.querySelector("#modal-favorito").addEventListener("click", () => {
  alternarFavorita(serieAbierta);
  marcarBotonModal();
  pintarSeries(); // actualiza las tarjetas de detrás
});

// ===== Eventos =====
// Decisión: delegación en la lista, porque las tarjetas se crean de nuevo al repintar
lista.addEventListener("click", (e) => {
  const tarjeta = e.target.closest(".tarjeta-serie");
  if (tarjeta === null) return;
  const id = Number(tarjeta.dataset.id); // dataset devuelve texto

  if (e.target.closest(".btn-favorito")) {
    e.stopPropagation(); // el clic no sigue subiendo
    alternarFavorita(buscarSerie(id));
    pintarSeries();
    return; // así el corazón no abre la modal
  }

  abrirModal(id);
});

// Decisión: keydown, para abrir la tarjeta con Enter usando solo el teclado
// (y no keypress, porque está obsoleto)
lista.addEventListener("keydown", (e) => {
  // solo si el foco está en la tarjeta, no en su botón de favorito
  if (e.key === "Enter" && e.target.classList.contains("tarjeta-serie")) {
    abrirModal(Number(e.target.dataset.id));
  }
});

const generos = document.querySelector("#filtro-genero");
const selectorOrden = document.querySelector("#orden");

// Pone los controles como dice el estado: sirve al cambiar de género y al abrir la página
// con las preferencias guardadas
const marcarControles = () => {
  generos?.querySelectorAll("button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.genero === generoActivo);
  });
  if (selectorOrden) selectorOrden.value = ordenActivo;
};

// Decisión: un solo listener en el contenedor (delegación), para no hacer 20+ listeners y
// porque los botones se crean después, cuando llega la API: un listener puesto en cada
// botón al cargar la página no los encontraría
generos?.addEventListener("click", (e) => {
  const boton = e.target.closest("button");
  if (boton === null) return;
  generoActivo = boton.dataset.genero;
  guardarPreferencias();
  marcarControles();
  pintarSeries();
});

// Decisión: change, porque se dispara al elegir otra opción del desplegable
selectorOrden?.addEventListener("change", (e) => {
  ordenActivo = e.target.value;
  guardarPreferencias();
  pintarSeries();
});

// ===== Modo oscuro / claro =====
// Decisión: cambiar data-bs-theme en <html>, porque Bootstrap y mis variables de color ya
// dependen de ese atributo (y no añadir una clase a cada elemento, porque habría que
// tocarlos todos uno por uno)
const botonTema = document.querySelector("#btn-tema");

const aplicarTema = () => {
  document.documentElement.dataset.bsTheme = modoOscuro ? "dark" : "light";
  const icono = botonTema.querySelector("i");
  icono.classList.toggle("bi-sun-fill", modoOscuro); // en oscuro se ofrece pasar a claro
  icono.classList.toggle("bi-moon-stars-fill", !modoOscuro);
  botonTema.setAttribute("aria-label", modoOscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
};

botonTema.addEventListener("click", () => {
  modoOscuro = !modoOscuro;
  guardarPreferencias();
  aplicarTema();
});

// Decisión: input, porque se dispara con cada letra y la lista se filtra mientras escribes
// (y no change, que solo se dispara al salir del campo)
document.querySelector("#buscador")?.addEventListener("input", (e) => {
  textoBusqueda = e.target.value.trim().toLowerCase();
  pintarSeries();
});

// Decisión: submit con preventDefault, porque al pulsar Enter el formulario recargaría
// la página y se perdería el estado (y no quitar el <form>, porque agrupa los controles)
document.querySelector("#controles")?.addEventListener("submit", (e) => {
  e.preventDefault();
});

// ===== Arranque =====
aplicarTema(); // las preferencias guardadas se aplican antes de pintar
marcarControles();
// favoritos no necesita la API, los datos están en localStorage.
// El catálogo y las recomendaciones sí: recomiendo entre las series de la API
esPaginaFavoritos ? pintarSeries() : cargarSeries();
