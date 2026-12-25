export const eventConfig = {
  twins: {
    firstFull: "Arianna V. Torres Aricuco",
    secondFull: "Arianny S. Torres Aricuco",
    firstShort: "Arianna",
    secondShort: "Arianny",
    shortPair: "Arianna y Arianny",
  },
  parents: "Jhon Torres e Iris Aricuco",
  dates: {
    displayDate: "Sábado, 13 de febrero de 2027",
    receptionISO: "2027-02-13T19:00:00-04:00",
    entranceISO: "2027-02-13T20:30:00-04:00",
    receptionStart: "7:00 PM",
    receptionRange: "7:00 – 8:00 PM",
    entranceHour: "8:30 PM",
    rsvpDeadline: "1 de febrero de 2027",
  },
  venue: {
    name: "Colegio de Ingenieros",
    address: "Carrera 15 esquina calle 59 (con calles 59 y 60), Barquisimeto, estado Lara.",
    mapsUrl: "https://maps.app.goo.gl/XPP5zvwD93QHxAnt5",
  },
  whatsapp: {
    phone: "584127397934",
  },
  album: {
    url: "#",
    qrImageUrl: "",
  },
  audio: {
    src: "/assets/musica.mp3",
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
} as const;
