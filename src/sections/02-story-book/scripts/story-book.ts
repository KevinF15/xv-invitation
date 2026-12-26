import { onDomReady, prefersReducedMotion } from "@shared/utils/dom";
import {
  createWebGLLifecycle,
  replaceCanvasElement,
  supportsWebGL,
} from "@shared/utils/webgl-recovery";
import {
  STORY_STOP_COUNT,
  STORY_STOP_PROGRESS,
  getNearestStoryStop,
} from "./book-3d-constants";
import { readBookTextureUrls, reportBootDone, reportBootProgress } from "./book-3d-dataset";
import { MagicBook3D } from "./book-3d-scene";
import { attachStoryDragAndKeyboard } from "./story-drag-controller";

function initStoryBook(): void {
  const section = document.getElementById("story-section");
  const viewport = document.getElementById("story-sticky-viewport");
  let activeCanvas = document.getElementById("book-3d-canvas") as HTMLCanvasElement | null;
  const track = document.getElementById("story-book-track");
  const scrollHint = document.getElementById("story-scroll-hint");
  const dotButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-story-stop]")
  );

  if (!section || !track) return;

  const reducedMotion = prefersReducedMotion();
  const scrollBehavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";

  const maxRebuildAttempts = 3;
  let rafPending = false;
  let currentProgress = 0;
  let book3D: MagicBook3D | null = null;
  let is3DActive = false;
  let contextLost = false;
  let isRebuilding = false;
  let rebuildAttempts = 0;
  let isSectionIntersecting = true;
  let observerAttached = false;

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
    const activeStop = getNearestStoryStop(progress);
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
        activeStop === STORY_STOP_COUNT - 1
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
    const clamped = Math.max(0, Math.min(STORY_STOP_COUNT - 1, stopIndex));
    const { sectionTop, travelDistance } = getSectionMetrics();
    const destination = sectionTop + STORY_STOP_PROGRESS[clamped] * travelDistance;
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

  attachStoryDragAndKeyboard({
    dragSurface: viewport ?? track,
    viewport,
    getMetrics: getSectionMetrics,
    getCurrentProgress: () => currentProgress,
    onDragProgress: (nextProgress) => {
      currentProgress = nextProgress;
      if (is3DActive && book3D) {
        book3D.setScrollProgress(nextProgress, true);
      } else {
        track.style.transform = `translate3d(${-nextProgress * 50}%, 0, 0)`;
      }
      updateMarkersUI(nextProgress);
    },
    onSnapToStop: scrollToStop,
  });

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate, { passive: true });
  updateBookPosition();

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

  const textureUrls = activeCanvas ? readBookTextureUrls(activeCanvas) : null;
  let lifecycleHandle: ReturnType<typeof createWebGLLifecycle> | null = null;

  const mountBook3D = async (shouldReplaceCanvas: boolean, isRecovery: boolean): Promise<void> => {
    if (isRebuilding || !activeCanvas || !textureUrls) return;
    isRebuilding = true;

    if (isRecovery) {
      rebuildAttempts += 1;
      book3D?.dispose();
      book3D = null;
      if (shouldReplaceCanvas) {
        activeCanvas = replaceCanvasElement(activeCanvas);
      }
    }

    try {
      const instance = await MagicBook3D.create({
        canvas: activeCanvas,
        textures: textureUrls,
        onProgress: isRecovery ? undefined : reportBootProgress,
        onContextLost: () => {
          contextLost = true;
          deactivate3D();
        },
        onContextRestored: () => {
          lifecycleHandle?.clearWakeTimer();
          if (rebuildAttempts < maxRebuildAttempts) {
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

  if (!reducedMotion && activeCanvas && supportsWebGL() && textureUrls) {
    lifecycleHandle = createWebGLLifecycle({
      wakeDelayMs: 200,
      isContextLost: () => contextLost,
      canRecover: () => !isRebuilding && rebuildAttempts < maxRebuildAttempts,
      onRecover: (shouldReplace) => {
        void mountBook3D(shouldReplace, true);
      },
      onVisible: () => {
        if (is3DActive && book3D) {
          book3D.resize();
          updateBookPosition();
        }
      },
      onPageShow: () => {
        if (is3DActive && book3D) {
          book3D.resize();
          updateBookPosition();
        }
      },
    });

    void mountBook3D(false, false);
  } else {
    reportBootDone(false);
  }
}

onDomReady(initStoryBook);
