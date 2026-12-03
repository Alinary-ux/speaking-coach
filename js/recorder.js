// Microphone recording (tap to start, tap again to send) and simple speech metrics.

let stream = null, rec = null, chunks = [], t0 = 0;

export class MicError extends Error {}

export async function start() {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported');
  try {
    if (!stream || !stream.active) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    throw new MicError(e.name || 'denied');
  }
  chunks = [];
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(250);
  t0 = performance.now();
}

export const elapsed = () => (rec && rec.state === 'recording' ? (performance.now() - t0) / 1000 : 0);
export const recording = () => !!rec && rec.state === 'recording';

export function stop() {
  return new Promise((resolve) => {
    if (!rec || rec.state === 'inactive') return resolve(null);
    const seconds = elapsed();
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/mp4' });
      resolve({ blob, seconds });
    };
    rec.stop();
  });
}

export async function cancel() {
  if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); }
  chunks = [];
}

// Release the microphone when the app goes to the background, so iOS hides the orange dot.
export function release() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}

// Speech time and pauses from audio energy (20 ms frames).
export async function metrics(blob) {
  try {
    const buf = await blob.arrayBuffer();
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const audio = await ctx.decodeAudioData(buf);
    ctx.close();
    const pcm = audio.getChannelData(0);
    const frame = Math.round(audio.sampleRate * 0.02);
    const rms = [];
    for (let i = 0; i + frame <= pcm.length; i += frame) {
      let s = 0; for (let j = i; j < i + frame; j++) s += pcm[j] * pcm[j];
      rms.push(Math.sqrt(s / frame));
    }
    const sorted = [...rms].sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.1)] || 0, loud = sorted[Math.floor(sorted.length * 0.9)] || 0;
    const thr = noise + (loud - noise) * 0.15;
    const voiced = rms.map((v) => v > thr);
    const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
    if (first < 0) return { seconds: 0, pauses: 0, longestPause: 0 };
    const pauses = []; let run = 0;
    for (let i = first; i <= last; i++) { if (!voiced[i]) run++; else { if (run * 0.02 >= 1) pauses.push(run * 0.02); run = 0; } }
    return { seconds: Math.round((last - first + 1) * 0.02), pauses: pauses.length, longestPause: pauses.length ? +Math.max(...pauses).toFixed(1) : 0 };
  } catch {
    return null;
  }
}

export function textMetrics(text, seconds) {
  const words = (text.match(/[A-Za-z']+/g) || []).length;
  const fillers = (text.match(/\b(uh+|um+|uhm|erm|hmm+)\b/gi) || []).length;
  return { words, fillers, wpm: seconds > 2 ? Math.round(words / seconds * 60) : 0 };
}

// Read the colleague's lines aloud (Profile → Озвучка).
export function speak(text, rate = 1) {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = rate;
    const v = speechSynthesis.getVoices().find((x) => x.lang === 'en-US' && /Samantha|Alex|Ava|Allison|Google US/.test(x.name));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {}
}
export const stopSpeaking = () => { try { speechSynthesis.cancel(); } catch {} };
