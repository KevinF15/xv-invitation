function initAudioControl() {
  const container = document.getElementById("audio-control-container");
  const toggleBtn = document.getElementById("audio-toggle-btn") as HTMLButtonElement | null;
  const label = document.getElementById("audio-status-label");
  const audio = document.getElementById("xv-bg-audio") as HTMLAudioElement | null;

  if (!container || !toggleBtn || !label || !audio) return;

  let audioAvailable = true;
  let pendingReveal = false;

  const revealControl = () => {
    container.hidden = false;
    container.classList.remove("is-hidden");
    container.classList.add("is-visible");
  };

  const updateUI = (playing: boolean) => {
    label.textContent = playing ? "Música: ON" : "Música: OFF";
    toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    toggleBtn.classList.toggle("is-playing", playing);
  };

  const disableControl = () => {
    audioAvailable = false;
    pendingReveal = false;
    updateUI(false);
    container.classList.remove("is-visible");
    container.classList.add("is-hidden");
    container.hidden = true;
  };

  audio.addEventListener("error", disableControl);

  const sourceEl = audio.querySelector("source");
  if (sourceEl) {
    sourceEl.addEventListener("error", disableControl);
  }

  const tryPlay = async (deferReveal = false) => {
    if (!audioAvailable) {
      disableControl();
      return;
    }
    try {
      audio.volume = 0.45;
      await audio.play();
      updateUI(true);
      if (deferReveal) {
        pendingReveal = true;
      } else {
        pendingReveal = false;
        revealControl();
      }
    } catch (error) {
      const errName = error instanceof DOMException ? error.name : "";
      if (errName === "NotAllowedError") {
        updateUI(false);
        if (deferReveal) {
          pendingReveal = true;
        } else {
          pendingReveal = false;
          revealControl();
        }
      } else {
        disableControl();
      }
    }
  };

  window.addEventListener("xv:open-book", (event) => {
    const defer = Boolean((event as CustomEvent<{ deferButtonReveal?: boolean }>).detail?.deferButtonReveal);
    void tryPlay(defer);
  });

  window.addEventListener("xv:story-revealed", () => {
    if (pendingReveal && audioAvailable) {
      pendingReveal = false;
      revealControl();
    }
  });

  window.addEventListener("xv:story-restored", () => {
    if (audioAvailable) {
      pendingReveal = false;
      updateUI(false);
      revealControl();
    }
  });

  toggleBtn.addEventListener("click", () => {
    if (!audioAvailable) {
      disableControl();
      return;
    }
    if (audio.paused) {
      void tryPlay();
    } else {
      audio.pause();
      updateUI(false);
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAudioControl);
} else {
  initAudioControl();
}
