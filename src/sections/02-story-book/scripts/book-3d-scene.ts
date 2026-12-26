import * as THREE from "three";
import { clamp01, easeInOutCubic, easeOutCubic, lerp } from "@shared/utils/math";
import { getIdleCameraZ, getReadingCameraPose } from "./book-3d-camera";
import {
  BLOCK_SPINE_INSET,
  COVER_H,
  COVER_THICK,
  COVER_W,
  HALF_THICK,
  INK_REVEAL_DURATION,
  LEVEL_DURATION,
  OPEN_DURATION,
  PAGE_H,
  PAGE_W,
} from "./book-3d-constants";
import {
  createArchedPageGeometry,
  createDoubleSidedCurlSheet,
  createMagicEnvironment,
  createMagicParticlesRig,
  createSilkRibbonRig,
  updateOpeningPageCurl,
  updateScrollPageCurl,
  updateSpineGeometry,
  type MagicParticlesRig,
  type OpeningPageState,
  type ScrollPageState,
  type SilkRibbonRig,
} from "./book-3d-geometry";
import {
  loadBookTextureBundle,
  type BookTextureBundle,
  type BookTextureUrls,
} from "./book-3d-textures";

export type BookSceneMode = "idle" | "leveling" | "opening" | "reading";

export interface MagicBook3DOptions {
  canvas: HTMLCanvasElement;
  textures: BookTextureUrls;
  onProgress?: (fraction: number) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class MagicBook3D {
  private readonly canvas: HTMLCanvasElement;
  private readonly onContextLost?: () => void;
  private readonly onContextRestored?: () => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly bundle: BookTextureBundle;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly bookRoot = new THREE.Group();
  private readonly bookAssembly = new THREE.Group();
  private readonly frontCoverPivot = new THREE.Group();
  private readonly leftBlockPivot = new THREE.Group();
  private readonly leftPageInkMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly spineMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly ribbonRig: SilkRibbonRig;
  private readonly particlesRig: MagicParticlesRig;
  private readonly spineLight: THREE.PointLight;

  private readonly openingPages: OpeningPageState[] = [];
  private readonly scrollPages: ScrollPageState[] = [];

  private mode: BookSceneMode = "idle";
  private externalPaused = false;
  private tabHidden = typeof document !== "undefined" ? document.hidden : false;
  private contextLost = false;
  private disposed = false;
  private rafId = 0;
  private clockStart = 0;
  private lastFrameTime = 0;
  private stageStartTime = 0;

  private viewW = 390;
  private viewH = 844;
  private hasMeasuredRealSize = false;

  private targetPointerX = 0;
  private targetPointerY = 0;
  private pointerX = 0;
  private pointerY = 0;

  private levelFromPosY = 0.14;
  private levelFromRotX = 0;
  private levelFromRotY = 0;
  private levelFromRotZ = 0;
  private levelFromCamPos = new THREE.Vector3();

  private targetScrollProgress = 0;
  private currentScrollProgress = 0;

  private inkRevealActive = false;
  private inkRevealStart = 0;
  private inkRevealResolve: (() => void) | null = null;

  private openResolve: (() => void) | null = null;
  private readonly tmpLookAt = new THREE.Vector3();

  private readonly boundResize: () => void;
  private readonly boundPointerMove: (event: PointerEvent) => void;
  private readonly boundPointerLeave: () => void;
  private readonly boundVisibilityChange: () => void;
  private readonly boundContextLost: (event: Event) => void;
  private readonly boundContextRestored: () => void;

  private constructor(
    canvas: HTMLCanvasElement,
    renderer: THREE.WebGLRenderer,
    bundle: BookTextureBundle,
    envRT: THREE.WebGLRenderTarget,
    options: MagicBook3DOptions
  ) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.bundle = bundle;
    this.envRT = envRT;
    this.onContextLost = options.onContextLost;
    this.onContextRestored = options.onContextRestored;

    this.scene = new THREE.Scene();
    this.scene.environment = envRT.texture;
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);

    // Dual-realm lighting: warm Rapunzel gold key + cool Alice sky rim + right edge light
    this.scene.add(new THREE.AmbientLight(0xf3ebff, 1.05));

    const keyLight = new THREE.DirectionalLight(0xffe4b3, 1.85);
    keyLight.position.set(2.8, 3.5, 5.4);
    this.scene.add(keyLight);

    const pageEdgeLight = new THREE.DirectionalLight(0xffe6b3, 1.35);
    pageEdgeLight.position.set(4.5, 0.9, 2.2);
    this.scene.add(pageEdgeLight);

    const rimLight = new THREE.DirectionalLight(0x88e4ff, 0.95);
    rimLight.position.set(-3.4, 1.4, 3.2);
    this.scene.add(rimLight);

    this.spineLight = new THREE.PointLight(0xf5c767, 0.25, 6.5, 1.6);
    this.spineLight.position.set(0, 0.15, 1.5);
    this.scene.add(this.spineLight);

    const darkLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x33194e,
      roughness: 0.72,
      metalness: 0.1,
    });

    const innerSpineShadowMat = new THREE.MeshStandardMaterial({
      color: 0x6f5b43,
      roughness: 0.96,
      metalness: 0.0,
    });

    const pageEdgesMat = new THREE.MeshStandardMaterial({
      map: bundle.pageEdges,
      roughness: 0.4,
      metalness: 0.48,
      envMapIntensity: 1.35,
    });

    const blankPageMat = new THREE.MeshStandardMaterial({
      map: bundle.blankPage,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.4,
    });

    const rightPageDecorMat = new THREE.MeshStandardMaterial({
      map: bundle.rightPageDecor,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });

    const frontCoverOuterMat = new THREE.MeshStandardMaterial({
      map: bundle.frontCover,
      bumpMap: bundle.frontCoverPbr.bumpMap,
      bumpScale: 0.032,
      roughnessMap: bundle.frontCoverPbr.roughnessMap,
      roughness: 0.76,
      metalnessMap: bundle.frontCoverPbr.metalnessMap,
      metalness: 0.9,
      envMapIntensity: 1.3,
    });

    const innerCoverMat = new THREE.MeshStandardMaterial({
      map: bundle.innerCover,
      bumpMap: bundle.innerCoverPbr.bumpMap,
      bumpScale: 0.022,
      roughnessMap: bundle.innerCoverPbr.roughnessMap,
      roughness: 0.78,
      metalnessMap: bundle.innerCoverPbr.metalnessMap,
      metalness: 0.82,
      envMapIntensity: 1.2,
    });

    const spineMat = new THREE.MeshStandardMaterial({
      map: bundle.spine,
      bumpMap: bundle.spinePbr.bumpMap,
      bumpScale: 0.028,
      roughnessMap: bundle.spinePbr.roughnessMap,
      roughness: 0.74,
      metalnessMap: bundle.spinePbr.metalnessMap,
      metalness: 0.88,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    });

    // 1. Fixed back cover (right side)
    const backCoverMesh = new THREE.Mesh(
      new THREE.BoxGeometry(COVER_W, COVER_H, COVER_THICK),
      [
        darkLeatherMat,
        darkLeatherMat,
        darkLeatherMat,
        darkLeatherMat,
        innerCoverMat,
        darkLeatherMat,
      ]
    );
    backCoverMesh.position.set(COVER_W / 2, 0, -(HALF_THICK + COVER_THICK / 2));
    this.bookAssembly.add(backCoverMesh);

    // 2. Fixed right page block inset under the curved spine so text is never clipped
    const innerBlockW = PAGE_W - BLOCK_SPINE_INSET;
    const blockDepth = HALF_THICK - 0.024;
    const rightBlockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(innerBlockW, PAGE_H, blockDepth),
      [
        pageEdgesMat,
        innerSpineShadowMat,
        pageEdgesMat,
        pageEdgesMat,
        blankPageMat,
        blankPageMat,
      ]
    );
    rightBlockMesh.position.set(
      BLOCK_SPINE_INSET + innerBlockW / 2,
      0,
      -(HALF_THICK + 0.024) / 2
    );
    this.bookAssembly.add(rightBlockMesh);

    // Final illustrated right page (Alice + parents invitation)
    const rightPageMesh = new THREE.Mesh(
      createArchedPageGeometry(PAGE_W, PAGE_H, false),
      new THREE.MeshStandardMaterial({
        map: bundle.rightPageFull,
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.35,
      })
    );
    rightPageMesh.position.set(PAGE_W / 2, 0, 0.002);
    this.bookAssembly.add(rightPageMesh);

    // 3. Pivoting left page block
    const leftBlockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(innerBlockW, PAGE_H, blockDepth),
      [
        pageEdgesMat,
        innerSpineShadowMat,
        pageEdgesMat,
        pageEdgesMat,
        rightPageDecorMat,
        blankPageMat,
      ]
    );
    leftBlockMesh.position.set(
      BLOCK_SPINE_INSET + innerBlockW / 2,
      0,
      (HALF_THICK + 0.024) / 2
    );
    this.leftBlockPivot.add(leftBlockMesh);

    // Base illustrated left page (clean Rapunzel floral frame)
    const leftPageBaseMesh = new THREE.Mesh(
      createArchedPageGeometry(PAGE_W, PAGE_H, true),
      new THREE.MeshStandardMaterial({
        map: bundle.leftPageBase,
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.35,
      })
    );
    leftPageBaseMesh.position.set(PAGE_W / 2, 0, -0.002);
    leftPageBaseMesh.rotation.y = Math.PI;
    this.leftBlockPivot.add(leftPageBaseMesh);

    // Enchanted ink overlay revealed on the left page
    this.leftPageInkMesh = new THREE.Mesh(
      createArchedPageGeometry(PAGE_W, PAGE_H, true),
      new THREE.MeshStandardMaterial({
        map: bundle.leftPageInk,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.25,
      })
    );
    this.leftPageInkMesh.position.set(PAGE_W / 2, 0, -0.006);
    this.leftPageInkMesh.rotation.y = Math.PI;
    this.leftBlockPivot.add(this.leftPageInkMesh);
    this.bookAssembly.add(this.leftBlockPivot);

    // 4. Pivoting front cover
    const frontCoverMesh = new THREE.Mesh(
      new THREE.BoxGeometry(COVER_W, COVER_H, COVER_THICK),
      [
        darkLeatherMat,
        darkLeatherMat,
        darkLeatherMat,
        darkLeatherMat,
        frontCoverOuterMat,
        innerCoverMat,
      ]
    );
    frontCoverMesh.position.set(COVER_W / 2, 0, HALF_THICK + COVER_THICK / 2);
    this.frontCoverPivot.add(frontCoverMesh);
    this.bookAssembly.add(this.frontCoverPivot);

    // 5. Morphable curved spine
    const spineGeo = new THREE.PlaneGeometry(HALF_THICK * 2 + COVER_THICK * 2, COVER_H, 12, 1);
    this.spineMesh = new THREE.Mesh(spineGeo, spineMat);
    this.bookAssembly.add(this.spineMesh);
    updateSpineGeometry(this.spineMesh, 0);

    // 6. Three double-sided decorated sheets turned during the initial opening
    const openWindows: [number, number][] = [
      [0.2, 0.56],
      [0.33, 0.69],
      [0.46, 0.82],
    ];
    openWindows.forEach(([windowStart, windowEnd], index) => {
      const sheet = createDoubleSidedCurlSheet(bundle.rightPageDecor, bundle.leftPageBase);
      sheet.group.visible = false;
      this.bookAssembly.add(sheet.group);
      this.openingPages.push({
        ...sheet,
        windowStart,
        windowEnd,
        zOffset: 0.02 + index * 0.013,
      });
    });

    // 7. Two full-bleed illustrated scroll sheets (4 reading stops: 0, 1/3, 2/3, 1)
    const scrollConfigs: [number, number, number, number, THREE.Texture, THREE.Texture][] = [
      [0.04, 0.3, 0.018, 0.015, bundle.illusRapunzelPage, bundle.illusKingdomRapunzelPage],
      [0.37, 0.63, 0.011, 0.022, bundle.illusAlicePage, bundle.illusKingdomAlicePage],
    ];
    scrollConfigs.forEach(([windowStart, windowEnd, restZRight, restZLeft, frontTex, backTex]) => {
      const sheet = createDoubleSidedCurlSheet(frontTex, backTex);
      sheet.group.visible = false;
      this.bookAssembly.add(sheet.group);
      this.scrollPages.push({
        ...sheet,
        windowStart,
        windowEnd,
        restZRight,
        restZLeft,
      });
    });

    // 8. Golden silk ribbon bookmark exclusive to the Rapunzel side
    this.ribbonRig = createSilkRibbonRig(bundle.ribbon);
    this.bookAssembly.add(this.ribbonRig.mesh);

    this.bookAssembly.position.set(-COVER_W / 2, 0, 0);
    this.bookRoot.add(this.bookAssembly);
    this.scene.add(this.bookRoot);

    // 9. Ambient 3D sparkle particles
    this.particlesRig = createMagicParticlesRig();
    this.scene.add(this.particlesRig.points);

    this.boundResize = () => this.resize();
    this.boundPointerMove = (e) => {
      if (this.mode !== "idle" && this.mode !== "reading") return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.targetPointerX = Math.max(-1, Math.min(1, nx));
      this.targetPointerY = Math.max(-1, Math.min(1, ny));
    };
    this.boundPointerLeave = () => {
      this.targetPointerX = 0;
      this.targetPointerY = 0;
    };
    this.boundVisibilityChange = () => {
      this.tabHidden = document.hidden;
      this.syncLoopState();
    };
    this.boundContextLost = (event) => {
      event.preventDefault();
      this.contextLost = true;
      this.stopLoop();
      this.onContextLost?.();
    };
    this.boundContextRestored = () => {
      this.contextLost = false;
      this.onContextRestored?.();
    };

    window.addEventListener("resize", this.boundResize, { passive: true });
    window.addEventListener("pointermove", this.boundPointerMove, { passive: true });
    window.addEventListener("pointerleave", this.boundPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", this.boundVisibilityChange);
    this.canvas.addEventListener("webglcontextlost", this.boundContextLost, false);
    this.canvas.addEventListener("webglcontextrestored", this.boundContextRestored, false);

    this.resize();
    this.camera.position.set(0, 0, getIdleCameraZ(this.camera));
    this.camera.lookAt(0, 0, 0);

    this.clockStart = performance.now();
    this.lastFrameTime = this.clockStart;
    this.syncLoopState();
  }

  static async create(options: MagicBook3DOptions): Promise<MagicBook3D> {
    const renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setClearColor(0x000000, 0);

    const envRT = createMagicEnvironment(renderer);

    try {
      const bundle = await loadBookTextureBundle(
        options.textures,
        renderer.capabilities.getMaxAnisotropy(),
        options.onProgress
      );
      return new MagicBook3D(options.canvas, renderer, bundle, envRT, options);
    } catch (error) {
      envRT.dispose();
      renderer.dispose();
      throw error;
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement ?? this.canvas;
    const rect = parent.getBoundingClientRect();
    const rawW = Math.round(rect.width);
    const rawH = Math.round(rect.height);
    const width = Math.max(240, rawW);
    const height = Math.max(360, rawH);

    // Ignore minor mobile URL-bar height shifts to prevent camera jumps
    if (
      this.hasMeasuredRealSize &&
      rawW > 0 &&
      rawH > 0 &&
      Math.abs(width - this.viewW) < 2 &&
      Math.abs(height - this.viewH) < 120
    ) {
      return;
    }

    if (rawW > 0 && rawH > 0) {
      this.hasMeasuredRealSize = true;
    }

    this.viewW = width;
    this.viewH = height;

    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    if (this.mode === "idle") {
      this.camera.position.set(0, 0, getIdleCameraZ(this.camera));
      this.camera.lookAt(0, 0, 0);
      this.renderer.render(this.scene, this.camera);
    } else if (this.mode === "reading") {
      const elapsed = (performance.now() - this.clockStart) / 1000;
      this.applyReadingPose(this.currentScrollProgress, elapsed);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private isEffectivelyPaused(): boolean {
    return this.externalPaused || this.tabHidden || this.contextLost;
  }

  private syncLoopState(): void {
    if (this.disposed || this.isEffectivelyPaused()) {
      this.stopLoop();
      return;
    }
    this.lastFrameTime = performance.now();
    this.startLoop();
  }

  public setScrollProgress(progress: number, immediate = false): void {
    this.targetScrollProgress = clamp01(progress);
    if (immediate) {
      this.currentScrollProgress = this.targetScrollProgress;
    } else if (this.mode === "reading" && !this.isEffectivelyPaused()) {
      this.currentScrollProgress = lerp(this.currentScrollProgress, this.targetScrollProgress, 0.35);
    }
  }

  public setPaused(paused: boolean): void {
    if (this.disposed || this.externalPaused === paused) return;
    this.externalPaused = paused;
    this.syncLoopState();
  }

  public snapToReading(progress: number): void {
    const clamped = clamp01(progress);
    this.mode = "reading";
    this.targetScrollProgress = clamped;
    this.currentScrollProgress = clamped;
    for (const page of this.openingPages) {
      page.group.visible = false;
    }
    updateSpineGeometry(this.spineMesh, 1);
    this.leftPageInkMesh.material.opacity = 1;
    this.inkRevealActive = false;
    const elapsed = (performance.now() - this.clockStart) / 1000;
    this.applyReadingPose(clamped, elapsed);
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public revealInk(): Promise<void> {
    if (this.leftPageInkMesh.material.opacity >= 0.99) {
      return Promise.resolve();
    }
    this.inkRevealActive = true;
    this.inkRevealStart = performance.now();
    if (this.externalPaused) {
      this.setPaused(false);
    }
    return new Promise<void>((resolve) => {
      this.inkRevealResolve = resolve;
    });
  }

  public open(): Promise<void> {
    if (this.mode === "reading") return Promise.resolve();
    if (this.mode === "leveling" || this.mode === "opening") {
      return new Promise<void>((resolve) => {
        const prev = this.openResolve;
        this.openResolve = () => {
          prev?.();
          resolve();
        };
      });
    }

    this.targetPointerX = 0;
    this.targetPointerY = 0;
    this.levelFromPosY = this.bookRoot.position.y;
    this.levelFromRotX = this.bookRoot.rotation.x;
    this.levelFromRotY = this.bookRoot.rotation.y;
    this.levelFromRotZ = this.bookRoot.rotation.z;
    this.levelFromCamPos.copy(this.camera.position);

    this.mode = "leveling";
    this.stageStartTime = performance.now();
    if (this.externalPaused) {
      this.setPaused(false);
    }

    return new Promise<void>((resolve) => {
      this.openResolve = resolve;
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener("resize", this.boundResize);
    window.removeEventListener("pointermove", this.boundPointerMove);
    window.removeEventListener("pointerleave", this.boundPointerLeave);
    document.removeEventListener("visibilitychange", this.boundVisibilityChange);
    this.canvas.removeEventListener("webglcontextlost", this.boundContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.boundContextRestored);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });

    this.particlesRig.texture.dispose();
    this.envRT.dispose();
    this.bundle.dispose();
    this.renderer.dispose();
  }

  private applyReadingPose(progress: number, elapsed = 0): void {
    const camPose = getReadingCameraPose(this.camera, this.viewH, progress);
    const panP = easeInOutCubic(clamp01((progress - 0.67) / 0.33));
    this.camera.position.set(camPose.x, camPose.y, camPose.z);

    // Subtle breathing motion and gentle reading parallax
    const breathY = Math.sin(elapsed * 1.15) * 0.025;
    const swayX = Math.cos(elapsed * 0.65) * 0.015 + this.pointerY * 0.026;
    const swayY = Math.sin(elapsed * 0.72) * 0.02 + this.pointerX * 0.045;
    const swayZ = Math.sin(elapsed * 0.55) * 0.008;

    this.bookRoot.position.set(0, breathY, 0);
    this.bookRoot.rotation.set(
      0.028 + Math.sin(panP * Math.PI) * 0.028 + swayX,
      lerp(0.115, -0.115, panP) + swayY,
      swayZ
    );

    this.tmpLookAt.set(camPose.x, camPose.y - 0.02, 0);
    this.camera.lookAt(this.tmpLookAt);

    this.bookAssembly.position.x = 0;
    this.frontCoverPivot.rotation.y = -Math.PI * 0.985;
    this.leftBlockPivot.rotation.y = -Math.PI;

    // Fade out the golden ribbon once the first illustrated page flips over it
    this.ribbonRig.mesh.material.opacity = clamp01(1 - (progress - 0.16) / 0.12);
    this.ribbonRig.updateWave(elapsed, progress);
    this.spineLight.intensity = 0.42;

    for (const page of this.scrollPages) {
      updateScrollPageCurl(page, progress);
    }
  }

  private startLoop(): void {
    if (this.rafId || this.disposed) return;
    const tick = (now: number) => {
      if (this.disposed || this.isEffectivelyPaused()) {
        this.rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      const elapsed = (now - this.clockStart) / 1000;

      if (this.inkRevealActive) {
        const inkT = clamp01((now - this.inkRevealStart) / (INK_REVEAL_DURATION * 1000));
        this.leftPageInkMesh.material.opacity = easeOutCubic(inkT);
        if (inkT >= 1) {
          this.inkRevealActive = false;
          const resolveInk = this.inkRevealResolve;
          this.inkRevealResolve = null;
          resolveInk?.();
        }
      }

      if (this.mode === "idle") {
        const pLerp = 1 - Math.exp(-dt * 5.5);
        this.pointerX = lerp(this.pointerX, this.targetPointerX, pLerp);
        this.pointerY = lerp(this.pointerY, this.targetPointerY, pLerp);

        this.bookRoot.position.set(0, Math.sin(elapsed * 1.45) * 0.08 + 0.16, 0);
        this.bookRoot.rotation.set(
          Math.cos(elapsed * 0.72) * 0.045 + this.pointerY * 0.1,
          Math.sin(elapsed * 0.82) * 0.15 + 0.06 + this.pointerX * 0.2,
          Math.sin(elapsed * 0.65) * 0.014
        );

        this.camera.position.set(0, 0, getIdleCameraZ(this.camera));
        this.camera.lookAt(0, 0, 0);
        this.particlesRig.update(elapsed, 0);
      } else if (this.mode === "leveling") {
        const t = clamp01((now - this.stageStartTime) / (LEVEL_DURATION * 1000));
        const e = easeOutCubic(t);
        const idleCamZ = getIdleCameraZ(this.camera);

        this.bookRoot.position.y = lerp(this.levelFromPosY, 0.04, e);
        this.bookRoot.rotation.set(
          lerp(this.levelFromRotX, 0.04, e),
          lerp(this.levelFromRotY, 0, e),
          lerp(this.levelFromRotZ, 0, e)
        );
        this.camera.position.set(
          lerp(this.levelFromCamPos.x, 0, e),
          lerp(this.levelFromCamPos.y, 0, e),
          lerp(this.levelFromCamPos.z, idleCamZ, e)
        );
        this.camera.lookAt(0, 0, 0);
        this.spineLight.intensity = lerp(0.25, 0.9, e);
        this.particlesRig.update(elapsed, e * 0.25);

        if (t >= 1) {
          this.mode = "opening";
          this.stageStartTime = now;
        }
      } else if (this.mode === "opening") {
        const t = clamp01((now - this.stageStartTime) / (OPEN_DURATION * 1000));

        const coverP = easeInOutCubic(clamp01(t / 0.42));
        this.frontCoverPivot.rotation.y = -coverP * Math.PI * 0.985;
        this.bookAssembly.position.x = lerp(-COVER_W / 2, 0, coverP);
        updateSpineGeometry(this.spineMesh, coverP);

        const leftBlockP = easeInOutCubic(clamp01((t - 0.14) / 0.46));
        this.leftBlockPivot.rotation.y = -leftBlockP * Math.PI;

        for (const page of this.openingPages) {
          const span = page.windowEnd - page.windowStart;
          updateOpeningPageCurl(page, (t - page.windowStart) / span);
        }

        if (t >= 0.72) {
          for (const page of this.scrollPages) {
            updateScrollPageCurl(page, 0);
          }
        }

        this.ribbonRig.mesh.material.opacity = easeOutCubic(clamp01((t - 0.68) / 0.26));
        this.ribbonRig.updateWave(elapsed, 0);

        const idleCamZ = getIdleCameraZ(this.camera);
        const readStart = getReadingCameraPose(this.camera, this.viewH, 0);
        const wideZ = Math.max(idleCamZ * 1.25, readStart.z * 1.32);

        if (t < 0.5) {
          const p1 = easeInOutCubic(t / 0.5);
          this.camera.position.set(0, lerp(0, -0.32, p1), lerp(idleCamZ, wideZ, p1));
          this.bookRoot.position.y = lerp(0.04, 0.02, p1);
          this.bookRoot.rotation.set(lerp(0.04, 0.14, p1), lerp(0, 0.06, p1), 0);
          this.tmpLookAt.set(0, lerp(0, 0.04, p1), 0);
          this.camera.lookAt(this.tmpLookAt);
        } else {
          const p2 = easeInOutCubic((t - 0.5) / 0.5);
          this.camera.position.set(
            lerp(0, readStart.x, p2),
            lerp(-0.32, readStart.y, p2),
            lerp(wideZ, readStart.z, p2)
          );
          this.bookRoot.position.y = lerp(0.02, 0, p2);
          this.bookRoot.rotation.set(lerp(0.14, 0.028, p2), lerp(0.06, 0.115, p2), 0);
          this.tmpLookAt.set(
            lerp(0, readStart.x, p2),
            lerp(0.04, readStart.y - 0.02, p2),
            0
          );
          this.camera.lookAt(this.tmpLookAt);
        }

        const burst = Math.sin(t * Math.PI);
        this.spineLight.intensity = 0.4 + burst * 1.25;
        this.particlesRig.update(elapsed, burst);

        if (t >= 1) {
          for (const page of this.openingPages) {
            page.group.visible = false;
          }
          updateSpineGeometry(this.spineMesh, 1);
          this.mode = "reading";
          this.currentScrollProgress = 0;
          this.targetScrollProgress = 0;
          this.applyReadingPose(0, elapsed);

          const done = this.openResolve;
          this.openResolve = null;
          done?.();
        }
      } else {
        const pLerp = 1 - Math.exp(-dt * 4.2);
        this.pointerX = lerp(this.pointerX, this.targetPointerX, pLerp);
        this.pointerY = lerp(this.pointerY, this.targetPointerY, pLerp);

        const sLerp = 1 - Math.exp(-dt * 11);
        this.currentScrollProgress = lerp(
          this.currentScrollProgress,
          this.targetScrollProgress,
          sLerp
        );
        this.applyReadingPose(this.currentScrollProgress, elapsed);
        this.particlesRig.update(elapsed, 0.1);
      }

      this.renderer.render(this.scene, this.camera);
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }
}
