let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

async function ensureAudioReady(): Promise<AudioContext | null> {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx.state === 'running' ? ctx : null;
}

function playToneSequence(
  notes: Array<{ freq: number; start: number; duration: number; gain: number; type?: OscillatorType }>
): Promise<boolean> {
  return ensureAudioReady().then((ctx) => {
    if (!ctx) return false;
    const now = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = note.type || 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gainNode.gain.setValueAtTime(0.0001, now + note.start);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.015);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }
    return true;
  });
}

// Pleasant POS counter bell for new QR orders and completed bills
export function playOrderBell(): void {
  void playToneSequence([
    { freq: 880, start: 0, duration: 0.28, gain: 0.16, type: 'triangle' },
    { freq: 1174.66, start: 0.12, duration: 0.42, gain: 0.14, type: 'sine' },
  ]);
}

// Warm reminder chime when opening the app with due/overdue Udhaar payments
export function playDueReminderChime(): void {
  void playToneSequence([
    { freq: 587.33, start: 0, duration: 0.22, gain: 0.12, type: 'sine' },
    { freq: 783.99, start: 0.16, duration: 0.26, gain: 0.12, type: 'sine' },
    { freq: 987.77, start: 0.34, duration: 0.38, gain: 0.1, type: 'sine' },
  ]).then((played) => {
    if (played || typeof window === 'undefined') return;
    // Retry once on the user's first tap/keypress if browser blocked autoplay on mount
    const unlockAndPlay = () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
      void playToneSequence([
        { freq: 587.33, start: 0, duration: 0.22, gain: 0.12, type: 'sine' },
        { freq: 783.99, start: 0.16, duration: 0.26, gain: 0.12, type: 'sine' },
        { freq: 987.77, start: 0.34, duration: 0.38, gain: 0.1, type: 'sine' },
      ]);
    };
    window.addEventListener('pointerdown', unlockAndPlay, { once: true });
    window.addEventListener('keydown', unlockAndPlay, { once: true });
  });
}
