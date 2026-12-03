// Sound with no audio files: a tiny WebAudio synth. The engine is two detuned
// oscillators through a lowpass filter, pitched by the car's speed; the beeps,
// lap chime, finish arpeggio and crash thud are one-shot envelopes. Everything
// is created lazily on the first user gesture (browsers refuse audio before
// one) and every call is safe before that, or where WebAudio does not exist.

export function createSound() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineSub = null;
  let engineGain = null;
  let engineFilter = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Engine voice: a sawtooth plus a square an octave-ish down, both
      // feeding one lowpass so the note stays a growl, not a buzz.
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineFilter.Q.value = 2;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineOsc.connect(engineFilter);
      engineSub = ctx.createOscillator();
      engineSub.type = 'square';
      engineSub.frequency.value = 30;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.5;
      engineSub.connect(subGain);
      subGain.connect(engineFilter);
      engineOsc.start();
      engineSub.start();
    } catch {
      ctx = null; // no audio on this browser: the game stays silent, not broken
    }
  }

  /** One enveloped tone. `when` offsets from now, in seconds. */
  function tone(freq, dur, type = 'square', vol = 0.16, when = 0, glideTo = 0) {
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (glideTo > 0) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* a failed blip must never break the loop */ }
  }

  return {
    unlock,
    /** Continuous engine note. `ratio` is speed / top speed, 0..1. */
    engine(ratio, boosting, racing) {
      if (!ctx || !engineOsc) return;
      try {
        const t = ctx.currentTime;
        const lift = boosting ? 1.18 : 1;
        const freq = (52 + ratio * 175) * lift;
        engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
        engineSub.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
        engineFilter.frequency.setTargetAtTime(320 + ratio * 900, t, 0.08);
        engineGain.gain.setTargetAtTime(racing ? 0.05 + ratio * 0.075 : 0.012, t, 0.09);
      } catch { /* ignore */ }
    },
    /** Countdown lamp beep; the GO beep is higher and longer. */
    beep(final) {
      tone(final ? 880 : 440, final ? 0.42 : 0.14, 'square', 0.14);
    },
    /** Two-note chime when the player crosses the line for another lap. */
    lap() {
      tone(659, 0.1, 'sine', 0.15);
      tone(988, 0.16, 'sine', 0.15, 0.09);
    },
    /** Finish arpeggio; a win climbs one note higher. */
    finish(won) {
      tone(523, 0.13, 'triangle', 0.17);
      tone(659, 0.13, 'triangle', 0.17, 0.11);
      tone(784, 0.2, 'triangle', 0.17, 0.22);
      if (won) tone(1047, 0.34, 'triangle', 0.18, 0.33);
    },
    /** A short filtered noise burst for a bump at speed. */
    crash() {
      if (!ctx) return;
      try {
        const dur = 0.16;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        const gain = ctx.createGain();
        gain.gain.value = 0.22;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start();
      } catch { /* ignore */ }
    },
  };
}
