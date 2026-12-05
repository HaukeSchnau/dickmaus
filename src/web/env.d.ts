declare module "*.css";
declare module "*.html" {
  const html: import("bun").HTMLBundle;
  export default html;
}
declare module "*.png" {
  const path: string;
  export default path;
}
