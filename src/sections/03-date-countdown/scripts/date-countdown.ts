import { eventConfig } from "@config/event";
import { onDomReady } from "@shared/utils/dom";
import { computeCountdownState, padTwoDigits } from "./countdown-state";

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

function initCountdown(): void {
  const section = document.getElementById("date-section");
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

  const receptionISO = section.dataset.receptionIso || eventConfig.dates.receptionISO;
  const entranceISO = section.dataset.entranceIso || eventConfig.dates.entranceISO;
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
    const state = computeCountdownState(Date.now(), receptionMs, entranceMs);

    if (state.phase === "pre-reception") {
      reachedLiveState = false;
      titleEl.classList.remove("hidden");
      titleEl.textContent = "El tiempo corre… ¡no llegues tarde!";
      daysBox.classList.remove("is-dimmed");
      daysBox.removeAttribute("aria-hidden");
      frameWrap.classList.remove("hidden");
      liveMsg.classList.add("is-hidden-live");

      daysEl.classList.toggle("is-three-digits", state.days >= 100);
      setFlipDigit(daysEl, padTwoDigits(state.days), reducedMotion);
      setFlipDigit(hoursEl, padTwoDigits(state.hours), reducedMotion);
      setFlipDigit(minutesEl, padTwoDigits(state.minutes), reducedMotion);
      setFlipDigit(secondsEl, padTwoDigits(state.seconds), reducedMotion);

      daysLabelEl.textContent = state.days === 1 ? "Día" : "Días";
      hoursLabelEl.textContent = state.hours === 1 ? "Hora" : "Horas";
      return;
    }

    if (state.phase === "reception") {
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
      setFlipDigit(hoursEl, padTwoDigits(state.hours), reducedMotion);
      setFlipDigit(minutesEl, padTwoDigits(state.minutes), reducedMotion);
      setFlipDigit(secondsEl, padTwoDigits(state.seconds), reducedMotion);

      daysLabelEl.textContent = "Días";
      hoursLabelEl.textContent = state.hours === 1 ? "Hora" : "Horas";
      return;
    }

    titleEl.classList.add("hidden");
    frameWrap.classList.add("hidden");
    liveMsg.classList.remove("is-hidden-live");
    if (!reachedLiveState) {
      reachedLiveState = true;
      liveText.textContent = "¡Bienvenidos a la gran noche de Arianna y Arianny!";
    }
    stopTimer();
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

onDomReady(initCountdown);
