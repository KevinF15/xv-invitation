import inviteMessageTemplate from "@config/invite-message.txt?raw";
import { copyToClipboard } from "@shared/utils/clipboard";
import {
  buildShortInviteUrl,
  buildWhatsAppInviteMessage,
  type InvitePayload,
} from "@shared/utils/invite-link";
import type { InviteGeneratorConfig } from "./invite-config";

export interface InviteResultController {
  render: (payload: InvitePayload) => void;
  focusTitle: () => void;
  resetCopyStates: () => void;
  updateOverflow: () => void;
}

export function createInviteResultController(
  config: InviteGeneratorConfig,
  callbacks: {
    onEdit: () => void;
    onReset: () => void;
  }
): InviteResultController | null {
  const resultCard = document.getElementById("result-card");
  const messagePreview = document.getElementById("whatsapp-message-preview");
  const copyMsgBtn = document.getElementById("btn-copy-message") as HTMLButtonElement | null;
  const shortUrlOutput = document.getElementById("short-url-output") as HTMLInputElement | null;
  const copyLinkBtn = document.getElementById("btn-copy-link") as HTMLButtonElement | null;
  const previewLink = document.getElementById("btn-preview-link") as HTMLAnchorElement | null;

  if (
    !resultCard ||
    !messagePreview ||
    !copyMsgBtn ||
    !shortUrlOutput ||
    !copyLinkBtn ||
    !previewLink
  ) {
    return null;
  }

  const resultTitle = document.getElementById("result-card-title");
  const editInviteBtn = document.getElementById("btn-edit-invite") as HTMLButtonElement | null;
  const resetBtn = document.getElementById("btn-reset-form") as HTMLButtonElement | null;
  const summaryGuest = document.getElementById("result-guest-summary");
  const summaryMeta = document.getElementById("result-meta-summary");
  const messageWrap = document.getElementById("whatsapp-message-wrap");
  const copyMsgLabel = document.getElementById("copy-msg-label");
  const copyMsgIconDefault = document.getElementById("copy-msg-icon-default");
  const copyMsgIconDone = document.getElementById("copy-msg-icon-done");
  const copyLinkLabel = document.getElementById("copy-link-label");
  const copyLinkIconDefault = document.getElementById("copy-link-icon-default");
  const copyLinkIconDone = document.getElementById("copy-link-icon-done");
  const copyStatusSr = document.getElementById("copy-status-sr");
  const copyError = document.getElementById("copy-error");

  let currentShortUrl = "";
  let currentMessage = "";
  let copyMsgResetTimer: number | null = null;
  let copyLinkResetTimer: number | null = null;

  const resetCopyMessageState = () => {
    if (copyMsgResetTimer !== null) {
      window.clearTimeout(copyMsgResetTimer);
      copyMsgResetTimer = null;
    }
    copyMsgBtn.classList.remove("is-copied");
    if (copyMsgLabel) copyMsgLabel.textContent = "Copiar mensaje";
    copyMsgIconDefault?.removeAttribute("hidden");
    copyMsgIconDone?.setAttribute("hidden", "");
  };

  const resetCopyLinkState = () => {
    if (copyLinkResetTimer !== null) {
      window.clearTimeout(copyLinkResetTimer);
      copyLinkResetTimer = null;
    }
    copyLinkBtn.classList.remove("is-copied");
    if (copyLinkLabel) copyLinkLabel.textContent = "Copiar";
    copyLinkIconDefault?.removeAttribute("hidden");
    copyLinkIconDone?.setAttribute("hidden", "");
  };

  const resetCopyStates = () => {
    resetCopyMessageState();
    resetCopyLinkState();
    if (copyError) copyError.textContent = "";
    if (copyStatusSr) copyStatusSr.textContent = "";
  };

  const announceCopyStatus = (message: string) => {
    if (!copyStatusSr) return;
    copyStatusSr.textContent = "";
    window.setTimeout(() => {
      if (copyStatusSr) copyStatusSr.textContent = message;
    }, 20);
  };

  const updateOverflow = () => {
    if (!messageWrap) return;
    const hasOverflow =
      messagePreview.scrollHeight - messagePreview.clientHeight - messagePreview.scrollTop > 2;
    messageWrap.classList.toggle("has-overflow", hasOverflow);
  };

  editInviteBtn?.addEventListener("click", callbacks.onEdit);
  resetBtn?.addEventListener("click", callbacks.onReset);

  messagePreview.addEventListener("scroll", updateOverflow, { passive: true });
  window.addEventListener("resize", () => {
    if (!resultCard.hidden) {
      updateOverflow();
    }
  });

  shortUrlOutput.addEventListener("focus", () => {
    shortUrlOutput.select();
  });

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
      copyMsgResetTimer = window.setTimeout(resetCopyMessageState, 2500);
    } else if (copyError) {
      copyError.textContent =
        "No pudimos copiar automáticamente. Selecciona el texto del mensaje para copiarlo manualmente.";
    }
  });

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
      copyLinkResetTimer = window.setTimeout(resetCopyLinkState, 2500);
    } else {
      shortUrlOutput.focus();
      shortUrlOutput.select();
      if (copyError) {
        copyError.textContent =
          "No pudimos copiar el enlace. Mantén pulsado el campo para copiarlo manualmente.";
      }
    }
  });

  return {
    render: (payload: InvitePayload) => {
      const shortUrl = buildShortInviteUrl(window.location.origin, payload);
      const message = buildWhatsAppInviteMessage(
        payload,
        shortUrl,
        config.eventDate,
        config.rsvpDeadline,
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
    },
    focusTitle: () => resultTitle?.focus({ preventScroll: true }),
    resetCopyStates,
    updateOverflow,
  };
}
