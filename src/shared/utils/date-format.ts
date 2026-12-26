const LOCALE = "es-VE";

function parseValidDate(iso: string): Date {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO date string: ${iso}`);
  }
  return date;
}

function getDatePart(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes
): string {
  return parts.find((part) => part.type === type)?.value ?? "";
}

function capitalizeFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function formatDisplayDate(iso: string, timeZone: string): string {
  const date = parseValidDate(iso);
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(date);

  const weekday = capitalizeFirst(getDatePart(parts, "weekday"));
  const day = getDatePart(parts, "day");
  const month = getDatePart(parts, "month");
  const year = getDatePart(parts, "year");
  return `${weekday}, ${day} de ${month} de ${year}`;
}

export function formatShortDate(
  iso: string,
  timeZone: string,
  includeYear: boolean
): string {
  const date = parseValidDate(iso);
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    day: "numeric",
    month: "long",
    ...(includeYear ? { year: "numeric" as const } : {}),
  }).formatToParts(date);

  const day = getDatePart(parts, "day");
  const month = getDatePart(parts, "month");
  if (!includeYear) {
    return `${day} de ${month}`;
  }
  const year = getDatePart(parts, "year");
  return `${day} de ${month} de ${year}`;
}

function getHourMinute24(iso: string, timeZone: string): { hour24: number; minute: string } {
  const date = parseValidDate(iso);
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour24 = Number(getDatePart(parts, "hour"));
  const minute = getDatePart(parts, "minute").padStart(2, "0");
  return { hour24, minute };
}

export function formatTime24h(iso: string, timeZone: string): string {
  const { hour24, minute } = getHourMinute24(iso, timeZone);
  return `${String(hour24).padStart(2, "0")}:${minute}`;
}

export function formatTime12h(
  iso: string,
  timeZone: string
): { time: string; period: "AM" | "PM"; full: string } {
  const { hour24, minute } = getHourMinute24(iso, timeZone);
  const period: "AM" | "PM" = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const time = `${hour12}:${minute}`;
  return { time, period, full: `${time} ${period}` };
}

export function formatTimeRange12h(
  startISO: string,
  endISO: string,
  timeZone: string
): string {
  const start = formatTime12h(startISO, timeZone);
  const end = formatTime12h(endISO, timeZone);
  if (start.period === end.period) {
    return `${start.time} – ${end.time} ${end.period}`;
  }
  return `${start.full} – ${end.full}`;
}
