import { STORAGE_KEYS } from "@shared/constants/storage";
import { hashInvitePin } from "@shared/utils/pin-hash";
import { readStorage, removeStorage, writeStorage } from "@shared/utils/storage";
import type { InviteGeneratorConfig } from "./invite-config";

export interface PinGateController {
  hasValidSession: () => boolean;
  focusInput: () => void;
  lock: () => void;
  clearError: () => void;
  clearTimers: () => void;
}

export interface PinGateCallbacks {
  onUnlock: (focusGuest: boolean, animateReveal: boolean) => void;
  onLock: () => void;
}

export function createPinGateController(
  config: InviteGeneratorConfig,
  callbacks: PinGateCallbacks
): PinGateController | null {
  const pinForm = document.getElementById("pin-form") as HTMLFormElement | null;
  const pinInput = document.getElementById("pin-input") as HTMLInputElement | null;
  if (!pinForm || !pinInput) return null;

  const pinOtp = document.getElementById("pin-otp");
  const otpSlotEls = pinOtp
    ? Array.from(pinOtp.querySelectorAll<HTMLElement>("[data-otp-slot]"))
    : [];
  const pinToggleVis = document.getElementById("pin-toggle-vis") as HTMLButtonElement | null;
  const pinEyeShow = document.getElementById("pin-eye-show");
  const pinEyeHide = document.getElementById("pin-eye-hide");
  const pinError = document.getElementById("pin-error");

  let revealedIndex = -1;
  let prevDigitsLength = 0;
  let isOtpFocused = false;
  let maskTimer: number | null = null;
  let autoSubmitTimer: number | null = null;
  let errorClearTimer: number | null = null;

  const clearTimers = () => {
    if (maskTimer !== null) {
      window.clearTimeout(maskTimer);
      maskTimer = null;
    }
    if (autoSubmitTimer !== null) {
      window.clearTimeout(autoSubmitTimer);
      autoSubmitTimer = null;
    }
    if (errorClearTimer !== null) {
      window.clearTimeout(errorClearTimer);
      errorClearTimer = null;
    }
  };

  const renderOtpSlots = () => {
    if (!config.isOtpMode || otpSlotEls.length === 0) return;
    const digits = pinInput.value;
    const activeIndex = Math.min(digits.length, config.pinLength - 1);

    for (let i = 0; i < otpSlotEls.length; i++) {
      const slot = otpSlotEls[i];
      slot.classList.remove("is-active", "is-filled", "is-empty");
      slot.textContent = "";

      if (i < digits.length) {
        slot.classList.add("is-filled");
        if (i === revealedIndex) {
          slot.textContent = digits[i];
        } else {
          const dot = document.createElement("span");
          dot.className = "invite-otp__dot";
          slot.appendChild(dot);
        }
      } else {
        slot.classList.add("is-empty");
      }

      if (isOtpFocused && i === activeIndex) {
        slot.classList.add("is-active");
      }
    }
  };

  const moveCaretToEnd = () => {
    const len = pinInput.value.length;
    try {
      pinInput.setSelectionRange(len, len);
    } catch {
      // Some browsers disallow setSelectionRange depending on input type
    }
  };

  const showError = (message: string) => {
    if (!pinError) return;
    pinError.textContent = message;
    if (message) {
      pinInput.setAttribute("aria-invalid", "true");
      pinInput.setAttribute("aria-describedby", "pin-error");
      pinOtp?.classList.add("is-invalid");
    } else {
      pinInput.removeAttribute("aria-invalid");
      pinInput.removeAttribute("aria-describedby");
      pinOtp?.classList.remove("is-invalid");
    }
  };

  const verifyPin = async (enteredRaw: string) => {
    const entered = config.isOtpMode ? enteredRaw.replace(/\D/g, "") : enteredRaw.trim();

    if (!entered) {
      showError(
        config.isOtpMode
          ? `Ingresa los ${config.pinLength} dígitos del PIN.`
          : "Escribe la clave para entrar."
      );
      pinInput.focus();
      return;
    }

    if (config.isOtpMode && entered.length < config.pinLength) {
      showError(`Ingresa los ${config.pinLength} dígitos del PIN.`);
      pinInput.focus();
      return;
    }

    let enteredHash: string;
    try {
      enteredHash = await hashInvitePin(entered);
    } catch {
      showError("Abre esta página en HTTPS o localhost para validar el acceso.");
      return;
    }

    if (enteredHash !== config.expectedPinHash) {
      if (config.isOtpMode) {
        showError(`PIN incorrecto. Verifica los ${config.pinLength} dígitos e intenta de nuevo.`);
        pinInput.focus();
        if (errorClearTimer !== null) {
          window.clearTimeout(errorClearTimer);
        }
        errorClearTimer = window.setTimeout(() => {
          errorClearTimer = null;
          pinInput.value = "";
          revealedIndex = -1;
          prevDigitsLength = 0;
          renderOtpSlots();
          moveCaretToEnd();
        }, 420);
      } else {
        showError("Clave incorrecta. Verifica e intenta de nuevo.");
        pinInput.focus();
        pinInput.select();
      }
      return;
    }

    writeStorage("local", STORAGE_KEYS.inviteAuth, config.expectedPinHash);
    callbacks.onUnlock(true, true);
  };

  if (config.isOtpMode) {
    pinInput.addEventListener("focus", () => {
      isOtpFocused = true;
      moveCaretToEnd();
      renderOtpSlots();
    });

    pinInput.addEventListener("blur", () => {
      isOtpFocused = false;
      renderOtpSlots();
    });

    pinInput.addEventListener("click", moveCaretToEnd);

    pinInput.addEventListener("input", () => {
      if (errorClearTimer !== null) {
        window.clearTimeout(errorClearTimer);
        errorClearTimer = null;
      }
      if (autoSubmitTimer !== null) {
        window.clearTimeout(autoSubmitTimer);
        autoSubmitTimer = null;
      }
      if (pinError?.textContent) {
        showError("");
      }

      const clean = pinInput.value.replace(/\D/g, "").slice(0, config.pinLength);
      if (pinInput.value !== clean) {
        pinInput.value = clean;
      }

      if (maskTimer !== null) {
        window.clearTimeout(maskTimer);
        maskTimer = null;
      }

      if (clean.length === prevDigitsLength + 1) {
        revealedIndex = clean.length - 1;
        maskTimer = window.setTimeout(() => {
          maskTimer = null;
          revealedIndex = -1;
          renderOtpSlots();
        }, 450);
      } else {
        revealedIndex = -1;
      }

      prevDigitsLength = clean.length;
      renderOtpSlots();

      if (clean.length === config.pinLength) {
        autoSubmitTimer = window.setTimeout(() => {
          autoSubmitTimer = null;
          void verifyPin(clean);
        }, 180);
      }
    });
  } else {
    pinToggleVis?.addEventListener("click", () => {
      const isPassword = pinInput.type === "password";
      pinInput.type = isPassword ? "text" : "password";
      pinToggleVis.setAttribute("aria-pressed", String(isPassword));
      pinToggleVis.setAttribute("aria-label", isPassword ? "Ocultar clave" : "Mostrar clave");
      if (isPassword) {
        pinEyeShow?.setAttribute("hidden", "");
        pinEyeHide?.removeAttribute("hidden");
      } else {
        pinEyeShow?.removeAttribute("hidden");
        pinEyeHide?.setAttribute("hidden", "");
      }
    });

    pinInput.addEventListener("input", () => {
      if (pinError?.textContent) {
        showError("");
      }
    });
  }

  pinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (autoSubmitTimer !== null) {
      window.clearTimeout(autoSubmitTimer);
      autoSubmitTimer = null;
    }
    void verifyPin(pinInput.value);
  });

  renderOtpSlots();

  return {
    hasValidSession: () =>
      Boolean(config.expectedPinHash) &&
      readStorage("local", STORAGE_KEYS.inviteAuth) === config.expectedPinHash,
    focusInput: () => pinInput.focus(),
    clearError: () => showError(""),
    clearTimers,
    lock: () => {
      clearTimers();
      removeStorage("local", STORAGE_KEYS.inviteAuth);
      callbacks.onLock();
      pinInput.value = "";
      if (!config.isOtpMode) {
        pinInput.type = "password";
      }
      revealedIndex = -1;
      prevDigitsLength = 0;
      renderOtpSlots();
      if (pinToggleVis) {
        pinToggleVis.setAttribute("aria-label", "Mostrar clave");
        pinToggleVis.setAttribute("aria-pressed", "false");
      }
      pinEyeShow?.removeAttribute("hidden");
      pinEyeHide?.setAttribute("hidden", "");
      showError("");
      pinInput.focus();
    },
  };
}
