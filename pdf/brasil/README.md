# Kit de Brasil: guía de maquetación y publicación de PDF

Esta guía aplica a **Tu Kit de Supervivencia en Brasil**, no al resto del sitio ni al aplicativo de portugués.

## Fuente y archivos publicados

- [`brasil.html`](../../brasil.html) es la fuente del contenido: portugués, traducciones, notas, orden de secciones e índice. Corrige primero el HTML. No mantengas una segunda copia editorial del texto solo para el PDF.
- Los PDF se generan **antes** de publicar. El botón de cada sección descarga un archivo estático de esta carpeta; no imprime el HTML ni genera un PDF al pulsarlo. La impresión usa el mismo contenido, pero tiene su propia maquetación de papel. Los botones de audio, el buscador y la navegación son solo de la versión web.
- Los nombres `cap-XX.pdf` y los anclajes `#cap-XX` son identificadores técnicos: no dictan el número que se imprime. Mantén esas rutas al sustituir un PDF. El archivo `kit-completo.pdf` es independiente: actualizar una sección no lo actualiza automáticamente.

| En la web | En el PDF |
| --- | --- |
| `#cap-01` · Origen y sonidos del portugués | Introducción a **Pilar 1: El portugués**. Conservar la composición aprobada de la portada cuando la edición la incluya. |
| `#cap-02` · Saludos y despedidas | **Pilar 1 · Bloque 1** |
| `#cap-03` · Frases básicas | **Pilar 1 · Bloque 2**, no «Lección 3» ni «Capítulo 3» |
| `#cap-04` · Números | **Pilar 1 · Bloque 3** |

## PDFs aprobados que sirven de referencia

Antes de maquetar otro bloque o regenerar un PDF, **abre estas tres versiones ya creadas** y úsalas como soporte visual y editorial. No sustituyen a `brasil.html` como fuente del contenido ni se editan para corregir el texto.

1. [Pilar 1: El portugués · Origen y sonidos](cap-01.pdf). Referencia de la introducción y sus tablas de pronunciación. El ejemplar aprobado que incluye portada contiene el mismo bloque; el botón de la web descarga la sección sin portada. Conserva el diseño aprobado de la portada para la edición que la incluya.
2. [Pilar 1 · Bloque 1: Saludos y despedidas](cap-02.pdf). Referencia principal de tipografía, colores, cuadros y notas.
3. [Pilar 1 · Bloque 2: Frases básicas](cap-03.pdf). Referencia de cómo aplicar el mismo estilo cuando las frases son más largas o requieren una fila de ancho completo.

## Molde de impresión de los bloques del Pilar 1

Referencia visual: [Bloque 1 · Saludos y despedidas](cap-02.pdf). Ejemplo aplicado a otro tipo de contenido: [Bloque 2 · Frases básicas](cap-03.pdf). No uses una portada, paleta ni familia tipográfica nueva para cada bloque.

- **Papel:** carta vertical (612 × 792 pt), fondo blanco, márgenes laterales de unos 40 pt. Título principal en la primera página; las siguientes pueden empezar directamente con su sección. Número de página pequeño, centrado al pie.
- **Jerarquía:** Comic Neue Regular, **14 pt** de cuerpo y celdas; Comic Neue Bold para el título (**24 pt**), los subtítulos de sección (**16,5 pt**) y el portugués de las tablas. Encabezado discreto en Noto Sans Bold **10 pt**, mayúsculas y espaciado suave: «PILAR 1 · BLOQUE N · TU KIT DE SUPERVIVENCIA EN BRASIL». Incrustar las fuentes. Si hace falta una fuente de apoyo para el AFI, usar una que cubra esos caracteres (p. ej., DejaVu Sans); no sustituir toda la tipografía.
- **Colores:** texto `#172F2D`, encabezados de sección `#124A40`, rótulo del pilar/bloque `#9B372E`. En tablas, fila de portugués blanca, fila de español verde suave `#EEF7EE`, bordes finos `#C8D9CD` (aprox. 0,75 pt). En párrafos y notas, destacar las expresiones en portugués con morado (p. ej., `#7425A1`); no teñir de morado el texto en español ni toda la tabla.
- **Tablas:** centrar las celdas horizontal y verticalmente. Dejar unos 10–12 pt entre cuadros relacionados y más espacio al cambiar de tema. Mantener cada frase junto a su traducción y su nota, si la tiene. Si quedan dos ejemplos cortos, pueden compartir fila; si hay uno solo o es largo, dar todo el ancho. No separar una glosa entre páginas; si falta espacio, ajustar renglones, columnas o saltos antes de achicar la letra.
- **Redacción:** portugués de Brasil y español claro. Usar pronunciaciones completas cuando se den ejemplos con AFI. Añadir traducción literal a modismos si aporta algo; explicar el matiz con un ejemplo breve, sin reglas artificiales ni notas obvias.

## Lista de comprobación antes de publicar

1. Cotejar el bloque del HTML con el PDF: título, rótulo de pilar/bloque, orden, textos y notas. Revisar que las expresiones sigan correspondiendo al audio.
2. Exportar los bloques con **una sola plantilla de impresión**, tomando los PDF de referencia como patrón. Abrir el PDF y revisar cada página como si fuera a imprimirse: carta, letras y diacríticos correctos, 14 pt, celdas centradas, sin recortes y sin partir cuadros.
3. Publicar juntos el HTML corregido y los PDF afectados. Si la revisión incluye el libro completo, regenerar también `kit-completo.pdf`; si no, indicar que ese archivo no cambió.
4. Ya en el sitio público, pulsar **PDF de esta sección** y verificar que sirva la nueva versión. Si se tocaron audios, probar una frase con MP3 en el libro y conservar el respaldo de voz cuando corresponda. Los MP3 viven en el [banco compartido](../../data/portugues/), sin duplicarlos; no confundir archivos que se distinguen por acento, como `avó` y `avô`.
