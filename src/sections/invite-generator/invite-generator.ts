import {
  buildShortInviteUrl,
  buildWhatsAppInviteMessage,
  type InvitePayload,
} from "../../utils/invite-link";
import { hashInvitePin } from "../../utils/pin-hash";
import inviteMessageTemplate from "../../config/invite-message.txt?raw";

const AUTH_STORAGE_KEY = "xv_invitar_auth_v1";
const CHAR_COUNT_THRESHOLD = 45;
const MAX_GUEST_LENGTH = 60;

function normalizeGuestName(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function copyTextFallback(text: string): boolean {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyTextFallback(text);
    }
  }
  return copyTextFallback(text);
}

function readStoredHash(): string | null {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredHash(hash: string): void {
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, hash);
  } catch {
    // Ignora errores si localStorage está deshabilitado (modo privado estricto)
  }
}

function clearStoredHash(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignora errores de almacenamiento
  }
}

function initInviteGenerator(): void {
  const root = document.getElementById("invite-generator-root");
  if (!root) {
    return;
  }

  const expectedPinHash = root.dataset.pinHash || "";
  const pinMode = root.dataset.pinMode === "otp" ? "otp" : "password";
  const pinLength = Number(root.dataset.pinLength || "0");
  const isOtpMode = pinMode === "otp" && pinLength >= 4 && pinLength <= 6;

  const minPasses = Number(root.dataset.minPasses || "1");
  const maxPasses = Number(root.dataset.maxPasses || "10");
  const defaultPasses = Number(root.dataset.defaultPasses || "2");
  const defaultTable = root.dataset.defaultTable || "1";
  const eventDate = root.dataset.eventDate || "13 de febrero de 2027";
  const rsvpDeadline = root.dataset.rsvpDeadline || "1 de febrero";

  const pinGate = document.getElementById("pin-gate");
  const pinForm = document.getElementById("pin-form") as HTMLFormElement | null;
  const pinInput = document.getElementById("pin-input") as HTMLInputElement | null;
  const pinOtp = document.getElementById("pin-otp");
  const otpSlotEls = pinOtp
    ? Array.from(pinOtp.querySelectorAll<HTMLElement>("[data-otp-slot]"))
    : [];
  const pinToggleVis = document.getElementById("pin-toggle-vis") as HTMLButtonElement | null;
  const pinEyeShow = document.getElementById("pin-eye-show");
  const pinEyeHide = document.getElementById("pin-eye-hide");
  const pinError = document.getElementById("pin-error");

  const generatorApp = document.getElementById("generator-app");
  const lockBtn = document.getElementById("btn-lock-app") as HTMLButtonElement | null;

  const formCard = document.getElementById("form-card");
  const inviteForm = document.getElementById("invite-form") as HTMLFormElement | null;
  const guestInput = document.getElementById("guest-name") as HTMLInputElement | null;
  const clearGuestBtn = document.getElementById("btn-clear-guest") as HTMLButtonElement | null;
  const guestCountEl = document.getElementById("guest-name-count");
  const guestError = document.getElementById("guest-name-error");
  const passesDecBtn = document.getElementById("btn-passes-dec") as HTMLButtonElement | null;
  const passesIncBtn = document.getElementById("btn-passes-inc") as HTMLButtonElement | null;
  const passesDisplay = document.getElementById("passes-value");
  const tableSelect = document.getElementById("guest-table") as HTMLSelectElement | null;

  const resultCard = document.getElementById("result-card");
  const resultTitle = document.getElementById("result-card-title");
  const editInviteBtn = document.getElementById("btn-edit-invite") as HTMLButtonElement | null;
  const summaryGuest = document.getElementById("result-guest-summary");
  const summaryMeta = document.getElementById("result-meta-summary");
  const messageWrap = document.getElementById("whatsapp-message-wrap");
  const messagePreview = document.getElementById("whatsapp-message-preview");
  const copyMsgBtn = document.getElementById("btn-copy-message") as HTMLButtonElement | null;
  const copyMsgLabel = document.getElementById("copy-msg-label");
  const copyMsgIconDefault = document.getElementById("copy-msg-icon-default");
  const copyMsgIconDone = document.getElementById("copy-msg-icon-done");
  const shortUrlOutput = document.getElementById("short-url-output") as HTMLInputElement | null;
  const copyLinkBtn = document.getElementById("btn-copy-link") as HTMLButtonElement | null;
  const copyLinkLabel = document.getElementById("copy-link-label");
  const copyLinkIconDefault = document.getElementById("copy-link-icon-default");
  const copyLinkIconDone = document.getElementById("copy-link-icon-done");
  const previewLink = document.getElementById("btn-preview-link") as HTMLAnchorElement | null;
  const resetBtn = document.getElementById("btn-reset-form") as HTMLButtonElement | null;
  const copyStatusSr = document.getElementById("copy-status-sr");
  const copyError = document.getElementById("copy-error");

  if (
    !pinGate ||
    !pinForm ||
    !pinInput ||
    !generatorApp ||
    !formCard ||
    !inviteForm ||
    !guestInput ||
    !passesDecBtn ||
    !passesIncBtn ||
    !passesDisplay ||
    !tableSelect ||
    !resultCard ||
    !messagePreview ||
    !copyMsgBtn ||
    !shortUrlOutput ||
    !copyLinkBtn ||
    !previewLink
  ) {
    return;
  }

  let passes = Math.min(maxPasses, Math.max(minPasses, defaultPasses));
  let currentShortUrl = "";
  let currentMessage = "";
  let copyMsgResetTimer: number | null = null;
  let copyLinkResetTimer: number | null = null;

  // Estado específico para OTP
  let revealedIndex = -1;
  let prevDigitsLength = 0;
  let isOtpFocused = false;
  let maskTimer: number | null = null;
  let autoSubmitTimer: number | null = null;
  let errorClearTimer: number | null = null;

  function clearOtpTimers(): void {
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
  }

  function renderOtpSlots(): void {
    if (!isOtpMode || !pinInput || otpSlotEls.length === 0) return;
    const digits = pinInput.value;
    const activeIndex = Math.min(digits.length, pinLength - 1);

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
  }

  function moveCaretToEnd(): void {
    if (!pinInput) return;
    const len = pinInput.value.length;
    try {
      pinInput.setSelectionRange(len, len);
    } catch {
      // Algunos navegadores ignoran setSelectionRange según el tipo de input
    }
  }

  function showPinError(message: string): void {
    if (!pinError || !pinInput) return;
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
  }

  function showGuestError(message: string): void {
    if (!guestError || !guestInput) return;
    guestError.textContent = message;
    if (message) {
      guestInput.setAttribute("aria-invalid", "true");
      guestInput.setAttribute("aria-describedby", "guest-name-hint guest-name-error");
    } else {
      guestInput.removeAttribute("aria-invalid");
      guestInput.setAttribute("aria-describedby", "guest-name-hint");
    }
  }

  function updateGuestMeta(): void {
    if (!guestInput) return;
    const len = guestInput.value.length;
    if (clearGuestBtn) {
      clearGuestBtn.hidden = len === 0;
    }
    if (guestCountEl) {
      if (len >= CHAR_COUNT_THRESHOLD) {
        guestCountEl.textContent = `${len}/${MAX_GUEST_LENGTH}`;
        guestCountEl.hidden = false;
      } else {
        guestCountEl.textContent = "";
        guestCountEl.hidden = true;
      }
    }
  }

  function resetCopyMessageState(): void {
    if (copyMsgResetTimer !== null) {
      window.clearTimeout(copyMsgResetTimer);
      copyMsgResetTimer = null;
    }
    copyMsgBtn?.classList.remove("is-copied");
    if (copyMsgLabel) copyMsgLabel.textContent = "Copiar mensaje";
    copyMsgIconDefault?.removeAttribute("hidden");
    copyMsgIconDone?.setAttribute("hidden", "");
  }

  function resetCopyLinkState(): void {
    if (copyLinkResetTimer !== null) {
      window.clearTimeout(copyLinkResetTimer);
      copyLinkResetTimer = null;
    }
    copyLinkBtn?.classList.remove("is-copied");
    if (copyLinkLabel) copyLinkLabel.textContent = "Copiar";
    copyLinkIconDefault?.removeAttribute("hidden");
    copyLinkIconDone?.setAttribute("hidden", "");
  }

  function resetCopyStates(): void {
    resetCopyMessageState();
    resetCopyLinkState();
    if (copyError) copyError.textContent = "";
    if (copyStatusSr) copyStatusSr.textContent = "";
  }

  function announceCopyStatus(message: string): void {
    if (!copyStatusSr) return;
    copyStatusSr.textContent = "";
    window.setTimeout(() => {
      if (copyStatusSr) copyStatusSr.textContent = message;
    }, 20);
  }

  function triggerReveal(el: HTMLElement): void {
    el.classList.remove("is-revealing");
    void el.offsetWidth;
    el.classList.add("is-revealing");
  }

  function updatePassesUI(): void {
    if (!passesDisplay || !passesDecBtn || !passesIncBtn) return;
    const word = passes === 1 ? "persona" : "personas";
    passesDisplay.textContent = `${passes} ${word}`;
    passesDecBtn.disabled = passes <= minPasses;
    passesIncBtn.disabled = passes >= maxPasses;
  }

  function updateMessageOverflow(): void {
    if (!messageWrap || !messagePreview) return;
    const hasOverflow =
      messagePreview.scrollHeight - messagePreview.clientHeight - messagePreview.scrollTop > 2;
    messageWrap.classList.toggle("has-overflow", hasOverflow);
  }

  function scrollTopSmooth(): void {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }

  function showResultView(payload: InvitePayload): void {
    if (
      !formCard ||
      !resultCard ||
      !messagePreview ||
      !shortUrlOutput ||
      !previewLink
    ) {
      return;
    }

    const shortUrl = buildShortInviteUrl(window.location.origin, payload);
    const message = buildWhatsAppInviteMessage(
      payload,
      shortUrl,
      eventDate,
      rsvpDeadline,
      inviteMessageTemplate
    );
    const passWord = payload.passes === 1 ? "persona" : "personas";

    currentShortUrl = shortUrl;
    currentMessage = message;

    if (summaryGuest) summaryGuest.textContent = payload.guest;
    if (summaryMeta) {
      summaryMeta.textContent = `${payload.passes} ${passWord} · Mesa #${payload.table}`;
    }

    messagePreview.textContent = message;
    messagePreview.scrollTop = 0;
    shortUrlOutput.value = shortUrl;
    previewLink.href = shortUrl;

    resetCopyStates();
    formCard.hidden = true;
    resultCard.hidden = false;
    triggerReveal(resultCard);

    window.requestAnimationFrame(updateMessageOverflow);
    resultTitle?.focus({ preventScroll: true });
    scrollTopSmooth();
  }

  function showFormView(mode: "edit" | "new"): void {
    if (!formCard || !resultCard || !guestInput) return;

    if (mode === "new") {
      guestInput.value = "";
      passes = Math.min(maxPasses, Math.max(minPasses, defaultPasses));
      // Conserva tableSelect.value (última mesa usada) para agilidad por grupos
      updatePassesUI();
    }

    showGuestError("");
    updateGuestMeta();
    resetCopyStates();

    resultCard.hidden = true;
    formCard.hidden = false;
    triggerReveal(formCard);

    guestInput.focus({ preventScroll: true });
    scrollTopSmooth();
  }

  function unlockApp(focusGuest: boolean, animateReveal: boolean): void {
    clearOtpTimers();
    document.documentElement.classList.add("invitar-unlocked");
    pinGate?.setAttribute("hidden", "");
    generatorApp?.removeAttribute("hidden");
    if (animateReveal && generatorApp) {
      triggerReveal(generatorApp);
    }
    showPinError("");
    if (focusGuest) {
      guestInput?.focus();
    }
  }

  function lockApp(): void {
    clearOtpTimers();
    clearStoredHash();
    resetCopyStates();
    document.documentElement.classList.remove("invitar-unlocked");
    generatorApp?.classList.remove("is-revealing");
    generatorApp?.setAttribute("hidden", "");
    resultCard?.setAttribute("hidden", "");
    formCard?.removeAttribute("hidden");
    pinGate?.removeAttribute("hidden");

    if (pinInput) {
      pinInput.value = "";
      if (!isOtpMode) {
        pinInput.type = "password";
      }
      revealedIndex = -1;
      prevDigitsLength = 0;
      renderOtpSlots();
      pinInput.focus();
    }

    if (pinToggleVis) {
      pinToggleVis.setAttribute("aria-label", "Mostrar clave");
      pinToggleVis.setAttribute("aria-pressed", "false");
    }
    pinEyeShow?.removeAttribute("hidden");
    pinEyeHide?.setAttribute("hidden", "");
    showPinError("");
  }

  async function verifyPin(enteredRaw: string): Promise<void> {
    if (!pinInput) return;
    const entered = isOtpMode ? enteredRaw.replace(/\D/g, "") : enteredRaw.trim();

    if (!entered) {
      showPinError(
        isOtpMode
          ? `Ingresa los ${pinLength} dígitos del PIN.`
          : "Escribe la clave para entrar."
      );
      pinInput.focus();
      return;
    }

    if (isOtpMode && entered.length < pinLength) {
      showPinError(`Ingresa los ${pinLength} dígitos del PIN.`);
      pinInput.focus();
      return;
    }

    let enteredHash: string;
    try {
      enteredHash = await hashInvitePin(entered);
    } catch {
      showPinError("Abre esta página en HTTPS o localhost para validar el acceso.");
      return;
    }

    if (enteredHash !== expectedPinHash) {
      if (isOtpMode) {
        showPinError(`PIN incorrecto. Verifica los ${pinLength} dígitos e intenta de nuevo.`);
        pinInput.focus();
        if (errorClearTimer !== null) {
          window.clearTimeout(errorClearTimer);
        }
        errorClearTimer = window.setTimeout(() => {
          errorClearTimer = null;
          if (!pinInput) return;
          pinInput.value = "";
          revealedIndex = -1;
          prevDigitsLength = 0;
          renderOtpSlots();
          moveCaretToEnd();
        }, 420);
      } else {
        showPinError("Clave incorrecta. Verifica e intenta de nuevo.");
        pinInput.focus();
        pinInput.select();
      }
      return;
    }

    writeStoredHash(expectedPinHash);
    unlockApp(true, true);
  }

  // Inicialización de estado
  updatePassesUI();
  updateGuestMeta();
  tableSelect.value = defaultTable;

  if (expectedPinHash && readStoredHash() === expectedPinHash) {
    unlockApp(false, false);
  } else {
    document.documentElement.classList.remove("invitar-unlocked");
    renderOtpSlots();
    if (window.matchMedia("(pointer: fine)").matches) {
      pinInput.focus();
    }
  }

  // Eventos del input OTP o fallback contraseña
  if (isOtpMode) {
    pinInput.addEventListener("focus", () => {
      isOtpFocused = true;
      moveCaretToEnd();
      renderOtpSlots();
    });

    pinInput.addEventListener("blur", () => {
      isOtpFocused = false;
      renderOtpSlots();
    });

    pinInput.addEventListener("click", () => {
      moveCaretToEnd();
    });

    pinInput.addEventListener("input", () => {
      if (errorClearTimer !== null) {
        window.clearTimeout(errorClearTimer);
        errorClearTimer = null;
      }
      if (autoSubmitTimer !== null) {
        window.clearTimeout(autoSubmitTimer);
        autoSubmitTimer = null;
      }
      if (pinError && pinError.textContent) {
        showPinError("");
      }

      const clean = pinInput.value.replace(/\D/g, "").slice(0, pinLength);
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

      if (clean.length === pinLength) {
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
      if (pinError && pinError.textContent) {
        showPinError("");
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

  lockBtn?.addEventListener("click", () => {
    lockApp();
  });

  // Limpiar nombre y contador
  guestInput.addEventListener("input", () => {
    updateGuestMeta();
    if (guestError && guestError.textContent && normalizeGuestName(guestInput.value)) {
      showGuestError("");
    }
  });

  clearGuestBtn?.addEventListener("click", () => {
    guestInput.value = "";
    showGuestError("");
    updateGuestMeta();
    guestInput.focus();
  });

  // Stepper de personas con retención de foco al llegar al límite
  passesDecBtn.addEventListener("click", () => {
    if (passes > minPasses) {
      const hadFocus = document.activeElement === passesDecBtn;
      passes -= 1;
      updatePassesUI();
      if (hadFocus && passesDecBtn.disabled) {
        passesIncBtn.focus();
      }
    }
  });

  passesIncBtn.addEventListener("click", () => {
    if (passes < maxPasses) {
      const hadFocus = document.activeElement === passesIncBtn;
      passes += 1;
      updatePassesUI();
      if (hadFocus && passesIncBtn.disabled) {
        passesDecBtn.focus();
      }
    }
  });

  // Generar invitación -> pasa a Vista 2
  inviteForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const guest = normalizeGuestName(guestInput.value);
    if (!guest) {
      showGuestError("Escribe el nombre del invitado o familia.");
      guestInput.focus();
      return;
    }
    if (guest.length < 2) {
      showGuestError("Escribe al menos 2 caracteres para el nombre.");
      guestInput.focus();
      return;
    }

    guestInput.value = guest;
    updateGuestMeta();
    showGuestError("");

    showResultView({
      guest,
      passes,
      table: tableSelect.value || defaultTable,
    });
  });

  // Volver a editar preservando datos
  editInviteBtn?.addEventListener("click", () => {
    showFormView("edit");
  });

  // Nuevo invitado (limpia nombre, conserva última mesa)
  resetBtn?.addEventListener("click", () => {
    showFormView("new");
  });

  // Indicator de scroll en el preview del mensaje
  messagePreview.addEventListener("scroll", updateMessageOverflow, { passive: true });
  window.addEventListener("resize", () => {
    if (!resultCard.hidden) {
      updateMessageOverflow();
    }
  });

  // Seleccionar todo al enfocar el enlace corto
  shortUrlOutput.addEventListener("focus", () => {
    shortUrlOutput.select();
  });

  // Copiar mensaje completo (CTA primario)
  copyMsgBtn.addEventListener("click", async () => {
    if (!currentMessage) return;
    if (copyError) copyError.textContent = "";

    const ok = await copyToClipboard(currentMessage);
    resetCopyMessageState();

    if (ok) {
      copyMsgBtn.classList.add("is-copied");
      if (copyMsgLabel) copyMsgLabel.textContent = "¡Mensaje copiado!";
      copyMsgIconDefault?.setAttribute("hidden", "");
      copyMsgIconDone?.removeAttribute("hidden");
      announceCopyStatus("Mensaje copiado al portapapeles.");
      copyMsgResetTimer = window.setTimeout(() => {
        resetCopyMessageState();
      }, 2500);
    } else if (copyError) {
      copyError.textContent =
        "No pudimos copiar automáticamente. Selecciona el texto del mensaje para copiarlo manualmente.";
    }
  });

  // Copiar solo enlace corto (acción secundaria inline)
  copyLinkBtn.addEventListener("click", async () => {
    if (!currentShortUrl) return;
    if (copyError) copyError.textContent = "";

    const ok = await copyToClipboard(currentShortUrl);
    resetCopyLinkState();

    if (ok) {
      copyLinkBtn.classList.add("is-copied");
      if (copyLinkLabel) copyLinkLabel.textContent = "Copiado";
      copyLinkIconDefault?.setAttribute("hidden", "");
      copyLinkIconDone?.removeAttribute("hidden");
      announceCopyStatus("Enlace corto copiado al portapapeles.");
      copyLinkResetTimer = window.setTimeout(() => {
        resetCopyLinkState();
      }, 2500);
    } else {
      shortUrlOutput.focus();
      shortUrlOutput.select();
      if (copyError) {
        copyError.textContent =
          "No pudimos copiar el enlace. Mantén pulsado el campo para copiarlo manualmente.";
      }
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initInviteGenerator);
} else {
  initInviteGenerator();
}
