export function supportsWebGL(): boolean {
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

export function replaceCanvasElement(oldCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const fresh = oldCanvas.cloneNode(false) as HTMLCanvasElement;
  oldCanvas.replaceWith(fresh);
  return fresh;
}

export interface WebGLLifecycleOptions {
  maxRebuildAttempts?: number;
  wakeDelayMs?: number;
  isContextLost: () => boolean;
  canRecover: () => boolean;
  onRecover: (replaceCanvas: boolean) => void;
  onHidden?: () => void;
  onVisible: () => void;
  onPageShow: () => void;
}

export interface WebGLLifecycleHandle {
  clearWakeTimer: () => void;
  dispose: () => void;
}

export function createWebGLLifecycle(
  options: WebGLLifecycleOptions
): WebGLLifecycleHandle {
  const wakeDelayMs = options.wakeDelayMs ?? 200;
  let wakeTimer = 0;

  const clearWakeTimer = () => {
    if (wakeTimer) {
      window.clearTimeout(wakeTimer);
      wakeTimer = 0;
    }
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      clearWakeTimer();
      options.onHidden?.();
      return;
    }

    if (options.isContextLost() && options.canRecover()) {
      clearWakeTimer();
      wakeTimer = window.setTimeout(() => {
        wakeTimer = 0;
        if (options.isContextLost() && options.canRecover()) {
          options.onRecover(true);
        }
      }, wakeDelayMs);
    } else {
      options.onVisible();
    }
  };

  const handlePageShow = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    if (options.isContextLost() && options.canRecover()) {
      options.onRecover(true);
    } else {
      options.onPageShow();
    }
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pageshow", handlePageShow);

  return {
    clearWakeTimer,
    dispose: () => {
      clearWakeTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
    },
  };
}
