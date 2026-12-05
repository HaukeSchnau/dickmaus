/**
 * The browser side of the station: camera, microphone, speakers and the frame sampler. Without a
 * camera (a laptop with its lid closed) it keeps going with an empty stream, asks again every
 * 20 seconds, and switches the picture on once the lid opens.
 */
import type { StationMedia } from "../core/Station.ts";
import { voiceUrl } from "./api.ts";

const W = 64;
const H = 48;

const constraints: MediaStreamConstraints = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
  // Echo cancellation keeps your own voice from coming back to you through the dog's microphone.
  audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
};

export const openStationMedia = async (): Promise<StationMedia> => {
  let stream = new MediaStream();
  let camera = false;
  const listeners: Array<() => void> = [];

  const audio = new AudioContext();
  const resume = () => (audio.state === "suspended" ? audio.resume() : Promise.resolve());

  // Frames: a 64 × 48 grey copy twice a second is enough to see her move.
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let previous: Uint8ClampedArray | null = null;

  // Loudness: the loudest 100 ms since the last sample.
  let analyser: AnalyserNode | null = null;
  const buffer = new Float32Array(1024);
  let peak = 0;
  setInterval(() => {
    if (!analyser) return;
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (const v of buffer) sum += v * v;
    const rms = Math.sqrt(sum / buffer.length);
    // -60 dBFS → 0, -10 dBFS → 1.
    const level = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-9) + 60) / 50));
    peak = Math.max(peak, level);
  }, 100);

  const use = async (next: MediaStream) => {
    stream = next;
    camera = next.getVideoTracks().length > 0;
    video.srcObject = next;
    if (camera) await video.play().catch(() => {});
    previous = null;
    analyser = null;
    if (next.getAudioTracks().length > 0) {
      analyser = audio.createAnalyser();
      analyser.fftSize = buffer.length;
      audio.createMediaStreamSource(next).connect(analyser);
    }
    for (const track of next.getTracks())
      track.addEventListener("ended", () => {
        if (stream === next) void lost();
      });
    for (const listener of listeners) listener();
  };

  const lost = async () => {
    console.warn("camera or microphone went away");
    for (const track of stream.getTracks()) track.stop();
    await use(new MediaStream());
  };

  // macOS may hold getUserMedia until someone answers its camera prompt at the laptop, so the
  // station doesn't wait for it: it goes on air without a picture and adds one when it comes.
  let asking = false;
  const tryOpen = async () => {
    if (asking) return;
    asking = true;
    try {
      await use(await navigator.mediaDevices.getUserMedia(constraints));
    } catch (error) {
      console.warn("no camera yet", error);
      // Without a camera, at least the microphone, so you can still hear her.
      if (stream.getAudioTracks().length === 0)
        await navigator.mediaDevices
          .getUserMedia({ audio: constraints.audio, video: false })
          .then(use, () => {});
    } finally {
      asking = false;
    }
  };

  await Promise.race([tryOpen(), new Promise((resolve) => setTimeout(resolve, 5_000))]);
  setInterval(() => {
    if (!camera) void tryOpen();
  }, 20_000);

  const sample = () => {
    if (!camera) {
      const sound = peak;
      peak = 0;
      return { motion: 0, brightness: 0, sound };
    }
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

  /** How loud the voice coming in is, 0 to 1, for the screen (and for checking it arrives). */
  let voiceLevel = 0;
  Object.defineProperty(window, "dickmausVoiceLevel", { get: () => voiceLevel });

  /** Remote WebRTC audio only plays in Chrome when it's attached to a media element. */
  const playVoiceStream = (voice: MediaStream) => {
    const el = new Audio();
    el.autoplay = true;
    el.srcObject = voice;
    el.volume = 1;
    el.play().catch((error) => console.warn("voice blocked", error));
    const meter = audio.createAnalyser();
    meter.fftSize = 512;
    audio.createMediaStreamSource(voice).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const id = setInterval(() => {
      meter.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += v * v;
      voiceLevel = Math.min(1, Math.sqrt(sum / samples.length) * 6);
    }, 100);
    return () => {
      clearInterval(id);
      voiceLevel = 0;
      meter.disconnect();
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

  return {
    stream: () => stream,
    hasCamera: () => camera,
    onChange: (listener) => void listeners.push(listener),
    sample,
    playVoiceStream,
    chime,
    playClip,
  };
};
