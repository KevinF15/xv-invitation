export type CountdownState =
  | {
      phase: "pre-reception";
      days: number;
      hours: number;
      minutes: number;
      seconds: number;
    }
  | {
      phase: "reception";
      hours: number;
      minutes: number;
      seconds: number;
    }
  | {
      phase: "live";
    };

export function padTwoDigits(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

export function computeCountdownState(
  nowMs: number,
  receptionMs: number,
  entranceMs: number
): CountdownState {
  if (nowMs < receptionMs) {
    const totalSeconds = Math.floor((receptionMs - nowMs) / 1000);
    return {
      phase: "pre-reception",
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  }

  if (nowMs < entranceMs) {
    const totalSeconds = Math.floor((entranceMs - nowMs) / 1000);
    return {
      phase: "reception",
      hours: Math.floor(totalSeconds / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  }

  return { phase: "live" };
}
