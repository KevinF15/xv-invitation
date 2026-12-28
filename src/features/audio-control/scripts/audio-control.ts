import { STORAGE_KEYS } from "@shared/constants/storage";
import { onAppEvent } from "@shared/types/events";
import { isSaveDataEnabled, onDomReady, prefersReducedMotion } from "@shared/utils/dom";
import { readStorage, writeStorage } from "@shared/utils/storage";

const HOLD_DELAY_MS = 420;
const HOLD_MOVE_THRESHOLD_PX = 10;
const LONG_PRESS_CLICK_GUARD_MS = 500;
const TARGET_VOLUME = 0.45;
const FADE_IN_DURATION_MS = 650;

function initAudioControl(): void {
  const container = document.getElementById("audio-control-container");
  const toggleBtn = document.getElementById("audio-toggle-btn") as HTMLButtonElement | null;
  const liveStatus = document.getElementById("audio-live-status");
  const menu = document.getElementById("audio-track-menu");
  const audio = document.getElementById("xv-bg-audio") as HTMLAudioElement | null;
  const trackButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("#audio-track-menu [data-track-id][data-track-src]")
  );

  if (!container || !toggleBtn || !audio) return;

  const reducedMotion = prefersReducedMotion();
  if (isSaveDataEnabled()) {
    audio.preload = "none";
  }

  // Keep button unfocusable behind the splash screen while loading
  const isSplashActive = document.body.classList.contains("is-loading");
  if (isSplashActive) {
    container.inert = true;
  }

  let isMenuOpen = false;
  let menuCloseTimer = 0;
  let userPaused = false;
  let pausedByVisibility = false;
  let fadeRafId = 0;
  let gestureUnlockAttached = false;

  let holdTimer = 0;
  let holdStartX = 0;
  let holdStartY = 0;
  let longPressTriggeredAt = 0;

  const announce = (message: string) => {
    if (!liveStatus) return;
    liveStatus.textContent = "";
    window.requestAnimationFrame(() => {
      liveStatus.textContent = message;
    });
  };

  const cancelFade = () => {
    if (fadeRafId) {
      window.cancelAnimationFrame(fadeRafId);
      fadeRafId = 0;
    }
  };

  const fadeInVolume = () => {
    cancelFade();
    if (reducedMotion) {
      audio.volume = TARGET_VOLUME;
      return;
    }
    const start = performance.now();
    audio.volume = 0.02;
    const step = (now: number) => {
      if (audio.paused) {
        fadeRafId = 0;
        return;
      }
      const t = Math.min(1, (now - start) / FADE_IN_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      audio.volume = 0.02 + (TARGET_VOLUME - 0.02) * eased;
      if (t < 1) {
        fadeRafId = window.requestAnimationFrame(step);
      } else {
        fadeRafId = 0;
      }
    };
    fadeRafId = window.requestAnimationFrame(step);
  };

  const updateUI = (playing: boolean) => {
    toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    toggleBtn.setAttribute(
      "aria-label",
      playing ? "Pausar música de fondo" : "Activar música de fondo"
    );
    toggleBtn.classList.toggle("is-playing", playing);
  };

  const updateTrackSelectionUI = (selectedId: string) => {
    trackButtons.forEach((btn) => {
      const isSelected = btn.dataset.trackId === selectedId;
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");
    });
  };

  // Hydrate persisted track before any playback starts
  const savedTrackId = readStorage("local", STORAGE_KEYS.audioTrack);
  const initialBtn =
    trackButtons.find((btn) => btn.dataset.trackId === savedTrackId) ?? trackButtons[0] ?? null;
  let activeTrackId = initialBtn?.dataset.trackId ?? "";
  let activeTrackSrc = initialBtn?.dataset.trackSrc ?? audio.getAttribute("src") ?? "";

  if (activeTrackId) {
    updateTrackSelectionUI(activeTrackId);
  }
  if (activeTrackSrc && audio.getAttribute("src") !== activeTrackSrc) {
    audio.setAttribute("src", activeTrackSrc);
  }

  const getActiveTrackIndex = (): number => {
    const idx = trackButtons.findIndex((btn) => btn.dataset.trackId === activeTrackId);
    return idx >= 0 ? idx : 0;
  };

  const closeMenu = (restoreFocus = false) => {
    if (!menu || !isMenuOpen) return;
    isMenuOpen = false;
    toggleBtn.setAttribute("aria-expanded", "false");
    menu.classList.remove("is-open");
    window.clearTimeout(menuCloseTimer);
    if (reducedMotion) {
      menu.hidden = true;
    } else {
      menuCloseTimer = window.setTimeout(() => {
        if (!isMenuOpen) {
          menu.hidden = true;
        }
      }, 220);
    }
    if (restoreFocus) {
      toggleBtn.focus();
    }
  };

  const openMenu = (focusIndex?: number) => {
    if (!menu || trackButtons.length === 0) return;
    if (isMenuOpen) {
      if (typeof focusIndex === "number") {
        trackButtons[focusIndex]?.focus();
      }
      return;
    }
    isMenuOpen = true;
    window.clearTimeout(menuCloseTimer);
    toggleBtn.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    window.requestAnimationFrame(() => {
      if (isMenuOpen) {
        menu.classList.add("is-open");
        if (typeof focusIndex === "number") {
          trackButtons[focusIndex]?.focus();
        }
      }
    });
  };

  const detachFirstGestureUnlock = () => {
    if (!gestureUnlockAttached) return;
    gestureUnlockAttached = false;
    window.removeEventListener("pointerdown", handleFirstGesture, true);
    window.removeEventListener("keydown", handleFirstGesture, true);
  };

  const handleFirstGesture = (event: Event) => {
    if (document.body.classList.contains("is-loading")) return;
    // Let the audio button & menu handle their own click/long-press without racing
    if (
      event.target instanceof Node &&
      (toggleBtn.contains(event.target) || Boolean(menu?.contains(event.target)))
    ) {
      detachFirstGestureUnlock();
      return;
    }
    detachFirstGestureUnlock();
    if (!userPaused && audio.paused) {
      void tryPlay(true, false);
    }
  };

  const attachFirstGestureUnlock = () => {
    if (gestureUnlockAttached || userPaused) return;
    gestureUnlockAttached = true;
    window.addEventListener("pointerdown", handleFirstGesture, { capture: true, passive: true });
    window.addEventListener("keydown", handleFirstGesture, { capture: true });
  };

  const tryPlay = async (withFade = true, announceOnSuccess = false): Promise<void> => {
    if (!audio.paused) {
      detachFirstGestureUnlock();
      updateUI(true);
      return;
    }
    try {
      audio.volume = withFade && !reducedMotion ? 0.02 : TARGET_VOLUME;
      await audio.play();
      detachFirstGestureUnlock();
      if (withFade) {
        fadeInVolume();
      }
      updateUI(true);
      if (announceOnSuccess) {
        announce("Música activada");
      }
    } catch (error) {
      cancelFade();
      const errName = error instanceof DOMException ? error.name : "";
      if (errName === "NotAllowedError") {
        attachFirstGestureUnlock();
        updateUI(false);
        return;
      }
      if (errName === "AbortError") {
        updateUI(false);
        return;
      }
      // Keep the button visible and retryable on transient network failures
      updateUI(false);
      announce("No se pudo cargar la melodía, toca para reintentar");
    }
  };

  // Keep UI synchronized with OS/browser media interruptions
  audio.addEventListener("play", () => {
    updateUI(true);
  });

  audio.addEventListener("pause", () => {
    cancelFade();
    updateUI(false);
  });

  audio.addEventListener("error", () => {
    cancelFade();
    updateUI(false);
    announce("No se pudo cargar la melodía, toca para reintentar");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!audio.paused) {
        pausedByVisibility = true;
        audio.pause();
      }
    } else if (pausedByVisibility) {
      pausedByVisibility = false;
      if (!userPaused) {
        void tryPlay(true, false);
      }
    }
  });

  const selectTrack = (btn: HTMLButtonElement) => {
    const nextId = btn.dataset.trackId;
    const nextSrc = btn.dataset.trackSrc;
    const nextLabel = btn.dataset.trackLabel ?? nextId ?? "";
    if (!nextId || !nextSrc) return;

    const changed = nextSrc !== activeTrackSrc;
    activeTrackId = nextId;
    activeTrackSrc = nextSrc;
    userPaused = false;
    pausedByVisibility = false;
    writeStorage("local", STORAGE_KEYS.audioTrack, nextId);
    updateTrackSelectionUI(nextId);
    closeMenu(true);

    if (changed) {
      cancelFade();
      audio.pause();
      audio.src = nextSrc;
      audio.load();
      announce(`Melodía cambiada a ${nextLabel}`);
      void tryPlay(true, false);
    } else if (audio.paused) {
      void tryPlay(true, true);
    }
  };

  const cancelHold = () => {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    toggleBtn.classList.remove("is-holding");
  };

  toggleBtn.addEventListener("pointerdown", (e) => {
    if (trackButtons.length === 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    cancelHold();
    holdStartX = e.clientX;
    holdStartY = e.clientY;
    toggleBtn.classList.add("is-holding");
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      toggleBtn.classList.remove("is-holding");
      longPressTriggeredAt = performance.now();
      if (isMenuOpen) {
        closeMenu(false);
      } else {
        openMenu();
      }
    }, HOLD_DELAY_MS);
  });

  toggleBtn.addEventListener("pointermove", (e) => {
    if (!holdTimer) return;
    const dx = Math.abs(e.clientX - holdStartX);
    const dy = Math.abs(e.clientY - holdStartY);
    if (dx > HOLD_MOVE_THRESHOLD_PX || dy > HOLD_MOVE_THRESHOLD_PX) {
      cancelHold();
    }
  });

  toggleBtn.addEventListener("pointerup", cancelHold);
  toggleBtn.addEventListener("pointercancel", cancelHold);
  toggleBtn.addEventListener("pointerleave", cancelHold);
  toggleBtn.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  toggleBtn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openMenu(getActiveTrackIndex());
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openMenu(trackButtons.length - 1);
    }
  });

  toggleBtn.addEventListener("click", () => {
    // Time-bounded guard so releasing a long-press outside the button never eats the next tap
    if (performance.now() - longPressTriggeredAt < LONG_PRESS_CLICK_GUARD_MS) {
      longPressTriggeredAt = 0;
      return;
    }

    // Dismissing an open menu should not unexpectedly toggle playback
    if (isMenuOpen) {
      closeMenu(false);
      return;
    }

    if (audio.paused) {
      userPaused = false;
      pausedByVisibility = false;
      void tryPlay(true, true);
    } else {
      userPaused = true;
      pausedByVisibility = false;
      detachFirstGestureUnlock();
      cancelFade();
      audio.pause();
      announce("Música en pausa");
    }
  });

  trackButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      selectTrack(btn);
    });

    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        trackButtons[(idx + 1) % trackButtons.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        trackButtons[(idx - 1 + trackButtons.length) % trackButtons.length]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        trackButtons[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        trackButtons[trackButtons.length - 1]?.focus();
      } else if (e.key === "Tab") {
        closeMenu(false);
      }
    });
  });

  document.addEventListener("pointerdown", (e) => {
    if (!isMenuOpen || !menu) return;
    const target = e.target;
    if (target instanceof Node && !menu.contains(target) && !toggleBtn.contains(target)) {
      closeMenu(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isMenuOpen) {
      closeMenu(true);
    }
  });

  // Start background music cleanly on the deliberate book-opening gesture
  onAppEvent("xv:open-book", () => {
    if (!userPaused && audio.paused) {
      pausedByVisibility = false;
      void tryPlay(true, false);
    }
  });

  onAppEvent("xv:story-restored", () => {
    updateUI(!audio.paused);
  });

  // Start background music as soon as the closed-book cover appears
  const startCoverAutoplay = () => {
    if (!userPaused && audio.paused) {
      pausedByVisibility = false;
      void tryPlay(true, false);
    }
  };

  if (isSplashActive) {
    const observer = new MutationObserver(() => {
      if (!document.body.classList.contains("is-loading")) {
        container.inert = false;
        observer.disconnect();
        startCoverAutoplay();
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  } else {
    startCoverAutoplay();
  }
}

onDomReady(initAudioControl);
