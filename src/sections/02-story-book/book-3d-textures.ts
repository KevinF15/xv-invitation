import * as THREE from "three";

export interface BookTextureUrls {
  closedCover: string;
  crest: string;
  innerCover: string;
  blankPage: string;
  spine: string;
  pageEdges: string;
  pageLeft: string;
  pageRight: string;
  illusRapunzel: string;
  illusAlice: string;
  illusKingdomRapunzel: string;
  illusKingdomAlice: string;
  coverTitle: string;
  coverNames: string;
  storyTitle: string;
  storyBody: string;
  parentsEyebrow: string;
  parentsNames: string;
  inviteEyebrow: string;
  twinFirst: string;
  twinSecond: string;
  inviteClosing: string;
}

export interface MetallicPbrMaps {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

export interface BookTextureBundle {
  frontCover: THREE.CanvasTexture;
  frontCoverPbr: MetallicPbrMaps;
  innerCover: THREE.Texture;
  innerCoverPbr: MetallicPbrMaps;
  spine: THREE.Texture;
  spinePbr: MetallicPbrMaps;
  pageEdges: THREE.Texture;
  blankPage: THREE.CanvasTexture;
  leftPageBase: THREE.CanvasTexture;
  leftPageInk: THREE.CanvasTexture;
  rightPageDecor: THREE.CanvasTexture;
  rightPageFull: THREE.CanvasTexture;
  illusRapunzelPage: THREE.CanvasTexture;
  illusAlicePage: THREE.CanvasTexture;
  illusKingdomRapunzelPage: THREE.CanvasTexture;
  illusKingdomAlicePage: THREE.CanvasTexture;
  ribbon: THREE.CanvasTexture;
  dispose: () => void;
}

// Fracciones medidas sobre 01_closed_book.webp (tapa frontal limpia sin lomo/cantos)
const CLOSED_COVER_CROP = { x: 0.1906, y: 0.1597, w: 0.617, h: 0.6871 };

const PAGE_CANVAS_W = 1200;
const PAGE_CANVAS_H = 1600;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      img.decode().catch(() => undefined).finally(() => resolve(img));
    };
    img.onerror = () => reject(new Error(`No se pudo cargar la textura: ${url}`));
    img.src = url;
  });
}

async function waitForFonts(timeoutMs = 1800): Promise<void> {
  if (!("fonts" in document)) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

function createMetallicGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): CanvasGradient {
  const grad = ctx.createLinearGradient(x - w * 0.5, y - h * 0.5, x + w * 0.5, y + h * 0.5);
  grad.addColorStop(0.0, "#f5c767");
  grad.addColorStop(0.28, "#fff4c9");
  grad.addColorStop(0.5, "#f5c767");
  grad.addColorStop(0.74, "#e2e8f0");
  grad.addColorStop(1.0, "#72ddf7");
  return grad;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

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

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  tracking: number
): number {
  const chars = Array.from(text);
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += tracking;
  }
  return total;
}

function drawTrackedText(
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
      return drawTrackedText(ctx, text, centerX + offsetX, y + offsetY, tracking, mode);
    }
    if (mode === "stroke") {
      ctx.strokeText(text, centerX + offsetX, y + offsetY, maxWidth);
    } else {
      ctx.fillText(text, centerX + offsetX, y + offsetY, maxWidth);
    }
    return Math.min(ctx.measureText(text).width, maxWidth);
  };

  // Pasada 1: hueco repujado en el cuero (borde superior oscuro)
  ctx.fillStyle = "rgba(18, 7, 30, 0.84)";
  ctx.shadowColor = "rgba(12, 4, 22, 0.72)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  drawPass("fill", 0, -2.2);

  // Pasada 2: sombra de contacto suave bajo la hoja dorada
  ctx.fillStyle = "rgba(14, 5, 24, 0.72)";
  ctx.shadowColor = "rgba(10, 3, 18, 0.78)";
  ctx.shadowBlur = 6;
  drawPass("fill", 0, 3.2);

  // Pasada 3: pan de oro antiguo bruñido + fino contorno bronce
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

function createFrontCoverTexture(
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
    throw new Error("No se pudo crear contexto 2D para la portada.");
  }

  ctx.fillStyle = "#2b1644";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const sx = closedCoverImg.naturalWidth * CLOSED_COVER_CROP.x;
  const sy = closedCoverImg.naturalHeight * CLOSED_COVER_CROP.y;
  const sw = closedCoverImg.naturalWidth * CLOSED_COVER_CROP.w;
  const sh = closedCoverImg.naturalHeight * CLOSED_COVER_CROP.h;
  ctx.drawImage(closedCoverImg, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Título superior repujado en pan de oro antiguo con líneas y rombos laterales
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

  // Escudo central dentro del medallón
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

  // Nombres inferiores en pan de oro antiguo con aire simétrico alrededor de "&"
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

function createMetallicPbrMaps(
  source: HTMLCanvasElement | HTMLImageElement,
  maxSize = 512
): MetallicPbrMaps {
  const srcW = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const srcH = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH, 1));
  const w = Math.max(64, Math.round(srcW * scale));
  const h = Math.max(64, Math.round(srcH * scale));

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = w;
  sampleCanvas.height = h;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext("2d");

  const metalCanvas = document.createElement("canvas");
  metalCanvas.width = w;
  metalCanvas.height = h;
  const metalCtx = metalCanvas.getContext("2d");

  if (!sampleCtx || !bumpCtx || !roughCtx || !metalCtx) {
    throw new Error("No se pudo generar mapas PBR procedurales.");
  }

  sampleCtx.drawImage(source, 0, 0, w, h);
  const srcData = sampleCtx.getImageData(0, 0, w, h).data;
  const bumpImg = bumpCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);
  const metalImg = metalCtx.createImageData(w, h);

  for (let i = 0; i < srcData.length; i += 4) {
    const r = srcData[i];
    const g = srcData[i + 1];
    const b = srcData[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    const isGold = r > 120 && g > 90 && r - b > 24;
    const isSilver = lum > 128 && Math.abs(r - b) < 42;
    const isBrightAccent = lum > 150;
    const metalWeight = isGold || isSilver || isBrightAccent ? Math.min(1, (lum - 74) / 108) : 0;

    const bumpVal = Math.min(255, Math.max(0, Math.round(lum * 1.15)));
    const roughVal = Math.round(196 - metalWeight * 124);
    const metalVal = Math.round(10 + metalWeight * 195);

    bumpImg.data[i] = bumpVal;
    bumpImg.data[i + 1] = bumpVal;
    bumpImg.data[i + 2] = bumpVal;
    bumpImg.data[i + 3] = 255;

    roughImg.data[i] = roughVal;
    roughImg.data[i + 1] = roughVal;
    roughImg.data[i + 2] = roughVal;
    roughImg.data[i + 3] = 255;

    metalImg.data[i] = metalVal;
    metalImg.data[i + 1] = metalVal;
    metalImg.data[i + 2] = metalVal;
    metalImg.data[i + 3] = 255;
  }

  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  metalCtx.putImageData(metalImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const metalnessMap = new THREE.CanvasTexture(metalCanvas);

  bumpMap.needsUpdate = true;
  roughnessMap.needsUpdate = true;
  metalnessMap.needsUpdate = true;

  return { bumpMap, roughnessMap, metalnessMap };
}

function drawGutterShadow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  side: "left" | "right"
): void {
  const shadowW = Math.round(w * 0.11);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  const grad =
    side === "right"
      ? ctx.createLinearGradient(w, 0, w - shadowW, 0)
      : ctx.createLinearGradient(0, 0, shadowW, 0);
  grad.addColorStop(0.0, "rgba(42, 24, 14, 0.42)");
  grad.addColorStop(0.28, "rgba(56, 34, 20, 0.2)");
  grad.addColorStop(0.62, "rgba(74, 48, 30, 0.06)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(side === "right" ? w - shadowW : 0, 0, shadowW, h);
  ctx.restore();
}

function drawOrnamentalDivider(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  halfWidth: number,
  color: string,
  shape: "diamond" | "star"
): void {
  ctx.save();
  const leftGrad = ctx.createLinearGradient(centerX - halfWidth, y, centerX - 18, y);
  leftGrad.addColorStop(0, "rgba(0,0,0,0)");
  leftGrad.addColorStop(1, color);
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(centerX - halfWidth, y);
  ctx.lineTo(centerX - 26, y);
  ctx.stroke();

  const rightGrad = ctx.createLinearGradient(centerX + 18, y, centerX + halfWidth, y);
  rightGrad.addColorStop(0, color);
  rightGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(centerX + 26, y);
  ctx.lineTo(centerX + halfWidth, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === "diamond") {
    ctx.moveTo(centerX, y - 12);
    ctx.lineTo(centerX + 12, y);
    ctx.lineTo(centerX, y + 12);
    ctx.lineTo(centerX - 12, y);
  } else {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? 15 : 5;
      const px = centerX + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function createLeftPageBaseTexture(
  pageLeftImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para página izquierda base.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageLeftImg, 0, 0, canvas.width, canvas.height);
  drawGutterShadow(ctx, canvas.width, canvas.height, "right");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createRightPageDecorTexture(
  pageRightImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para página derecha decorada.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageRightImg, 0, 0, canvas.width, canvas.height);
  drawGutterShadow(ctx, canvas.width, canvas.height, "left");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createFullPageIllustrationTexture(
  illusImg: HTMLImageElement,
  gutterSide: "left" | "right",
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para página ilustrada.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Modo cover a página completa (sin máscara circular difuminada ni bordes superpuestos)
  const imgAspect =
    illusImg.naturalHeight > 0 ? illusImg.naturalWidth / illusImg.naturalHeight : 0.75;
  const canvasAspect = canvas.width / canvas.height;
  let drawW = canvas.width;
  let drawH = canvas.height;
  if (imgAspect > canvasAspect) {
    drawW = canvas.height * imgAspect;
  } else {
    drawH = canvas.width / imgAspect;
  }
  ctx.drawImage(
    illusImg,
    (canvas.width - drawW) / 2,
    (canvas.height - drawH) / 2,
    drawW,
    drawH
  );

  drawGutterShadow(ctx, canvas.width, canvas.height, gutterSide);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createLeftPageInkTexture(
  storyTitle: string,
  storyBody: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para tinta de página izquierda.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Área segura más amplia, respetando la enredadera floral izquierda y el pliegue derecho
  const leftEdge = 238;
  const rightEdge = 1054;
  const textWidth = rightEdge - leftEdge;
  const centerX = (leftEdge + rightEdge) / 2;

  const titleFont = '400 54px "Cinzel Decorative", Georgia, serif';
  const bodyFont = '600 49px "Cormorant Garamond", Georgia, serif';
  const titleLineH = 72;
  const bodyLineH = 68;
  const dropBoxW = 146;
  const dropBoxH = 154;

  // Medir líneas de título
  ctx.font = titleFont;
  const titleLines = wrapLines(ctx, storyTitle.toUpperCase(), textWidth);

  // Medir líneas del cuerpo envolviendo la capitular
  const cleanBody = storyBody.trim();
  const dropChar = cleanBody.charAt(0).toUpperCase();
  const restText = cleanBody.slice(1);
  const words = restText.split(/\s+/);
  const narrowW = textWidth - (dropBoxW + 26);

  ctx.font = bodyFont;
  const bodyLines: { text: string; inDrop: boolean }[] = [];
  let cursorRelY = 0;
  let currentLine = "";

  for (const word of words) {
    const inDrop = cursorRelY < dropBoxH + 10;
    const maxW = inDrop ? narrowW : textWidth;
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxW) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        bodyLines.push({ text: currentLine, inDrop });
      }
      cursorRelY += bodyLineH;
      currentLine = word;
    }
  }
  if (currentLine) {
    bodyLines.push({ text: currentLine, inDrop: cursorRelY < dropBoxH + 10 });
  }

  // Centrar verticalmente todo el cuento en el pergamino
  const gapTitleToDivider = 34;
  const gapDividerToBody = 58;
  const gapBodyToFlourish = 78;
  const totalHeight =
    titleLines.length * titleLineH +
    gapTitleToDivider +
    gapDividerToBody +
    bodyLines.length * bodyLineH +
    gapBodyToFlourish;

  let y = Math.max(250, (PAGE_CANVAS_H - totalHeight) / 2);

  // Título ornamental (peso 400 refinado con ligero trazo para nitidez)
  ctx.save();
  ctx.font = titleFont;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(52, 24, 75, 0.94)";
  ctx.strokeStyle = "rgba(52, 24, 75, 0.32)";
  ctx.lineWidth = 0.8;
  for (const line of titleLines) {
    ctx.strokeText(line, centerX, y, textWidth);
    ctx.fillText(line, centerX, y, textWidth);
    y += titleLineH;
  }
  ctx.restore();

  // Divisor dorado con rombo
  const dividerY = y + gapTitleToDivider - titleLineH * 0.35;
  drawOrnamentalDivider(ctx, centerX, dividerY, 250, "rgba(156, 111, 34, 0.88)", "diamond");

  // Letra capitular iluminada grande
  const dropBoxX = leftEdge;
  const dropBoxY = dividerY + gapDividerToBody;

  ctx.save();
  ctx.fillStyle = "rgba(156, 111, 34, 0.08)";
  ctx.fillRect(dropBoxX, dropBoxY, dropBoxW, dropBoxH);
  ctx.strokeStyle = "rgba(156, 111, 34, 0.65)";
  ctx.lineWidth = 3;
  ctx.strokeRect(dropBoxX, dropBoxY, dropBoxW, dropBoxH);
  ctx.strokeStyle = "rgba(107, 46, 155, 0.38)";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(dropBoxX + 9, dropBoxY + 9, dropBoxW - 18, dropBoxH - 18);

  const dropGrad = ctx.createLinearGradient(
    dropBoxX,
    dropBoxY,
    dropBoxX + dropBoxW,
    dropBoxY + dropBoxH
  );
  dropGrad.addColorStop(0, "#4c1d73");
  dropGrad.addColorStop(0.55, "#8a5a18");
  dropGrad.addColorStop(1, "#3b1757");
  ctx.font = '700 108px "Cinzel Decorative", Georgia, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = dropGrad;
  ctx.fillText(dropChar, dropBoxX + dropBoxW / 2, dropBoxY + dropBoxH / 2 + 5);
  ctx.restore();

  // Párrafo grande y legible alrededor de la capitular
  ctx.save();
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(38, 20, 16, 0.94)";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const wrapIndentX = dropBoxX + dropBoxW + 26;
  let drawY = dropBoxY - 4;
  for (const item of bodyLines) {
    ctx.fillText(item.text, item.inDrop ? wrapIndentX : leftEdge, drawY);
    drawY += bodyLineH;
  }
  ctx.restore();

  // Florón inferior
  drawOrnamentalDivider(
    ctx,
    centerX,
    Math.min(1380, drawY + 46),
    150,
    "rgba(156, 111, 34, 0.6)",
    "diamond"
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createRightPageFullTexture(
  pageRightImg: HTMLImageElement,
  parentsEyebrow: string,
  parentsNames: string,
  inviteEyebrow: string,
  twinFirst: string,
  twinSecond: string,
  inviteClosing: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para página derecha.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageRightImg, 0, 0, canvas.width, canvas.height);
  drawGutterShadow(ctx, canvas.width, canvas.height, "left");

  // Área amplia sin marco dibujado, respetando el pliegue izquierdo y la filigrana plateada derecha
  const leftEdge = 152;
  const rightEdge = 960;
  const innerW = rightEdge - leftEdge;
  const centerX = (leftEdge + rightEdge) / 2;
  const topSafe = 135;
  const usableH = 1330;

  ctx.save();
  ctx.globalCompositeOperation = "multiply";

  // Tipografía más grande y legible en la paleta de Alicia / pergamino
  const bodyFont = 'italic 700 50px "Cormorant Garamond", Georgia, serif';
  const bodyLineH = 60;
  const parentsFont = '700 52px "Cinzel Decorative", Georgia, serif';
  const parentsConjFont = '700 36px "Cinzel Decorative", Georgia, serif';
  const parentsLineH = 64;

  ctx.font = bodyFont;
  const parentsEyebrowLines = parentsEyebrow ? wrapLines(ctx, parentsEyebrow, innerW) : [];
  const inviteEyebrowLines = inviteEyebrow ? wrapLines(ctx, inviteEyebrow, innerW) : [];
  const closingLines = inviteClosing ? wrapLines(ctx, inviteClosing, innerW) : [];

  const parentParts = parentsNames
    ? parentsNames
        .split(/\s+(?:&|e)\s+/i)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const hasStackedParents = parentParts.length === 2;
  ctx.font = parentsFont;
  const parentsNameLines =
    !hasStackedParents && parentsNames ? wrapLines(ctx, parentsNames, innerW) : [];
  const parentsBlockHeight = hasStackedParents
    ? 160
    : parentsNameLines.length * parentsLineH;

  const gapAfterParentsEyebrow = 36;
  const gapBeforeDivider = 36;
  const gapAfterDivider = 52;
  const gapBeforeTwins = 62;
  const twinFirstStep = 86;
  const twinConjunctionStep = 78;
  const gapAfterTwins = closingLines.length > 0 ? 92 : 0;
  const gapAfterClosingDivider = closingLines.length > 0 ? 52 : 0;

  const totalHeight =
    parentsEyebrowLines.length * bodyLineH +
    gapAfterParentsEyebrow +
    parentsBlockHeight +
    gapBeforeDivider +
    gapAfterDivider +
    inviteEyebrowLines.length * bodyLineH +
    gapBeforeTwins +
    twinFirstStep +
    twinConjunctionStep +
    gapAfterTwins +
    gapAfterClosingDivider +
    closingLines.length * bodyLineH;

  let y = topSafe + Math.max(24, (usableH - totalHeight) / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Eyebrow padres
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(26, 40, 62, 0.95)";
  for (const line of parentsEyebrowLines) {
    ctx.fillText(line, centerX, y, innerW);
    y += bodyLineH;
  }

  // Nombres de los padres apilados: JHON TORRES / E / IRIS ARICUCO
  y += gapAfterParentsEyebrow;
  if (hasStackedParents) {
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(17, 42, 70, 0.98)";
    ctx.fillText(parentParts[0].toUpperCase(), centerX, y, innerW);

    y += 54;
    ctx.font = parentsConjFont;
    ctx.fillStyle = "rgba(86, 102, 126, 0.9)";
    ctx.fillText("E", centerX, y, innerW);

    y += 54;
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(17, 42, 70, 0.98)";
    ctx.fillText(parentParts[1].toUpperCase(), centerX, y, innerW);
    y += 52;
  } else {
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(17, 42, 70, 0.98)";
    for (const line of parentsNameLines) {
      ctx.fillText(line, centerX, y, innerW);
      y += parentsLineH;
    }
  }

  // Divisor peltre-plateado con estrella
  y += gapBeforeDivider;
  drawOrnamentalDivider(ctx, centerX, y, 240, "rgba(86, 102, 126, 0.78)", "star");

  // Eyebrow invitación
  y += gapAfterDivider;
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(26, 40, 62, 0.95)";
  for (const line of inviteEyebrowLines) {
    ctx.fillText(line, centerX, y, innerW);
    y += bodyLineH;
  }

  // Nombres completos: Arianna (ciruela suave) / y (bronce dorado) / Arianny (azul medianoche)
  y += gapBeforeTwins;
  ctx.font = '400 100px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(56, 26, 82, 0.98)";
  ctx.strokeStyle = "rgba(56, 26, 82, 0.45)";
  ctx.lineWidth = 0.9;
  ctx.strokeText(twinFirst, centerX, y, innerW + 24);
  ctx.fillText(twinFirst, centerX, y, innerW + 24);

  y += twinFirstStep;
  ctx.font = '400 76px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(138, 102, 42, 0.94)";
  ctx.strokeStyle = "rgba(138, 102, 42, 0.4)";
  ctx.lineWidth = 0.7;
  ctx.strokeText("y", centerX, y);
  ctx.fillText("y", centerX, y);

  y += twinConjunctionStep;
  ctx.font = '400 100px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(17, 42, 70, 0.98)";
  ctx.strokeStyle = "rgba(17, 42, 70, 0.45)";
  ctx.lineWidth = 0.9;
  ctx.strokeText(twinSecond, centerX, y, innerW + 24);
  ctx.fillText(twinSecond, centerX, y, innerW + 24);

  // Cierre de invitación
  if (closingLines.length > 0) {
    y += gapAfterTwins;
    drawOrnamentalDivider(ctx, centerX, y, 145, "rgba(86, 102, 126, 0.62)", "diamond");
    y += gapAfterClosingDivider;
    ctx.font = bodyFont;
    ctx.fillStyle = "rgba(26, 40, 62, 0.95)";
    for (const line of closingLines) {
      ctx.fillText(line, centerX, y, innerW);
      y += bodyLineH;
    }
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createBlankPageTexture(
  blankPageImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear canvas para hoja en blanco.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(blankPageImg, 0, 0, canvas.width, canvas.height);
  drawGutterShadow(ctx, canvas.width, canvas.height, "left");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createSilkRibbonTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 128;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo crear textura de cinta de seda.");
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

function wrapImageAsTexture(img: HTMLImageElement, anisotropy: number): THREE.Texture {
  const texture = new THREE.Texture(img);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export async function loadBookTextureBundle(
  urls: BookTextureUrls,
  maxAnisotropy: number,
  onProgress?: (fraction: number) => void
): Promise<BookTextureBundle> {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  onProgress?.(0.08);
  let loadedCount = 0;
  const totalImages = 12;
  const trackLoad = (url: string) =>
    loadImage(url).then((img) => {
      loadedCount += 1;
      onProgress?.(0.08 + (loadedCount / totalImages) * 0.7);
      return img;
    });

  const [
    closedCoverImg,
    crestImg,
    innerCoverImg,
    blankPageImg,
    spineImg,
    pageEdgesImg,
    pageLeftImg,
    pageRightImg,
    illusRapunzelImg,
    illusAliceImg,
    illusKingdomRapunzelImg,
    illusKingdomAliceImg,
  ] = await Promise.all([
    trackLoad(urls.closedCover),
    trackLoad(urls.crest),
    trackLoad(urls.innerCover),
    trackLoad(urls.blankPage),
    trackLoad(urls.spine),
    trackLoad(urls.pageEdges),
    trackLoad(urls.pageLeft),
    trackLoad(urls.pageRight),
    trackLoad(urls.illusRapunzel),
    trackLoad(urls.illusAlice),
    trackLoad(urls.illusKingdomRapunzel),
    trackLoad(urls.illusKingdomAlice),
    waitForFonts(1800),
  ]);

  onProgress?.(0.84);

  const { texture: frontCover, canvas: frontCoverCanvas } = createFrontCoverTexture(
    closedCoverImg,
    crestImg,
    urls.coverTitle,
    urls.coverNames,
    anisotropy
  );

  const frontCoverPbr = createMetallicPbrMaps(frontCoverCanvas, 512);
  const innerCover = wrapImageAsTexture(innerCoverImg, anisotropy);
  const innerCoverPbr = createMetallicPbrMaps(innerCoverImg, 512);
  const spine = wrapImageAsTexture(spineImg, anisotropy);
  const spinePbr = createMetallicPbrMaps(spineImg, 256);
  const pageEdges = wrapImageAsTexture(pageEdgesImg, anisotropy);
  const blankPage = createBlankPageTexture(blankPageImg, anisotropy);
  const leftPageBase = createLeftPageBaseTexture(pageLeftImg, anisotropy);
  const leftPageInk = createLeftPageInkTexture(urls.storyTitle, urls.storyBody, anisotropy);
  const rightPageDecor = createRightPageDecorTexture(pageRightImg, anisotropy);
  const rightPageFull = createRightPageFullTexture(
    pageRightImg,
    urls.parentsEyebrow,
    urls.parentsNames,
    urls.inviteEyebrow,
    urls.twinFirst,
    urls.twinSecond,
    urls.inviteClosing,
    anisotropy
  );
  const illusRapunzelPage = createFullPageIllustrationTexture(
    illusRapunzelImg,
    "left",
    anisotropy
  );
  const illusKingdomRapunzelPage = createFullPageIllustrationTexture(
    illusKingdomRapunzelImg,
    "right",
    anisotropy
  );
  const illusAlicePage = createFullPageIllustrationTexture(
    illusAliceImg,
    "left",
    anisotropy
  );
  const illusKingdomAlicePage = createFullPageIllustrationTexture(
    illusKingdomAliceImg,
    "right",
    anisotropy
  );
  const ribbon = createSilkRibbonTexture(anisotropy);

  onProgress?.(0.96);

  const disposePbr = (pbr: MetallicPbrMaps) => {
    pbr.bumpMap.dispose();
    pbr.roughnessMap.dispose();
    pbr.metalnessMap.dispose();
  };

  return {
    frontCover,
    frontCoverPbr,
    innerCover,
    innerCoverPbr,
    spine,
    spinePbr,
    pageEdges,
    blankPage,
    leftPageBase,
    leftPageInk,
    rightPageDecor,
    rightPageFull,
    illusRapunzelPage,
    illusAlicePage,
    illusKingdomRapunzelPage,
    illusKingdomAlicePage,
    ribbon,
    dispose: () => {
      frontCover.dispose();
      disposePbr(frontCoverPbr);
      innerCover.dispose();
      disposePbr(innerCoverPbr);
      spine.dispose();
      disposePbr(spinePbr);
      pageEdges.dispose();
      blankPage.dispose();
      leftPageBase.dispose();
      leftPageInk.dispose();
      rightPageDecor.dispose();
      rightPageFull.dispose();
      illusRapunzelPage.dispose();
      illusAlicePage.dispose();
      illusKingdomRapunzelPage.dispose();
      illusKingdomAlicePage.dispose();
      ribbon.dispose();
    },
  };
}
