import { drawTrackedText, wrapLines } from "@shared/utils/canvas-typography";
import { waitForFonts } from "@shared/utils/fonts";
import { loadImage } from "@shared/utils/image-loader";
import { canvasToPdfBlob } from "@shared/utils/pdf-writer";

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
      const wrapped = wrapLines(ctx, guest, maxTextWidth);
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

  // Soft ambient drop shadow behind the extrusion stack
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

  // Six-step physical extrusion stack for sculpted guest name relief
  for (let step = 6; step >= 1; step--) {
    ctx.fillStyle = extrusionColors[6 - step];
    const ox = step * 0.85;
    const oy = step * 1.3;
    lines.forEach((line, i) => {
      ctx.fillText(line, centerX + ox, baseY + i * lineHeight + oy, maxTextWidth);
    });
  }

  // Subtle warm top-left bevel highlight
  ctx.fillStyle = "#FFF8E1";
  lines.forEach((line, i) => {
    ctx.fillText(line, centerX - 0.8, baseY + i * lineHeight - 1.0, maxTextWidth);
  });

  // Solid pearl-white front face with fine gold stroke for crisp PDF export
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
 * Composites the high-resolution (1600x980) night gala pass card for PDF export
 * using solid ink fills and dark margins to prevent white PDF viewer borders.
 */
async function buildPassExportCanvas(data: VipPassData): Promise<HTMLCanvasElement> {
  const [img] = await Promise.all([loadImage(data.textureUrl), waitForFonts(1800)]);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Bimetallic radial gala backdrop
  const bg = ctx.createRadialGradient(
    CARD_W * 0.5,
    CARD_H * 0.45,
    80,
    CARD_W * 0.5,
    CARD_H * 0.5,
    CARD_W * 0.72
  );
  bg.addColorStop(0, "#24113a");
  bg.addColorStop(0.58, "#130b24");
  bg.addColorStop(1, "#0d1d33");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Soft shadow beneath the die-cut ticket artwork
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.drawImage(img, 0, TICKET_Y, TICKET_W, TICKET_H);
  ctx.restore();

  // Gentle central vignette preserving the engraved sun and clock motifs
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

  // Kicker label
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = '400 24px "Cinzel Decorative", Georgia, serif';
  ctx.fillStyle = "#F5C767";
  ctx.shadowColor = "rgba(0, 0, 0, 0.94)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  drawTrackedText(ctx, "PASE REAL DE ACCESO", centerX, layout.kickerY, 4.5, false, 760);
  ctx.restore();

  // Sculpted guest name
  draw3DGuestText(
    ctx,
    layout.lines,
    centerX,
    layout.baseNameY,
    layout.lineHeight,
    layout.fontSize
  );

  // Guest count line
  drawStorybookPassesLine(ctx, data.passesNumber, centerX, layout.passesY, 760);

  // Table badge line
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = '700 26px "Cinzel Decorative", Georgia, serif';
  ctx.fillStyle = "#F5C767";
  ctx.shadowColor = "rgba(0, 0, 0, 0.94)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  drawTrackedText(ctx, tableLine, centerX, layout.tableY, 3, false, 720);
  ctx.restore();

  // Discreet footer caption inside the dark PDF margin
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
