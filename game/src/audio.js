// Generated sound only: WebAudio oscillators, no audio files. A low engine hum
// follows the throttle, rings chime, hits thud, and a landing plays a short
// rising arpeggio. Sound starts on the first user gesture (browser rule) and
// M mutes it. Everything is best-effort: no AudioContext means silence.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter).connect(engineGain).connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when) {
    if (!ensure() || muted) return;
    const start = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }

  return {
    /** Call from any user gesture so the browser allows sound. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    /** Engine hum follows throttle (0..1); silent when not flying. */
    engine(throttle, flying) {
      if (!ensure() || muted) return;
      const target = flying ? 0.015 + throttle * 0.03 : 0;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(55 + throttle * 85, context.currentTime, 0.1);
    },
    ring(combo) {
      tone(660 + combo * 40, 0.18, 'sine', 0.12, 0);
      tone(990 + combo * 40, 0.22, 'sine', 0.08, 0.07);
    },
    miss() {
      tone(220, 0.15, 'triangle', 0.07, 0);
    },
    can() {
      tone(523, 0.1, 'square', 0.06, 0);
      tone(784, 0.14, 'square', 0.06, 0.08);
    },
    hit() {
      tone(90, 0.25, 'sawtooth', 0.16, 0);
    },
    landed() {
      tone(523, 0.16, 'sine', 0.1, 0);
      tone(659, 0.16, 'sine', 0.1, 0.13);
      tone(784, 0.3, 'sine', 0.1, 0.26);
    },
    over() {
      tone(392, 0.25, 'triangle', 0.1, 0);
      tone(311, 0.25, 'triangle', 0.1, 0.22);
      tone(262, 0.45, 'triangle', 0.1, 0.44);
    },
  };
}
