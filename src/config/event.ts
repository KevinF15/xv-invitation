import type { EventConfig } from "@shared/types/event-config";
import {
  formatDisplayDate,
  formatShortDate,
  formatTime12h,
  formatTime24h,
  formatTimeRange12h,
} from "@shared/utils/date-format";

const TIME_ZONE = "America/Caracas";

const rawSchedule = {
  receptionStartISO: "2027-02-13T19:00:00-04:00",
  receptionEndISO: "2027-02-13T20:00:00-04:00",
  entranceISO: "2027-02-13T20:30:00-04:00",
  rsvpDeadlineISO: "2027-02-01T23:59:59-04:00",
} as const;

export const eventConfig: EventConfig = {
  twins: {
    first: {
      short: "Arianna",
      display: "Arianna Valentina",
      full: "Arianna V. Torres Aricuco",
    },
    second: {
      short: "Arianny",
      display: "Arianny Sofia",
      full: "Arianny S. Torres Aricuco",
    },
    get shortPair() {
      return `${this.first.short} y ${this.second.short}`;
    },
  },
  parents: {
    first: "Jhon Torres",
    second: "Iris Aricuco",
    conjunction: "e",
    get display() {
      return `${this.first} ${this.conjunction} ${this.second}`;
    },
  },
  dates: {
    timeZone: TIME_ZONE,
    receptionISO: rawSchedule.receptionStartISO,
    receptionEndISO: rawSchedule.receptionEndISO,
    entranceISO: rawSchedule.entranceISO,
    displayDate: formatDisplayDate(rawSchedule.receptionStartISO, TIME_ZONE),
    receptionStart: formatTime12h(rawSchedule.receptionStartISO, TIME_ZONE).full,
    receptionRange: formatTimeRange12h(
      rawSchedule.receptionStartISO,
      rawSchedule.receptionEndISO,
      TIME_ZONE
    ),
    entranceHour: formatTime12h(rawSchedule.entranceISO, TIME_ZONE).full,
    entranceTime24: formatTime24h(rawSchedule.entranceISO, TIME_ZONE),
  },
  rsvp: {
    whatsappPhone: "584127397934",
    deadlineISO: rawSchedule.rsvpDeadlineISO,
    deadlineDisplay: formatShortDate(rawSchedule.rsvpDeadlineISO, TIME_ZONE, true),
    deadlineShort: formatShortDate(rawSchedule.rsvpDeadlineISO, TIME_ZONE, false),
  },
  venue: {
    name: "Colegio de Ingenieros",
    address: "Carrera 15 esquina calle 59 (con calles 59 y 60), Barquisimeto, estado Lara.",
    mapsUrl: "https://maps.app.goo.gl/XPP5zvwD93QHxAnt5",
  },
  album: {
    url: null,
    qrImageUrl: null,
  },
  audio: {
    src: "/assets/music/track-1.mp3",
    tracks: [
      {
        id: "track-1",
        label: "Melodía 1",
        subtitle: "Reino de Luces",
        src: "/assets/music/track-1.mp3",
        tone: "gold",
      },
      {
        id: "track-2",
        label: "Melodía 2",
        subtitle: "País de los Sueños",
        src: "/assets/music/track-2.mp3",
        tone: "sky",
      },
    ],
  },
  defaults: {
    guest: "Invitado Especial",
    passes: 2,
    table: "1",
  },
  inviteGenerator: {
    minPasses: 1,
    maxPasses: 10,
    tableCount: 15,
    defaultPinFallback: "2027",
  },
};
