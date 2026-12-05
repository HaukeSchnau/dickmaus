/** Links the bundler shouldn't touch: they point at server routes, not files. */
export const addHeadLinks = (withManifest: boolean) => {
  const add = (rel: string, href: string, type?: string) => {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    if (type) link.type = type;
    document.head.append(link);
  };
  add("icon", "/icon.svg", "image/svg+xml");
  add("apple-touch-icon", "/icon.png");
  if (withManifest) add("manifest", "/manifest.webmanifest");
};
