import * as THREE from "three";
import { measureTrackedWidth } from "@shared/utils/canvas-typography";
import { CLOSED_COVER_CROP } from "./book-3d-constants";

function createAntiqueGoldFoilGradient(
  ctx: CanvasRenderingContext2D,
  centerY: number,
  height: number
): CanvasGradient {
  const half = height / 2;
  const grad = ctx.createLinearGradient(0, centerY - half, 0, centerY + half);
  grad.addColorStop(0.0, "#f4dc9c");
  grad.addColorStop(0.32, "#dfb35c");
  grad.addColorStop(0.68, "#b88435");
  grad.addColorStop(1.0, "#e6c172");
  return grad;
}

function drawCoverTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  tracking: number,
  mode: "fill" | "stroke"
): number {
  const chars = Array.from(text);
  const totalWidth = measureTrackedWidth(ctx, text, tracking);
  let cursorX = centerX - totalWidth / 2;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (mode === "stroke") {
      ctx.strokeText(ch, cursorX, y);
    } else {
      ctx.fillText(ch, cursorX, y);
    }
    cursorX += ctx.measureText(ch).width + tracking;
  }
  return totalWidth;
}

function drawEmbossedGoldLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  font: string,
  maxWidth: number,
  fontHeight: number,
  tracking = 0
): number {
  ctx.save();
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";

  const drawPass = (mode: "fill" | "stroke", offsetX = 0, offsetY = 0): number => {
    if (tracking > 0) {
      return drawCoverTrackedText(ctx, text, centerX + offsetX, y + offsetY, tracking, mode);
    }
    if (mode === "stroke") {
      ctx.strokeText(text, centerX + offsetX, y + offsetY, maxWidth);
    } else {
      ctx.fillText(text, centerX + offsetX, y + offsetY, maxWidth);
    }
    return Math.min(ctx.measureText(text).width, maxWidth);
  };

  // Pass 1: recessed leather groove along the top edge
  ctx.fillStyle = "rgba(18, 7, 30, 0.84)";
  ctx.shadowColor = "rgba(12, 4, 22, 0.72)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  drawPass("fill", 0, -2.2);

  // Pass 2: soft contact shadow beneath the gold foil
  ctx.fillStyle = "rgba(14, 5, 24, 0.72)";
  ctx.shadowColor = "rgba(10, 3, 18, 0.78)";
  ctx.shadowBlur = 6;
  drawPass("fill", 0, 3.2);

  // Pass 3: burnished antique gold leaf with subtle bronze outline
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(68, 40, 14, 0.55)";
  ctx.lineWidth = 0.9;
  drawPass("stroke");

  ctx.fillStyle = createAntiqueGoldFoilGradient(ctx, y, fontHeight);
  const renderedWidth = drawPass("fill");
  ctx.restore();
  return renderedWidth;
}

function drawCoverRuleAndPin(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  textWidth: number
): void {
  const gap = 22;
  const lineLen = 64;
  const drawSide = (dir: -1 | 1) => {
    const startX = centerX + dir * (textWidth / 2 + gap);
    const endX = startX + dir * lineLen;
    const pinX = startX + dir * 2;

    ctx.save();
    ctx.shadowColor = "rgba(14, 5, 24, 0.78)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    const lineGrad = ctx.createLinearGradient(startX, y, endX, y);
    lineGrad.addColorStop(0.0, "#e6c172");
    lineGrad.addColorStop(0.45, "#cfa04d");
    lineGrad.addColorStop(1.0, "rgba(184, 132, 53, 0)");

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();

    ctx.fillStyle = "#f4dc9c";
    ctx.beginPath();
    ctx.moveTo(pinX, y - 4);
    ctx.lineTo(pinX + 4, y);
    ctx.lineTo(pinX, y + 4);
    ctx.lineTo(pinX - 4, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSide(-1);
  drawSide(1);
}

function drawEmbossedPairNames(
  ctx: CanvasRenderingContext2D,
  coverNames: string,
  centerX: number,
  y: number,
  font: string,
  maxWidth: number,
  fontHeight: number,
  ampGap = 26
): void {
  const match = coverNames.match(/^(.+?)\s+(&|y|e)\s+(.+)$/i);
  if (!match) {
    drawEmbossedGoldLine(ctx, coverNames, centerX, y, font, maxWidth, fontHeight, 0);
    return;
  }

  const left = match[1].trim();
  const conjunction = match[2].trim();
  const right = match[3].trim();

  ctx.save();
  ctx.font = font;
  const wL = ctx.measureText(left).width;
  const wConj = ctx.measureText(conjunction).width;
  const wR = ctx.measureText(right).width;
  const totalW = wL + ampGap + wConj + ampGap + wR;
  const scale = Math.min(1, maxWidth / Math.max(totalW, 1));

  ctx.translate(centerX, y);
  ctx.scale(scale, scale);

  const startX = -totalW / 2;
  const leftCenter = startX + wL / 2;
  const conjCenter = startX + wL + ampGap + wConj / 2;
  const rightCenter = startX + wL + ampGap + wConj + ampGap + wR / 2;

  drawEmbossedGoldLine(ctx, left, leftCenter, 0, font, wL + 16, fontHeight, 0);
  drawEmbossedGoldLine(ctx, conjunction, conjCenter, 0, font, wConj + 16, fontHeight, 0);
  drawEmbossedGoldLine(ctx, right, rightCenter, 0, font, wR + 16, fontHeight, 0);
  ctx.restore();
}

export function createFrontCoverTexture(
  closedCoverImg: HTMLImageElement,
  crestImg: HTMLImageElement,
  coverTitle: string,
  coverNames: string,
  anisotropy: number
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1520;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create 2D context for the front cover.");
  }

  ctx.fillStyle = "#2b1644";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const sx = closedCoverImg.naturalWidth * CLOSED_COVER_CROP.x;
  const sy = closedCoverImg.naturalHeight * CLOSED_COVER_CROP.y;
  const sw = closedCoverImg.naturalWidth * CLOSED_COVER_CROP.w;
  const sh = closedCoverImg.naturalHeight * CLOSED_COVER_CROP.h;
  ctx.drawImage(closedCoverImg, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Embossed antique gold upper title with flanking rule lines and diamonds
  const titleY = 314;
  const titleWidth = drawEmbossedGoldLine(
    ctx,
    coverTitle.toUpperCase(),
    512,
    titleY,
    '600 64px "Cormorant Garamond", Georgia, serif',
    500,
    66,
    14
  );
  drawCoverRuleAndPin(ctx, 512, titleY, titleWidth);

  // Central crest inside the medallion
  const crestBox = 398;
  const crestAspect =
    crestImg.naturalHeight > 0 ? crestImg.naturalWidth / crestImg.naturalHeight : 1;
  let drawW = crestBox;
  let drawH = crestBox;
  if (crestAspect >= 1) {
    drawH = crestBox / crestAspect;
  } else {
    drawW = crestBox * crestAspect;
  }

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(crestImg, 512 - drawW / 2 + 8, 760 - drawH / 2, drawW, drawH);
  ctx.restore();

  // Lower pair names in embossed gold foil with balanced spacing around the conjunction
  drawEmbossedPairNames(
    ctx,
    coverNames,
    512,
    1158,
    '400 92px "Great Vibes", cursive',
    570,
    98,
    26
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return { texture, canvas };
}

export function createSilkRibbonTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 128;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create silk ribbon texture.");
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w / 2, h - 68);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();

  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.0, "#a87928");
  baseGrad.addColorStop(0.14, "#e6c373");
  baseGrad.addColorStop(0.36, "#f7e3a8");
  baseGrad.addColorStop(0.5, "#d8ac4b");
  baseGrad.addColorStop(0.66, "#f7e3a8");
  baseGrad.addColorStop(0.86, "#e3be6b");
  baseGrad.addColorStop(1.0, "#9e7024");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255, 250, 230, 0.11)";
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }
  ctx.fillStyle = "rgba(120, 80, 18, 0.08)";
  for (let y = 3; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }

  ctx.strokeStyle = "rgba(255, 245, 200, 0.58)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(12, h - 10);
  ctx.moveTo(w - 12, 0);
  ctx.lineTo(w - 12, h - 10);
  ctx.stroke();

  const topShadow = ctx.createLinearGradient(0, 0, 0, 110);
  topShadow.addColorStop(0, "rgba(48, 28, 12, 0.55)");
  topShadow.addColorStop(1, "rgba(48, 28, 12, 0)");
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, w, 110);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
