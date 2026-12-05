/** The voice buttons: short clips you record once on your phone, kept in the data directory. */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { Voice } from "../core/Protocol.ts";

const extensions: Record<string, string> = {
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

export const maxClipBytes = 5 * 1024 * 1024;

const graphemes = new Intl.Segmenter("de", { granularity: "grapheme" });
/** One emoji (buttons from before icons), even one made of several code points. */
const firstGrapheme = (text: string) =>
  graphemes.segment(text.trim())[Symbol.iterator]().next().value?.segment ?? "";

export const makeVoices = async (dataDir: string) => {
  const dir = join(dataDir, "voices");
  const indexFile = join(dir, "index.json");
  await mkdir(dir, { recursive: true });

  let voices: Voice[] = await readFile(indexFile, "utf8")
    .then((text) => JSON.parse(text) as Voice[])
    .catch(() => []);

  const save = () => writeFile(indexFile, JSON.stringify(voices, null, 2));
  const fileOf = (voice: Voice) => join(dir, `${voice.id}.${extensions[voice.mime] ?? "bin"}`);

  return {
    list: (): ReadonlyArray<Voice> => voices,
    find: (id: string) => voices.find((v) => v.id === id),
    add: async (input: { label: string; emoji: string; by: string; file: Blob }) => {
      const mime = (input.file.type || "audio/mp4").split(";")[0]!.trim().toLowerCase();
      if (!extensions[mime]) throw new Error(`Unbekanntes Audioformat: ${mime}`);
      if (input.file.size > maxClipBytes) throw new Error("Die Aufnahme ist zu lang.");
      const voice: Voice = {
        id: crypto.randomUUID().slice(0, 12),
        label: input.label.trim().slice(0, 40) || "Ohne Titel",
        emoji: /^[a-z][A-Za-z]{1,15}$/.test(input.emoji)
          ? input.emoji
          : firstGrapheme(input.emoji) || "paw",
        by: input.by,
        mime,
        createdAt: Date.now(),
      };
      await writeFile(fileOf(voice), new Uint8Array(await input.file.arrayBuffer()));
      voices = [...voices, voice];
      await save();
      return voice;
    },
    remove: async (id: string) => {
      const voice = voices.find((v) => v.id === id);
      if (!voice) return false;
      voices = voices.filter((v) => v.id !== id);
      await save();
      await rm(fileOf(voice), { force: true });
      return true;
    },
    file: (voice: Voice) => Bun.file(fileOf(voice), { type: voice.mime }),
  };
};

export type Voices = Awaited<ReturnType<typeof makeVoices>>;
