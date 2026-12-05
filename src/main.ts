// Placeholder server: proves the release pipeline until the app replaces it.
import index from "./client/index.html";

const server = Bun.serve({
  hostname: Bun.env.DICKMAUS_HOST ?? "127.0.0.1",
  port: Number(Bun.env.DICKMAUS_PORT ?? 8791),
  routes: {
    "/": index,
    "/healthz": new Response("ok"),
    "/ws": (request, server) =>
      server.upgrade(request) ? undefined : new Response("WebSocket erwartet", { status: 426 }),
  },
  websocket: {
    message: (socket, message) => {
      socket.send(message);
    },
  },
  fetch: () => new Response("Nicht gefunden", { status: 404 }),
});

console.log(`Dickmaus TV läuft auf ${server.url.href}`);
