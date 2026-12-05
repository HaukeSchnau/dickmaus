/** HTTP calls of the web app. The cookie from the login link carries who you are. */
import type { Voice } from "../core/Protocol.ts";

const check = async (response: Response) => {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Fehler ${response.status}`);
  }
  return response;
};

export const me = async (): Promise<{ name: string; role: "viewer" | "station" } | null> => {
  const response = await fetch("/api/me", { credentials: "same-origin" });
  return response.ok ? response.json() : null;
};

export const uploadVoice = async (clip: Blob, label: string, emoji: string): Promise<Voice> => {
  const form = new FormData();
  const ext = clip.type.includes("webm") ? "webm" : clip.type.includes("ogg") ? "ogg" : "m4a";
  form.set("file", clip, `clip.${ext}`);
  form.set("label", label);
  form.set("emoji", emoji);
  const response = await check(
    await fetch("/api/voices", { method: "POST", body: form, credentials: "same-origin" }),
  );
  return response.json();
};

export const deleteVoice = async (id: string) => {
  await check(
    await fetch(`/api/voices/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "same-origin",
    }),
  );
};

export const voiceUrl = (id: string) => `/api/voices/${encodeURIComponent(id)}/audio`;

export const socketUrl = () =>
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
