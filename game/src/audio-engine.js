'use strict';
/* audio-engine.js — every sound is synthesised with WebAudio; no audio files. */
(function (root) {
  function createAudioEngine() {
    let context = null, master = null, muted = false, musicTimer = null, musicStep = 0;
    function ensureContext() {
      if (context) { if (context.state === 'suspended') context.resume(); return true; }
      const AudioCtor = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      return true;
    }
    function tone(frequency, seconds, type, volume, slideTo, delay) {
      if (!ensureContext() || muted) return;
      const start = context.currentTime + (delay || 0);
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
      gain.gain.setValueAtTime(volume || 0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain); gain.connect(master);
      osc.start(start); osc.stop(start + seconds + 0.02);
    }
    function noiseBurst(seconds, volume, filterFrequency) {
      if (!ensureContext() || muted) return;
      const frames = Math.floor(context.sampleRate * seconds);
      const buffer = context.createBuffer(1, frames, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      const source = context.createBufferSource(); source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = filterFrequency || 900;
      const gain = context.createGain(); gain.gain.value = volume || 0.2;
      source.connect(filter); filter.connect(gain); gain.connect(master);
      source.start();
    }
    const sounds = {
      step() { noiseBurst(0.05, 0.045, 700); },
      bump() { tone(120, 0.09, 'triangle', 0.12, 80); },
      gem() { tone(1180, 0.14, 'sine', 0.16); tone(1770, 0.2, 'sine', 0.12, null, 0.06); },
      key() { tone(880, 0.12, 'triangle', 0.18); tone(1320, 0.22, 'triangle', 0.16, null, 0.09); },
      door() { noiseBurst(0.35, 0.22, 420); tone(196, 0.4, 'triangle', 0.16, 147); },
      locked() { tone(220, 0.1, 'square', 0.07); tone(185, 0.14, 'square', 0.07, null, 0.1); },
      charge() { noiseBurst(0.4, 0.3, 1400); tone(90, 0.35, 'sawtooth', 0.12, 45); },
      hurt() { tone(340, 0.22, 'sawtooth', 0.16, 140); },
      trap() { tone(720, 0.08, 'square', 0.1, 300); noiseBurst(0.12, 0.14, 2400); },
      pickup() { tone(660, 0.12, 'sine', 0.15, 990); },
      win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.18, null, i * 0.13)); },
      lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.16, null, i * 0.16)); },
    };
    // Gentle plucked pentatonic ambience under the run.
    const SCALE = [262, 294, 330, 392, 440, 523, 587];
    function startAmbientMusic() {
      if (musicTimer || !ensureContext()) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const note = SCALE[(musicStep * 3 + Math.floor(musicStep / 4)) % SCALE.length];
        tone(note, 1.5, 'sine', 0.035);
        if (musicStep % 8 === 0) tone(131, 3.2, 'sine', 0.045);
        musicStep++;
      }, 620);
    }
    function toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    }
    return { sounds, startAmbientMusic, toggleMute,
      isMuted: () => muted, unlock: ensureContext };
  }
  const api = { createAudioEngine };
  root.EMBER = root.EMBER || {};
  root.EMBER.audio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
