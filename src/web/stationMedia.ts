/** The browser side of the station: camera, microphone, speakers and the frame sampler. */
import type { StationMedia } from "../core/Station.ts";
import { voiceUrl } from "./api.ts";

const W = 64;
const H = 48;

export const openStationMedia = async (): Promise<StationMedia> => {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
    // Echo cancellation keeps your own voice from coming back to you through Gypsy's microphone.
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
  });

  // Frames: a 64 × 48 grey copy twice a second is enough to see her move.
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let previous: Uint8ClampedArray | null = null;

  // Loudness: the loudest 100 ms since the last sample.
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  let peak = 0;
  setInterval(() => {
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (const v of buffer) sum += v * v;
    const rms = Math.sqrt(sum / buffer.length);
    // -60 dBFS → 0, -10 dBFS → 1.
    const level = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-9) + 60) / 50));
    peak = Math.max(peak, level);
  }, 100);

  const sample = () => {
    ctx.drawImage(video, 0, 0, W, H);
    const { data } = ctx.getImageData(0, 0, W, H);
    const grey = new Uint8ClampedArray(W * H);
    let brightness = 0;
    for (let i = 0; i < grey.length; i++) {
      const g = (data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11) | 0;
      grey[i] = g;
      brightness += g;
    }
    let changed = 0;
    if (previous)
      for (let i = 0; i < grey.length; i++) if (Math.abs(grey[i]! - previous[i]!) > 22) changed++;
    previous = grey;
    const sound = peak;
    peak = 0;
    return { motion: changed / grey.length, brightness: brightness / grey.length / 255, sound };
  };

  const resume = () => (audio.state === "suspended" ? audio.resume() : Promise.resolve());

  /** Remote WebRTC audio only plays in Chrome when it's attached to a media element. */
  const playVoiceStream = (voice: MediaStream) => {
    const el = new Audio();
    el.autoplay = true;
    el.srcObject = voice;
    el.volume = 1;
    el.play().catch((error) => console.warn("voice blocked", error));
    return () => {
      el.pause();
      el.srcObject = null;
    };
  };

  /** "Ding-dong", so she knows where to look before someone talks. */
  const chime = async () => {
    await resume();
    const t = audio.currentTime;
    const note = (freq: number, at: number) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t + at);
      gain.gain.linearRampToValueAtTime(0.35, t + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + at + 0.9);
      osc.connect(gain).connect(audio.destination);
      osc.start(t + at);
      osc.stop(t + at + 1);
    };
    note(1318.5, 0); // E6
    note(1046.5, 0.22); // C6
    await new Promise((r) => setTimeout(r, 450));
  };

  const playClip = (voiceId: string) =>
    new Promise<void>((resolve, reject) => {
      const el = new Audio(voiceUrl(voiceId));
      el.volume = 1;
      el.onended = () => resolve();
      el.onerror = () => reject(new Error("clip did not load"));
      el.play().catch(reject);
    });

  return { stream, sample, playVoiceStream, chime, playClip };
};
