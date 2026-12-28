import { onAppEvent } from "@shared/types/events";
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
  const prevBtn = document.getElementById("story-prev-btn") as HTMLButtonElement | null;
  const nextBtn = document.getElementById("story-next-btn") as HTMLButtonElement | null;
  const swipeCoach = document.getElementById("story-swipe-coach");
  const scrollDownCoach = document.getElementById("story-scroll-down-coach") as HTMLButtonElement | null;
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
  let activeStopIndex = 0;
  let hasInteracted = false;
  let coachShowTimer = 0;
  let coachAutoHideTimer = 0;
  let isScrollCoachVisible = false;
  let scrollCoachHideTimer = 0;

  const setScrollDownCoachVisible = (visible: boolean) => {
    if (!scrollDownCoach) return;
    const shouldShow = visible && !document.body.classList.contains("book-locked");
    if (shouldShow === isScrollCoachVisible) return;
    isScrollCoachVisible = shouldShow;
    window.clearTimeout(scrollCoachHideTimer);
    if (shouldShow) {
      scrollDownCoach.hidden = false;
      window.requestAnimationFrame(() => {
        if (isScrollCoachVisible) {
          scrollDownCoach.classList.add("is-visible");
        }
      });
    } else {
      scrollDownCoach.classList.remove("is-visible");
      scrollCoachHideTimer = window.setTimeout(() => {
        if (!isScrollCoachVisible) {
          scrollDownCoach.hidden = true;
        }
      }, 320);
    }
  };

  const dismissSwipeCoach = () => {
    if (hasInteracted) return;
    hasInteracted = true;
    window.clearTimeout(coachShowTimer);
    window.clearTimeout(coachAutoHideTimer);
    if (!swipeCoach) return;
    swipeCoach.classList.remove("is-visible");
    window.setTimeout(() => {
      if (hasInteracted) {
        swipeCoach.hidden = true;
      }
    }, 320);
  };

  onAppEvent("xv:story-revealed", () => {
    if (reducedMotion || hasInteracted || !swipeCoach || currentProgress >= 0.08) return;
    coachShowTimer = window.setTimeout(() => {
      if (hasInteracted || currentProgress >= 0.08 || document.body.classList.contains("book-locked")) {
        return;
      }
      swipeCoach.hidden = false;
      window.requestAnimationFrame(() => {
        if (!hasInteracted) {
          swipeCoach.classList.add("is-visible");
        }
      });
      coachAutoHideTimer = window.setTimeout(() => {
        dismissSwipeCoach();
      }, 7500);
    }, 850);
  });

  const deactivate3D = () => {
    is3DActive = false;
    document.documentElement.classList.remove("has-book-3d");
    updateBookPosition();
    reportBootDone(false);
  };

  window.__xvBook3D = {
    isReady: () => is3DActive && book3D !== null,
    open: () => (book3D ? book3D.open() : Promise.resolve()),
    skipOpening: () => {
      book3D?.skipOpening();
    },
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
    activeStopIndex = activeStop;

    if (progress > 0.08 && !hasInteracted) {
      dismissSwipeCoach();
    }

    dotButtons.forEach((btn, idx) => {
      const isActive = idx === activeStop;
      btn.classList.toggle("is-active", isActive);
      if (isActive) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    const isLast = activeStop === STORY_STOP_COUNT - 1;
    const isSkyTone = activeStop >= 2;

    if (prevBtn) {
      prevBtn.disabled = activeStop <= 0;
      prevBtn.classList.toggle("is-gold", !isSkyTone);
      prevBtn.classList.toggle("is-sky", isSkyTone);
    }

    if (nextBtn) {
      nextBtn.disabled = isLast;
      nextBtn.classList.toggle("is-guiding", !isLast);
      nextBtn.classList.toggle("is-gold", !isSkyTone);
      nextBtn.classList.toggle("is-sky", isSkyTone);
    }

    if (scrollHint) {
      scrollHint.hidden = isLast;
    }

    setScrollDownCoachVisible(isLast);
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
      dismissSwipeCoach();
      const idx = Number(btn.dataset.storyStop ?? "0");
      if (!Number.isNaN(idx)) {
        scrollToStop(idx);
      }
    });
  });

  prevBtn?.addEventListener("click", () => {
    dismissSwipeCoach();
    scrollToStop(activeStopIndex - 1);
  });

  nextBtn?.addEventListener("click", () => {
    dismissSwipeCoach();
    scrollToStop(activeStopIndex + 1);
  });

  scrollDownCoach?.addEventListener("click", () => {
    dismissSwipeCoach();
    const dateSection = document.getElementById("date-section");
    if (dateSection) {
      dateSection.scrollIntoView({ behavior: scrollBehavior, block: "start" });
    } else {
      const { sectionTop } = getSectionMetrics();
      window.scrollTo({ top: sectionTop + section.offsetHeight, behavior: scrollBehavior });
    }
  });

  attachStoryDragAndKeyboard({
    dragSurface: viewport ?? track,
    viewport,
    getMetrics: getSectionMetrics,
    getCurrentProgress: () => currentProgress,
    onDragProgress: (nextProgress) => {
      dismissSwipeCoach();
      currentProgress = nextProgress;
      if (is3DActive && book3D) {
        book3D.setScrollProgress(nextProgress, true);
      } else {
        track.style.transform = `translate3d(${-nextProgress * 50}%, 0, 0)`;
      }
      updateMarkersUI(nextProgress);
    },
    onSnapToStop: (stopIndex) => {
      dismissSwipeCoach();
      scrollToStop(stopIndex);
    },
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
