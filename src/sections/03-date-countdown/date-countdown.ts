function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

function initCountdown() {
  const section = document.getElementById("seccion-fecha");
  const titleEl = document.getElementById("countdown-title");
  const frameWrap = document.getElementById("countdown-frame-wrap");
  const liveMsg = document.getElementById("countdown-live-msg");
  const daysBox = document.getElementById("cd-days-box");
  const daysEl = document.getElementById("cd-days");
  const hoursEl = document.getElementById("cd-hours");
  const minutesEl = document.getElementById("cd-minutes");
  const secondsEl = document.getElementById("cd-seconds");

  if (
    !section ||
    !titleEl ||
    !frameWrap ||
    !liveMsg ||
    !daysBox ||
    !daysEl ||
    !hoursEl ||
    !minutesEl ||
    !secondsEl
  ) {
    return;
  }

  const receptionISO = section.dataset.receptionIso || "2027-02-13T19:00:00-04:00";
  const entranceISO = section.dataset.entranceIso || "2027-02-13T20:30:00-04:00";
  const receptionMs = new Date(receptionISO).getTime();
  const entranceMs = new Date(entranceISO).getTime();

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

      titleEl.textContent = "El tiempo corre... ¡No llegues tarde!";
      daysBox.classList.remove("is-dimmed");
      frameWrap.classList.remove("hidden");
      liveMsg.classList.add("hidden");

      daysEl.textContent = padTwo(days);
      hoursEl.textContent = padTwo(hours);
      minutesEl.textContent = padTwo(minutes);
      secondsEl.textContent = padTwo(seconds);
    } else if (nowMs < entranceMs) {
      // Estado 2: De 19:00 a 20:30 (GMT-4) del 13 de febrero de 2027
      const diff = entranceMs - nowMs;
      const totalSeconds = Math.floor(diff / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      titleEl.textContent =
        "¡La magia está por comenzar! Las princesas harán su entrada en:";
      daysBox.classList.add("is-dimmed");
      frameWrap.classList.remove("hidden");
      liveMsg.classList.add("hidden");

      daysEl.textContent = "00";
      hoursEl.textContent = padTwo(hours);
      minutesEl.textContent = padTwo(minutes);
      secondsEl.textContent = padTwo(seconds);
    } else {
      // Estado 3: A partir de las 20:30 (GMT-4) del 13 de febrero de 2027
      titleEl.classList.add("hidden");
      frameWrap.classList.add("hidden");
      liveMsg.classList.remove("hidden");
    }
  };

  updateTick();
  window.setInterval(updateTick, 1000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCountdown);
} else {
  initCountdown();
}
