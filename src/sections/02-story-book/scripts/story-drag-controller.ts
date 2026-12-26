import { clamp01 } from "@shared/utils/math";
import { STORY_STOP_COUNT, getNearestStoryStop } from "./book-3d-constants";

export interface StorySectionMetrics {
  rect: DOMRect;
  sectionTop: number;
  stickyH: number;
  travelDistance: number;
}

export interface StoryDragControllerOptions {
  dragSurface: HTMLElement;
  viewport: HTMLElement | null;
  getMetrics: () => StorySectionMetrics;
  getCurrentProgress: () => number;
  onDragProgress: (nextProgress: number) => void;
  onSnapToStop: (stopIndex: number) => void;
}

export function attachStoryDragAndKeyboard(options: StoryDragControllerOptions): void {
  const {
    dragSurface,
    viewport,
    getMetrics,
    getCurrentProgress,
    onDragProgress,
    onSnapToStop,
  } = options;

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
    startProgress = getCurrentProgress();
    startStop = getNearestStoryStop(startProgress);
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
    const deltaProgress = (-dx / dragSpan) * (1 / (STORY_STOP_COUNT - 1));
    const nextProgress = clamp01(startProgress + deltaProgress);

    const { sectionTop, travelDistance } = getMetrics();
    window.scrollTo({
      top: sectionTop + nextProgress * travelDistance,
      behavior: "instant" as ScrollBehavior,
    });

    onDragProgress(nextProgress);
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

    let targetStop = getNearestStoryStop(getCurrentProgress());
    if (lastDx < -38 || velocity < -0.35) {
      targetStop = Math.min(STORY_STOP_COUNT - 1, startStop + 1);
    } else if (lastDx > 38 || velocity > 0.35) {
      targetStop = Math.max(0, startStop - 1);
    }
    onSnapToStop(targetStop);
  };

  // Mobile touch drag events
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
      if (moveDrag(e.touches[0].clientX, e.touches[0].clientY)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  dragSurface.addEventListener("touchend", endDrag, { passive: true });
  dragSurface.addEventListener("touchcancel", endDrag, { passive: true });

  // Desktop mouse drag events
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

  // Keyboard arrow navigation while the story viewport is active
  window.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("book-locked")) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const { rect, stickyH } = getMetrics();
    const inView = rect.top <= 40 && rect.bottom >= stickyH - 40;
    if (!inView) return;

    const currentStop = getNearestStoryStop(getCurrentProgress());
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSnapToStop(currentStop + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSnapToStop(currentStop - 1);
    }
  });
}
