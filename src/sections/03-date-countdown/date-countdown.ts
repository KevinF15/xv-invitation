function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

function setFlipDigit(el: HTMLElement, nextValue: string, reducedMotion: boolean): void {
  const prevValue = el.dataset.prevValue;
  el.textContent = nextValue;
  el.dataset.prevValue = nextValue;

  if (
    !reducedMotion &&
    prevValue !== undefined &&
    prevValue !== "--" &&
    prevValue !== nextValue
  ) {
    el.classList.remove("is-flipping");
    void el.offsetWidth;
    el.classList.add("is-flipping");
  }
}

function initCountdown() {
  const section = document.getElementById("seccion-fecha");
  const titleEl = document.getElementById("countdown-title");
  const frameWrap = document.getElementById("countdown-frame-wrap");
  const liveMsg = document.getElementById("countdown-live-msg");
  const liveText = document.getElementById("countdown-live-text");
  const daysBox = document.getElementById("cd-days-box");
  const daysEl = document.getElementById("cd-days");
  const daysLabelEl = document.getElementById("cd-days-label");
  const hoursEl = document.getElementById("cd-hours");
  const hoursLabelEl = document.getElementById("cd-hours-label");
  const minutesEl = document.getElementById("cd-minutes");
  const secondsEl = document.getElementById("cd-seconds");

  if (
    !section ||
    !titleEl ||
    !frameWrap ||
    !liveMsg ||
    !liveText ||
    !daysBox ||
    !daysEl ||
    !daysLabelEl ||
    !hoursEl ||
    !hoursLabelEl ||
    !minutesEl ||
    !secondsEl
  ) {
    return;
  }

  const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionMq.matches;
  reducedMotionMq.addEventListener("change", (event) => {
    reducedMotion = event.matches;
  });

  const receptionISO = section.dataset.receptionIso || "2027-02-13T19:00:00-04:00";
  const entranceISO = section.dataset.entranceIso || "2027-02-13T20:30:00-04:00";
  const receptionMs = new Date(receptionISO).getTime();
  const entranceMs = new Date(entranceISO).getTime();

  if (!Number.isFinite(receptionMs) || !Number.isFinite(entranceMs)) {
    return;
  }

  let intervalId: number | null = null;
  let reachedLiveState = false;

  const stopTimer = () => {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  };

  const updateTick = () => {
    const nowMs = Date.now();

    if (nowMs < receptionMs) {
      // Estado 1: Hasta el 13 de febrero de 2027 a las 19:00 (GMT-4)
      const diff = receptionMs - nowMs;
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      reachedLiveState = false;
      titleEl.classList.remove("hidden");
      titleEl.textContent = "El tiempo corre… ¡no llegues tarde!";
      daysBox.classList.remove("is-dimmed");
      daysBox.removeAttribute("aria-hidden");
      frameWrap.classList.remove("hidden");
      liveMsg.classList.add("is-hidden-live");

      daysEl.classList.toggle("is-three-digits", days >= 100);
      setFlipDigit(daysEl, padTwo(days), reducedMotion);
      setFlipDigit(hoursEl, padTwo(hours), reducedMotion);
      setFlipDigit(minutesEl, padTwo(minutes), reducedMotion);
      setFlipDigit(secondsEl, padTwo(seconds), reducedMotion);

      daysLabelEl.textContent = days === 1 ? "Día" : "Días";
      hoursLabelEl.textContent = hours === 1 ? "Hora" : "Horas";
    } else if (nowMs < entranceMs) {
      // Estado 2: De 19:00 a 20:30 (GMT-4) del 13 de febrero de 2027
      const diff = entranceMs - nowMs;
      const totalSeconds = Math.floor(diff / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      reachedLiveState = false;
      titleEl.classList.remove("hidden");
      titleEl.textContent = "¡La recepción ha comenzado! Las princesas entran en:";
      daysBox.classList.add("is-dimmed");
      daysBox.setAttribute("aria-hidden", "true");
      frameWrap.classList.remove("hidden");
      liveMsg.classList.add("is-hidden-live");

      daysEl.classList.remove("is-three-digits");
      daysEl.textContent = "—";
      daysEl.dataset.prevValue = "—";
      setFlipDigit(hoursEl, padTwo(hours), reducedMotion);
      setFlipDigit(minutesEl, padTwo(minutes), reducedMotion);
      setFlipDigit(secondsEl, padTwo(seconds), reducedMotion);

      daysLabelEl.textContent = "Días";
      hoursLabelEl.textContent = hours === 1 ? "Hora" : "Horas";
    } else {
      // Estado 3: A partir de las 20:30 (GMT-4) del 13 de febrero de 2027
      titleEl.classList.add("hidden");
      frameWrap.classList.add("hidden");
      liveMsg.classList.remove("is-hidden-live");
      if (!reachedLiveState) {
        reachedLiveState = true;
        liveText.textContent = "¡Bienvenidos a la gran noche de Arianna y Arianny!";
      }
      stopTimer();
    }
  };

  const startTimer = () => {
    if (intervalId !== null || document.hidden || reachedLiveState) return;
    intervalId = window.setInterval(updateTick, 1000);
  };

  updateTick();
  startTimer();

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopTimer();
    } else {
      updateTick();
      startTimer();
    }
  });

  window.addEventListener("pagehide", stopTimer);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCountdown);
} else {
  initCountdown();
}
