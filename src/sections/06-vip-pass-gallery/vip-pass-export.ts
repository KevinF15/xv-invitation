export interface VipPassData {
  guest: string;
  passesNumber: number;
  table: string;
  textureUrl: string;
  eventDate?: string;
}

const CARD_W = 1600;
const CARD_H = 980;
const TICKET_W = 1600;
const TICKET_H = 900;
const TICKET_Y = 20;

let cachedKey = "";
let cachedCanvasPromise: Promise<HTMLCanvasElement> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load VIP pass image: ${src}`));
    img.src = src;
  });
}

function waitForFonts(timeoutMs = 1800): Promise<void> {
  if (!("fonts" in document)) return Promise.resolve();
  return Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

function wrapGuestLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function fillTextTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  trackingPx: number,
  maxWidth: number
): void {
  const chars = Array.from(text);
  if (chars.length === 0) return;

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + trackingPx * Math.max(0, chars.length - 1);
  const scaleX = totalWidth > maxWidth && totalWidth > 0 ? maxWidth / totalWidth : 1;

  ctx.save();
  ctx.textAlign = "left";
  ctx.translate(centerX, y);
  ctx.scale(scaleX, 1);

  let cursorX = -totalWidth / 2;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, 0);
    cursorX += widths[i] + trackingPx;
  }
  ctx.restore();
}

interface PassLayoutMetrics {
  fontSize: number;
  lines: string[];
  lineHeight: number;
  kickerY: number;
  baseNameY: number;
  passesY: number;
  tableY: number;
}

function computePassLayout(
  ctx: CanvasRenderingContext2D,
  guest: string
): PassLayoutMetrics {
  const maxTextWidth = 820;
  let fontSize = 116;
  let lines = [guest];

  while (fontSize >= 42) {
    ctx.font = `400 ${fontSize}px "Great Vibes", cursive`;
    if (ctx.measureText(guest).width <= maxTextWidth) {
      lines = [guest];
      break;
    }
    if (fontSize <= 84) {
      const wrapped = wrapGuestLines(ctx, guest, maxTextWidth);
      if (wrapped.length <= 2 && wrapped.every((l) => ctx.measureText(l).width <= maxTextWidth)) {
        lines = wrapped;
        break;
      }
      if (fontSize <= 50) {
        lines = wrapped.slice(0, 3);
        break;
      }
    }
    fontSize -= 4;
  }

  if (lines.length === 1) {
    return {
      fontSize,
      lines,
      lineHeight: fontSize * 0.94,
      kickerY: TICKET_Y + 332,
      baseNameY: TICKET_Y + 434,
      passesY: TICKET_Y + 524,
      tableY: TICKET_Y + 568,
    };
  }

  return {
    fontSize,
    lines,
    lineHeight: fontSize * 0.92,
    kickerY: TICKET_Y + 312,
    baseNameY: TICKET_Y + (lines.length === 2 ? 402 : 378),
    passesY: TICKET_Y + 546,
    tableY: TICKET_Y + 586,
  };
}

function draw3DGuestText(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  baseY: number,
  lineHeight: number,
  fontSize: number
): void {
  const maxTextWidth = 820;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 ${fontSize}px "Great Vibes", cursive`;
  ctx.lineJoin = "round";

  const extrusionColors = [
    "rgba(14, 6, 28, 0.92)",
    "rgba(36, 18, 42, 0.94)",
    "#4b2f0b",
    "#6c4512",
    "#85581b",
    "#9a6a22",
  ];

  // Sombra ambiental suave detrás de la extrusión
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
  ctx.shadowColor = "rgba(0, 0, 0, 0.92)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 9;
  lines.forEach((line, i) => {
    ctx.fillText(line, centerX + 5.2, baseY + i * lineHeight + 8.0, maxTextWidth);
  });
  ctx.restore();

  // Pila de extrusión física de 6 pasos (efecto esculpido solo en el nombre)
  for (let step = 6; step >= 1; step--) {
    ctx.fillStyle = extrusionColors[6 - step];
    const ox = step * 0.85;
    const oy = step * 1.3;
    lines.forEach((line, i) => {
      ctx.fillText(line, centerX + ox, baseY + i * lineHeight + oy, maxTextWidth);
    });
  }

  // Bisel superior izquierdo cálido sutil
  ctx.fillStyle = "#FFF8E1";
  lines.forEach((line, i) => {
    ctx.fillText(line, centerX - 0.8, baseY + i * lineHeight - 1.0, maxTextWidth);
  });

  // Cara frontal sólida blanco perla con contorno dorado fino (Solid-Ink Export Rule)
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "rgba(245, 199, 103, 0.55)";
  ctx.lineWidth = 1.3;
  lines.forEach((line, i) => {
    const y = baseY + i * lineHeight;
    ctx.fillText(line, centerX, y, maxTextWidth);
    ctx.strokeText(line, centerX, y, maxTextWidth);
  });

  ctx.restore();
}

function drawStorybookPassesLine(
  ctx: CanvasRenderingContext2D,
  passesNumber: number,
  centerX: number,
  y: number,
  maxWidth: number
): void {
  const passesWord = passesNumber === 1 ? "Persona" : "Personas";
  const prefixText = "Válido para ";
  const countText = String(passesNumber);
  const suffixText = ` ${passesWord}`;

  const bodyFont = 'italic 700 34px "Cormorant Garamond", serif';
  const numFont = '700 42px "Cinzel Decorative", Georgia, serif';

  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  ctx.font = bodyFont;
  const prefixW = ctx.measureText(prefixText).width;
  const suffixW = ctx.measureText(suffixText).width;

  ctx.font = numFont;
  const countW = ctx.measureText(countText).width;

  const totalW = prefixW + countW + suffixW;
  const scaleX = totalW > maxWidth && totalW > 0 ? maxWidth / totalW : 1;

  ctx.translate(centerX, y);
  ctx.scale(scaleX, 1);

  const startX = -totalW / 2;
  ctx.shadowColor = "rgba(0, 0, 0, 0.94)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 2;

  ctx.font = bodyFont;
  ctx.fillStyle = "#E2E8F0";
  ctx.fillText(prefixText, startX, 2);

  ctx.font = numFont;
  ctx.fillStyle = "#FFF4CF";
  ctx.fillText(countText, startX + prefixW, 0);

  ctx.font = bodyFont;
  ctx.fillStyle = "#E2E8F0";
  ctx.fillText(suffixText, startX + prefixW + countW, 2);

  ctx.restore();
}

/**
 * Compone la tarjeta nocturna de alta resolución (1600x980) para exportar a PDF,
 * respetando la Solid-Ink Export Rule y sin bordes blancos en visores PDF.
 */
async function buildPassExportCanvas(data: VipPassData): Promise<HTMLCanvasElement> {
  const [img] = await Promise.all([loadImage(data.textureUrl), waitForFonts(1800)]);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Fondo nocturno de gala (degradado radial bimetálico sutil)
  const bg = ctx.createRadialGradient(CARD_W * 0.5, CARD_H * 0.45, 80, CARD_W * 0.5, CARD_H * 0.5, CARD_W * 0.72);
  bg.addColorStop(0, "#24113a");
  bg.addColorStop(0.58, "#130b24");
  bg.addColorStop(1, "#0d1d33");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Sombra suave bajo el boleto troquelado
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.drawImage(img, 0, TICKET_Y, TICKET_W, TICKET_H);
  ctx.restore();

  // Viñeta central muy suave (conserva el sol y el reloj grabados)
  ctx.save();
  ctx.translate(CARD_W / 2, TICKET_Y + TICKET_H / 2);
  ctx.scale(1.2, 0.78);
  const vignette = ctx.createRadialGradient(0, 0, 40, 0, 0, 360);
  vignette.addColorStop(0, "rgba(18, 10, 36, 0.34)");
  vignette.addColorStop(0.68, "rgba(14, 30, 54, 0.14)");
  vignette.addColorStop(1, "rgba(14, 30, 54, 0)");
  ctx.fillStyle = vignette;
  ctx.beginPath();
  ctx.arc(0, 0, 360, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const centerX = CARD_W / 2;
  const layout = computePassLayout(ctx, data.guest);
  const tableLine = `MESA #${data.table.toUpperCase()}`;

  // Kicker más fino y proporcionado
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = '400 24px "Cinzel Decorative", Georgia, serif';
  ctx.fillStyle = "#F5C767";
  ctx.shadowColor = "rgba(0, 0, 0, 0.94)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  fillTextTracked(ctx, "PASE REAL DE ACCESO", centerX, layout.kickerY, 4.5, 760);
  ctx.restore();

  // Nombre del invitado (protagonista con relieve esculpido)
  draw3DGuestText(
    ctx,
    layout.lines,
    centerX,
    layout.baseNameY,
    layout.lineHeight,
    layout.fontSize
  );

  // Válido para X Personas
  drawStorybookPassesLine(ctx, data.passesNumber, centerX, layout.passesY, 760);

  // Mesa más discreta y equilibrada
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = '700 26px "Cinzel Decorative", Georgia, serif';
  ctx.fillStyle = "#F5C767";
  ctx.shadowColor = "rgba(0, 0, 0, 0.94)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  fillTextTracked(ctx, tableLine, centerX, layout.tableY, 3, 720);
  ctx.restore();

  // Pie ceremonial discreto en el margen inferior oscuro del PDF
  const eventDate = data.eventDate || "Sábado 13 de febrero de 2027";
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'italic 600 24px "Cormorant Garamond", serif';
  ctx.fillStyle = "#CBD5E1";
  ctx.fillText(
    `XV Años · Arianna y Arianny · ${eventDate} · Presenta este pase en la entrada`,
    centerX,
    928,
    CARD_W - 120
  );
  ctx.restore();

  return canvas;
}

/**
 * Escritor PDF 1.4 sin dependencias externas que embebe un JPEG RGB (DCTDecode)
 * con tabla xref exacta en bytes.
 */
export function buildPdfFromJpeg(
  jpegBytes: Uint8Array,
  imgW: number,
  imgH: number
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.byteLength;
  };
  const pushText = (text: string) => pushBytes(encoder.encode(text));

  const pageW = 576; // 8 pulgadas en puntos PDF (72 dpi)
  const pageH = Math.round((pageW * imgH) / imgW);
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  // Cabecera + marcador binario recomendado por la especificación PDF 1.4
  pushText("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const offsets: number[] = [0];

  // Obj 1: Catalog
  offsets.push(offset);
  pushText("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  offsets.push(offset);
  pushText("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Obj 3: Page
  offsets.push(offset);
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: JPEG Image XObject
  offsets.push(offset);
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText("\nendstream\nendobj\n");

  // Obj 5: Content stream
  offsets.push(offset);
  pushText(`5 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
  pushBytes(contentBytes);
  pushText("endstream\nendobj\n");

  // Tabla xref con offsets de 10 dígitos exactos
  const xrefOffset = offset;
  pushText(`xref\n0 ${offsets.length}\n`);
  pushText("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushText(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  pushText(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const blobParts: BlobPart[] = chunks.map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy;
  });
  return new Blob(blobParts, { type: "application/pdf" });
}

export async function canvasToPdfBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  try {
    // Asegurar fondo nocturno si el canvas de respaldo tiene transparencia
    let targetCanvas = canvas;
    const flatCanvas = document.createElement("canvas");
    flatCanvas.width = canvas.width;
    flatCanvas.height = canvas.height;
    const fctx = flatCanvas.getContext("2d");
    if (fctx) {
      fctx.fillStyle = "#130b24";
      fctx.fillRect(0, 0, flatCanvas.width, flatCanvas.height);
      fctx.drawImage(canvas, 0, 0);
      targetCanvas = flatCanvas;
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      targetCanvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.94)
    );
    if (!jpegBlob) return null;

    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    return buildPdfFromJpeg(jpegBytes, targetCanvas.width, targetCanvas.height);
  } catch {
    return null;
  }
}

function getCachedCanvas(data: VipPassData): Promise<HTMLCanvasElement> {
  const key = `${data.textureUrl}|${data.guest}|${data.passesNumber}|${data.table}|${data.eventDate ?? ""}`;
  if (!cachedCanvasPromise || cachedKey !== key) {
    cachedKey = key;
    cachedCanvasPromise = buildPassExportCanvas(data);
  }
  return cachedCanvasPromise;
}

export async function exportPassPdfBlob(data: VipPassData): Promise<Blob | null> {
  try {
    const canvas = await getCachedCanvas(data);
    return await canvasToPdfBlob(canvas);
  } catch {
    return null;
  }
}
