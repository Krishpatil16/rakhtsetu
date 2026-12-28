/**
 * Zero-dependency Web Audio API notification alert chimes for Rakhtsetu.
 * Works offline on desktop & mobile browsers (Chrome, Edge, Safari, Android).
 * Uses distinct tones for:
 *  - "emergency": urgent crimson double-pulse chime (new critical/urgent request)
 *  - "normal": warm two-note bell (accept/reject/donation/approval updates)
 *  - "admin": crisp triple executive chime (pending hospital, new request, fraud report)
 */

export type AlertSoundKind = "emergency" | "normal" | "admin";

const STORAGE_KEY = "rakhtsetu-sound-enabled";
let audioCtx: AudioContext | null = null;
let listenersBound = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw === null ? true : raw === "true";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
}

/**
 * Unlocks AudioContext on the first user tap/click so browsers allow alert chimes.
 */
export function initAlertAudioUnlock(): void {
  if (typeof window === "undefined" || listenersBound) return;
  listenersBound = true;
  const unlock = () => {
    try {
      const ctx = getCtx();
      if (ctx && ctx.state === "suspended") {
        void ctx.resume();
      }
    } catch {
      // Ignore autoplay errors silently
    }
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  wave: OscillatorType = "sine"
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffsetSec + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffsetSec + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

export function playAlertSound(kind: AlertSoundKind = "normal", force = false): boolean {
  if (!force && !isSoundEnabled()) return false;
  try {
    const ctx = getCtx();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    if (kind === "emergency") {
      // Attention-grabbing urgent double-pulse chime
      scheduleTone(ctx, 880, 0.0, 0.16, 0.22, "triangle");
      scheduleTone(ctx, 660, 0.18, 0.16, 0.2, "triangle");
      scheduleTone(ctx, 880, 0.42, 0.18, 0.24, "triangle");
      scheduleTone(ctx, 1046.5, 0.62, 0.28, 0.22, "sine");
      if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
    } else if (kind === "admin") {
      // Crisp executive triple chime for Admin console alerts
      scheduleTone(ctx, 587.33, 0.0, 0.14, 0.16, "sine");
      scheduleTone(ctx, 880.0, 0.14, 0.16, 0.18, "sine");
      scheduleTone(ctx, 1174.66, 0.29, 0.28, 0.16, "sine");
    } else {
      // Warm gentle two-note bell for Accept / Reject / Donation / Approval updates
      scheduleTone(ctx, 523.25, 0.0, 0.18, 0.16, "sine");
      scheduleTone(ctx, 783.99, 0.15, 0.34, 0.18, "sine");
      if (navigator.vibrate) navigator.vibrate([100]);
    }
    return true;
  } catch {
    return false;
  }
}

export async function requestBrowserAlertPermission(): Promise<"granted" | "denied" | "default" | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}
