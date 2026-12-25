const PIN_HASH_PREFIX = "xv-arianna-arianny-pin:";

export async function hashInvitePin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(PIN_HASH_PREFIX + pin.trim());
  const buffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}
