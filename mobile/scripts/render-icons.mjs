#!/usr/bin/env node
// Renders the app icons from Gypsy's head (the drawing the Advent calendar uses, without its
// Christmas hat) into assets/: the iOS icon on the pink gradient, Android's adaptive layers and the
// splash image. Needs resvg (`nix shell nixpkgs#resvg`, or set RESVG). Run `bun run icons`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const resvg = process.env.RESVG ?? "resvg";

const headOutline =
  "M44 66Q48 30 96 27Q144 30 148 66Q153 100 138 124Q118 146 96 146Q74 146 54 124Q39 100 44 66Z";
const earLeft = "M52 46Q26 34 18 60Q34 68 52 66Z";
const earRight = "M140 46Q166 34 174 60Q158 68 140 66Z";

const pearls = Array.from({ length: 11 }, (_, i) => {
  const [x, y] = [
    [64.0, 132.0], [70.4, 137.4], [76.8, 141.6], [83.2, 144.6], [89.6, 146.4], [96.0, 147.0],
    [102.4, 146.4], [108.8, 144.6], [115.2, 141.6], [121.6, 137.4], [128.0, 132.0],
  ][i];
  return `<circle cx="${x}" cy="${y}" r="4.8" fill="url(#g-pearl)" stroke="#BFAFCC" stroke-width=".8"/>`;
}).join("");

const defs = `
<clipPath id="gy-head"><path d="${headOutline}"/></clipPath>
<radialGradient id="g-pearl" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F4ECF6"/><stop offset="1" stop-color="#C6B6D4"/></radialGradient>
<linearGradient id="g-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F489B9"/><stop offset="1" stop-color="#E8408A"/></linearGradient>
<radialGradient id="g-glow" cx="50%" cy="42%" r="45%"><stop offset="0" stop-color="#FFE6F1" stop-opacity=".3"/><stop offset="1" stop-color="#FFE6F1" stop-opacity="0"/></radialGradient>`;

const head = `
<ellipse cx="96" cy="158" rx="58" ry="7" fill="#93184F" opacity=".22"/>
<path d="${earLeft}" fill="#D8975A"/>
<path d="${earRight}" fill="#D8975A"/>
<path d="${headOutline}" fill="#FFFAF7"/>
<g clip-path="url(#gy-head)">
<ellipse cx="130" cy="44" rx="26" ry="17" fill="#D8975A"/>
<ellipse cx="96" cy="146" rx="44" ry="12" fill="#F3DDE6"/>
</g>
<path d="${headOutline}" fill="none" stroke="#4A1C3E" stroke-width="1.6" opacity=".55" transform="translate(2.5 -2)"/>
<path d="M96 40v13" stroke="#EBD5DF" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="76" cy="80" rx="7.5" ry="6.5" fill="#3B2016"/>
<ellipse cx="116" cy="80" rx="7.5" ry="6.5" fill="#3B2016"/>
<path d="M66 79Q76 70 86 79L86 70L66 70Z" fill="#FFFAF7"/>
<path d="M106 79Q116 70 126 79L126 70L106 70Z" fill="#FFFAF7"/>
<path d="M67 78Q76 74 85 78M107 78Q116 74 125 78" stroke="#4A1C3E" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<circle cx="78.5" cy="82" r="1.6" fill="#fff"/><circle cx="118.5" cy="82" r="1.6" fill="#fff"/>
<path d="M66 68Q74 63 83 66" stroke="#C9A5B6" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M110 64Q119 58 127 63" stroke="#8E5A2E" stroke-width="2" fill="none" stroke-linecap="round"/>
<circle cx="58" cy="104" r="8" fill="#F7A9C6" opacity=".75"/>
<circle cx="134" cy="104" r="8" fill="#F7A9C6" opacity=".75"/>
<ellipse cx="96" cy="114" rx="30" ry="22" fill="#fff" stroke="#F1DCE5" stroke-width="2"/>
<path d="M83 101Q96 95 109 101Q111 111 96 115Q81 111 83 101Z" fill="#3D2A35"/>
<circle cx="90" cy="106" r="2.6" fill="#E9A3B8"/><circle cx="101" cy="102.5" r="1.8" fill="#E9A3B8"/>
<path d="M96 115v6M84 122Q96 130 108 122" stroke="#4A1C3E" stroke-width="2.2" fill="none" stroke-linecap="round"/>
${pearls}`;

// Only the alpha counts in Android's monochrome layer: the silhouette with eyes, nose and mouth cut out.
const silhouette = `
<mask id="cutout">
<rect x="-100" y="-100" width="400" height="400" fill="#fff"/>
<ellipse cx="76" cy="80" rx="7.5" ry="6.5" fill="#000"/>
<ellipse cx="116" cy="80" rx="7.5" ry="6.5" fill="#000"/>
<path d="M83 101Q96 95 109 101Q111 111 96 115Q81 111 83 101Z" fill="#000"/>
<path d="M96 115v6M84 122Q96 130 108 122" stroke="#000" stroke-width="4" fill="none" stroke-linecap="round"/>
</mask>
<g mask="url(#cutout)" fill="#fff">
<path d="${earLeft}"/><path d="${earRight}"/><path d="${headOutline}"/>
</g>`;

/** A square view of `side` units around the head's centre (96, 89.5). */
const square = (side) => `${96 - side / 2} ${89.5 - side / 2} ${side} ${side}`;

const svg = (view, body, background = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="1024" height="1024"><defs>${defs}</defs>${
    background ? `<rect x="-500" y="-500" width="1200" height="1200" fill="${background}"/>` : ""
  }${body}</svg>`;

const outputs = {
  // iOS masks the corners itself; the head fills about three quarters of the width.
  "icon.png": svg(square(204), `<rect x="-500" y="-500" width="1200" height="1200" fill="url(#g-glow)"/>${head}`, "url(#g-bg)"),
  // Adaptive layers are 108 dp with a 66 dp safe circle, so the head stays within its middle 56 %.
  "adaptive-icon-foreground.png": svg(square(280), head),
  "adaptive-icon-background.png": svg(square(280), "", "url(#g-bg)"),
  "adaptive-icon-monochrome.png": svg(square(280), silhouette),
  "splash.png": svg(square(180), head),
};

const work = mkdtempSync(join(tmpdir(), "dickmaus-icons-"));
try {
  for (const [name, source] of Object.entries(outputs)) {
    const file = join(work, `${name}.svg`);
    writeFileSync(file, source);
    execFileSync(resvg, ["--width", "1024", "--height", "1024", file, join(assets, name)], { stdio: "inherit" });
    console.log(`assets/${name}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
