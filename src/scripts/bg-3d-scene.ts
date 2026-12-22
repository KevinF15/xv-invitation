import * as THREE from "three";

declare global {
  interface Window {
    __xvBg3DReady?: boolean;
  }
}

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function markBg3DReady(): void {
  window.__xvBg3DReady = true;
  window.dispatchEvent(new CustomEvent("xv:bg-3d-ready"));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load background texture: ${src}`));
    img.src = src;
  });
}

function createRealmTexture(img: HTMLImageElement, side: "left" | "right"): THREE.CanvasTexture {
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
    return fallback as unknown as THREE.CanvasTexture;
  }

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Muestra del color sólido de la mitad vacía para recortar el fondo sin bordes duros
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

function createGlowParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.28, "rgba(255, 255, 255, 0.72)");
    g.addColorStop(0.65, "rgba(255, 255, 255, 0.16)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function getImageAspect(img: HTMLImageElement, fallback: number): number {
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    return img.naturalWidth / img.naturalHeight;
  }
  return fallback;
}

async function initBg3DScene(): Promise<void> {
  const canvas = document.getElementById("shell-bg-3d-canvas") as HTMLCanvasElement | null;
  if (!canvas) {
    markBg3DReady();
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(
    (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  );

  if (reducedMotion || saveData) {
    markBg3DReady();
    return;
  }

  const { sky, rapunzel, alice, lantern, card } = canvas.dataset;
  if (!sky || !rapunzel || !alice || !lantern || !card) {
    markBg3DReady();
    return;
  }

  let skyImg: HTMLImageElement;
  let rapunzelImg: HTMLImageElement;
  let aliceImg: HTMLImageElement;
  let lanternImg: HTMLImageElement;
  let cardImg: HTMLImageElement;

  try {
    [skyImg, rapunzelImg, aliceImg, lanternImg, cardImg] = await Promise.all([
      loadImage(sky),
      loadImage(rapunzel),
      loadImage(alice),
      loadImage(lantern),
      loadImage(card),
    ]);
  } catch {
    markBg3DReady();
    return;
  }

  let activeCanvas = canvas;
  const MAX_REBUILD_ATTEMPTS = 3;
  let rebuildAttempts = 0;
  let contextLost = false;
  let wakeRecoveryTimer = 0;

  interface ActiveBgScene {
    startLoop: () => void;
    stopLoop: () => void;
    applySize: (force?: boolean) => void;
    dispose: () => void;
  }

  let activeScene: ActiveBgScene | null = null;

  // Estado compartido de interacción (puntero/tacto + scroll), registrado una sola vez
  let targetPointerX = 0;
  let targetPointerY = 0;
  let targetScroll = 0;

  const updateScrollTarget = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = clamp(window.scrollY / maxScroll, 0, 1);
  };
  updateScrollTarget();

  const onPointerMove = (event: PointerEvent) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    targetPointerX = clamp((event.clientX / w) * 2 - 1, -1, 1);
    targetPointerY = clamp((event.clientY / h) * 2 - 1, -1, 1);
  };

  const onPointerLeave = () => {
    targetPointerX = 0;
    targetPointerY = 0;
  };

  const onResize = () => {
    activeScene?.applySize(false);
  };

  const skyAspect = getImageAspect(skyImg, 9 / 16);
  const rapunzelAspect = getImageAspect(rapunzelImg, 9 / 16);
  const aliceAspect = getImageAspect(aliceImg, 9 / 16);
  const lanternAspect = getImageAspect(lanternImg, 1);
  const cardAspect = getImageAspect(cardImg, 3 / 4);

  const replaceCanvas = (oldCanvas: HTMLCanvasElement): HTMLCanvasElement => {
    const fresh = oldCanvas.cloneNode(false) as HTMLCanvasElement;
    oldCanvas.replaceWith(fresh);
    return fresh;
  };

  const mountScene = (targetCanvas: HTMLCanvasElement): ActiveBgScene | null => {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: targetCanvas,
        alpha: false,
        antialias: false,
        powerPreference: "low-power",
        depth: false,
      });
    } catch {
      return null;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x090512, 1);

    const scene = new THREE.Scene();
    const cameraZ = 10;
    const fovDeg = 40;
    const camera = new THREE.PerspectiveCamera(fovDeg, 1, 0.1, 40);
    camera.position.set(0, 0, cameraZ);

    const getFrustumSizeAtZ = (z: number) => {
      const dist = Math.max(0.5, cameraZ - z);
      const height = 2 * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * dist;
      const width = height * camera.aspect;
      return { width, height };
    };

    // Texturas creadas desde las imágenes en caché
    const skyTex = new THREE.Texture(skyImg);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    skyTex.needsUpdate = true;

    const rapunzelTex = createRealmTexture(rapunzelImg, "left");
    const aliceTex = createRealmTexture(aliceImg, "right");

    const lanternTex = new THREE.Texture(lanternImg);
    lanternTex.colorSpace = THREE.SRGBColorSpace;
    lanternTex.needsUpdate = true;

    const cardTex = new THREE.Texture(cardImg);
    cardTex.colorSpace = THREE.SRGBColorSpace;
    cardTex.needsUpdate = true;

    const particleTex = createGlowParticleTexture();

    // Capa 1: Cielo nocturno
    const skyGeo = new THREE.PlaneGeometry(1, 1);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(0, 0, -6);
    skyMesh.renderOrder = 0;
    scene.add(skyMesh);

    // Capa 2: Reino Rapunzel (izquierda) y Reino Alicia (derecha)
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

    // Capa 3: Linternas doradas flotantes (lado Rapunzel + bordes superiores)
    const lanternGeo = new THREE.PlaneGeometry(lanternAspect, 1);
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

    // Capa 4: Cartas de Alicia flotando suavemente (lado derecho)
    const cardGeo = new THREE.PlaneGeometry(cardAspect, 1);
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

    // Capa 5: Polvo estelar bimetálico (oro izquierda, celeste derecha, perla centro)
    const particleCount = 56;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const particleMeta: Array<{ xNorm: number; yNorm: number; speed: number; phase: number; amp: number }> = [];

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

      const c =
        xNorm < -0.14 ? goldColor : xNorm > 0.14 ? skyColor : pearlColor;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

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

    // Gestión de tamaño con protección contra jitter de barra móvil
    let lastWidth = 0;
    let lastHeight = 0;
    const applySize = (force = false) => {
      const container = targetCanvas.parentElement || document.body;
      const width = Math.max(1, container.clientWidth || window.innerWidth);
      const height = Math.max(1, container.clientHeight || window.innerHeight);

      if (!force && width === lastWidth && Math.abs(height - lastHeight) < 90) {
        return;
      }

      lastWidth = width;
      lastHeight = height;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      fitCoverPlane(skyMesh, -6, skyAspect, 1.16);
      fitCoverPlane(rapunzelMesh, -3.2, rapunzelAspect, 1.16);
      fitCoverPlane(aliceMesh, -2.8, aliceAspect, 1.16);
    };

    applySize(true);

    let pointerX = targetPointerX;
    let pointerY = targetPointerY;
    let scrollProgress = targetScroll;

    const renderFrame = (timeSec: number, dt: number) => {
      const damp = 1 - Math.exp(-5 * dt);
      pointerX += (targetPointerX - pointerX) * damp;
      pointerY += (targetPointerY - pointerY) * damp;
      scrollProgress += (targetScroll - scrollProgress) * damp;

      // Cielo con respiración imperceptible
      skyMesh.position.x = -pointerX * 0.06;
      skyMesh.position.y = pointerY * 0.05 + (scrollProgress - 0.5) * 0.14;

      const scrollShiftY = (scrollProgress - 0.5) * 0.56;
      const realmSpreadX = Math.sin(scrollProgress * Math.PI) * 0.08;

      // Reino Rapunzel (izquierda)
      rapunzelMesh.position.x = -pointerX * 0.14 - realmSpreadX;
      rapunzelMesh.position.y = pointerY * 0.1 + scrollShiftY * 0.92;

      // Reino Alicia (derecha)
      aliceMesh.position.x = -pointerX * 0.18 + realmSpreadX;
      aliceMesh.position.y = pointerY * 0.12 + scrollShiftY * 1.12;

      // Actualizar linternas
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

      // Actualizar cartas de Alicia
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

      // Actualizar partículas de polvo estelar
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

      renderer.render(scene, camera);
    };

    renderFrame(0, 0.016);
    contextLost = false;
    document.documentElement.classList.add("has-bg-3d");

    let rafId = 0;
    let lastTime = performance.now();
    let localDisposed = false;

    const animate = (now: number) => {
      if (localDisposed || document.hidden || contextLost) {
        rafId = 0;
        return;
      }
      const rawDt = (now - lastTime) * 0.001;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      renderFrame(now * 0.001, dt);
      rafId = window.requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (localDisposed || rafId || document.hidden || contextLost) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(animate);
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      stopLoop();
      document.documentElement.classList.remove("has-bg-3d");
    };

    const onContextRestored = () => {
      if (wakeRecoveryTimer) {
        window.clearTimeout(wakeRecoveryTimer);
        wakeRecoveryTimer = 0;
      }
      if (rebuildAttempts >= MAX_REBUILD_ATTEMPTS) return;
      rebuildAttempts += 1;
      dispose();
      activeScene = mountScene(targetCanvas);
      activeScene?.startLoop();
    };

    targetCanvas.addEventListener("webglcontextlost", onContextLost);
    targetCanvas.addEventListener("webglcontextrestored", onContextRestored);

    const dispose = () => {
      if (localDisposed) return;
      localDisposed = true;
      stopLoop();
      targetCanvas.removeEventListener("webglcontextlost", onContextLost);
      targetCanvas.removeEventListener("webglcontextrestored", onContextRestored);

      skyGeo.dispose();
      skyMat.dispose();
      realmGeo.dispose();
      rapunzelMat.dispose();
      aliceMat.dispose();
      lanternGeo.dispose();
      lanterns.forEach((l) => l.material.dispose());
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

      renderer.dispose();
    };

    return { startLoop, stopLoop, applySize, dispose };
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerleave", onPointerLeave, { passive: true });
  window.addEventListener("scroll", updateScrollTarget, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  const recoverOnWake = () => {
    if (!contextLost || rebuildAttempts >= MAX_REBUILD_ATTEMPTS) return;
    rebuildAttempts += 1;
    activeScene?.dispose();
    activeCanvas = replaceCanvas(activeCanvas);
    activeScene = mountScene(activeCanvas);
    activeScene?.startLoop();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (wakeRecoveryTimer) {
        window.clearTimeout(wakeRecoveryTimer);
        wakeRecoveryTimer = 0;
      }
      activeScene?.stopLoop();
      return;
    }

    if (contextLost && rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
      if (wakeRecoveryTimer) window.clearTimeout(wakeRecoveryTimer);
      wakeRecoveryTimer = window.setTimeout(() => {
        wakeRecoveryTimer = 0;
        recoverOnWake();
      }, 220);
    } else {
      activeScene?.applySize(false);
      activeScene?.startLoop();
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    if (contextLost && rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
      recoverOnWake();
    } else {
      activeScene?.applySize(true);
      activeScene?.startLoop();
    }
  });

  activeScene = mountScene(activeCanvas);
  if (!activeScene) {
    markBg3DReady();
    return;
  }

  markBg3DReady();
  activeScene.startLoop();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void initBg3DScene());
} else {
  void initBg3DScene();
}
