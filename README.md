# The Barber · Demo del sitio web

Demo estática del sitio de **The Barber**: la web informativa de la barbería y el
sistema de reserva de turnos online. Está hecha solo con **HTML, CSS y JavaScript**,
sin dependencias ni paso de compilación.

> Es una demostración: la reserva se puede recorrer completa, pero los turnos se
> simulan en el navegador y no se guardan en ningún servidor.

## Qué incluye

**Sitio informativo** (`index.html`)
- Portada con carrusel de fotos y acceso directo a reservar.
- Quiénes somos, servicios con precios y duración, equipo y horarios.
- Galería con visor de fotos (teclado y flechas).
- Pie con contacto, horario resumido, estado "Abierto ahora" y mapa del local con "Cómo llegar".
- Diseño adaptado a celular.

**Reserva de turnos** (`reservar.html`)
- Pasos: servicio, barbero (o "el primero libre"), día y hora, datos del cliente.
- Horarios calculados con el horario real del local, el corte del mediodía y la
  duración de cada servicio. Los ocupados aparecen tachados.
- Resumen del turno que se completa mientras se elige.
- Confirmación con "Agregar a mi calendario" (archivo .ics) y aviso por WhatsApp.
- "Mis turnos": ver y cancelar un turno con el celular y el nombre, sin guardar links.

## Cómo verla

- **Local:** abrí `index.html` con doble clic.
- **GitHub Pages:** subí la carpeta a un repositorio y activá Pages
  (Settings → Pages → rama `main`, carpeta raíz). Queda en
  `https://<usuario>.github.io/<repositorio>/`.

## Estructura

Todos los archivos están sueltos en la raíz, así se pueden subir a GitHub de una sola vez.

```
index.html      Sitio informativo
reservar.html   Reserva de turnos
sitio.css       Estilos del sitio
reservar.css    Estilos de la reserva
sitio.js        Carrusel, menú en celular, galería y mapa
hoy.js          Marca el día de hoy y el estado "Abierto ahora"
reservar.js     Flujo de la reserva
demo-api.js     Simulador de la API de turnos (solo demo)
datos.js        Servicios, barberos y horarios de la demo
*.jpg / *.png   Fotos y logo
```

## Sobre el sistema real

En producción, esta web funciona sobre un sistema propio en PHP + MySQL que incluye
la agenda del local, la caja, la facturación electrónica y el panel para editar el
sitio (textos, fotos, logo, horarios). Esa parte no está en este repositorio.

## Créditos

- Tipografías: [Oswald](https://fonts.google.com/specimen/Oswald) y [Barlow](https://fonts.google.com/specimen/Barlow) (Google Fonts).
- Fotos de muestra: [Unsplash](https://unsplash.com) (licencia de Unsplash).
- Mapa: Google Maps.
