import { onDomReady, prefersReducedMotion } from "@shared/utils/dom";
import { parseInviteGeneratorConfig, triggerPanelReveal } from "./invite-config";
import { createInviteFormController } from "./invite-form-controller";
import { createInviteResultController } from "./invite-result-controller";
import { createPinGateController } from "./pin-gate-controller";

function scrollTopSmooth(): void {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function initInviteGenerator(): void {
  const root = document.getElementById("invite-generator-root");
  const pinGate = document.getElementById("pin-gate");
  const generatorApp = document.getElementById("generator-app");
  const formCard = document.getElementById("form-card");
  const resultCard = document.getElementById("result-card");
  const lockBtn = document.getElementById("btn-lock-app") as HTMLButtonElement | null;

  if (!root || !pinGate || !generatorApp || !formCard || !resultCard) {
    return;
  }

  const config = parseInviteGeneratorConfig(root);

  const showFormView = (mode: "edit" | "new") => {
    if (mode === "new") {
      formController?.resetForNewGuest();
    } else {
      formController?.prepareForEdit();
    }
    resultController?.resetCopyStates();

    resultCard.hidden = true;
    formCard.hidden = false;
    triggerPanelReveal(formCard);

    formController?.focusGuest(true);
    scrollTopSmooth();
  };

  const resultController = createInviteResultController(config, {
    onEdit: () => showFormView("edit"),
    onReset: () => showFormView("new"),
  });

  const formController = createInviteFormController(config, (payload) => {
    if (!resultController) return;
    resultController.render(payload);
    formCard.hidden = true;
    resultCard.hidden = false;
    triggerPanelReveal(resultCard);

    window.requestAnimationFrame(resultController.updateOverflow);
    resultController.focusTitle();
    scrollTopSmooth();
  });

  const pinGateController = createPinGateController(config, {
    onUnlock: (focusGuest, animateReveal) => {
      pinGateController?.clearTimers();
      document.documentElement.classList.add("invite-unlocked");
      pinGate.setAttribute("hidden", "");
      generatorApp.removeAttribute("hidden");
      if (animateReveal) {
        triggerPanelReveal(generatorApp);
      }
      pinGateController?.clearError();
      if (focusGuest) {
        formController?.focusGuest();
      }
    },
    onLock: () => {
      resultController?.resetCopyStates();
      document.documentElement.classList.remove("invite-unlocked");
      generatorApp.classList.remove("is-revealing");
      generatorApp.setAttribute("hidden", "");
      resultCard.setAttribute("hidden", "");
      formCard.removeAttribute("hidden");
      pinGate.removeAttribute("hidden");
    },
  });

  if (!pinGateController || !formController || !resultController) {
    return;
  }

  lockBtn?.addEventListener("click", () => {
    pinGateController.lock();
  });

  if (pinGateController.hasValidSession()) {
    pinGateController.clearTimers();
    document.documentElement.classList.add("invite-unlocked");
    pinGate.setAttribute("hidden", "");
    generatorApp.removeAttribute("hidden");
    pinGateController.clearError();
  } else {
    document.documentElement.classList.remove("invite-unlocked");
    if (window.matchMedia("(pointer: fine)").matches) {
      pinGateController.focusInput();
    }
  }
}

onDomReady(initInviteGenerator);
