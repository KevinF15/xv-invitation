import * as THREE from "three";
import { createGlowParticleTexture, createRealmTexture } from "./bg-3d-textures";

interface LanternItem {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseX: number;
  xAmp: number;
  xFreq: number;
  ySpeed: number;
  yPos: number;
  zDepth: number;
  phase: number;
  baseScale: number;
  baseOpacity: number;
}

interface CardItem {
  mesh: THREE.Mesh;
  baseX: number;
  xAmp: number;
  xFreq: number;
  ySpeed: number;
  yPos: number;
  zDepth: number;
  phase: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
}

interface ParticleMeta {
  xNorm: number;
  yNorm: number;
  speed: number;
  phase: number;
  amp: number;
}

export interface Bg3DImages {
  skyImg: HTMLImageElement;
  rapunzelImg: HTMLImageElement;
  aliceImg: HTMLImageElement;
  lanternImg: HTMLImageElement;
  cardImg: HTMLImageElement;
}

export interface Bg3DAspects {
  skyAspect: number;
  rapunzelAspect: number;
  aliceAspect: number;
  lanternAspect: number;
  cardAspect: number;
}

export interface Bg3DLayersHandle {
  fitPlanes: () => void;
  update: (
    timeSec: number,
    dt: number,
    pointerX: number,
    pointerY: number,
    scrollProgress: number
  ) => void;
  dispose: () => void;
}

export function createBg3DLayers(
  scene: THREE.Scene,
  images: Bg3DImages,
  aspects: Bg3DAspects,
  getFrustumSizeAtZ: (z: number) => { width: number; height: number }
): Bg3DLayersHandle {
  const skyTex = new THREE.Texture(images.skyImg);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.needsUpdate = true;

  const rapunzelTex = createRealmTexture(images.rapunzelImg, "left");
  const aliceTex = createRealmTexture(images.aliceImg, "right");

  const lanternTex = new THREE.Texture(images.lanternImg);
  lanternTex.colorSpace = THREE.SRGBColorSpace;
  lanternTex.needsUpdate = true;

  const cardTex = new THREE.Texture(images.cardImg);
  cardTex.colorSpace = THREE.SRGBColorSpace;
  cardTex.needsUpdate = true;

  const particleTex = createGlowParticleTexture();

  // Layer 1: Night sky backdrop
  const skyGeo = new THREE.PlaneGeometry(1, 1);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 0, -6);
  skyMesh.renderOrder = 0;
  scene.add(skyMesh);

  // Layer 2: Rapunzel realm (left) and Alice realm (right)
  const realmGeo = new THREE.PlaneGeometry(1, 1);
  const rapunzelMat = new THREE.MeshBasicMaterial({
    map: rapunzelTex,
    transparent: true,
    depthWrite: false,
  });
  const rapunzelMesh = new THREE.Mesh(realmGeo, rapunzelMat);
  rapunzelMesh.position.set(0, 0, -3.2);
  rapunzelMesh.renderOrder = 1;
  scene.add(rapunzelMesh);

  const aliceMat = new THREE.MeshBasicMaterial({
    map: aliceTex,
    transparent: true,
    depthWrite: false,
  });
  const aliceMesh = new THREE.Mesh(realmGeo, aliceMat);
  aliceMesh.position.set(0, 0, -2.8);
  aliceMesh.renderOrder = 2;
  scene.add(aliceMesh);

  const fitCoverPlane = (mesh: THREE.Mesh, z: number, aspect: number, overscan: number) => {
    const frustum = getFrustumSizeAtZ(z);
    const targetW = frustum.width * overscan;
    const targetH = frustum.height * overscan;
    if (targetW / targetH > aspect) {
      mesh.scale.set(targetW, targetW / aspect, 1);
    } else {
      mesh.scale.set(targetH * aspect, targetH, 1);
    }
  };

  // Layer 3: Floating golden lanterns (Rapunzel side plus upper accents)
  const lanternGeo = new THREE.PlaneGeometry(aspects.lanternAspect, 1);
  const lanterns: LanternItem[] = [];
  const lanternCount = 16;

  for (let i = 0; i < lanternCount; i++) {
    const isUpperAccent = i >= 12;
    const zDepth = -2.0 + Math.random() * 1.3;
    const baseOpacity = 0.62 + Math.random() * 0.34;
    const mat = new THREE.MeshBasicMaterial({
      map: lanternTex,
      transparent: true,
      depthWrite: false,
      alphaTest: 0.01,
      opacity: baseOpacity,
    });
    const mesh = new THREE.Mesh(lanternGeo, mat);
    mesh.renderOrder = 3;

    const baseScale = isUpperAccent ? 0.34 + Math.random() * 0.2 : 0.36 + Math.random() * 0.42;
    const baseX = isUpperAccent
      ? -0.35 + Math.random() * 0.72
      : -0.52 + Math.random() * 0.42;
    const yPos = isUpperAccent ? 0.1 + Math.random() * 0.55 : -0.65 + Math.random() * 1.35;

    mesh.position.set(0, 0, zDepth);
    mesh.scale.setScalar(baseScale);
    scene.add(mesh);

    lanterns.push({
      mesh,
      material: mat,
      baseX,
      xAmp: 0.03 + Math.random() * 0.045,
      xFreq: 0.45 + Math.random() * 0.55,
      ySpeed: 0.032 + Math.random() * 0.042,
      yPos,
      zDepth,
      phase: Math.random() * Math.PI * 2,
      baseScale,
      baseOpacity,
    });
  }

  // Layer 4: Gently tumbling Alice cards (right side)
  const cardGeo = new THREE.PlaneGeometry(aspects.cardAspect, 1);
  const cardMat = new THREE.MeshBasicMaterial({
    map: cardTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    alphaTest: 0.02,
    opacity: 0.88,
  });
  const cards: CardItem[] = [];
  const cardCount = 9;

  for (let i = 0; i < cardCount; i++) {
    const zDepth = -1.9 + Math.random() * 1.2;
    const mesh = new THREE.Mesh(cardGeo, cardMat);
    mesh.renderOrder = 4;

    const scale = 0.28 + Math.random() * 0.24;
    mesh.scale.setScalar(scale);
    mesh.position.set(0, 0, zDepth);
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    scene.add(mesh);

    cards.push({
      mesh,
      baseX: 0.14 + Math.random() * 0.36,
      xAmp: 0.035 + Math.random() * 0.04,
      xFreq: 0.38 + Math.random() * 0.5,
      ySpeed: 0.024 + Math.random() * 0.036,
      yPos: -0.65 + Math.random() * 1.35,
      zDepth,
      phase: Math.random() * Math.PI * 2,
      rotSpeedX: (Math.random() - 0.5) * 0.55,
      rotSpeedY: (Math.random() - 0.5) * 0.72,
      rotSpeedZ: (Math.random() - 0.5) * 0.42,
    });
  }

  // Layer 5: Bimetallic stardust (gold left, sky right, pearl center)
  const particleCount = 56;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const particleMeta: ParticleMeta[] = [];

  const goldColor = new THREE.Color(0xf5c767);
  const skyColor = new THREE.Color(0x72ddf7);
  const pearlColor = new THREE.Color(0xf8fafc);

  for (let i = 0; i < particleCount; i++) {
    const xNorm = -0.5 + Math.random();
    const yNorm = -0.55 + Math.random() * 1.1;
    const z = -2.5 + Math.random() * 3.1;

    positions[i * 3] = xNorm * 6;
    positions[i * 3 + 1] = yNorm * 10;
    positions[i * 3 + 2] = z;

    const color = xNorm < -0.14 ? goldColor : xNorm > 0.14 ? skyColor : pearlColor;
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    particleMeta.push({
      xNorm,
      yNorm,
      speed: 0.015 + Math.random() * 0.028,
      phase: Math.random() * Math.PI * 2,
      amp: 0.01 + Math.random() * 0.025,
    });
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.18,
    map: particleTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  particles.renderOrder = 5;
  scene.add(particles);

  return {
    fitPlanes: () => {
      fitCoverPlane(skyMesh, -6, aspects.skyAspect, 1.16);
      fitCoverPlane(rapunzelMesh, -3.2, aspects.rapunzelAspect, 1.16);
      fitCoverPlane(aliceMesh, -2.8, aspects.aliceAspect, 1.16);
    },
    update: (timeSec, dt, pointerX, pointerY, scrollProgress) => {
      skyMesh.position.x = -pointerX * 0.06;
      skyMesh.position.y = pointerY * 0.05 + (scrollProgress - 0.5) * 0.14;

      const scrollShiftY = (scrollProgress - 0.5) * 0.56;
      const realmSpreadX = Math.sin(scrollProgress * Math.PI) * 0.08;

      rapunzelMesh.position.x = -pointerX * 0.14 - realmSpreadX;
      rapunzelMesh.position.y = pointerY * 0.1 + scrollShiftY * 0.92;

      aliceMesh.position.x = -pointerX * 0.18 + realmSpreadX;
      aliceMesh.position.y = pointerY * 0.12 + scrollShiftY * 1.12;

      for (let i = 0; i < lanterns.length; i++) {
        const item = lanterns[i];
        item.yPos += item.ySpeed * dt;
        if (item.yPos > 0.78) {
          item.yPos = -0.78;
        }
        const frustum = getFrustumSizeAtZ(item.zDepth);
        const swayX = Math.sin(timeSec * item.xFreq + item.phase) * item.xAmp;
        item.mesh.position.x = (item.baseX + swayX) * frustum.width - pointerX * 0.26;
        item.mesh.position.y =
          item.yPos * frustum.height + pointerY * 0.16 + scrollShiftY * 0.7;
        item.mesh.rotation.z = Math.sin(timeSec * 0.65 + item.phase) * 0.09;

        const flicker = 0.84 + 0.16 * Math.sin(timeSec * 2.1 + item.phase * 1.7);
        item.material.opacity = item.baseOpacity * flicker;
        const pulseScale = item.baseScale * (0.97 + 0.05 * Math.sin(timeSec * 1.4 + item.phase));
        item.mesh.scale.setScalar(pulseScale);
      }

      for (let i = 0; i < cards.length; i++) {
        const item = cards[i];
        item.yPos += item.ySpeed * dt;
        if (item.yPos > 0.78) {
          item.yPos = -0.78;
        }
        const frustum = getFrustumSizeAtZ(item.zDepth);
        const swayX = Math.cos(timeSec * item.xFreq + item.phase) * item.xAmp;
        item.mesh.position.x = (item.baseX + swayX) * frustum.width - pointerX * 0.3;
        item.mesh.position.y =
          item.yPos * frustum.height + pointerY * 0.18 + scrollShiftY * 0.85;
        item.mesh.rotation.x += item.rotSpeedX * dt;
        item.mesh.rotation.y += item.rotSpeedY * dt;
        item.mesh.rotation.z += item.rotSpeedZ * dt;
      }

      const posAttr = particleGeo.getAttribute("position") as THREE.BufferAttribute;
      const pFrustum = getFrustumSizeAtZ(-1.0);
      for (let i = 0; i < particleCount; i++) {
        const meta = particleMeta[i];
        meta.yNorm += meta.speed * dt;
        if (meta.yNorm > 0.62) {
          meta.yNorm = -0.62;
        }
        const driftX = Math.sin(timeSec * 0.7 + meta.phase) * meta.amp;
        posAttr.setXY(
          i,
          (meta.xNorm + driftX) * pFrustum.width - pointerX * 0.18,
          meta.yNorm * pFrustum.height + scrollShiftY * 0.45
        );
      }
      posAttr.needsUpdate = true;
      particleMat.opacity = 0.56 + 0.22 * Math.sin(timeSec * 1.1);
    },
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      realmGeo.dispose();
      rapunzelMat.dispose();
      aliceMat.dispose();
      lanternGeo.dispose();
      lanterns.forEach((item) => item.material.dispose());
      cardGeo.dispose();
      cardMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();

      skyTex.dispose();
      rapunzelTex.dispose();
      aliceTex.dispose();
      lanternTex.dispose();
      cardTex.dispose();
      particleTex.dispose();
    },
  };
}
