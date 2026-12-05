/**
 * What a login link shows on a phone when the app didn't open by itself (pasted into the browser,
 * opened in another app's browser): a button straight into the app, and the web app as the other
 * way. The browser is logged in either way, by the cookie this response sets.
 */
import { gypsySvg } from "../web/art/gypsy.ts";

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

export const isPhone = (userAgent: string) => /iPhone|iPad|iPod|Android/i.test(userAgent);

/** `app` package/bundle id, used by Android's intent link to open the app or fall back to the web. */
export const landingPage = ({
  name,
  sig,
  origin,
  android,
}: {
  name: string;
  sig: string;
  origin: string;
  android: boolean;
}) => {
  const path = `hallo/${encodeURIComponent(name)}/${sig}`;
  const appLink = android
    ? `intent://${path}#Intent;scheme=dickmaus;package=dev.schnau.dickmaus;S.browser_fallback_url=${encodeURIComponent(`${origin}/`)};end`
    : `dickmaus://${path}`;
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#F1EBF8">
<title>Dickmaus TV</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center; background: #F1EBF8; color: #4A1C3E; font: 17px/1.45 -apple-system, system-ui, sans-serif; padding: 28px 24px max(28px, env(safe-area-inset-bottom)); }
  main { width: 100%; max-width: 380px; display: flex; flex-direction: column; align-items: stretch; gap: 14px; text-align: center; }
  .gypsy svg { width: 220px; height: auto; display: block; margin: 0 auto; }
  h1 { font: italic 700 34px/1.1 Georgia, serif; color: #A81E5E; margin: 4px 0 0; }
  p { margin: 0; }
  a { display: block; text-decoration: none; border-radius: 999px; padding: 16px; font-weight: 600; font-size: 18px; }
  .app { background: linear-gradient(#F489B9, #E8408A); color: #fff; box-shadow: 0 4px 0 #A81E5E; }
  .web { color: #7A4A6C; background: #FCDDEA; }
  small { color: #7A4A6C; font-size: 13px; }
</style>
</head>
<body>
<main>
  <div class="gypsy">${gypsySvg("landing")}</div>
  <h1>Hallo ${escape(name)}!</h1>
  <p>Du bist angemeldet. Wo möchtest du Gypsy sehen?</p>
  <a class="app" href="${escape(appLink)}">In der App öffnen</a>
  <a class="web" href="/">Im Browser weiter</a>
  <small>Die App gibt's über TestFlight (iPhone) und den Play-Test (Android).</small>
</main>
</body>
</html>`;
};
