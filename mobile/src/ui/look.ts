/** Fonts and colours of the three looks, as the web app's CSS has them. */
export const fonts = {
  yesteryear: "dm-yesteryear",
  caveat: "dm-caveat",
  caveatBold: "dm-caveat",
  jost: "dm-jost",
  jostMedium: "dm-jost-medium",
  jostBold: "dm-jost-semibold",
  vt: "dm-vt323",
  fredoka: "dm-fredoka",
  fredokaMedium: "dm-fredoka-medium",
  fredokaBold: "dm-fredoka-semibold",
} as const;

/** What expo-font loads at start; the keys are the family names above. */
export const fontFiles = {
  "dm-yesteryear": require("../../assets/fonts/Yesteryear-Regular.ttf"),
  "dm-caveat": require("../../assets/fonts/Caveat-Bold.ttf"),
  "dm-jost": require("../../assets/fonts/Jost-Regular.ttf"),
  "dm-jost-medium": require("../../assets/fonts/Jost-Medium.ttf"),
  "dm-jost-semibold": require("../../assets/fonts/Jost-SemiBold.ttf"),
  "dm-vt323": require("../../assets/fonts/VT323-Regular.ttf"),
  "dm-fredoka": require("../../assets/fonts/Fredoka-Regular.ttf"),
  "dm-fredoka-medium": require("../../assets/fonts/Fredoka-Medium.ttf"),
  "dm-fredoka-semibold": require("../../assets/fonts/Fredoka-SemiBold.ttf"),
};

export const snabbel = {
  page: "#F1EBF8",
  snow: "#FFF8FB",
  blush: "#FCDDEA",
  rose: "#F489B9",
  flamingo: "#E8408A",
  flamingoDeep: "#A81E5E",
  plum: "#4A1C3E",
  plumSoft: "#7A4A6C",
  lilac: "#8F68D6",
  lilacPale: "#E9DFFA",
  lilacSoft: "#C7AEF2",
};

export const glotze = {
  woodLight: "#b0713f",
  woodDark: "#6b3f22",
  bgTop: "#5a3a26",
  bgBottom: "#3a2418",
  cream: "#f3e7d3",
  tan: "#c7a983",
  yellow: "#F7D23A",
  cyan: "#3FD1E0",
  green: "#3FD16B",
  red: "#E8403A",
  blue: "#3A6BE8",
  pink: "#E8408A",
  orange: "#ff9f4a",
  orangeDeep: "#e0671f",
};

export const fell = {
  page: "#FFFAF5",
  ink: "#2E2326",
  inkSoft: "#6b5550",
  tan: "#D8975A",
  tanPale: "#F3E1CF",
  tanDeep: "#a8652e",
};
