import { animate } from "motion";

const ROYAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface BootState {
  progress: number;
  bookDone: boolean;
  is3D: boolean;
}

declare global {
  interface Window {
    __xvBootState?: BootState;
  }
}

function getPoeticMessage(percent: number): string {
  if (percent >= 95) return "¡La magia está lista!";
  if (percent >= 70) return "Ajustando el reloj de los sueños...";
  if (percent >= 35) return "Encendiendo las linternas del reino...";
  return "Preparando el grimorio mágico...";
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function waitForFonts(timeoutMs = 2000): Promise<void> {
  if (!("fonts" in document)) return Promise.resolve();
  return Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    wait(timeoutMs),
  ]);
}

function waitForBgVideo(
  prefersReducedMotion: boolean,
  saveData: boolean,
  timeoutMs = 2000
): Promise<void> {
  if (prefersReducedMotion || saveData) return Promise.resolve();
  const bgVideo = document.getElementById("shell-bg-video") as HTMLVideoElement | null;
  if (!bgVideo || bgVideo.readyState >= 2) return Promise.resolve();

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      bgVideo.removeEventListener("loadeddata", finish);
      bgVideo.removeEventListener("canplay", finish);
      bgVideo.removeEventListener("error", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    bgVideo.addEventListener("loadeddata", finish, { once: true });
    bgVideo.addEventListener("canplay", finish, { once: true });
    bgVideo.addEventListener("error", finish, { once: true });
  });
}

function initSplashScreen() {
  const splash = document.getElementById("splash-screen");
  const splashCard = document.getElementById("splash-card");
  const splashBurst = document.getElementById("splash-burst");
  const progressFill = document.getElementById("splash-progress-fill");
  const statusText = document.getElementById("splash-status-text");

  if (!splash) {
    document.body.classList.remove("is-loading");
    return;
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(
    (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  );

  let currentPercent = 6;
  let lastMessage = "";
  let dismissed = false;

  const setProgress = (fraction: number) => {
    const clamped = Math.min(100, Math.max(currentPercent, Math.round(fraction * 100)));
    currentPercent = clamped;
    if (progressFill) {
      progressFill.style.width = `${clamped}%`;
    }
    const msg = getPoeticMessage(clamped);
    if (statusText && msg !== lastMessage) {
      lastMessage = msg;
      statusText.textContent = msg;
    }
  };

  // Inicializar con progreso previo si story-book.ts avanzó antes
  const initialState = window.__xvBootState;
  if (initialState) {
    setProgress(initialState.progress);
  }

  const onProgress = (event: Event) => {
    const progress = (event as CustomEvent<{ progress?: number }>).detail?.progress ?? 0;
    setProgress(Math.min(0.96, progress));
  };
  window.addEventListener("xv:book-3d-progress", onProgress);

  const bookDonePromise = new Promise<void>((resolve) => {
    if (window.__xvBootState?.bookDone) {
      resolve();
      return;
    }
    const onState = () => {
      window.removeEventListener("xv:book-3d-state", onState);
      resolve();
    };
    window.addEventListener("xv:book-3d-state", onState);
  });

  const minDisplayMs = prefersReducedMotion ? 250 : 600;
  const readyPromise = Promise.all([
    bookDonePromise,
    waitForFonts(2000),
    waitForBgVideo(prefersReducedMotion, saveData, 2000),
    wait(minDisplayMs),
  ]);

  const dismiss = async () => {
    if (dismissed) return;
    dismissed = true;
    window.removeEventListener("xv:book-3d-progress", onProgress);

    setProgress(1);
    await wait(180);

    try {
      if (prefersReducedMotion) {
        await animate(splash, { opacity: [1, 0] }, { duration: 0.25, ease: "easeOut" }).finished;
      } else {
        const tasks: Promise<unknown>[] = [
          animate(splash, { opacity: [1, 0] }, { duration: 0.7, ease: ROYAL_EASE }).finished,
        ];
        if (splashBurst) {
          tasks.push(
            animate(
              splashBurst,
              { opacity: [0, 0.65, 0], scale: [0.88, 1.18] },
              { duration: 0.72, ease: "easeOut" }
            ).finished
          );
        }
        if (splashCard) {
          tasks.push(
            animate(
              splashCard,
              { opacity: [1, 0], scale: [1, 1.07], y: [0, -14] },
              { duration: 0.62, ease: ROYAL_EASE }
            ).finished
          );
        }
        await Promise.all(tasks);
      }
    } finally {
      document.body.classList.remove("is-loading");
      splash.classList.add("is-hidden");
      splash.hidden = true;
      window.dispatchEvent(new CustomEvent("xv:splash-done"));
    }
  };

  // Seguro máximo de 6.5s para no bloquear nunca al invitado en conexiones muy lentas
  void Promise.race([readyPromise, wait(6500)]).finally(() => {
    void dismiss();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSplashScreen);
} else {
  initSplashScreen();
}
