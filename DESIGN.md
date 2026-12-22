---
name: XV Años — Arianna & Arianny
description: Invitación digital nocturna de cuento interactivo que fusiona el oro cálido de Rapunzel y el celeste plateado de Alicia sobre cristal ahumado y pergamino ilustrado.
colors:
  lantern-gold: "#F5C767"
  lantern-gold-deep: "#D49B35"
  enchanted-lavender: "#9B5DE5"
  royal-twilight: "#2D1446"
  wonderland-sky: "#72DDF7"
  nocturnal-forest: "#112A46"
  starlight-silver: "#E2E8F0"
  whatsapp-emerald: "#059669"
  night-void: "#090512"
  shell-obsidian: "#130B24"
  pearl-ink: "#F8FAFC"
  parchment-ink: "#2F1B16"
  parchment-bronze: "#A67828"
  gilded-ink: "#241206"
  illuminated-ivory: "#F8E5B8"
typography:
  display-script:
    fontFamily: "\"Great Vibes\", cursive"
    fontSize: "2rem"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: "0em"
  headline:
    fontFamily: "\"Cinzel Decorative\", serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: "0.04em"
  title:
    fontFamily: "\"Cinzel Decorative\", serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.28
    letterSpacing: "0.02em"
  countdown-digit:
    fontFamily: "\"Cinzel Decorative\", serif"
    fontSize: "1.7rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "\"tnum\""
  body:
    fontFamily: "\"Cormorant Garamond\", serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  label:
    fontFamily: "\"Cinzel Decorative\", serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.26em"
  ui-label:
    fontFamily: "\"Cormorant Garamond\", serif"
    fontSize: "0.94rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.02em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
  4xl: "64px"
components:
  button-whatsapp:
    backgroundColor: "{colors.whatsapp-emerald}"
    textColor: "{colors.pearl-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "13px 18px"
    width: "100%"
  button-download:
    backgroundColor: "{colors.shell-obsidian}"
    textColor: "{colors.pearl-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "11px 20px"
    width: "276px"
  button-maps:
    backgroundColor: "{colors.lantern-gold}"
    textColor: "{colors.gilded-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
  button-album:
    backgroundColor: "{colors.enchanted-lavender}"
    textColor: "{colors.pearl-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "11px 22px"
  button-story-nav:
    backgroundColor: "{colors.shell-obsidian}"
    textColor: "{colors.pearl-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "10px 16px"
  button-audio-toggle:
    backgroundColor: "{colors.royal-twilight}"
    textColor: "{colors.pearl-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.pill}"
    padding: "10px 15px"
  card-royal-glass:
    backgroundColor: "{colors.royal-twilight}"
    textColor: "{colors.pearl-ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  pill-vip-meta:
    backgroundColor: "{colors.nocturnal-forest}"
    textColor: "{colors.pearl-ink}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: XV Años — Arianna & Arianny

## Overview

**Creative North Star: "El Grimorio de los Dos Reinos"**

La interfaz se concibe como un cuento nocturno teatral y luminoso: un libro encantado que une en una sola escenografía el oro cálido de las linternas de Rapunzel con el celeste plateado de los relojes y sueños de Alicia. Cada sección aparece encabezada por un `SectionHeader` bimetálico uniforme y presentada como una reliquia ilustrada —portada animada, páginas abiertas, calendario, pergamino, boleto real y marco QR— suspendida sobre un telón oscuro animado y acompañada por tarjetas de cristal ahumado con filigrana metálica.

El sistema evita explícitamente dos extremos opuestos: la caricatura infantil plana de colores saturados sin atmósfera y el minimalismo corporativo blanco de apariencia fría. La fantasía debe sentirse solemne, festiva y legible para invitados de todas las edades en pantallas móviles reales, preservando siempre el equilibrio visual entre ambas quinceañeras.

**Key Characteristics:**
- Escenografía nocturna en capas 3D: telón oscuro fijo (`#090512` / `#130B24`) con un fondo Three.js multicapa ligero (`bg-3d-scene.ts`) detrás de artefactos 3D e ilustrados con sombra profunda y cristal translúcido ahumado.
- Armonía bimetálica oro y plata que entrelaza el mundo de Arianna (`#F5C767`, `#9B5DE5`, `#2D1446`) con el de Arianny (`#72DDF7`, `#112A46`, `#E2E8F0`).
- Contraste claro entre superficies oscuras con texto perla iluminado (`#F8FAFC`) y superficies de pergamino ilustrado con tinta sepia profunda (`#2F1B16`).
- Controles interactivos accesibles y táctiles (`min-height: 44px`): botón reliquia en portada (`MagicButton`) y píldoras con doble borde metálico, foco visible y estados pendientes explícitos sin enlaces rotos.

## Colors

Una paleta nocturna bimetálica que contrapone los tonos cálidos de linterna y crepúsculo de Rapunzel con el azul bosque, celeste y plata de Alicia sobre fondos profundos y tintas cálidas de manuscrito.

### Primary
- **Oro de Linterna** (`#F5C767`): Acento metálico principal para bordes de tarjetas, degradados de títulos, puntos activos de navegación, botones dorados de descarga/mapa y destellos mágicos.
- **Oro Profundo** (`#D49B35`): Tono de sombra que da volumen metálico a los degradados dorados en texto (`.text-gold-gradient`) y botones de acción dorados.
- **Lavanda Encantada** (`#9B5DE5`): Acento mágico del mundo de Arianna usado en resplandores interiores de cristal, el símbolo `&` del libro abierto y el inicio del degradado del botón de álbum.
- **Crepúsculo Real** (`#2D1446`): Superficie púrpura nocturna base para las tarjetas de cristal ahumado, el control de audio, la etiqueta `theme-color` del navegador y títulos oscuros sobre pergamino.

### Secondary
- **Celeste Maravilla** (`#72DDF7`): Acento luminoso del mundo de Arianny para divisores bimetálicos, anillos globales de `:focus-visible`, estados hover y cierre frío del degradado real (`.text-royal-gradient`).
- **Bosque Nocturno** (`#112A46`): Azul profundo que se funde con Crepúsculo Real en tarjetas de cristal y banners en vivo, y actúa como tinta ceremonial en la página derecha del libro abierto.
- **Plata Estelar** (`#E2E8F0`): Acento metálico frío para filetes interiores de tarjetas, anillos de foco de `MagicButton`, destellos plateados derechos y etiquetas secundarias del Pase Real.

### Tertiary
- **Esmeralda WhatsApp** (`#059669`): Color funcional reservado exclusivamente para el botón de confirmación por WhatsApp (en degradado de `#047857` a `#10B981` enmarcado con borde Oro de Linterna `#F5C767`).

### Neutral
- **Vacío Nocturno** (`#090512`): Fondo base del documento HTML y del telón exterior difuminado en escritorio.
- **Obsidiana de Portada** (`#130B24`): Superficie base del contenedor principal de `480px` y botones oscuros translúcidos de navegación del libro.
- **Perla Nocturna** (`#F8FAFC`): Tinta principal de lectura sobre fondos oscuros y tarjetas de cristal.
- **Tinta de Pergamino** (`#2F1B16`): Tinta sepia oscura de alta legibilidad sobre las páginas ilustradas del libro y el pergamino de ubicación.
- **Bronce de Filigrana** (`#A67828`): Color estructural para divisores ornamentales y marcos sutiles sobre papel/pergamino.
- **Tinta Dorada Oscura** (`#241206`): Tinta de alto contraste sobre botones rellenos en Oro de Linterna (descarga del pase y Google Maps).
- **Marfil Iluminado** (`#F8E5B8`): Tinta cálida luminosa para etiquetas sobre el botón ilustrado de portada (`MagicButton`).

### Named Rules
**The Dual-Realm Balance Rule.** Ningún contenedor nocturno ni degradado real debe inclinarse por un solo reino: combina siempre Crepúsculo Real (`#2D1446`) u Oro de Linterna (`#F5C767`) con Bosque Nocturno (`#112A46`), Celeste Maravilla (`#72DDF7`) o Plata Estelar (`#E2E8F0`). Prueba de auditoría: en cada sección nocturna deben convivir acentos cálidos dorados/lavanda y acentos fríos celeste/plata.

**The Solid-Ink Export Rule.** Todo texto dentro del Pase Real descargable (`#pase-descargable`, tanto en la textura `CanvasTexture` Retina de `1600×900` como en el respaldo DOM para `html2canvas`) debe usar colores sólidos explícitos (`#FFFFFF`, `#F5C767`, `#F8FAFC`) y nunca `background-clip: text`, garantizando descargas PNG limpias y sin artefactos.

## Typography

- **Display Font:** `Cinzel Decorative, serif` (pesos `400` y `700`) — aporta presencia heráldica de portada de cuento a títulos de sección (`SectionHeader`), nombres de los padres y dígitos del contador.
- **Script Font:** `Great Vibes, cursive` (peso `400`) — voz caligráfica reservada a nombres propios ceremoniales (`Arianna & Arianny`, invitado del Pase Real y firma de cierre).
- **Body & UI Font:** `Cormorant Garamond, serif` (pesos `400`, `600`, `700` e itálicas `400`, `600`, `700`) — serif literaria de alto contraste que mantiene lectura fluida y clásica en párrafos, horarios, píldoras y botones.

### Hierarchy
- **Display Script** (`400`, fluido de `1.22rem` a `1.9rem` en portada/pase y hasta `2.35rem` en cierre, interlineado `1.08`–`1.18`): Firma de las quinceañeras y nombre personalizado del invitado en el Pase Real.
- **Headline** (`700`, fluido `clamp(1.36rem, 5.6vw, 1.72rem)`, interlineado `1.22`, tracking `0.04em`): Encabezados de cada sección (`Nuestra Historia`, `La Fecha Mágica`, `El Reino de la Celebración`, `Sobre la Fiesta`, `Tu Pase Real`, `Comparte la Magia`).
- **Title** (`700`, `1.125rem`, interlineado `1.28`, tracking `0.02em`): Subtítulos de tarjetas (`Código de Vestimenta`, `Lluvia de Sobres`), encabezados internos del libro y título del contador.
- **Countdown Digit** (`700`, fluido de `1.15rem` a `1.7rem`, interlineado `1`, `font-variant-numeric: tabular-nums`): Números fijos sin saltos horizontales dentro de las 4 ventanas del contador.
- **Body** (`600` habitual y `400`/`700` según énfasis, `0.86rem`–`1rem`, interlineado `1.38`–`1.625`): Relato del libro abierto, indicaciones de vestimenta, horarios del pergamino y notas de apoyo.
- **Label & UI Label** (`Cinzel Decorative` `700` en kicker del Pase Real y etiquetas de botones ilustrados; `Cormorant Garamond` `700` de `0.85rem`–`1.05rem` en botones píldora y cápsulas de pases/mesa, evitando cualquier etiqueta superior o *eyebrow* sobre los encabezados `<h2>`).

### Named Rules
**The Three-Voice Hierarchy Rule.** Usa `Great Vibes` únicamente para nombres propios o firmas ceremoniales, `Cinzel Decorative` para títulos breves y cifras numéricas, y `Cormorant Garamond` para cualquier bloque mayor a cinco palabras; nunca compongas párrafos completos en display o script ni coloques *eyebrows* encima de los `<h2>` de sección.

## Layout

- **Contenedor tipo smartphone:** Toda la invitación vive dentro de una columna única centrada (`#invitation-shell`, ancho máximo `480px`, `min-height: 100dvh`, `container-type: inline-size`, `overflow-x: clip`), flanqueada en escritorio por un telón fijo difuminado (`#desktop-backdrop`, `blur(26px) brightness(0.32) saturate(1.15)`).
- **Telón 3D multicapa y portada bloqueada:** Un escenario Three.js fijo y ligero (`#shell-bg-3d-canvas`, ancho máximo `480px`, `bg-3d-scene.ts`) reemplaza al antiguo video `00_animated_bg.mp4` combinando cielo nocturno, los dos reinos con máscara alfa gradual, linternas doradas flotantes, cartas giratorias de Alicia y polvo estelar bimetálico con parallax al scroll y al puntero (respaldado por `01_fondo_continuo.webp` ante `prefers-reduced-motion`, `saveData` o falta de WebGL). Una pantalla de carga instantánea (`SplashScreen`) sincroniza la apertura con el libro 3D y `xv:bg-3d-ready`.
- **Libro 3D unificado:** `HeroBook` y `StoryBook` comparten una sola escena Three.js transparente con portada, 4 paradas interactivas (scroll y arrastre/swipe), 4 láminas ilustradas a página completa, cinta dorada exclusiva del lado de Rapunzel y 4 marcadores táctiles. El cuerpo utiliza `svh` y guardia de `resize` para evitar saltos por la barra móvil.
- **Presupuesto GPU móvil:** Máximo **2 contextos WebGL activos simultáneamente** (el fondo 3D ligero + el Libro 3D unificado), gestionado mediante `IntersectionObserver` y pausa automática en `visibilitychange`.
- **Arquitectura semántica de 6 secciones + cierre:** Un único `<h1>` accesible en el contenedor principal, seis `<section>` independientes (`Nuestra Historia`, `La Fecha Mágica`, `El Reino de la Celebración`, `Sobre la Fiesta`, `Tu Pase Real`, `Comparte la Magia`) cada una iniciando con `SectionHeader`, y un `<footer>` de cierre fuera de las secciones.
- **Breakpoints y escala fluida:** Tope de `480px` para el contenedor móvil y `@media (max-height: 700px)` para compactar el libro abierto en teléfonos bajos (`68dvh` de escenario); la tipografía fluida usa `clamp()` continuo en lugar de saltos `sm:` de `640px`.

## Elevation & Depth

La profundidad funciona como una **escenografía en capas** que separa tres planos claros: el telón nocturno fijo al fondo, las tarjetas de cristal ahumado en plano medio y los artefactos ilustrados flotando al frente con sombras profundas que despegan cada pieza del video animado.

**Shadow Vocabulary:**
- **Marco del contenedor smartphone (`shell-frame`):** `0 0 60px rgba(0, 0, 0, 0.9), 0 0 1px 1px rgba(245, 199, 103, 0.18)` — separa la columna móvil de `480px` del fondo difuminado en escritorio con un filo dorado sutil.
- **Artefactos ilustrados (`artifact-drop`):** `drop-shadow(0 16px 28px rgba(0, 0, 0, 0.78))` a `drop-shadow(0 20px 35px rgba(0, 0, 0, 0.78))` — eleva el calendario flotante, pergamino ilustrado, marco del contador, Pase Real flotante y marco QR (con halo bimetálico respiratorio) respetando su silueta transparente.
- **Tarjetas de cristal real (`glass-card`):** `0 16px 38px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(226, 232, 240, 0.14), inset 0 0 24px rgba(155, 93, 229, 0.16)` junto a `backdrop-filter: blur(12px)` — profundidad de vidrio nocturno con doble perfilado interno.
- **Botón WhatsApp (`whatsapp-glow`):** `0 10px 24px rgba(0, 0, 0, 0.48), 0 0 16px rgba(16, 185, 129, 0.28)` — halo esmeralda sutil que destaca la acción de confirmación.
- **Control de audio flotante (`audio-pill`):** `0 6px 18px rgba(0, 0, 0, 0.48), inset 0 0 0 1px rgba(226, 232, 240, 0.16)` con `backdrop-filter: blur(10px)` — flotación ligera en la esquina superior derecha (`z-index: 50`).
- **Legibilidad tipográfica nocturna (`text-dark-legibility`):** `0 2px 8px rgba(0, 0, 0, 0.85), 0 1px 2px rgba(0, 0, 0, 0.9)` — protege el texto claro sobre el video animado.
- **Relieve de tinta sobre pergamino (`text-parchment-relief`):** `0 1px 0 rgba(255, 250, 235, 0.75)` — simula tinta asentada sobre papel cálido iluminado.

### Named Rules
**The Atmospheric Stage Rule.** Aplica `filter: drop-shadow(...)` a las ilustraciones con silueta orgánica y `box-shadow` combinado con `backdrop-filter` únicamente a contenedores geométricos de cristal o botones píldora; nunca encierres un artefacto ilustrado recortado dentro de una caja opaca con sombra rectangular.

## Shapes

- **Píldoras completas (`9999px`):** Radio estándar para todos los botones de acción (`WhatsApp`, `Descargar Pase`, `Google Maps`, `Subir Fotos`), controles de navegación del libro, control flotante de audio y cápsulas de metadatos del Pase Real.
- **Contenedores suaves de cristal (`16px`):** Radio en tarjetas `.royal-glass-card` y banner en vivo del contador, siempre acompañados de un borde exterior dorado translúcido (`1px solid rgba(245, 199, 103, 0.38)`) y un segundo filete interior plateado desplazado `6px` hacia adentro (`inset: 6px; border: 1px solid rgba(226, 232, 240, 0.18)`).
- **Marcos interiores de manuscrito (`8px`–`12px`):** Radio moderado en la nota del pergamino, respaldo del libro y ranura del QR (`8px`), el marco de padres del libro abierto (`10px`) y el halo interior del Pase Real (`12px`).
- **Estados pendientes con borde discontinuo:** Los botones o placeholders aún por confirmar (`Maps`, `Álbum`, `QR`) muestran `border-style: dashed` sin enlaces muertos `#`.

## Components

### SectionHeader (`src/components/SectionHeader.astro`)
Encabezado unificado de sección compuesto por un `<h2>` centrado en degradado real (`text-royal-gradient`), un divisor de filigrana dorado-celeste con estrella SVG de cuatro puntas y un subtítulo opcional. Sin *eyebrows* encima del título y con soporte `focusable` para aterrizajes de teclado.

### MagicButton (`src/components/MagicButton.astro`)
Botón reliquia basado en silueta ilustrada PNG con barrido de luz bimetálico (oro en la mitad izquierda, plata en la derecha) y 40 partículas flotantes al interactuar.
- **Forma y espacio:** Sin borde rectangular ni relleno propio; imagen decorativa con `aria-hidden="true"` cuando `alt=""` y etiqueta centrada con relleno lateral de `17%` en `Cinzel Decorative` `700` color Marfil Iluminado (`#F8E5B8`).
- **Estados:** En `:hover`, `:active` y `:focus-visible` escala a `1.04`, eleva brillo (`brightness(1.16)`) con doble halo dorado/plateado y dispara el barrido de haz y chispas; `:focus-visible` añade `outline: 2px solid #E2E8F0` con `outline-offset: 4px`. Respeta `prefers-reduced-motion: reduce`.

### Action Pill Buttons (`.pergamino-maps-btn`, `.album-btn`, `.vip-btn-download-glass`) & VIP `MagicButton`
Botones táctiles cómodos (`min-height: 44px`–`48px`) para los pasos clave del invitado, todos con `:focus-visible` explícito y estados `:disabled` / `.is-pending` cuando un dato aún está por confirmarse.
- **WhatsApp RSVP (`MagicButton`):** Ilustración `button_03_whatsapp.png` (esmeralda con filigrana oro/plata), `max-width: 356px`, carga perezosa (`loading="lazy"`), etiqueta en `Cormorant Garamond` `700` marfil (`#FFF6DC`) para máxima legibilidad en `320px+`.
- **Descargar Pase (`.vip-btn-download-glass`):** Píldora secundaria de cristal ahumado (`rgba(19, 11, 36, 0.8)` + `blur(10px)`), `max-width: 276px`, `min-height: 46px`, borde dorado `rgba(245, 199, 103, 0.52)`, ícono oro `#F5C767`; exporta directamente un **PDF 1.4 de alta resolución (`Pase_XV_Arianna_Arianny.pdf`)** sin dependencias externas desde el compositor 2D (conservando `html2canvas` solo como respaldo).
- **Google Maps (`MagicButton`, debajo del pergamino):** Ilustración `button_02_maps.png` (brújula dorada + filigrana plateada, interior crema champán `#DCCFB3`), `max-width: 356px`, `loading="lazy"`, **tinta oscura `#241206`** (`11.7:1` AAA) y padding asimétrico `19%` izquierdo / `13%` derecho; en estado pendiente usa `disabled={true}` sin chispas.
- **Álbum Compartido (`MagicButton`):** Ilustración `button_05_album.png` (zafiro nocturno con filigrana oro/plata), `max-width: 356px`, `loading="lazy"`, etiqueta en `Cormorant Garamond` `700` marfil (`#FFF6DC`); en estado pendiente se renderiza con `disabled={true}` sin chispas.

### Story Book Navigation & Dots (`.story-nav-btn`, `.story-dot`)
Controles compactos bajo el libro abierto (`min-height: 44px`, relleno `10px 16px`, borde dorado) con opacidad mínima `0.74` en `.is-muted` para garantizar lectura cómoda y contraste suficiente en adultos mayores.

### Floating Audio Control (`.audio-toggle-btn`)
Cápsula discreta fija en la esquina superior derecha (`min-height: 44px`, relleno `10px 15px`, `z-index: 50`) que aparece solo tras abrir el libro y se oculta automáticamente si no existe archivo de audio disponible. Respeta `prefers-reduced-motion` deteniendo el pulso del ícono.

### Royal Glass Card (`.royal-glass-card`) & Live Banner (`.countdown-live-banner`)
Contenedor nocturno usado en el banner de bienvenida en vivo del contador (`radius: 16px`, cristal ahumado Crepúsculo-Bosque con doble filete oro/plata y radio interior concéntrico `10px`).

### Signature Artifacts (Placa del Protocolo, Pase Real, Pergamino de Ubicación, Contador Flip 3D, Marco QR)
- **Placa Reliquia de Protocolo (`13_marco_protocolo.png`, `PartyDetails.astro`):** Marco vertical bimetálico oro/plata coronado con dos cámaras divididas al `50%` (arriba: `Código de Vestimenta` → **`Formal`** + pastillas visuales tachadas `✕ Morados` y `✕ Azul celeste`; abajo: `Lluvia de Sobres` conservando el sobre rojo vino `09_icono_sobres.webp` de alto contraste). Flota suavemente en conjunto (`protocolFloat`, `5.8s`).
- **Pase Real (`#pase-descargable`, `vip-pass-export.ts`):** Ilustración 2D nítida de `10_boleto_pase.webp` a gran formato (absorbiendo los márgenes transparentes laterales) con sombra profunda y la misma flotación suave que el calendario (`vipPassFloat`, `5.8s ease-in-out infinite`). Usa las fuentes exactas del libro de cuentos en proporciones equilibradas (`Cinzel Decorative 400` sutil en kicker, `Great Vibes` esculpido protagonista solo en el nombre del invitado, `Cormorant Garamond` itálica con **dígito destacado en `Cinzel Decorative 700`** para *Válido para X Personas*, y `Cinzel Decorative 700` discreto en `MESA #X`) con descarga directa **PDF 1.4 (`1600×980`)** sin librerías externas.
- **Pergamino de Ubicación (`.pergamino-container`):** Ilustración 2D nítida (`07_pergamino_ubicacion.webp`, sangrada al `106%` con `drop-shadow` directo en el `<img>`), zona segura arriba del castillo (`top: 22.5%; bottom: 28.5%`) con `<h3>` para el salón, `<address>`, horarios en rejilla de 2 columnas con `lining-nums tabular-nums`, nota sin recuadro rectangular y botón `MagicButton` (`button_02_maps.png`) debajo.
- **Ventanas del Contador Flip 3D (`.countdown-windows-grid`):** Rejilla de 4 columnas iguales (`role="timer" aria-live="off"`) con volteo 3D CSS por perspectiva (`rotateX`) al cambiar cada cifra (`tabular-nums`) bajo el calendario flotante (`12_calendario.webp`).
- **Marco QR (`.qr-frame-wrap`):** Marco ilustrado (`11_marco_qr.webp`) flotando **libre sobre el fondo 3D sin caja `.royal-glass-card`**, con halo bimetálico respiratorio, ranura interior **100% plana, frontal y escaneable** (`inset: 23.5%`, radio `8px`) y `MagicButton` (`button_05_album.png`) debajo.

## Do's and Don'ts

### Do:
- **Do** mantén todo el layout dentro del contenedor smartphone de `480px` (`#invitation-shell`) y reserva el fondo exterior difuminado para escritorio.
- **Do** inicia cada `<section>` con `SectionHeader` (sin *eyebrows* arriba del `<h2>`) y garantiza objetivos táctiles de al menos `44px` con foco `:focus-visible`.
- **Do** combina acentos de ambos reinos (`#F5C767` / `#9B5DE5` junto a `#72DDF7` / `#E2E8F0`) en tarjetas, divisores y estados interactivos para sostener el protagonismo equitativo de Arianna y Arianny.
- **Do** usa colores sólidos explícitos (`#FFFFFF`, `#F5C767`, `#F8FAFC`) dentro de `#pase-descargable` para asegurar una exportación nítida con `html2canvas`.
- **Do** respeta `@media (prefers-reduced-motion: reduce)` y modos de ahorro de datos (`saveData`) en videos en bucle, transiciones JS y animaciones continuas.

### Don't:
- **Don't** uses fondos blancos corporativos planos ni estética infantil caricaturesca que rompa la atmósfera nocturna de cuento ilustrado.
- **Don't** publiques enlaces muertos `href="#"` ni controles de audio visibles cuando falten datos o archivos; muestra estados `disabled` claros u oculta el control.
- **Don't** apliques `background-clip: text` dentro del Pase Real descargable (`#pase-descargable`), ni coloques `aria-live="polite"` sobre dígitos que cambian cada segundo.
- **Don't** uses `Great Vibes` ni `Cinzel Decorative` para párrafos narrativos largos o instrucciones prácticas; reserva esos bloques para `Cormorant Garamond`.
- **Don't** encierres las ilustraciones recortadas de `src/assets/` en cajas opacas con bordes rectangulares cuando deban flotar con `drop-shadow` sobre el telón animado.
