import type { InvitePayload } from "@shared/utils/invite-link";
import type { InviteGeneratorConfig } from "./invite-config";

const CHAR_COUNT_THRESHOLD = 45;
const MAX_GUEST_LENGTH = 60;

function normalizeGuestName(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export interface InviteFormController {
  focusGuest: (preventScroll?: boolean) => void;
  resetForNewGuest: () => void;
  prepareForEdit: () => void;
}

export function createInviteFormController(
  config: InviteGeneratorConfig,
  onSubmitValid: (payload: InvitePayload) => void
): InviteFormController | null {
  const inviteForm = document.getElementById("invite-form") as HTMLFormElement | null;
  const guestInput = document.getElementById("guest-name") as HTMLInputElement | null;
  const passesDecBtn = document.getElementById("btn-passes-dec") as HTMLButtonElement | null;
  const passesIncBtn = document.getElementById("btn-passes-inc") as HTMLButtonElement | null;
  const passesDisplay = document.getElementById("passes-value");
  const tableSelect = document.getElementById("guest-table") as HTMLSelectElement | null;

  if (
    !inviteForm ||
    !guestInput ||
    !passesDecBtn ||
    !passesIncBtn ||
    !passesDisplay ||
    !tableSelect
  ) {
    return null;
  }

  const clearGuestBtn = document.getElementById("btn-clear-guest") as HTMLButtonElement | null;
  const guestCountEl = document.getElementById("guest-name-count");
  const guestError = document.getElementById("guest-name-error");

  let passes = Math.min(config.maxPasses, Math.max(config.minPasses, config.defaultPasses));

  const showGuestError = (message: string) => {
    if (!guestError) return;
    guestError.textContent = message;
    if (message) {
      guestInput.setAttribute("aria-invalid", "true");
      guestInput.setAttribute("aria-describedby", "guest-name-hint guest-name-error");
    } else {
      guestInput.removeAttribute("aria-invalid");
      guestInput.setAttribute("aria-describedby", "guest-name-hint");
    }
  };

  const updateGuestMeta = () => {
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
  };

  const updatePassesUI = () => {
    const word = passes === 1 ? "persona" : "personas";
    passesDisplay.textContent = `${passes} ${word}`;
    passesDecBtn.disabled = passes <= config.minPasses;
    passesIncBtn.disabled = passes >= config.maxPasses;
  };

  // Initialize controls
  updatePassesUI();
  updateGuestMeta();
  tableSelect.value = config.defaultTable;

  guestInput.addEventListener("input", () => {
    updateGuestMeta();
    if (guestError?.textContent && normalizeGuestName(guestInput.value)) {
      showGuestError("");
    }
  });

  clearGuestBtn?.addEventListener("click", () => {
    guestInput.value = "";
    showGuestError("");
    updateGuestMeta();
    guestInput.focus();
  });

  // Preserve keyboard focus when a stepper button hits its boundary and disables
  passesDecBtn.addEventListener("click", () => {
    if (passes > config.minPasses) {
      const hadFocus = document.activeElement === passesDecBtn;
      passes -= 1;
      updatePassesUI();
      if (hadFocus && passesDecBtn.disabled) {
        passesIncBtn.focus();
      }
    }
  });

  passesIncBtn.addEventListener("click", () => {
    if (passes < config.maxPasses) {
      const hadFocus = document.activeElement === passesIncBtn;
      passes += 1;
      updatePassesUI();
      if (hadFocus && passesIncBtn.disabled) {
        passesDecBtn.focus();
      }
    }
  });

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

    onSubmitValid({
      guest,
      passes,
      table: tableSelect.value || config.defaultTable,
    });
  });

  return {
    focusGuest: (preventScroll = false) => guestInput.focus({ preventScroll }),
    resetForNewGuest: () => {
      guestInput.value = "";
      passes = Math.min(config.maxPasses, Math.max(config.minPasses, config.defaultPasses));
      // Keep last selected table to speed up batch entry by group
      updatePassesUI();
      showGuestError("");
      updateGuestMeta();
    },
    prepareForEdit: () => {
      showGuestError("");
      updateGuestMeta();
    },
  };
}
