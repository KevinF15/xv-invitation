import * as THREE from "three";
import { smoothstep } from "@shared/utils/math";

export function getImageAspect(img: HTMLImageElement, fallback: number): number {
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    return img.naturalWidth / img.naturalHeight;
  }
  return fallback;
}

export function createRealmTexture(
  img: HTMLImageElement,
  side: "left" | "right"
): THREE.Texture {
  const width = img.naturalWidth || 720;
  const height = img.naturalHeight || 1280;
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;

  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    const fallback = new THREE.Texture(img);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    return fallback;
  }

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Sample the solid background color from the empty half to feather out hard seams
  const sampleX = side === "left" ? Math.max(0, width - 8) : Math.min(width - 1, 8);
  const sampleY = Math.min(height - 1, 8);
  const sampleIdx = (sampleY * width + sampleX) * 4;
  const bgR = data[sampleIdx];
  const bgG = data[sampleIdx + 1];
  const bgB = data[sampleIdx + 2];

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;
      const u = x / (width - 1);

      const edgeAlpha =
        side === "left"
          ? 1 - smoothstep(0.42, 0.56, u)
          : smoothstep(0.44, 0.58, u);

      if (edgeAlpha <= 0.004) {
        data[idx + 3] = 0;
        continue;
      }

      const dr = data[idx] - bgR;
      const dg = data[idx + 1] - bgG;
      const db = data[idx + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      const lumaAlpha = smoothstep(14, 52, dist);

      data[idx + 3] = Math.round(255 * Math.min(lumaAlpha, edgeAlpha));
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(offscreen);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createGlowParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.28, "rgba(255, 255, 255, 0.72)");
    grad.addColorStop(0.65, "rgba(255, 255, 255, 0.16)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
