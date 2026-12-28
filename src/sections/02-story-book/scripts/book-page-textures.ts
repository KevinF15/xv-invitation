import * as THREE from "three";
import { wrapLines } from "@shared/utils/canvas-typography";
import { PAGE_CANVAS_H, PAGE_CANVAS_W } from "./book-3d-constants";

function drawBookGutterShadow(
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

function drawBookOrnamentalDivider(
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

export function createLeftPageBaseTexture(
  pageLeftImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the left base page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageLeftImg, 0, 0, canvas.width, canvas.height);
  drawBookGutterShadow(ctx, canvas.width, canvas.height, "right");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRightPageDecorTexture(
  pageRightImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the decorated right page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageRightImg, 0, 0, canvas.width, canvas.height);
  drawBookGutterShadow(ctx, canvas.width, canvas.height, "left");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createFullPageIllustrationTexture(
  illusImg: HTMLImageElement,
  gutterSide: "left" | "right",
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the illustrated page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Full-bleed cover crop without circular masks or overlapping borders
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

  drawBookGutterShadow(ctx, canvas.width, canvas.height, gutterSide);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function drawLeftPageStoryInk(
  ctx: CanvasRenderingContext2D,
  storyTitle: string,
  storyBody: string
): void {
  // Wide safe zone respecting the left floral vine and right spine fold
  const leftEdge = 238;
  const rightEdge = 1054;
  const textWidth = rightEdge - leftEdge;
  const centerX = (leftEdge + rightEdge) / 2;

  const titleFont = '700 54px "Cinzel Decorative", Georgia, serif';
  const bodyFont = '700 49px "Cormorant Garamond", Georgia, serif';
  const titleLineH = 72;
  const bodyLineH = 68;
  const dropBoxW = 146;
  const dropBoxH = 154;

  ctx.font = titleFont;
  const titleLines = wrapLines(ctx, storyTitle.toUpperCase(), textWidth);

  // Measure body lines wrapped around the illuminated drop cap
  const cleanBody = storyBody.trim();
  const dropChar = cleanBody.charAt(0).toUpperCase();
  const words = cleanBody.slice(1).split(/\s+/);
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

  // Vertically center the complete story block on the parchment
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

  // Ornamental heading (multiply-blended into parchment with subtle stroke reinforcement)
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.font = titleFont;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(46, 20, 68, 0.96)";
  ctx.strokeStyle = "rgba(46, 20, 68, 0.28)";
  ctx.lineWidth = 0.75;
  ctx.lineJoin = "round";
  for (const line of titleLines) {
    ctx.strokeText(line, centerX, y, textWidth);
    ctx.fillText(line, centerX, y, textWidth);
    y += titleLineH;
  }
  ctx.restore();

  // Golden diamond divider
  const dividerY = y + gapTitleToDivider - titleLineH * 0.35;
  drawBookOrnamentalDivider(ctx, centerX, dividerY, 250, "rgba(156, 111, 34, 0.88)", "diamond");

  // Large illuminated drop cap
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

  // Body copy wrapped around the drop cap
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(34, 18, 14, 0.96)";
  ctx.strokeStyle = "rgba(34, 18, 14, 0.28)";
  ctx.lineWidth = 0.75;
  ctx.lineJoin = "round";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const wrapIndentX = dropBoxX + dropBoxW + 26;
  let drawY = dropBoxY - 4;
  for (const item of bodyLines) {
    const x = item.inDrop ? wrapIndentX : leftEdge;
    ctx.strokeText(item.text, x, drawY);
    ctx.fillText(item.text, x, drawY);
    drawY += bodyLineH;
  }
  ctx.restore();

  // Lower flourish divider
  drawBookOrnamentalDivider(
    ctx,
    centerX,
    Math.min(1380, drawY + 46),
    150,
    "rgba(156, 111, 34, 0.6)",
    "diamond"
  );
}

export function createLeftPageInkTexture(
  storyTitle: string,
  storyBody: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the left page ink layer.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawLeftPageStoryInk(ctx, storyTitle, storyBody);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createLeftPageFullTexture(
  pageLeftImg: HTMLImageElement,
  storyTitle: string,
  storyBody: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_CANVAS_W;
  canvas.height = PAGE_CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the full left story page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageLeftImg, 0, 0, canvas.width, canvas.height);
  drawBookGutterShadow(ctx, canvas.width, canvas.height, "right");
  drawLeftPageStoryInk(ctx, storyTitle, storyBody);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSteppedPageEdgeTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for stepped page edge texture.");
  }

  ctx.fillStyle = "#efe1c4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle vertical aged parchment shading across the fanned sheet surface
  const shade = ctx.createLinearGradient(0, 0, canvas.width, 0);
  shade.addColorStop(0, "rgba(74, 48, 28, 0.34)");
  shade.addColorStop(0.06, "rgba(182, 148, 98, 0.14)");
  shade.addColorStop(0.5, "rgba(255, 248, 232, 0.16)");
  shade.addColorStop(0.94, "rgba(182, 148, 98, 0.16)");
  shade.addColorStop(1, "rgba(74, 48, 28, 0.38)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Delicate outer hairline edges so each stepped sheet reads crisply
  ctx.fillStyle = "rgba(74, 48, 28, 0.45)";
  ctx.fillRect(0, 0, 2, canvas.height);
  ctx.fillRect(canvas.width - 2, 0, 2, canvas.height);
  ctx.fillRect(0, 0, canvas.width, 2);
  ctx.fillRect(0, canvas.height - 2, canvas.width, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRightPageFullTexture(
  pageRightImg: HTMLImageElement,
  parentsEyebrow: string,
  parentsFirst: string,
  parentsSecond: string,
  parentsConjunction: string,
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
    throw new Error("Could not create canvas for the right page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageRightImg, 0, 0, canvas.width, canvas.height);
  drawBookGutterShadow(ctx, canvas.width, canvas.height, "left");

  // Unframed safe area respecting the left fold and right silver filigree
  const leftEdge = 152;
  const rightEdge = 960;
  const innerW = rightEdge - leftEdge;
  const centerX = (leftEdge + rightEdge) / 2;
  const topSafe = 135;
  const usableH = 1330;

  ctx.save();
  ctx.globalCompositeOperation = "multiply";

  const bodyFont = 'italic 700 50px "Cormorant Garamond", Georgia, serif';
  const bodyLineH = 60;
  const parentsFont = '700 52px "Cinzel Decorative", Georgia, serif';
  const parentsConjFont = '700 36px "Cinzel Decorative", Georgia, serif';
  const parentsLineH = 64;

  ctx.font = bodyFont;
  const parentsEyebrowLines = parentsEyebrow ? wrapLines(ctx, parentsEyebrow, innerW) : [];
  const inviteEyebrowLines = inviteEyebrow ? wrapLines(ctx, inviteEyebrow, innerW) : [];
  const closingLines = inviteClosing ? wrapLines(ctx, inviteClosing, innerW) : [];

  const hasStackedParents = Boolean(parentsFirst && parentsSecond);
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

  // Parents eyebrow copy
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(22, 36, 58, 0.97)";
  ctx.strokeStyle = "rgba(22, 36, 58, 0.28)";
  ctx.lineWidth = 0.75;
  ctx.lineJoin = "round";
  for (const line of parentsEyebrowLines) {
    ctx.strokeText(line, centerX, y, innerW);
    ctx.fillText(line, centerX, y, innerW);
    y += bodyLineH;
  }

  // Stacked parents names
  y += gapAfterParentsEyebrow;
  if (hasStackedParents) {
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(15, 38, 66, 0.98)";
    ctx.strokeStyle = "rgba(15, 38, 66, 0.3)";
    ctx.lineWidth = 0.85;
    ctx.strokeText(parentsFirst.toUpperCase(), centerX, y, innerW);
    ctx.fillText(parentsFirst.toUpperCase(), centerX, y, innerW);

    y += 54;
    ctx.font = parentsConjFont;
    ctx.fillStyle = "rgba(72, 88, 112, 0.94)";
    ctx.strokeStyle = "rgba(72, 88, 112, 0.28)";
    ctx.lineWidth = 0.65;
    ctx.strokeText(parentsConjunction.toUpperCase(), centerX, y, innerW);
    ctx.fillText(parentsConjunction.toUpperCase(), centerX, y, innerW);

    y += 54;
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(15, 38, 66, 0.98)";
    ctx.strokeStyle = "rgba(15, 38, 66, 0.3)";
    ctx.lineWidth = 0.85;
    ctx.strokeText(parentsSecond.toUpperCase(), centerX, y, innerW);
    ctx.fillText(parentsSecond.toUpperCase(), centerX, y, innerW);
    y += 52;
  } else {
    ctx.font = parentsFont;
    ctx.fillStyle = "rgba(15, 38, 66, 0.98)";
    ctx.strokeStyle = "rgba(15, 38, 66, 0.3)";
    ctx.lineWidth = 0.85;
    for (const line of parentsNameLines) {
      ctx.strokeText(line, centerX, y, innerW);
      ctx.fillText(line, centerX, y, innerW);
      y += parentsLineH;
    }
  }

  // Pewter-silver star divider
  y += gapBeforeDivider;
  drawBookOrnamentalDivider(ctx, centerX, y, 240, "rgba(86, 102, 126, 0.78)", "star");

  // Invitation eyebrow copy
  y += gapAfterDivider;
  ctx.font = bodyFont;
  ctx.fillStyle = "rgba(22, 36, 58, 0.97)";
  ctx.strokeStyle = "rgba(22, 36, 58, 0.28)";
  ctx.lineWidth = 0.75;
  for (const line of inviteEyebrowLines) {
    ctx.strokeText(line, centerX, y, innerW);
    ctx.fillText(line, centerX, y, innerW);
    y += bodyLineH;
  }

  // Full twin names in plum and midnight blue
  y += gapBeforeTwins;
  ctx.font = '400 100px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(56, 26, 82, 0.98)";
  ctx.strokeStyle = "rgba(56, 26, 82, 0.45)";
  ctx.lineWidth = 1.35;
  ctx.strokeText(twinFirst, centerX, y, innerW + 24);
  ctx.fillText(twinFirst, centerX, y, innerW + 24);

  y += twinFirstStep;
  ctx.font = '400 76px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(138, 102, 42, 0.94)";
  ctx.strokeStyle = "rgba(138, 102, 42, 0.4)";
  ctx.lineWidth = 1.0;
  ctx.strokeText("y", centerX, y);
  ctx.fillText("y", centerX, y);

  y += twinConjunctionStep;
  ctx.font = '400 100px "Great Vibes", cursive';
  ctx.fillStyle = "rgba(17, 42, 70, 0.98)";
  ctx.strokeStyle = "rgba(17, 42, 70, 0.45)";
  ctx.lineWidth = 1.35;
  ctx.strokeText(twinSecond, centerX, y, innerW + 24);
  ctx.fillText(twinSecond, centerX, y, innerW + 24);

  // Closing invitation line
  if (closingLines.length > 0) {
    y += gapAfterTwins;
    drawBookOrnamentalDivider(ctx, centerX, y, 145, "rgba(86, 102, 126, 0.62)", "diamond");
    y += gapAfterClosingDivider;
    ctx.font = bodyFont;
    ctx.fillStyle = "rgba(22, 36, 58, 0.97)";
    ctx.strokeStyle = "rgba(22, 36, 58, 0.28)";
    ctx.lineWidth = 0.75;
    for (const line of closingLines) {
      ctx.strokeText(line, centerX, y, innerW);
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

export function createBlankPageTexture(
  blankPageImg: HTMLImageElement,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas for the blank page.");
  }

  ctx.fillStyle = "#f2e5cb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(blankPageImg, 0, 0, canvas.width, canvas.height);
  drawBookGutterShadow(ctx, canvas.width, canvas.height, "left");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
