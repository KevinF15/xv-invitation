import * as THREE from "three";
import { dispatchAppEvent } from "@shared/types/events";
import { isSaveDataEnabled, onDomReady, prefersReducedMotion } from "@shared/utils/dom";
import { loadImage } from "@shared/utils/image-loader";
import { clamp } from "@shared/utils/math";
import { createWebGLLifecycle, replaceCanvasElement } from "@shared/utils/webgl-recovery";
import { createBg3DLayers, type Bg3DAspects, type Bg3DImages } from "./bg-3d-layers";
import { getImageAspect } from "./bg-3d-textures";

interface ActiveBgScene {
  startLoop: () => void;
  stopLoop: () => void;
  applySize: (force?: boolean) => void;
  dispose: () => void;
}

function markBg3DReady(): void {
  window.__xvBg3DReady = true;
  dispatchAppEvent("xv:bg-3d-ready");
}

async function initBg3DScene(): Promise<void> {
  const canvas = document.getElementById("shell-bg-3d-canvas") as HTMLCanvasElement | null;
  if (!canvas || prefersReducedMotion() || isSaveDataEnabled()) {
    markBg3DReady();
    return;
  }

  const { sky, rapunzel, alice, lantern, card } = canvas.dataset;
  if (!sky || !rapunzel || !alice || !lantern || !card) {
    markBg3DReady();
    return;
  }

  let images: Bg3DImages;
  try {
    const [skyImg, rapunzelImg, aliceImg, lanternImg, cardImg] = await Promise.all([
      loadImage(sky),
      loadImage(rapunzel),
      loadImage(alice),
      loadImage(lantern),
      loadImage(card),
    ]);
    images = { skyImg, rapunzelImg, aliceImg, lanternImg, cardImg };
  } catch {
    markBg3DReady();
    return;
  }

  const aspects: Bg3DAspects = {
    skyAspect: getImageAspect(images.skyImg, 9 / 16),
    rapunzelAspect: getImageAspect(images.rapunzelImg, 9 / 16),
    aliceAspect: getImageAspect(images.aliceImg, 9 / 16),
    lanternAspect: getImageAspect(images.lanternImg, 1),
    cardAspect: getImageAspect(images.cardImg, 3 / 4),
  };

  let activeCanvas = canvas;
  const maxRebuildAttempts = 3;
  let rebuildAttempts = 0;
  let contextLost = false;
  let activeScene: ActiveBgScene | null = null;

  // Shared pointer and scroll state registered once
  let targetPointerX = 0;
  let targetPointerY = 0;
  let targetScroll = 0;

  const updateScrollTarget = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = clamp(window.scrollY / maxScroll, 0, 1);
  };
  updateScrollTarget();

  const onPointerMove = (event: PointerEvent) => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    targetPointerX = clamp((event.clientX / width) * 2 - 1, -1, 1);
    targetPointerY = clamp((event.clientY / height) * 2 - 1, -1, 1);
  };

  const onPointerLeave = () => {
    targetPointerX = 0;
    targetPointerY = 0;
  };

  const onResize = () => {
    activeScene?.applySize(false);
  };

  let lifecycle = createWebGLLifecycle({
    wakeDelayMs: 220,
    isContextLost: () => contextLost,
    canRecover: () => rebuildAttempts < maxRebuildAttempts,
    onRecover: (shouldReplaceCanvas) => {
      rebuildAttempts += 1;
      activeScene?.dispose();
      if (shouldReplaceCanvas) {
        activeCanvas = replaceCanvasElement(activeCanvas);
      }
      activeScene = mountScene(activeCanvas);
      activeScene?.startLoop();
    },
    onHidden: () => {
      activeScene?.stopLoop();
    },
    onVisible: () => {
      activeScene?.applySize(false);
      activeScene?.startLoop();
    },
    onPageShow: () => {
      activeScene?.applySize(true);
      activeScene?.startLoop();
    },
  });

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
      return { width: height * camera.aspect, height };
    };

    const layers = createBg3DLayers(scene, images, aspects, getFrustumSizeAtZ);

    // Ignore minor mobile URL-bar height changes to prevent jitter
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
      layers.fitPlanes();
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
      layers.update(timeSec, dt, pointerX, pointerY, scrollProgress);
      renderer.render(scene, camera);
    };

    renderFrame(0, 0.016);
    contextLost = false;
    document.documentElement.classList.add("has-bg-3d");

    let rafId = 0;
    let lastTime = performance.now();
    let localDisposed = false;

    const animateFrame = (now: number) => {
      if (localDisposed || document.hidden || contextLost) {
        rafId = 0;
        return;
      }
      const rawDt = (now - lastTime) * 0.001;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      renderFrame(now * 0.001, dt);
      rafId = window.requestAnimationFrame(animateFrame);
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
      rafId = window.requestAnimationFrame(animateFrame);
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      stopLoop();
      document.documentElement.classList.remove("has-bg-3d");
    };

    const onContextRestored = () => {
      lifecycle.clearWakeTimer();
      if (rebuildAttempts >= maxRebuildAttempts) return;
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
      layers.dispose();
      renderer.dispose();
    };

    return { startLoop, stopLoop, applySize, dispose };
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerleave", onPointerLeave, { passive: true });
  window.addEventListener("scroll", updateScrollTarget, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  activeScene = mountScene(activeCanvas);
  if (!activeScene) {
    lifecycle.dispose();
    markBg3DReady();
    return;
  }

  markBg3DReady();
  activeScene.startLoop();
}

onDomReady(() => void initBg3DScene());
