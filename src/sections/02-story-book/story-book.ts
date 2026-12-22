import { MagicBook3D } from "./book-3d-scene";
import type { BookTextureUrls } from "./book-3d-textures";

export interface Book3DController {
  open: () => Promise<void>;
  revealInk: () => Promise<void>;
  snapToReading: (progress: number) => void;
  isReady: () => boolean;
}

declare global {
  interface Window {
    __xvBook3D?: Book3DController;
    __xvBootState?: { progress: number; bookDone: boolean; is3D: boolean };
  }
}

const STOP_PROGRESS = [0, 1 / 3, 2 / 3, 1];
const STOP_COUNT = STOP_PROGRESS.length;

function clamp01(v: number): number {
  return Math.min(Math.max(v, 0), 1);
}

function getNearestStop(progress: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < STOP_COUNT; i++) {
    const dist = Math.abs(progress - STOP_PROGRESS[i]);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

function reportBootProgress(progress: number): void {
  const prev = window.__xvBootState ?? { progress: 0, bookDone: false, is3D: false };
  const next = Math.max(prev.progress, Math.min(1, progress));
  window.__xvBootState = { ...prev, progress: next };
  window.dispatchEvent(new CustomEvent("xv:book-3d-progress", { detail: { progress: next } }));
}

function reportBootDone(is3D: boolean): void {
  window.__xvBootState = { progress: 1, bookDone: true, is3D };
  window.dispatchEvent(new CustomEvent("xv:book-3d-state", { detail: { ready: is3D } }));
}

function supportsWebGL(): boolean {
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(
      testCanvas.getContext("webgl2") ||
      testCanvas.getContext("webgl") ||
      testCanvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

function readTextureUrls(canvas: HTMLCanvasElement): BookTextureUrls | null {
  const {
    closedCover,
    crest,
    innerCover,
    blankPage,
    spine,
    pageEdges,
    pageLeft,
    pageRight,
    illusRapunzel,
    illusAlice,
    illusKingdomRapunzel,
    illusKingdomAlice,
    coverTitle,
    coverNames,
    storyTitle,
    storyBody,
    parentsEyebrow,
    parentsNames,
    inviteEyebrow,
    twinFirst,
    twinSecond,
    inviteClosing,
  } = canvas.dataset;

  if (
    !closedCover ||
    !crest ||
    !innerCover ||
    !blankPage ||
    !spine ||
    !pageEdges ||
    !pageLeft ||
    !pageRight ||
    !illusRapunzel ||
    !illusAlice ||
    !illusKingdomRapunzel ||
    !illusKingdomAlice
  ) {
    return null;
  }

  return {
    closedCover,
    crest,
    innerCover,
    blankPage,
    spine,
    pageEdges,
    pageLeft,
    pageRight,
    illusRapunzel,
    illusAlice,
    illusKingdomRapunzel,
    illusKingdomAlice,
    coverTitle: coverTitle || "XV AÑOS",
    coverNames: coverNames || "Arianna y Arianny",
    storyTitle: storyTitle || "Dos historias, un mismo capítulo",
    storyBody: storyBody || "",
    parentsEyebrow: parentsEyebrow || "",
    parentsNames: parentsNames || "",
    inviteEyebrow: inviteEyebrow || "",
    twinFirst: twinFirst || "",
    twinSecond: twinSecond || "",
    inviteClosing: inviteClosing || "",
  };
}

function initStoryBook() {
  const section = document.getElementById("seccion-cuento");
  const viewport = document.getElementById("story-sticky-viewport");
  let activeCanvas = document.getElementById("book-3d-canvas") as HTMLCanvasElement | null;
  const track = document.getElementById("story-book-track");
  const scrollHint = document.getElementById("story-scroll-hint");
  const dotButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-story-stop]")
  );

  if (!section || !track) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollBehavior: ScrollBehavior = prefersReducedMotion ? "auto" : "smooth";

  const MAX_REBUILD_ATTEMPTS = 3;
  let rafPending = false;
  let currentProgress = 0;
  let book3D: MagicBook3D | null = null;
  let is3DActive = false;
  let contextLost = false;
  let isRebuilding = false;
  let rebuildAttempts = 0;
  let isSectionIntersecting = true;
  let observerAttached = false;
  let wakeRecoveryTimer = 0;

  const deactivate3D = () => {
    is3DActive = false;
    document.documentElement.classList.remove("has-book-3d");
    updateBookPosition();
    reportBootDone(false);
  };

  window.__xvBook3D = {
    isReady: () => is3DActive && book3D !== null,
    open: () => (book3D ? book3D.open() : Promise.resolve()),
    revealInk: () => (book3D ? book3D.revealInk() : Promise.resolve()),
    snapToReading: (progress: number) => {
      book3D?.snapToReading(progress);
    },
  };

  const getSectionMetrics = () => {
    const rect = section.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    const stickyH = viewport ? viewport.offsetHeight : window.innerHeight;
    const travelDistance = Math.max(1, section.offsetHeight - stickyH);
    return { rect, sectionTop, stickyH, travelDistance };
  };

  const updateMarkersUI = (progress: number) => {
    const activeStop = getNearestStop(progress);
    dotButtons.forEach((btn, idx) => {
      const isActive = idx === activeStop;
      btn.classList.toggle("is-active", isActive);
      if (isActive) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    if (scrollHint) {
      scrollHint.textContent =
        activeStop === STOP_COUNT - 1
          ? "Sigue bajando para descubrir la fecha mágica"
          : "Desliza o pasa la página para continuar";
    }
  };

  const updateBookPosition = () => {
    rafPending = false;
    const { rect, travelDistance } = getSectionMetrics();
    const scrolledInside = Math.min(Math.max(-rect.top, 0), travelDistance);
    const progress = document.body.classList.contains("book-locked")
      ? 0
      : scrolledInside / travelDistance;
    currentProgress = progress;

    if (is3DActive && book3D) {
      book3D.setScrollProgress(progress);
    } else {
      track.style.transform = `translate3d(${-progress * 50}%, 0, 0)`;
    }

    updateMarkersUI(progress);
  };

  const requestUpdate = () => {
    if (!rafPending) {
      rafPending = true;
      window.requestAnimationFrame(updateBookPosition);
    }
  };

  const scrollToStop = (stopIndex: number) => {
    const clamped = Math.max(0, Math.min(STOP_COUNT - 1, stopIndex));
    const { sectionTop, travelDistance } = getSectionMetrics();
    const destination = sectionTop + STOP_PROGRESS[clamped] * travelDistance;
    window.scrollTo({ top: destination, behavior: scrollBehavior });
  };

  dotButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.storyStop ?? "0");
      if (!Number.isNaN(idx)) {
        scrollToStop(idx);
      }
    });
  });

  // Arrastre interactivo real con imán (táctil en móvil y mouse drag en escritorio)
  const dragSurface = viewport ?? track;
  let dragActive = false;
  let isHorizontalDrag = false;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let startProgress = 0;
  let startStop = 0;
  let lastDx = 0;

  const beginDrag = (clientX: number, clientY: number, target: EventTarget | null) => {
    if (document.body.classList.contains("book-locked")) return;
    if (target instanceof Element && target.closest("button")) return;
    dragActive = true;
    isHorizontalDrag = false;
    startX = clientX;
    startY = clientY;
    lastDx = 0;
    startTime = performance.now();
    startProgress = currentProgress;
    startStop = getNearestStop(currentProgress);
  };

  const moveDrag = (clientX: number, clientY: number): boolean => {
    if (!dragActive) return false;
    const dx = clientX - startX;
    const dy = clientY - startY;
    lastDx = dx;

    if (!isHorizontalDrag) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        isHorizontalDrag = true;
        viewport?.classList.add("is-dragging");
      } else {
        return false;
      }
    }

    const dragSpan = Math.min(window.innerWidth * 0.68, 280);
    const deltaProgress = (-dx / dragSpan) * (1 / (STOP_COUNT - 1));
    const nextProgress = clamp01(startProgress + deltaProgress);
    currentProgress = nextProgress;

    const { sectionTop, travelDistance } = getSectionMetrics();
    window.scrollTo({
      top: sectionTop + nextProgress * travelDistance,
      behavior: "instant" as ScrollBehavior,
    });

    if (is3DActive && book3D) {
      book3D.setScrollProgress(nextProgress, true);
    } else {
      track.style.transform = `translate3d(${-nextProgress * 50}%, 0, 0)`;
    }
    updateMarkersUI(nextProgress);
    return true;
  };

  const endDrag = () => {
    if (!dragActive) return;
    dragActive = false;
    viewport?.classList.remove("is-dragging");

    if (!isHorizontalDrag) return;
    isHorizontalDrag = false;

    const elapsedMs = Math.max(16, performance.now() - startTime);
    const velocity = lastDx / elapsedMs;

    let targetStop = getNearestStop(currentProgress);
    if (lastDx < -38 || velocity < -0.35) {
      targetStop = Math.min(STOP_COUNT - 1, startStop + 1);
    } else if (lastDx > 38 || velocity > 0.35) {
      targetStop = Math.max(0, startStop - 1);
    }
    scrollToStop(targetStop);
  };

  // Eventos táctiles (móvil)
  dragSurface.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      beginDrag(e.touches[0].clientX, e.touches[0].clientY, e.target);
    },
    { passive: true }
  );

  dragSurface.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      const handled = moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      if (handled) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  dragSurface.addEventListener("touchend", endDrag, { passive: true });
  dragSurface.addEventListener("touchcancel", endDrag, { passive: true });

  // Arrastre con mouse (escritorio)
  dragSurface.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    beginDrag(e.clientX, e.clientY, e.target);
  });

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !dragActive) return;
    moveDrag(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") return;
    endDrag();
  });

  // Navegación por teclado (← / →) cuando la sección del cuento está en vista
  window.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("book-locked")) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const { rect, stickyH } = getSectionMetrics();
    const inView = rect.top <= 40 && rect.bottom >= stickyH - 40;
    if (!inView) return;

    const currentStop = getNearestStop(currentProgress);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollToStop(currentStop + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollToStop(currentStop - 1);
    }
  });

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate, { passive: true });
  updateBookPosition();

  const replaceCanvas = (oldCanvas: HTMLCanvasElement): HTMLCanvasElement => {
    const fresh = oldCanvas.cloneNode(false) as HTMLCanvasElement;
    oldCanvas.replaceWith(fresh);
    return fresh;
  };

  const attachSectionObserver = () => {
    if (observerAttached || !("IntersectionObserver" in window)) return;
    observerAttached = true;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isSectionIntersecting = entry.isIntersecting;
        if (!book3D) return;
        if (document.body.classList.contains("book-locked")) {
          book3D.setPaused(false);
          return;
        }
        book3D.setPaused(!isSectionIntersecting);
      },
      { rootMargin: "150px 0px" }
    );
    observer.observe(section);
  };

  const textureUrls = activeCanvas ? readTextureUrls(activeCanvas) : null;

  const mountBook3D = async (replaceDomCanvas: boolean, isRecovery: boolean): Promise<void> => {
    if (isRebuilding || !activeCanvas || !textureUrls) return;
    isRebuilding = true;

    if (isRecovery) {
      rebuildAttempts += 1;
      book3D?.dispose();
      book3D = null;
      if (replaceDomCanvas) {
        activeCanvas = replaceCanvas(activeCanvas);
      }
    }

    try {
      const instance = await MagicBook3D.create({
        canvas: activeCanvas,
        textures: textureUrls,
        onProgress: isRecovery
          ? undefined
          : (fraction) => {
            reportBootProgress(fraction);
          },
        onContextLost: () => {
          contextLost = true;
          deactivate3D();
        },
        onContextRestored: () => {
          if (wakeRecoveryTimer) {
            window.clearTimeout(wakeRecoveryTimer);
            wakeRecoveryTimer = 0;
          }
          if (rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
            void mountBook3D(false, true);
          }
        },
      });

      book3D = instance;
      is3DActive = true;
      contextLost = false;
      document.documentElement.classList.add("has-book-3d");
      instance.resize();

      const { rect, travelDistance } = getSectionMetrics();
      const scrolledInside = Math.min(Math.max(-rect.top, 0), travelDistance);
      const bookLocked = document.body.classList.contains("book-locked");
      currentProgress = bookLocked ? 0 : scrolledInside / travelDistance;

      if (!bookLocked) {
        instance.snapToReading(currentProgress);
      }
      updateBookPosition();
      instance.setPaused(!bookLocked && !isSectionIntersecting);
      attachSectionObserver();

      window.requestAnimationFrame(() => {
        reportBootDone(true);
      });
    } catch {
      deactivate3D();
    } finally {
      isRebuilding = false;
    }
  };

  if (!prefersReducedMotion && activeCanvas && supportsWebGL() && textureUrls) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (wakeRecoveryTimer) {
          window.clearTimeout(wakeRecoveryTimer);
          wakeRecoveryTimer = 0;
        }
        return;
      }

      if (contextLost && !isRebuilding && rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
        if (wakeRecoveryTimer) window.clearTimeout(wakeRecoveryTimer);
        wakeRecoveryTimer = window.setTimeout(() => {
          wakeRecoveryTimer = 0;
          if (contextLost && !isRebuilding && rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
            void mountBook3D(true, true);
          }
        }, 200);
      } else if (is3DActive && book3D) {
        book3D.resize();
        updateBookPosition();
      }
    });

    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      if (contextLost && !isRebuilding && rebuildAttempts < MAX_REBUILD_ATTEMPTS) {
        void mountBook3D(true, true);
      } else if (is3DActive && book3D) {
        book3D.resize();
        updateBookPosition();
      }
    });

    void mountBook3D(false, false);
  } else {
    reportBootDone(false);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initStoryBook);
} else {
  initStoryBook();
}
