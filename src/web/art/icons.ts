/**
 * Dickmaus TV's own icons: line drawings on a 24 × 24 grid in `currentColor`, the same on the web
 * and in the phone apps. Each look sets its own stroke: fine and round for Snabbel-Sender, square
 * for Gypsy-Glotze, bold for Fell & Flecken. Platform-free: only SVG markup strings.
 */

const solid = 'fill="currentColor" stroke="none"';

export const icons = {
  sound: `<path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="M16 9a4.2 4.2 0 0 1 0 6"/><path d="M18.6 6.4a8 8 0 0 1 0 11.2"/>`,
  soundOff: `<path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>`,
  mic: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21M8.5 21h7"/>`,
  camera: `<path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.3l1.4-2h6.6l1.4 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/><circle cx="12" cy="12.8" r="3.6"/>`,
  cameraOff: `<path d="M8.7 5h6.6l1.4 2H19a1.5 1.5 0 0 1 1.5 1.5v8M18 19H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 7h1"/><path d="M9.6 10.4a3.6 3.6 0 0 0 5 5"/><path d="M3 3l18 18"/>`,
  expand: `<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  history: `<path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2"/><path d="M3 3.8v4.4h4.4"/><path d="M12 7.5V12l3.2 2.2"/>`,
  play: `<path ${solid} d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z"/>`,
  pause: `<rect ${solid} x="6.3" y="5" width="3.8" height="14" rx="1.2"/><rect ${solid} x="13.9" y="5" width="3.8" height="14" rx="1.2"/>`,
  back: `<path d="M11.5 6L5.5 12l6 6M18.5 6l-6 6 6 6"/>`,
  forward: `<path d="M12.5 6l6 6-6 6M5.5 6l6 6-6 6"/>`,
  bolt: `<path ${solid} d="M13.6 2.5L4.8 13.6h6.4L10 21.5l9.2-11.6h-6.5z"/>`,
  bow: `<path d="M12 11.5C9.6 8.2 5 6 3.8 8.2c-1.2 2.3.6 6.3 3.4 6.3 2 0 3.6-1.3 4.8-3z"/><path d="M12 11.5c2.4-3.3 7-5.5 8.2-3.3 1.2 2.3-.6 6.3-3.4 6.3-2 0-3.6-1.3-4.8-3z"/><circle ${solid} cx="12" cy="11.8" r="1.8"/><path d="M11 13.4l-2.6 6.2M13 13.4l2.6 6.2"/>`,
  bone: `<g ${solid} transform="rotate(-40 12 12)"><rect x="6" y="10.2" width="12" height="3.6" rx="1"/><circle cx="6" cy="9.7" r="2.2"/><circle cx="6" cy="14.3" r="2.2"/><circle cx="18" cy="9.7" r="2.2"/><circle cx="18" cy="14.3" r="2.2"/></g>`,
  paw: `<g ${solid}><path d="M12 12.6c2.9 0 6.2 3.6 6.2 6.4 0 2-1.6 2.7-3.1 2.7-1.3 0-2-.7-3.1-.7s-1.8.7-3.1.7c-1.5 0-3.1-.7-3.1-2.7 0-2.8 3.3-6.4 6.2-6.4z"/><ellipse cx="4.6" cy="10.2" rx="2.1" ry="2.7" transform="rotate(-24 4.6 10.2)"/><ellipse cx="8.9" cy="5.3" rx="2.2" ry="2.9" transform="rotate(-8 8.9 5.3)"/><ellipse cx="15.1" cy="5.3" rx="2.2" ry="2.9" transform="rotate(8 15.1 5.3)"/><ellipse cx="19.4" cy="10.2" rx="2.1" ry="2.7" transform="rotate(24 19.4 10.2)"/></g>`,
  heart: `<path ${solid} d="M12 20.2s-7.6-4.7-7.6-10.3a4.3 4.3 0 0 1 7.6-2.8 4.3 4.3 0 0 1 7.6 2.8c0 5.6-7.6 10.3-7.6 10.3z"/>`,
  stop: `<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>`,
  sofa: `<path d="M5.5 11V8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3"/><path d="M3.5 12.6a1.6 1.6 0 0 1 3.2 0V14h10.6v-1.4a1.6 1.6 0 0 1 3.2 0V17a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M6 18v2M18 18v2"/>`,
  bowl: `<path d="M3.5 12.5h17a8.5 6.5 0 0 1-17 0z"/><g ${solid}><circle cx="9" cy="9.8" r="1.2"/><circle cx="12.4" cy="8.6" r="1.2"/><circle cx="15.6" cy="10" r="1.2"/></g>`,
  moon: `<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>`,
  ball: `<circle cx="12" cy="12" r="8.5"/><path d="M5 7.4c3.2 2 3.2 7.2 0 9.2M19 7.4c-3.2 2-3.2 7.2 0 9.2"/>`,
  home: `<path d="M4 11.2L12 4.5l8 6.7"/><path d="M6 9.8v9.7h12V9.8"/><path d="M10 19.5V15h4v4.5"/>`,
  chat: `<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-8L6.5 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V6.5A1.5 1.5 0 0 1 5 5z"/>`,
  trash: `<path d="M4.5 7h15M9.5 7V4.8h5V7"/><path d="M6.5 7l1 12.2a1 1 0 0 0 1 .9h7a1 1 0 0 0 1-.9l1-12.2"/><path d="M10.3 10.5v6M13.7 10.5v6"/>`,
  record: `<circle ${solid} cx="12" cy="12" r="6.5"/>`,
  stopSquare: `<rect ${solid} x="6.5" y="6.5" width="11" height="11" rx="2"/>`,
  tv: `<rect x="3" y="7" width="18" height="12.5" rx="2"/><path d="M8.5 3.5L12 7l3.5-3.5"/>`,
  envelope: `<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4.5 7l7.5 6 7.5-6"/>`,
  eye: `<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>`,
  wind: `<path d="M3 8.5h10.5a2.8 2.8 0 1 0-2.8-2.8"/><path d="M3 12.5h15.5a2.8 2.8 0 1 1-2.8 2.8"/><path d="M3 16.5h7"/>`,
  waves: `<path d="M4.5 10v4M8.5 7v10M12.5 4.5v15M16.5 7.5v9M20.5 10.5v3"/>`,
  smile: `<circle cx="12" cy="12" r="8.5"/><path d="M8.2 10.4c.8-.9 2-.9 2.8 0M13 10.4c.8-.9 2-.9 2.8 0"/><path d="M8.8 14.6c1.7 1.6 4.7 1.6 6.4 0"/>`,
} as const;

export type IconName = keyof typeof icons;

/** The whole SVG, for places that take markup (react-native-svg's SvgXml, inline HTML). */
export const iconSvg = (
  name: IconName,
  {
    color = "currentColor",
    strokeWidth = 2,
    square = false,
  }: { color?: string; strokeWidth?: number; square?: boolean } = {},
) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="${square ? "square" : "round"}" stroke-linejoin="${square ? "miter" : "round"}" color="${color}" style="color:${color}">${icons[name].replaceAll("currentColor", color)}</svg>`;

/** The icons you can give a voice button, and what older buttons (from before icons) map to. */
export const voiceIcons: ReadonlyArray<IconName> = [
  "paw",
  "stop",
  "sofa",
  "heart",
  "bone",
  "bowl",
  "moon",
  "ball",
  "home",
  "chat",
];

const fromEmoji: Record<string, IconName> = {
  "🐾": "paw",
  "🚫": "stop",
  "🛋️": "sofa",
  "🛋": "sofa",
  "💕": "heart",
  "❤️": "heart",
  "🦴": "bone",
  "🍖": "bowl",
  "😴": "moon",
  "🎾": "ball",
  "🏠": "home",
  "👋": "chat",
};

/** The icon of a voice button: its stored name, or the icon for an emoji from before. */
export const voiceIcon = (stored: string): IconName =>
  (voiceIcons as ReadonlyArray<string>).includes(stored)
    ? (stored as IconName)
    : (fromEmoji[stored] ?? "paw");

/** Gypsy's moods as icons. */
export const moodIcon: Record<import("../../core/Protocol.ts").Mood, IconName> = {
  sleeping: "moon",
  resting: "smile",
  pottering: "paw",
  active: "eye",
  zoomies: "wind",
  noisy: "waves",
};
