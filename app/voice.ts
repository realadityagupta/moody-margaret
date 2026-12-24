"use client";

let voices: SpeechSynthesisVoice[] = [];
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  const load = () => (voices = speechSynthesis.getVoices());
  load();
  speechSynthesis.addEventListener?.("voiceschanged", load);
}

const FEMALE = /karen|catherine|matilda|kate|serena|martha|stephanie|google uk english female|libby|sonia|natasha|hazel|susan|moira|tessa|samantha/i;

function margaretVoice() {
  const english = voices.filter((v) => v.lang.startsWith("en"));
  const score = (v: SpeechSynthesisVoice) => (FEMALE.test(v.name) ? 4 : 0) + (/en[-_](AU|GB)/.test(v.lang) ? 2 : 0) + (/enhanced|premium|natural/i.test(v.name) ? 1 : 0);
  return english.sort((a, b) => score(b) - score(a))[0];
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

/** Speaks text and calls onDone exactly once, even if the browser never reports the end. */
export function speak(text: string, who: "margaret" | "guide", onDone: () => void) {
  if (!("speechSynthesis" in window)) return onDone();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (who === "margaret") {
    u.voice = margaretVoice() ?? null;
    u.rate = 0.85;
    u.pitch = 0.9;
  }
  u.lang = u.voice?.lang ?? "en-AU";
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    clearTimeout(watchdog);
    onDone();
  };
  const watchdog = setTimeout(done, 4000 + text.length * 120);
  u.onend = done;
  u.onerror = done;
  speechSynthesis.speak(u);
}

export type Recording = { finish: () => Promise<{ file: File; seconds: number; silent: boolean }>; cancel: () => void; /** Loudness right now, 0 to 1. */ level: () => number };

/** Loudness (0 to 1) that a recording must reach at least once to count as speech. */
const QUIET = 0.008;

/** Tracks whether the microphone ever picked up sound. If it can't measure, it assumes there was some. */
function listenForSound(stream: MediaStream) {
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return { wasSilent: () => false, level: () => 0, stop: () => {} };
  }
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  void context.resume().catch(() => {});
  const samples = new Float32Array(analyser.fftSize);
  let measured = 0;
  let loudest = 0;
  let current = 0;
  const timer = setInterval(() => {
    if (context.state !== "running") return;
    analyser.getFloatTimeDomainData(samples);
    current = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
    loudest = Math.max(loudest, current);
    measured++;
  }, 40);
  return {
    wasSilent: () => measured >= 5 && loudest < QUIET,
    level: () => current,
    stop: () => {
      clearInterval(timer);
      void context.close().catch(() => {});
    },
  };
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  let sound: ReturnType<typeof listenForSound> | undefined;
  const release = () => {
    sound?.stop();
    stream.getTracks().forEach((t) => t.stop());
  };
  try {
    // Chrome and Firefox record webm; Safari records mp4.
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.start();
    sound = listenForSound(stream);
    const { wasSilent, level } = sound;
    const began = performance.now();
    return {
      level,
      finish: () =>
        new Promise((resolve) => {
          const seconds = (performance.now() - began) / 1000;
          recorder.onstop = () => {
            release();
            const mime = recorder.mimeType.split(";")[0] || "audio/webm";
            resolve({ file: new File(chunks, mime === "audio/mp4" ? "speech.mp4" : "speech.webm", { type: mime }), seconds, silent: wasSilent() });
          };
          recorder.stop();
        }),
      cancel: () => {
        if (recorder.state !== "inactive") recorder.stop();
        release();
      },
    };
  } catch (e) {
    release();
    throw e;
  }
}
