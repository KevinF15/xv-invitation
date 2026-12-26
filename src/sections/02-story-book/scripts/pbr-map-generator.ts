import * as THREE from "three";

export interface MetallicPbrMaps {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

export function createMetallicPbrMaps(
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
    throw new Error("Could not generate procedural PBR maps.");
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
    const metalWeight =
      isGold || isSilver || isBrightAccent ? Math.min(1, (lum - 74) / 108) : 0;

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

export function disposeMetallicPbrMaps(pbr: MetallicPbrMaps): void {
  pbr.bumpMap.dispose();
  pbr.roughnessMap.dispose();
  pbr.metalnessMap.dispose();
}
