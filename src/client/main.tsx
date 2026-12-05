import * as Effect from "effect/Effect";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const title = Effect.runSync(Effect.succeed("Dickmaus TV kommt gleich 🐾"));

const App = () => {
  const [echo, setEcho] = useState("…");

  useEffect(() => {
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(`${scheme}://${location.host}/ws`);
    socket.addEventListener("open", () => socket.send("wuff"));
    socket.addEventListener("message", (event) => setEcho(String(event.data)));
    return () => socket.close();
  }, []);

  return (
    <main>
      <h1>{title}</h1>
      <p>Echo: {echo}</p>
    </main>
  );
};

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
