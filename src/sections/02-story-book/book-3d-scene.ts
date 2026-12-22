import * as THREE from "three";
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

const COVER_W = 2.04;
const COVER_H = 2.96;
const COVER_THICK = 0.068;
const PAGE_W = 2.0;
const PAGE_H = 2.86;
const HALF_THICK = 0.195;
const SPINE_DEPTH = HALF_THICK * 2 + COVER_THICK * 2;
const BLOCK_SPINE_INSET = 0.028;

const LEVEL_DURATION = 0.35;
const OPEN_DURATION = 2.85;
const INK_REVEAL_DURATION = 0.78;

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function pageArchHeight(uFromSpine: number): number {
  return -0.022 * Math.pow(1 - uFromSpine, 2.2) + Math.sin(uFromSpine * Math.PI) * 0.026;
}

function createArchedPageGeometry(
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

function createMagicEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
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

interface DoubleSidedCurlSheet {
  group: THREE.Group;
  frontMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  backMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  baseX: Float32Array;
  baseY: Float32Array;
}

interface OpeningPageState extends DoubleSidedCurlSheet {
  windowStart: number;
  windowEnd: number;
  zOffset: number;
}

interface ScrollPageState extends DoubleSidedCurlSheet {
  windowStart: number;
  windowEnd: number;
  restZRight: number;
  restZLeft: number;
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
  private readonly ribbonMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly ribbonBaseX: Float32Array;
  private readonly ribbonBaseY: Float32Array;
  private readonly ribbonBaseZ: Float32Array;
  private readonly ribbonNormY: Float32Array;
  private readonly spineLight: THREE.PointLight;

  private readonly openingPages: OpeningPageState[] = [];
  private readonly scrollPages: ScrollPageState[] = [];
  private readonly particles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly particleBasePos: Float32Array;
  private readonly particlePhases: Float32Array;
  private readonly particleTexture: THREE.CanvasTexture;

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

    // Iluminación viva Rapunzel (dorado) + Alicia (celeste) + canto derecho
    const ambient = new THREE.AmbientLight(0xf3ebff, 1.05);
    this.scene.add(ambient);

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

    // 1. Contratapa fija (lado derecho)
    const backCoverGeo = new THREE.BoxGeometry(COVER_W, COVER_H, COVER_THICK);
    const backCoverMesh = new THREE.Mesh(backCoverGeo, [
      darkLeatherMat,
      darkLeatherMat,
      darkLeatherMat,
      darkLeatherMat,
      innerCoverMat,
      darkLeatherMat,
    ]);
    backCoverMesh.position.set(COVER_W / 2, 0, -(HALF_THICK + COVER_THICK / 2));
    this.bookAssembly.add(backCoverMesh);

    // 2. Bloque de hojas derecho (fijo, retraído bajo la curva del lomo para no cortar el texto)
    const innerBlockW = PAGE_W - BLOCK_SPINE_INSET;
    const blockDepth = HALF_THICK - 0.024;
    const rightBlockGeo = new THREE.BoxGeometry(innerBlockW, PAGE_H, blockDepth);
    const rightBlockMesh = new THREE.Mesh(rightBlockGeo, [
      pageEdgesMat,
      innerSpineShadowMat,
      pageEdgesMat,
      pageEdgesMat,
      blankPageMat,
      blankPageMat,
    ]);
    rightBlockMesh.position.set(BLOCK_SPINE_INSET + innerBlockW / 2, 0, -(HALF_THICK + 0.024) / 2);
    this.bookAssembly.add(rightBlockMesh);

    // Página ilustrada derecha final (Alicia + Invitación de los Padres)
    const rightPageGeo = createArchedPageGeometry(PAGE_W, PAGE_H, false);
    const rightPageMat = new THREE.MeshStandardMaterial({
      map: bundle.rightPageFull,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
    const rightPageMesh = new THREE.Mesh(rightPageGeo, rightPageMat);
    rightPageMesh.position.set(PAGE_W / 2, 0, 0.002);
    this.bookAssembly.add(rightPageMesh);

    // 3. Pivote de bloque izquierdo (su cara +Z usa rightPageDecor al abrirse la tapa)
    const leftBlockGeo = new THREE.BoxGeometry(innerBlockW, PAGE_H, blockDepth);
    const leftBlockMesh = new THREE.Mesh(leftBlockGeo, [
      pageEdgesMat,
      innerSpineShadowMat,
      pageEdgesMat,
      pageEdgesMat,
      rightPageDecorMat,
      blankPageMat,
    ]);
    leftBlockMesh.position.set(BLOCK_SPINE_INSET + innerBlockW / 2, 0, (HALF_THICK + 0.024) / 2);
    this.leftBlockPivot.add(leftBlockMesh);

    // Página ilustrada izquierda base (Rapunzel floral limpia)
    const leftPageBaseGeo = createArchedPageGeometry(PAGE_W, PAGE_H, true);
    const leftPageBaseMat = new THREE.MeshStandardMaterial({
      map: bundle.leftPageBase,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
    const leftPageBaseMesh = new THREE.Mesh(leftPageBaseGeo, leftPageBaseMat);
    leftPageBaseMesh.position.set(PAGE_W / 2, 0, -0.002);
    leftPageBaseMesh.rotation.y = Math.PI;
    this.leftBlockPivot.add(leftPageBaseMesh);

    // Capa de tinta encantada sobre la página izquierda
    const leftPageInkGeo = createArchedPageGeometry(PAGE_W, PAGE_H, true);
    const leftPageInkMat = new THREE.MeshStandardMaterial({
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
    });
    this.leftPageInkMesh = new THREE.Mesh(leftPageInkGeo, leftPageInkMat);
    this.leftPageInkMesh.position.set(PAGE_W / 2, 0, -0.006);
    this.leftPageInkMesh.rotation.y = Math.PI;
    this.leftBlockPivot.add(this.leftPageInkMesh);
    this.bookAssembly.add(this.leftBlockPivot);

    // 4. Pivote de tapa frontal
    const frontCoverGeo = new THREE.BoxGeometry(COVER_W, COVER_H, COVER_THICK);
    const frontCoverMesh = new THREE.Mesh(frontCoverGeo, [
      darkLeatherMat,
      darkLeatherMat,
      darkLeatherMat,
      darkLeatherMat,
      frontCoverOuterMat,
      innerCoverMat,
    ]);
    frontCoverMesh.position.set(COVER_W / 2, 0, HALF_THICK + COVER_THICK / 2);
    this.frontCoverPivot.add(frontCoverMesh);
    this.bookAssembly.add(this.frontCoverPivot);

    // 5. Lomo curvo morphable
    const spineGeo = new THREE.PlaneGeometry(SPINE_DEPTH, COVER_H, 12, 1);
    this.spineMesh = new THREE.Mesh(spineGeo, spineMat);
    this.bookAssembly.add(this.spineMesh);
    this.updateSpineGeometry(0);

    // 6. 3 hojas decoradas por ambas caras durante la apertura inicial (cero hojas en blanco)
    const openWindows: [number, number][] = [
      [0.2, 0.56],
      [0.33, 0.69],
      [0.46, 0.82],
    ];
    openWindows.forEach(([windowStart, windowEnd], index) => {
      const sheet = this.createDoubleSidedCurlSheet(bundle.rightPageDecor, bundle.leftPageBase);
      sheet.group.visible = false;
      this.bookAssembly.add(sheet.group);
      this.openingPages.push({
        ...sheet,
        windowStart,
        windowEnd,
        zOffset: 0.02 + index * 0.013,
      });
    });

    // 7. 2 hojas ilustradas a página completa (4 paradas: 0, 1/3, 2/3, 1)
    const scrollConfigs: [number, number, number, number, THREE.Texture, THREE.Texture][] = [
      [0.04, 0.3, 0.018, 0.015, bundle.illusRapunzelPage, bundle.illusKingdomRapunzelPage],
      [0.37, 0.63, 0.011, 0.022, bundle.illusAlicePage, bundle.illusKingdomAlicePage],
    ];
    scrollConfigs.forEach(([windowStart, windowEnd, restZRight, restZLeft, frontTex, backTex]) => {
      const sheet = this.createDoubleSidedCurlSheet(frontTex, backTex);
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

    // 8. Cinta de seda dorada exclusiva del lado de Rapunzel (izquierda) con brisa en la cola
    const ribbonH = PAGE_H + 0.34;
    const ribbonGeo = new THREE.PlaneGeometry(0.072, ribbonH, 4, 24);
    const rPos = ribbonGeo.attributes.position as THREE.BufferAttribute;
    this.ribbonBaseX = new Float32Array(rPos.count);
    this.ribbonBaseY = new Float32Array(rPos.count);
    this.ribbonBaseZ = new Float32Array(rPos.count);
    this.ribbonNormY = new Float32Array(rPos.count);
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
      this.ribbonBaseX[i] = bx;
      this.ribbonBaseY[i] = y;
      this.ribbonBaseZ[i] = bz;
      this.ribbonNormY[i] = norm;
    }
    ribbonGeo.computeVertexNormals();
    const ribbonMat = new THREE.MeshStandardMaterial({
      map: bundle.ribbon,
      transparent: true,
      alphaTest: 0.05,
      opacity: 0,
      roughness: 0.36,
      metalness: 0.45,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    });
    this.ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    // Posicionada del lado izquierdo (Rapunzel), se atenúa al quedar cubierta al pasar a Alicia
    this.ribbonMesh.position.set(-0.1, -0.14, 0.008);
    this.bookAssembly.add(this.ribbonMesh);

    this.bookAssembly.position.set(-COVER_W / 2, 0, 0);
    this.bookRoot.add(this.bookAssembly);
    this.scene.add(this.bookRoot);

    // 9. Partículas mágicas 3D
    const count = 64;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.particleBasePos = new Float32Array(count * 3);
    this.particlePhases = new Float32Array(count);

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
      this.particleBasePos[i * 3] = x;
      this.particleBasePos[i * 3 + 1] = y;
      this.particleBasePos[i * 3 + 2] = z;
      this.particlePhases[i] = Math.random() * Math.PI * 2;

      const c = i % 3 === 0 ? sky : i % 5 === 0 ? lilac : gold;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.particleTexture = createParticleTexture();
    const particleMat = new THREE.PointsMaterial({
      size: 0.12,
      map: this.particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(particleGeo, particleMat);
    this.scene.add(this.particles);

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
    this.camera.position.set(0, 0, this.getIdleCameraZ());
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

  public getMode(): BookSceneMode {
    return this.mode;
  }

  public resize(): void {
    const parent = this.canvas.parentElement ?? this.canvas;
    const rect = parent.getBoundingClientRect();
    const rawW = Math.round(rect.width);
    const rawH = Math.round(rect.height);
    const width = Math.max(240, rawW);
    const height = Math.max(360, rawH);

    // Ignorar cambios menores de altura por barra de direcciones móvil (evita salto de cámara/scroll)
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
      this.camera.position.set(0, 0, this.getIdleCameraZ());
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
    this.updateSpineGeometry(1);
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

    this.particleTexture.dispose();
    this.envRT.dispose();
    this.bundle.dispose();
    this.renderer.dispose();
  }

  private createDoubleSidedCurlSheet(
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

    // Misma geometría con UVs horizontales invertidas para la cara trasera (sin Z-fighting)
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

  private getIdleCameraZ(): number {
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(vFov / 2);
    const halfTanH = halfTanV * this.camera.aspect;

    // Libro cerrado ~25% más grande, dejando espacio inferior cómodo para el botón CTA
    const zForHeight = (COVER_H * 0.52) / (halfTanV * 0.68);
    const zForWidth = (COVER_W * 0.56) / (halfTanH * 0.84);
    return Math.max(zForHeight, zForWidth, 4.6);
  }

  private getReadingCameraPose(progress: number): { x: number; y: number; z: number } {
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(vFov / 2);
    const halfTanH = halfTanV * this.camera.aspect;

    // Interpolación continua de encuadre (sin salto discreto en 700px)
    const hT = clamp01((this.viewH - 600) / 160);
    const widthFill = lerp(0.91, 0.94, hT);
    const heightFill = lerp(0.64, 0.67, hT);

    const zForWidth = (PAGE_W * 0.52) / (halfTanH * widthFill);
    const zForHeight = (PAGE_H * 0.54) / (halfTanV * heightFill);
    const baseZ = Math.max(zForWidth, zForHeight, 4.9);

    // Alejamiento muy sutil al voltear o panear para evitar sensación de salto de escala
    const panP = easeInOutCubic(clamp01((progress - 0.67) / 0.33));
    const flip1Arc = Math.sin(clamp01((progress - 0.04) / 0.26) * Math.PI);
    const flip2Arc = Math.sin(clamp01((progress - 0.37) / 0.26) * Math.PI);
    const panArc = Math.sin(panP * Math.PI);
    const midPullback = Math.max(flip1Arc, flip2Arc) * 0.1 + panArc * 0.08;

    const centerX = lerp(-PAGE_W * 0.5, PAGE_W * 0.5, panP);
    const centerY = lerp(0.04, 0.02, hT);
    return { x: centerX, y: centerY, z: baseZ + midPullback };
  }

  private updateSpineGeometry(openFactor: number): void {
    const pos = this.spineMesh.geometry.attributes.position as THREE.BufferAttribute;
    const uSegs = 12;
    const halfDepth = SPINE_DEPTH / 2;
    const backZ = -(HALF_THICK + COVER_THICK);

    for (let iy = 0; iy <= 1; iy++) {
      const y = iy === 0 ? COVER_H / 2 : -COVER_H / 2;
      for (let ix = 0; ix <= uSegs; ix++) {
        const u = ix / uSegs;
        const idx = iy * (uSegs + 1) + ix;

        const angle = u * Math.PI;
        const closedX = -Math.sin(angle) * (halfDepth * 0.36);
        const closedZ = -Math.cos(angle) * halfDepth;

        const openX = (0.5 - u) * SPINE_DEPTH * 0.66;
        const openZ = backZ - 0.008;

        pos.setXYZ(
          idx,
          lerp(closedX, openX, openFactor),
          y,
          lerp(closedZ, openZ, openFactor)
        );
      }
    }
    pos.needsUpdate = true;
    this.spineMesh.geometry.computeVertexNormals();
  }

  private deformSheet(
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

  private updateOpeningPage(page: OpeningPageState, rawProgress: number): void {
    if (rawProgress <= 0 || rawProgress >= 1) {
      page.group.visible = false;
      return;
    }

    page.group.visible = true;
    const p = easeInOutCubic(rawProgress);
    const angle = -p * Math.PI;
    const curlAmp = Math.sin(p * Math.PI);

    page.group.rotation.y = angle;
    page.group.position.set(0, 0, page.zOffset + curlAmp * 0.16);

    this.deformSheet(
      page,
      (u, v) =>
        Math.sin(u * Math.PI) * 0.25 * curlAmp + (1 - v) * Math.pow(u, 1.4) * 0.18 * curlAmp
    );
  }

  private updateScrollPage(page: ScrollPageState, scrollProgress: number): void {
    const raw = (scrollProgress - page.windowStart) / (page.windowEnd - page.windowStart);
    const p = easeInOutCubic(clamp01(raw));
    const angle = -p * Math.PI;
    const curlAmp = Math.sin(p * Math.PI);

    page.group.visible = true;
    page.group.rotation.y = angle;
    page.group.position.set(0, 0, lerp(page.restZRight, page.restZLeft, p) + curlAmp * 0.26);

    const archSign = 1 - 2 * p;
    this.deformSheet(
      page,
      (u, v) =>
        pageArchHeight(u) * archSign +
        (Math.sin(u * Math.PI) * 0.28 + (1 - v) * Math.pow(u, 1.35) * 0.18) * curlAmp
    );
  }

  private updateParticles(elapsed: number, openBurst: number): void {
    const pos = this.particles.geometry.attributes.position as THREE.BufferAttribute;
    const count = this.particlePhases.length;

    for (let i = 0; i < count; i++) {
      const phase = this.particlePhases[i];
      const bx = this.particleBasePos[i * 3];
      const by = this.particleBasePos[i * 3 + 1];
      const bz = this.particleBasePos[i * 3 + 2];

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
    this.particles.material.opacity = 0.62 + openBurst * 0.28;
  }

  private updateRibbonWave(elapsed: number, scrollProgress: number): void {
    if (this.ribbonMesh.material.opacity <= 0.01) return;

    const pos = this.ribbonMesh.geometry.attributes.position as THREE.BufferAttribute;
    const page1Gust = Math.sin(clamp01((scrollProgress - 0.03) / 0.26) * Math.PI);

    for (let i = 0; i < pos.count; i++) {
      const norm = this.ribbonNormY[i];
      const tailFactor = Math.pow(clamp01(1 - norm / 0.3), 1.8);

      const breezeX = Math.sin(elapsed * 1.65 - norm * 5.2) * 0.028 * tailFactor;
      const breezeZ = Math.cos(elapsed * 1.35 - norm * 4.2) * 0.032 * tailFactor;
      const gustX = -page1Gust * 0.075 * tailFactor;
      const gustZ = page1Gust * 0.055 * tailFactor;

      pos.setXYZ(
        i,
        this.ribbonBaseX[i] + breezeX + gustX,
        this.ribbonBaseY[i],
        this.ribbonBaseZ[i] + breezeZ + gustZ
      );
    }
    pos.needsUpdate = true;
    this.ribbonMesh.geometry.computeVertexNormals();
  }

  private applyReadingPose(progress: number, elapsed = 0): void {
    const camPose = this.getReadingCameraPose(progress);
    const panP = easeInOutCubic(clamp01((progress - 0.67) / 0.33));
    this.camera.position.set(camPose.x, camPose.y, camPose.z);

    // Respiración mágica sutil + micro-parallax delicado al leer (sin marear)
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

    // Cinta dorada exclusiva del lado de Rapunzel: se oculta cuando cae la 1.ª hoja
    this.ribbonMesh.material.opacity = clamp01(1 - (progress - 0.16) / 0.12);
    this.updateRibbonWave(elapsed, progress);
    this.spineLight.intensity = 0.42;

    for (const page of this.scrollPages) {
      this.updateScrollPage(page, progress);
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

        this.camera.position.set(0, 0, this.getIdleCameraZ());
        this.camera.lookAt(0, 0, 0);
        this.updateParticles(elapsed, 0);
      } else if (this.mode === "leveling") {
        const t = clamp01((now - this.stageStartTime) / (LEVEL_DURATION * 1000));
        const e = easeOutCubic(t);
        const idleCamZ = this.getIdleCameraZ();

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
        this.updateParticles(elapsed, e * 0.25);

        if (t >= 1) {
          this.mode = "opening";
          this.stageStartTime = now;
        }
      } else if (this.mode === "opening") {
        const t = clamp01((now - this.stageStartTime) / (OPEN_DURATION * 1000));

        const coverP = easeInOutCubic(clamp01(t / 0.42));
        this.frontCoverPivot.rotation.y = -coverP * Math.PI * 0.985;
        this.bookAssembly.position.x = lerp(-COVER_W / 2, 0, coverP);
        this.updateSpineGeometry(coverP);

        const leftBlockP = easeInOutCubic(clamp01((t - 0.14) / 0.46));
        this.leftBlockPivot.rotation.y = -leftBlockP * Math.PI;

        for (const page of this.openingPages) {
          const span = page.windowEnd - page.windowStart;
          const localP = (t - page.windowStart) / span;
          this.updateOpeningPage(page, localP);
        }

        if (t >= 0.72) {
          for (const page of this.scrollPages) {
            this.updateScrollPage(page, 0);
          }
        }

        this.ribbonMesh.material.opacity = easeOutCubic(clamp01((t - 0.68) / 0.26));
        this.updateRibbonWave(elapsed, 0);

        const idleCamZ = this.getIdleCameraZ();
        const readStart = this.getReadingCameraPose(0);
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
        this.updateParticles(elapsed, burst);

        if (t >= 1) {
          for (const page of this.openingPages) {
            page.group.visible = false;
          }
          this.updateSpineGeometry(1);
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
        this.updateParticles(elapsed, 0.1);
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
