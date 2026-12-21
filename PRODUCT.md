# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Invitados primarios:** Familiares y amigos de todas las edades (adolescentes, adultos y familiares mayores) invitados a los XV Años de Arianna V. Torres Aricuco y Arianny S. Torres Aricuco. Reciben un enlace personalizado por WhatsApp y abren la invitación principalmente desde su teléfono móvil.
- **Anfitriones (uso operativo):** Los padres, Jhon Torres e Iris Aricuco, quienes comparten enlaces personalizados por invitado o familia, reciben las confirmaciones de asistencia por WhatsApp y utilizan el Pase Real descargable como control de acceso en puerta.

## Product Purpose

Invitación digital interactiva y única (no plantilla reutilizable ni pieza genérica) para celebrar los XV Años de las gemelas Arianna y Arianny el **sábado 13 de febrero de 2027** (recepción de 7:00 PM a 8:00 PM; gran entrada de las quinceañeras a las 8:30 PM, GMT-4; fecha límite de confirmación: **1 de febrero de 2027**).

El éxito consiste en que cada invitado abra el enlace sin fricción desde su móvil, disfrute el relato inicial, comprenda con claridad la fecha, el horario, la ubicación, el código de vestimenta y la lluvia de sobres, confirme su asistencia por WhatsApp con sus datos exactos, descargue su Pase Real para presentarlo en la entrada y pueda subir fotos o videos al álbum compartido.

## Positioning

Invitación de cuento interactivo diseñada específicamente para hermanas gemelas que fusiona dos mundos temáticos en un mismo capítulo —Rapunzel (linternas) para Arianna y Alicia en el País de las Maravillas (relojes y sueños) para Arianny— combinada con personalización directa por URL y pase descargable para el acceso en puerta, en lugar de una invitación individual estándar o un folleto estático.

## Operating Context

- **Distribución:** Enlaces personalizados enviados por WhatsApp mediante parámetros de URL (`?invitado=<nombre>&pases=<cantidad>&mesa=<número>`).
- **Entorno de consumo:** Teléfonos móviles en Venezuela, con amplia variedad de dispositivos y conexiones móviles 4G irregulares o lentas; respaldo centrado para visualización en escritorio.
- **Flujo del invitado:** Portada de libro cerrado que se abre tras interacción explícita (activando música de fondo opcional) -> libro abierto de dos páginas con el cuento y la invitación oficial de los padres -> calendario ilustrado y contador regresivo inteligente en tres estados (previo a la recepción, ventana entre recepción y entrada triunfal, y bienvenida en vivo) -> ubicación, horarios y enlace a Google Maps -> detalles de fiesta (código de vestimenta y lluvia de sobres) -> Pase Real personalizado con confirmación por WhatsApp y descarga en PNG -> álbum compartido mediante código QR y enlace.
- **Uso en puerta:** El Pase Real descargado en imagen (o captura de pantalla como respaldo) valida el nombre del invitado, la cantidad de pases y la mesa asignada.

## Capabilities and Constraints

- **Funcionalidad confirmada:**
  - Aplicación web estática en Astro con contenedor principal tipo smartphone (hasta 480 px de ancho) y respaldo en escritorio.
  - Personalización en cliente a partir de `?invitado`, `?pases` y `?mesa`, con valores por defecto configurados (`Invitado Especial`, `2`, `1`).
  - Enlace de confirmación a WhatsApp (`+58 412-7397934`) con mensaje prellenado que incluye nombre del invitado, número de pases y mesa.
  - Descarga del Pase Real como PNG (`Pase_XV_Arianna_Arianny.png` vía `html2canvas`), con aviso de respaldo para captura de pantalla si la generación falla.
  - Contador regresivo en GMT-4 (`2027-02-13T19:00:00-04:00` y `2027-02-13T20:30:00-04:00`) con transición automática entre tres estados.
  - Audio ambiental opcional con botón de encendido/apagado y tolerancia silenciosa si el archivo no está disponible.
- **Restricciones confirmadas:**
  - Idioma exclusivo: español (`es`).
  - Uso exclusivo para este evento (sin requisitos de CMS ni soporte multi-evento).
  - Priorizar legibilidad y carga ligera para familiares mayores y conexiones móviles lentas.
  - No inventar ni completar con datos ficticios ningún campo pendiente.
- **Datos y decisiones explícitamente pendientes:**
  - Nombre oficial del club o salón (`venue.name` en `src/config/event.ts`).
  - Dirección exacta (`venue.address`) y URL real de Google Maps (`venue.mapsUrl`).
  - URL real del álbum compartido (`album.url`) e imagen del código QR (`album.qrImageUrl`).
  - Archivo de música de fondo en `public/assets/musica.mp3` (referenciado como `/assets/musica.mp3`).
  - Decisión sobre integrar o retirar las piezas gráficas de botones sin uso en `src/assets/button/`.

## Brand Commitments

- **Nombres oficiales:** Quinceañeras: Arianna V. Torres Aricuco y Arianny S. Torres Aricuco (forma corta: "Arianna & Arianny"). Padres: Jhon Torres & Iris Aricuco.
- **Voz y tono:** Cálido, festivo, respetuoso y evocador de cuento de hadas en español cercano ("Nuestros XV Años", "El Reino de la Celebración", "Tu Pase Real", "Comparte la Magia").
- **Narrativa y activos fijos:** Preservar la narrativa dual Rapunzel + Alicia en el País de las Maravillas y el conjunto actual de ilustraciones personalizadas en `src/assets/`.
- **Regla de vestimenta del evento:** Vestimenta formal, solicitando evitar tonos morados y azul celeste por estar reservados exclusivamente para Arianna y Arianny.

## Evidence on Hand

- Datos base y configuración del evento en `src/config/event.ts`.
- Activos ilustrados y multimedia propios en `src/assets/`: `00_animated_bg.mp4`, `01_fondo_continuo.webp`, `02_particulas_overlay.webp`, `03_escudo_central.webp`, `04_libro_cerrado.webp`, `05_libro_abierto.webp`, `06_marco_contador.webp`, `07_pergamino_ubicacion.webp`, `08_icono_vestimenta.webp`, `09_icono_sobres.webp`, `10_boleto_pase.webp`, `11_marco_qr.webp`, `12_calendario.webp`, y botones ilustrados en `src/assets/button/` (`button_01_hero.png`, `button_01_hero.gif`, `button_02_maps.png`, `button_03_whatsapp.png`, `button_04_descargar_pase.png`, `button_05_album_fotos.png`, `button_06_musica.png`).
- **Ausencias confirmadas (no fabricar):** nombre/dirección/enlace de Maps del salón, enlace e imagen QR del álbum compartido, archivo `public/assets/musica.mp3` y fotografías personales de las quinceañeras.

## Product Principles

- **Cuento primero, información sin fricción:** La ambientación de cuento de hadas debe acompañar sin obstaculizar la lectura rápida de fecha, horarios, ubicación, vestimenta y pase.
- **Doble protagonismo equilibrado:** Arianna (Rapunzel) y Arianny (Alicia) comparten igual protagonismo a lo largo de toda la invitación.
- **Accesible para cualquier invitado en móvil real:** Desde amigos jóvenes hasta familiares mayores en conexiones 4G lentas, abrir, leer y confirmar debe ser rápido, claro y cómodo.
- **Pase confiable para la puerta:** La personalización por URL, el mensaje prellenado de WhatsApp y la descarga del Pase Real son piezas operativas críticas y deben degradar con claridad ante fallos.
- **Verdad del evento sin relleno:** Los campos aún por confirmar permanecen explícitamente pendientes hasta recibir los datos reales de los anfitriones.

## Accessibility & Inclusion

- Audiencia intergeneracional (incluyendo familiares mayores): mantener lectura clara sobre fondos ilustrados y controles táctiles cómodos en pantallas móviles.
- Considerar conexiones móviles lentas o inestables (Venezuela / 4G irregular) y respetar `prefers-reduced-motion` para personas sensibles a animaciones continuas.
- Mantener el audio siempre bajo control explícito del invitado, iniciando únicamente tras interacción del usuario y con opción visible para silenciarlo.
