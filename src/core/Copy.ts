/**
 * The words the themes share, so all three tell the same story in their own voice. Platform-free,
 * so the Expo app uses the same texts.
 */
import { sinceText } from "./Activity.ts";
import type { Mood, StationStatus } from "./Protocol.ts";
import type { ViewerState } from "./Viewer.ts";

export type ThemeId = "snabbel" | "glotze" | "fell";

export const themes: ReadonlyArray<{ id: ThemeId; name: string; blurb: string }> = [
  { id: "snabbel", name: "Snabbel-Sender", blurb: "Rosa, Lila, Leo" },
  { id: "glotze", name: "Gypsy-Glotze", blurb: "Röhrenfernseher mit Videotext" },
  { id: "fell", name: "Fell & Flecken", blurb: "Weiß, Karamell und Nase" },
];

/** Barometer position, 0 to 1. Square root so that a little movement already shows. */
export const barometer = (status: StationStatus | null): number =>
  status?.camera ? Math.min(1, Math.sqrt(Math.max(0, status.activity)) * 1.15) : 0;

const moodLines: Record<ThemeId, Record<Mood, string>> = {
  snabbel: {
    sleeping: "schläft",
    resting: "ruht sich aus",
    pottering: "tapst rum",
    active: "ist unterwegs",
    zoomies: "hat Zoomies!",
    noisy: "macht Krach",
  },
  glotze: {
    sleeping: "SCHLAEFT",
    resting: "RUHEPAUSE",
    pottering: "TAPST RUM",
    active: "ACTION!",
    zoomies: "ZOOMIES!!!",
    noisy: "KRACH-ALARM",
  },
  fell: {
    sleeping: "Eingerollt wie ein Croissant",
    resting: "Liegt rum (hoffentlich nicht auf dem Sofa)",
    pottering: "Tapst durch die Wohnung",
    active: "Irgendwas passiert gerade",
    zoomies: "Zoomies! Festhalten!",
    noisy: "Da war was Lautes",
  },
};

export const moodLine = (theme: ThemeId, status: StationStatus | null, now: number): string => {
  if (!status)
    return theme === "glotze" ? "WARTE AUF SIGNAL" : "Mal gucken, was sie gerade macht …";
  if (!status.camera)
    return theme === "glotze"
      ? "NUR TON: SIE HOERT EUCH"
      : theme === "fell"
        ? "Kein Bild, aber sie hört dich"
        : "kein Bild, aber sie hört dich";
  const line = moodLines[theme][status.mood];
  const since = sinceText(status.moodSince, now);
  const text = status.mood === "noisy" || status.mood === "zoomies" ? line : `${line} ${since}`;
  return theme === "glotze" ? text.toUpperCase() : text;
};

/** Barometer words from calm to chaos. */
export const barometerLabels = { low: "brav", mid: "Schabernack", high: "Arschkram" } as const;

export const barometerWord = (value: number): string =>
  value < 0.2
    ? "ganz entspannt"
    : value < 0.45
      ? "ein bisschen Schabernack"
      : value < 0.75
        ? "Schabernack!"
        : "Arschkram-Alarm!";

/** Whether there's a picture to show. */
export const hasPicture = (state: ViewerState): boolean =>
  state.video === "live" && !!state.stream && state.status?.camera !== false;

/** One line about the connection when there's no picture. */
export const offlineLine = (state: ViewerState, theme: ThemeId): string => {
  if (state.link !== "open")
    return theme === "glotze" ? "KEIN EMPFANG" : "Keine Verbindung zum Server …";
  if (state.stationOnline && state.status && !state.status.camera)
    return theme === "glotze"
      ? "LAPTOP ZUGEKLAPPT. KEIN BILD, ABER TON GEHT."
      : theme === "fell"
        ? "Der Laptop ist zugeklappt. Kein Bild, aber reden geht."
        : "Laptop zugeklappt: kein Bild, aber sie hört dich.";
  if (!state.stationOnline)
    return theme === "glotze"
      ? "SENDESCHLUSS. DER LAPTOP SCHLAEFT."
      : theme === "fell"
        ? "Der Laptop ist offline. Gypsy bestimmt nicht."
        : "Sendepause: der Laptop ist gerade nicht an.";
  if (state.video === "failed")
    return theme === "glotze" ? "BILDSTOERUNG" : "Das Bild hakt, ich versuch's nochmal …";
  return theme === "glotze" ? "EINEN MOMENT BITTE" : "Verbinde mit Zuhause …";
};

/** "Haui", "Haui und Janelle", "Haui, Janelle und Oma": each name once. */
export const nameList = (list: ReadonlyArray<string>): string => {
  const unique = [...new Set(list)];
  return unique.length <= 1
    ? (unique[0] ?? "")
    : `${unique.slice(0, -1).join(", ")} und ${unique.at(-1)}`;
};

/** The verb for one person or several: "schaut" or "schauen". */
export const verb = (list: ReadonlyArray<string>, one: string, more: string) =>
  new Set(list).size > 1 ? more : one;

/** On the MacBook's screen: "Haui schaut zu", "Haui und Janelle schauen zu". */
export const watchingLine = (watchers: ReadonlyArray<string>): string | null =>
  watchers.length > 0 ? `${nameList(watchers)} ${verb(watchers, "schaut", "schauen")} zu` : null;

/** "Anna schaut auch zu", "Anna und Ben sprechen gerade mit ihr". */
export const companyLine = (state: ViewerState): string | null => {
  const talkers = state.talkers;
  if (talkers.length > 0)
    return `${nameList(talkers)} ${verb(talkers, "spricht", "sprechen")} gerade mit ihr`;
  const others = state.watchers.filter((name) => name !== state.me?.name);
  return others.length > 0
    ? `${nameList(others)} ${verb(others, "schaut", "schauen")} auch zu`
    : null;
};
