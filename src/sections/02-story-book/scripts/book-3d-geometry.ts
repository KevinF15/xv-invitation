import * as THREE from "three";
import { clamp01, easeInOutCubic, lerp } from "@shared/utils/math";
import {
  COVER_H,
  COVER_THICK,
  HALF_THICK,
  PAGE_H,
  PAGE_W,
  SPINE_DEPTH,
  pageArchHeight,
} from "./book-3d-constants";

export interface DoubleSidedCurlSheet {
  group: THREE.Group;
  frontMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  backMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  baseX: Float32Array;
  baseY: Float32Array;
}

export interface OpeningPageState extends DoubleSidedCurlSheet {
  windowStart: number;
  windowEnd: number;
  restZRight: number;
  restZLeft: number;
}

export interface ScrollPageState extends DoubleSidedCurlSheet {
  windowStart: number;
  windowEnd: number;
  restZRight: number;
  restZLeft: number;
}

export interface SilkRibbonRig {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  updateWave: (elapsed: number, scrollProgress: number) => void;
}

export interface MagicParticlesRig {
  points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  texture: THREE.CanvasTexture;
  update: (elapsed: number, openBurst: number) => void;
}

export function createArchedPageGeometry(
  width: number,
  height: number,
  spineAtRight = false
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 28, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = (x + width / 2) / width;
    const uFromSpine = spineAtRight ? 1 - u : u;
    pos.setZ(i, pageArchHeight(uFromSpine));
  }
  geo.computeVertexNormals();
  return geo;
}

export function createDoubleSidedCurlSheet(
  frontMap: THREE.Texture,
  backMap: THREE.Texture
): DoubleSidedCurlSheet {
  const frontGeo = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 28, 12);
  frontGeo.translate(PAGE_W / 2, 0, 0);

  const pos = frontGeo.attributes.position as THREE.BufferAttribute;
  const baseX = new Float32Array(pos.count);
  const baseY = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    baseX[i] = pos.getX(i);
    baseY[i] = pos.getY(i);
  }

  // Clone geometry with mirrored horizontal UVs for the back face to avoid z-fighting
  const backGeo = frontGeo.clone();
  const backUv = backGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < backUv.count; i++) {
    backUv.setX(i, 1 - backUv.getX(i));
  }
  backUv.needsUpdate = true;

  const frontMat = new THREE.MeshStandardMaterial({
    map: frontMap,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.35,
    side: THREE.FrontSide,
  });

  const backMat = new THREE.MeshStandardMaterial({
    map: backMap,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.35,
    side: THREE.BackSide,
  });

  const frontMesh = new THREE.Mesh(frontGeo, frontMat);
  const backMesh = new THREE.Mesh(backGeo, backMat);
  const group = new THREE.Group();
  group.add(frontMesh);
  group.add(backMesh);

  return { group, frontMesh, backMesh, baseX, baseY };
}

export function deformCurlSheet(
  sheet: DoubleSidedCurlSheet,
  zFn: (u: number, v: number) => number
): void {
  const frontPos = sheet.frontMesh.geometry.attributes.position as THREE.BufferAttribute;
  const backPos = sheet.backMesh.geometry.attributes.position as THREE.BufferAttribute;
  const { baseX, baseY } = sheet;

  for (let i = 0; i < frontPos.count; i++) {
    const bx = baseX[i];
    const by = baseY[i];
    const u = bx / PAGE_W;
    const v = (by + PAGE_H / 2) / PAGE_H;
    const z = zFn(u, v);
    frontPos.setXYZ(i, bx, by, z);
    backPos.setXYZ(i, bx, by, z);
  }

  frontPos.needsUpdate = true;
  backPos.needsUpdate = true;
  sheet.frontMesh.geometry.computeVertexNormals();
  sheet.backMesh.geometry.computeVertexNormals();
}

export function updateOpeningPageCurl(page: OpeningPageState, rawProgress: number): void {
  const p = easeInOutCubic(clamp01(rawProgress));
  const angle = -p * Math.PI;
  const curlAmp = Math.sin(p * Math.PI);

  page.group.visible = true;
  page.group.rotation.y = angle;
  page.group.position.set(0, 0, lerp(page.restZRight, page.restZLeft, p) + curlAmp * 0.21);

  const archSign = 1 - 2 * p;
  deformCurlSheet(
    page,
    (u, v) =>
      pageArchHeight(u) * archSign +
      (Math.sin(u * Math.PI) * 0.24 + (1 - v) * Math.pow(u, 1.55) * 0.22) * curlAmp
  );
}

export function updateScrollPageCurl(page: ScrollPageState, scrollProgress: number): void {
  const raw = (scrollProgress - page.windowStart) / (page.windowEnd - page.windowStart);
  const p = easeInOutCubic(clamp01(raw));
  const angle = -p * Math.PI;
  const curlAmp = Math.sin(p * Math.PI);

  page.group.visible = true;
  page.group.rotation.y = angle;
  page.group.position.set(0, 0, lerp(page.restZRight, page.restZLeft, p) + curlAmp * 0.26);

  const archSign = 1 - 2 * p;
  deformCurlSheet(
    page,
    (u, v) =>
      pageArchHeight(u) * archSign +
      (Math.sin(u * Math.PI) * 0.28 + (1 - v) * Math.pow(u, 1.35) * 0.18) * curlAmp
  );
}

export function updateSpineGeometry(
  spineMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>,
  coverAngle: number
): void {
  const pos = spineMesh.geometry.attributes.position as THREE.BufferAttribute;
  const uSegs = 12;
  const R = HALF_THICK + COVER_THICK;
  const openFactor = clamp01(-coverAngle / (Math.PI * 0.985));
  const overlap = 0.032;

  // P0 anchored cleanly inside back cover spine edge
  const p0x = overlap;
  const p0z = -R - 0.004;

  // P2 anchored cleanly inside front cover spine edge under Three.js Y-rotation
  const p2x = overlap * Math.cos(coverAngle) + R * Math.sin(coverAngle);
  const p2z = -overlap * Math.sin(coverAngle) + R * Math.cos(coverAngle);

  // Control point bowing smoothly along exterior hinge bisector
  const halfAngle = coverAngle * 0.5;
  const bulge = lerp(R * 0.92, R * 0.14, openFactor);
  const midX = (p0x + p2x) * 0.5;
  const midZ = (p0z + p2z) * 0.5;
  const p1x = midX - Math.cos(halfAngle) * bulge;
  const p1z = midZ + Math.sin(halfAngle) * bulge;

  for (let iy = 0; iy <= 1; iy++) {
    const y = iy === 0 ? COVER_H / 2 : -COVER_H / 2;
    for (let ix = 0; ix <= uSegs; ix++) {
      const u = ix / uSegs;
      const inv = 1 - u;
      const idx = iy * (uSegs + 1) + ix;

      const x = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
      const z = inv * inv * p0z + 2 * inv * u * p1z + u * u * p2z;

      pos.setXYZ(idx, x, y, z);
    }
  }
  pos.needsUpdate = true;
  spineMesh.geometry.computeVertexNormals();
}

export function createSilkRibbonRig(texture: THREE.CanvasTexture): SilkRibbonRig {
  const ribbonH = PAGE_H + 0.34;
  const ribbonGeo = new THREE.PlaneGeometry(0.072, ribbonH, 4, 24);
  const rPos = ribbonGeo.attributes.position as THREE.BufferAttribute;
  const baseX = new Float32Array(rPos.count);
  const baseY = new Float32Array(rPos.count);
  const baseZ = new Float32Array(rPos.count);
  const normY = new Float32Array(rPos.count);

  for (let i = 0; i < rPos.count; i++) {
    const y = rPos.getY(i);
    const norm = (y + ribbonH / 2) / ribbonH;
    const tailWave = norm < 0.16 ? Math.sin((1 - norm / 0.16) * Math.PI) * 0.048 : 0;
    const bodyDrape = Math.sin(norm * Math.PI) * 0.009;
    const edgeSway = norm < 0.16 ? (1 - norm / 0.16) * 0.015 : 0;
    const bx = rPos.getX(i) + edgeSway;
    const bz = tailWave + bodyDrape;
    rPos.setX(i, bx);
    rPos.setZ(i, bz);
    baseX[i] = bx;
    baseY[i] = y;
    baseZ[i] = bz;
    normY[i] = norm;
  }
  ribbonGeo.computeVertexNormals();

  const ribbonMat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.05,
    opacity: 0,
    roughness: 0.36,
    metalness: 0.45,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  // Placed along the left (Rapunzel) side; fades out when covered by the Alice spread
  mesh.position.set(-0.1, -0.14, 0.008);

  return {
    mesh,
    updateWave: (elapsed, scrollProgress) => {
      if (mesh.material.opacity <= 0.01) return;

      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const page1Gust = Math.sin(clamp01((scrollProgress - 0.03) / 0.26) * Math.PI);

      for (let i = 0; i < pos.count; i++) {
        const norm = normY[i];
        const tailFactor = Math.pow(clamp01(1 - norm / 0.3), 1.8);

        const breezeX = Math.sin(elapsed * 1.65 - norm * 5.2) * 0.028 * tailFactor;
        const breezeZ = Math.cos(elapsed * 1.35 - norm * 4.2) * 0.032 * tailFactor;
        const gustX = -page1Gust * 0.075 * tailFactor;
        const gustZ = page1Gust * 0.055 * tailFactor;

        pos.setXYZ(i, baseX[i] + breezeX + gustX, baseY[i], baseZ[i] + breezeZ + gustZ);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    },
  };
}

function createParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.35, "rgba(255, 245, 210, 0.85)");
    grad.addColorStop(0.7, "rgba(245, 199, 103, 0.25)");
    grad.addColorStop(1, "rgba(245, 199, 103, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createMagicParticlesRig(): MagicParticlesRig {
  const count = 64;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const basePos = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  const gold = new THREE.Color(0xf5c767);
  const sky = new THREE.Color(0x72ddf7);
  const lilac = new THREE.Color(0xd8b4fe);

  for (let i = 0; i < count; i++) {
    const radius = 1.48 + Math.random() * 1.42;
    const angle = Math.random() * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const y = (Math.random() - 0.5) * 3.8;
    const z = (Math.random() - 0.35) * 1.8;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    phases[i] = Math.random() * Math.PI * 2;

    const color = i % 3 === 0 ? sky : i % 5 === 0 ? lilac : gold;
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const texture = createParticleTexture();
  const particleMat = new THREE.PointsMaterial({
    size: 0.12,
    map: texture,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(particleGeo, particleMat);

  return {
    points,
    texture,
    update: (elapsed, openBurst) => {
      const pos = points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < phases.length; i++) {
        const phase = phases[i];
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const bz = basePos[i * 3 + 2];

        const swirl = elapsed * 0.36 + phase + openBurst * 1.4;
        const radiusBoost = 1 + openBurst * 0.28;
        const lift = openBurst * 0.6 * Math.sin(phase * 2.1);

        pos.setXYZ(
          i,
          bx * radiusBoost + Math.sin(swirl) * 0.18,
          by + Math.cos(elapsed * 0.52 + phase) * 0.22 + lift,
          bz + Math.cos(swirl * 0.8) * 0.14
        );
      }
      pos.needsUpdate = true;
      points.material.opacity = 0.62 + openBurst * 0.28;
    },
  };
}

export function createMagicEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0.0, "#7c52a8");
    sky.addColorStop(0.35, "#4a336e");
    sky.addColorStop(0.55, "#3a3f66");
    sky.addColorStop(1.0, "#2c1b3e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 128);

    const warmSpot = ctx.createRadialGradient(184, 38, 4, 184, 38, 56);
    warmSpot.addColorStop(0, "rgba(255, 241, 196, 1)");
    warmSpot.addColorStop(0.45, "rgba(245, 199, 103, 0.65)");
    warmSpot.addColorStop(1, "rgba(245, 199, 103, 0)");
    ctx.fillStyle = warmSpot;
    ctx.fillRect(0, 0, 256, 128);

    const coolSpot = ctx.createRadialGradient(58, 48, 4, 58, 48, 52);
    coolSpot.addColorStop(0, "rgba(218, 246, 255, 0.95)");
    coolSpot.addColorStop(0.5, "rgba(114, 221, 247, 0.5)");
    coolSpot.addColorStop(1, "rgba(114, 221, 247, 0)");
    ctx.fillStyle = coolSpot;
    ctx.fillRect(0, 0, 256, 128);

    const edgeSpot = ctx.createRadialGradient(228, 72, 2, 228, 72, 42);
    edgeSpot.addColorStop(0, "rgba(255, 232, 178, 0.9)");
    edgeSpot.addColorStop(1, "rgba(255, 232, 178, 0)");
    ctx.fillStyle = edgeSpot;
    ctx.fillRect(0, 0, 256, 128);
  }

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return envRT;
}
