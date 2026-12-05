/**
 * Records the station's camera and microphone in one-minute pieces and uploads each to the server,
 * which keeps them for a few days. A new piece starts before the old one stops, so nothing falls
 * between them. Without a camera (lid closed) it records nothing.
 */
import type { StationMedia } from "../core/Station.ts";

const pieceMs = 60_000;
const types = [
  'video/mp4;codecs="avc1.4D401F,mp4a.40.2"',
  'video/mp4;codecs="avc1.42E01F,mp4a.40.2"',
  "video/mp4",
  "video/webm",
];

interface Piece {
  readonly start: number;
  readonly duration: number;
  readonly blob: Blob;
}

export const startRecorder = (media: StationMedia) => {
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType) {
    console.warn("this browser can't record");
    return;
  }
  const queue: Piece[] = [];
  let uploading = false;
  let current: { recorder: MediaRecorder; start: number } | null = null;

  const upload = async () => {
    if (uploading) return;
    uploading = true;
    while (queue.length > 0) {
      const piece = queue[0]!;
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        ok = await fetch("/api/recordings", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "content-type": "video/mp4",
            "x-start": String(piece.start),
            "x-duration": String(piece.duration),
          },
          body: piece.blob,
        }).then(
          (r) => r.ok || r.status === 400,
          () => false,
        );
        if (!ok) await new Promise((r) => setTimeout(r, 5_000 * (attempt + 1)));
      }
      queue.shift();
    }
    uploading = false;
  };

  const begin = () => {
    current = null;
    if (!media.hasCamera()) return;
    const stream = media.stream();
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1_000_000,
      audioBitsPerSecond: 48_000,
    });
    const chunks: Blob[] = [];
    const start = Date.now();
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const duration = Date.now() - start;
      if (chunks.length === 0 || duration < 1_000) return;
      queue.push({ start, duration, blob: new Blob(chunks, { type: mimeType }) });
      // A long network outage shouldn't fill the station's memory: keep the newest 20 pieces.
      while (queue.length > 20) queue.shift();
      void upload();
    };
    recorder.start();
    current = { recorder, start };
  };

  const rotate = () => {
    const old = current;
    begin();
    if (old?.recorder.state === "recording") old.recorder.stop();
  };

  begin();
  setInterval(rotate, pieceMs);
  // The lid opened or closed: start over with the new camera, or stop.
  media.onChange(rotate);
};
