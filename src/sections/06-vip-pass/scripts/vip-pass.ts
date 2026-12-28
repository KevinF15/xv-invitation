import { eventConfig } from "@config/event";
import { onDomReady } from "@shared/utils/dom";
import { expandShortInviteUrl } from "@shared/utils/invite-link";
import { buildRsvpWhatsAppUrl, resolveGuestParams } from "./guest-params";
import { exportPassPdfBlob, type VipPassData } from "./vip-pass-canvas";

const DOWNLOAD_LABEL_DEFAULT = "Descargar pase";
const PDF_FILENAME = "Pase_XV_Arianna_Arianny.pdf";

function initVipPass(): void {
  const section = document.getElementById("vip-pass-section");
  const guestNameEl = document.getElementById("pass-guest-name");
  const guestsCountEl = document.getElementById("pass-guests-count");
  const tableNumberEl = document.getElementById("pass-table-number");
  const whatsappBtn = document.getElementById("btn-whatsapp") as HTMLAnchorElement | null;
  const downloadBtn = document.getElementById("btn-download-pass") as HTMLButtonElement | null;
  const downloadLabel = document.getElementById("download-btn-label");
  const downloadFeedback = document.getElementById("download-feedback");
  const passElement = document.getElementById("downloadable-pass");

  if (!section || !guestNameEl || !guestsCountEl || !tableNumberEl || !whatsappBtn) {
    return;
  }

  const eventDate = section.dataset.eventDate || eventConfig.dates.displayDate;
  const whatsappPhone = section.dataset.whatsappPhone || eventConfig.rsvp.whatsappPhone;
  const defaults = {
    guest: section.dataset.defaultGuest || eventConfig.defaults.guest,
    passes: section.dataset.defaultPasses || String(eventConfig.defaults.passes),
    table: section.dataset.defaultTable || eventConfig.defaults.table,
  };
  const textureUrl = passElement?.dataset.passTexture;
  let currentPassData: VipPassData | null = null;

  const syncGuestPass = () => {
    expandShortInviteUrl();

    const resolved = resolveGuestParams(window.location.search, defaults);

    guestNameEl.textContent = resolved.guest;

    // Safe DOM construction without innerHTML so the count stands out in Cinzel Decorative
    guestsCountEl.textContent = "";
    const countStrong = document.createElement("strong");
    countStrong.className = "vip-pass-count-num";
    countStrong.textContent = String(resolved.passesNumber);
    guestsCountEl.append("Válido para ", countStrong, ` ${resolved.passesWord}`);

    tableNumberEl.textContent = `MESA #${resolved.table.toUpperCase()}`;
    whatsappBtn.href = buildRsvpWhatsAppUrl(whatsappPhone, eventDate, resolved);

    currentPassData = textureUrl
      ? {
          guest: resolved.guest,
          passesNumber: resolved.passesNumber,
          table: resolved.table,
          textureUrl,
          eventDate,
        }
      : null;
  };

  syncGuestPass();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      syncGuestPass();
    }
  });
  window.addEventListener("popstate", syncGuestPass);

  if (downloadBtn && passElement) {
    downloadBtn.addEventListener("click", async () => {
      downloadBtn.disabled = true;
      downloadBtn.setAttribute("aria-busy", "true");
      if (downloadLabel) downloadLabel.textContent = "Generando PDF...";
      if (downloadFeedback) {
        downloadFeedback.textContent = "";
        downloadFeedback.classList.remove("is-success", "is-error");
        downloadFeedback.setAttribute("role", "status");
      }

      let objectUrl: string | null = null;
      try {
        // Export directly via native high-res Canvas + PDF 1.4 writer
        const pdfBlob = currentPassData ? await exportPassPdfBlob(currentPassData) : null;
        if (!pdfBlob) {
          throw new Error("Could not generate PDF blob");
        }

        objectUrl = URL.createObjectURL(pdfBlob);
        const link = document.createElement("a");
        link.download = PDF_FILENAME;
        link.href = objectUrl;
        link.click();

        const urlToRevoke = objectUrl;
        window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 15000);

        if (downloadFeedback) {
          downloadFeedback.setAttribute("role", "status");
          downloadFeedback.classList.remove("is-error");
          downloadFeedback.classList.add("is-success");
          downloadFeedback.textContent =
            "¡Pase PDF generado! Revisa tus Descargas o archivos (si usas WhatsApp, también puedes tomar captura).";
        }
      } catch {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        if (downloadFeedback) {
          downloadFeedback.setAttribute("role", "alert");
          downloadFeedback.classList.remove("is-success");
          downloadFeedback.classList.add("is-error");
          downloadFeedback.textContent =
            "No pudimos generar el PDF automáticamente. Puedes tomar una captura de pantalla de tu pase.";
        }
      } finally {
        downloadBtn.disabled = false;
        downloadBtn.removeAttribute("aria-busy");
        if (downloadLabel) downloadLabel.textContent = DOWNLOAD_LABEL_DEFAULT;
      }
    });
  }
}

onDomReady(initVipPass);
