export interface InviteGeneratorConfig {
  expectedPinHash: string;
  isOtpMode: boolean;
  pinLength: number;
  minPasses: number;
  maxPasses: number;
  defaultPasses: number;
  defaultTable: string;
  eventDate: string;
  rsvpDeadline: string;
}

export function parseInviteGeneratorConfig(root: HTMLElement): InviteGeneratorConfig {
  const pinMode = root.dataset.pinMode === "otp" ? "otp" : "password";
  const pinLength = Number(root.dataset.pinLength || "0");
  return {
    expectedPinHash: root.dataset.pinHash || "",
    isOtpMode: pinMode === "otp" && pinLength >= 4 && pinLength <= 6,
    pinLength,
    minPasses: Number(root.dataset.minPasses || "1"),
    maxPasses: Number(root.dataset.maxPasses || "10"),
    defaultPasses: Number(root.dataset.defaultPasses || "2"),
    defaultTable: root.dataset.defaultTable || "1",
    eventDate: root.dataset.eventDate || "13 de febrero de 2027",
    rsvpDeadline: root.dataset.rsvpDeadline || "1 de febrero",
  };
}

export function triggerPanelReveal(el: HTMLElement): void {
  el.classList.remove("is-revealing");
  void el.offsetWidth;
  el.classList.add("is-revealing");
}
