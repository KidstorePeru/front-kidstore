// Sonido y aviso del sistema cuando llega un pedido, un mensaje o un problema.

/** Aviso del sistema. En Android `new Notification` lanza un error: ahí lo muestra /sw.js. */
export function systemNotify(title: string, options: NotificationOptions) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification(title, options); }
  catch { navigator.serviceWorker?.getRegistration("/").then((r) => r?.showNotification(title, options)).catch(() => {}); }
}

let audio: AudioContext | null = null;
function getAudio() {
  if (!audio) {
    const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try { if (Ctx) audio = new Ctx(); } catch { /* sin audio */ }
  }
  return audio;
}
/** Desbloquea el sonido con la primera interacción (regla de los navegadores). Devuelve cómo dejar de escuchar. */
export function unlockAudio() {
  const unlock = () => { getAudio()?.resume().catch(() => {}); };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
}

/** Dos pitidos cortos: pedido, mensaje o problema nuevo. */
export function playChime() {
  // Recién iniciada la sesión basta con haber pulsado «Entrar»: no hace falta tocar nada más en el panel.
  if (!audio && navigator.userActivation?.hasBeenActive === false) return;
  const ctx = getAudio();
  if (!ctx) return;
  try {
    ctx.resume();
    const beep = (freq: number, at: number) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t0 = ctx.currentTime + at;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.start(t0); osc.stop(t0 + 0.42);
    };
    beep(880, 0); beep(1174, 0.16);
  } catch { /* sin audio */ }
}
