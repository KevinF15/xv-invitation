export function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;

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

export function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  trackingPx: number
): number {
  const chars = Array.from(text);
  if (chars.length === 0) return 0;
  let width = 0;
  for (let i = 0; i < chars.length; i++) {
    width += ctx.measureText(chars[i]).width;
  }
  return width + trackingPx * Math.max(0, chars.length - 1);
}

export function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  trackingPx: number,
  stroke = false,
  maxWidth?: number
): void {
  const chars = Array.from(text);
  if (chars.length === 0) return;

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + trackingPx * Math.max(0, chars.length - 1);
  const scaleX =
    maxWidth && totalWidth > maxWidth && totalWidth > 0 ? maxWidth / totalWidth : 1;

  ctx.save();
  ctx.textAlign = "left";
  ctx.translate(centerX, y);
  ctx.scale(scaleX, 1);

  let cursorX = -totalWidth / 2;
  for (let i = 0; i < chars.length; i++) {
    if (stroke) {
      ctx.strokeText(chars[i], cursorX, 0);
    }
    ctx.fillText(chars[i], cursorX, 0);
    cursorX += widths[i] + trackingPx;
  }
  ctx.restore();
}

export function drawOrnamentalDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfW: number,
  color: string,
  accent: string
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(cx - halfW, y, cx + halfW, y);
  grad.addColorStop(0, "rgba(180,140,70,0)");
  grad.addColorStop(0.22, color);
  grad.addColorStop(0.45, color);
  grad.addColorStop(0.55, color);
  grad.addColorStop(0.78, color);
  grad.addColorStop(1, "rgba(180,140,70,0)");
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, y);
  ctx.lineTo(cx - 26, y);
  ctx.moveTo(cx + 26, y);
  ctx.lineTo(cx + halfW, y);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.translate(cx, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-8, -8, 16, 16);
  ctx.restore();
}

export function drawGutterShadow(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  side: "left" | "right",
  alpha = 0.24
): void {
  const shadowW = width * 0.16;
  if (side === "left") {
    const grad = ctx.createLinearGradient(width - shadowW, 0, width, 0);
    grad.addColorStop(0, "rgba(38, 22, 16, 0)");
    grad.addColorStop(1, `rgba(28, 14, 12, ${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(width - shadowW, 0, shadowW, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, shadowW, 0);
    grad.addColorStop(0, `rgba(28, 14, 12, ${alpha})`);
    grad.addColorStop(1, "rgba(38, 22, 16, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, shadowW, height);
  }
}
