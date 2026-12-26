import { animate } from "motion";
import { ROYAL_EASE } from "@shared/constants/motion";
import { onAppEvent } from "@shared/types/events";
import { isSaveDataEnabled, onDomReady, prefersReducedMotion, wait } from "@shared/utils/dom";
import { waitForFonts } from "@shared/utils/fonts";

function getPoeticMessage(percent: number): string {
  if (percent >= 95) return "¡La magia está lista!";
  if (percent >= 70) return "Ajustando el reloj de los sueños...";
  if (percent >= 35) return "Encendiendo las linternas del reino...";
  return "Preparando el grimorio mágico...";
}

function waitForBg3D(
  reducedMotion: boolean,
  saveData: boolean,
  timeoutMs = 2000
): Promise<void> {
  if (reducedMotion || saveData || window.__xvBg3DReady) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    let unsubscribe = () => {};
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    unsubscribe = onAppEvent("xv:bg-3d-ready", finish, { once: true });
  });
}

function initSplashScreen(): void {
  const splash = document.getElementById("splash-screen");
  const splashCard = document.getElementById("splash-card");
  const splashBurst = document.getElementById("splash-burst");
  const progressFill = document.getElementById("splash-progress-fill");
  const statusText = document.getElementById("splash-status-text");

  if (!splash) {
    document.body.classList.remove("is-loading");
    return;
  }

  const reducedMotion = prefersReducedMotion();
  const saveData = isSaveDataEnabled();

  let currentPercent = 6;
  let lastMessage = "";
  let dismissed = false;

  const setProgress = (fraction: number) => {
    const clamped = Math.min(100, Math.max(currentPercent, Math.round(fraction * 100)));
    currentPercent = clamped;
    if (progressFill) {
      progressFill.style.width = `${clamped}%`;
    }
    const message = getPoeticMessage(clamped);
    if (statusText && message !== lastMessage) {
      lastMessage = message;
      statusText.textContent = message;
    }
  };

  // Seed progress if the 3D book script already advanced before this initialized
  const initialState = window.__xvBootState;
  if (initialState) {
    setProgress(initialState.progress);
  }

  const offProgress = onAppEvent("xv:book-3d-progress", (detail) => {
    setProgress(Math.min(0.96, detail?.progress ?? 0));
  });

  const bookDonePromise = new Promise<void>((resolve) => {
    if (window.__xvBootState?.bookDone) {
      resolve();
      return;
    }
    const offState = onAppEvent("xv:book-3d-state", () => {
      offState();
      resolve();
    });
  });

  const minDisplayMs = reducedMotion ? 250 : 600;
  const readyPromise = Promise.all([
    bookDonePromise,
    waitForFonts(2000),
    waitForBg3D(reducedMotion, saveData, 2000),
    wait(minDisplayMs),
  ]);

  const dismiss = async () => {
    if (dismissed) return;
    dismissed = true;
    offProgress();

    setProgress(1);
    await wait(180);

    try {
      if (reducedMotion) {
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
    }
  };

  // Hard 6.5s failsafe so slow connections never trap the guest on the splash screen
  void Promise.race([readyPromise, wait(6500)]).finally(() => {
    void dismiss();
  });
}

onDomReady(initSplashScreen);
