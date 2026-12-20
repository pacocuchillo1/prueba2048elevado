const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Instrumentos. Cada uno es sustractivo (`wave` + filtro) o FM (`fm`):
 *  wave, voices, detune   forma de onda, cuántas a la vez y cuánto se desafinan (cents)
 *  fm                     { ratio, depth, decay } modulador de frecuencia
 *  cutoff, sweep          filtro paso bajo y cuánto se abre en el ataque
 *  attack, release        segundos; `pluck` apaga la nota sola en ese tiempo
 *  octave, level          octavas que sube y volumen
 *  delay, reverb          envío a los efectos, de 0 a 1
 */
const PATCHES = {
  warmPad: { wave: 'sawtooth', voices: 2, detune: 14, cutoff: 750, sweep: 500, attack: 0.7, release: 1.1, level: 0.028, reverb: 0.5 },
  sawPad: { wave: 'sawtooth', voices: 2, detune: 20, cutoff: 1500, sweep: 900, attack: 0.25, release: 0.5, level: 0.026, reverb: 0.35 },
  waterPad: { wave: 'triangle', voices: 2, detune: 18, cutoff: 900, sweep: -300, attack: 1, release: 1.6, level: 0.05, reverb: 0.7 },
  rhodes: { fm: { ratio: 1, depth: 1.6, decay: 0.5 }, attack: 0.006, pluck: 1.9, level: 0.05, reverb: 0.25, octave: 0 },
  bell: { fm: { ratio: 3.5, depth: 1.5, decay: 0.45 }, attack: 0.005, pluck: 2, level: 0.1, octave: 1, delay: 0.4, reverb: 0.5 },
  glass: { wave: 'triangle', attack: 0.004, pluck: 0.5, level: 0.032, octave: 1, cutoff: 3500, delay: 0.5, reverb: 0.4 },
  vibes: { fm: { ratio: 4, depth: 0.5, decay: 0.2 }, attack: 0.006, pluck: 1.7, level: 0.12, octave: 1, delay: 0.2, reverb: 0.35, vibrato: 5 },
  synthLead: { wave: 'sawtooth', voices: 2, detune: 10, cutoff: 1800, sweep: 1600, attack: 0.015, release: 0.18, level: 0.055, octave: 1, delay: 0.35, reverb: 0.3, vibrato: 5.5 },
  square: { wave: 'square', attack: 0.003, pluck: 0.16, cutoff: 2200, level: 0.022, octave: 1, delay: 0.3, reverb: 0.15 },
  kalimba: { fm: { ratio: 5.4, depth: 0.7, decay: 0.07 }, attack: 0.003, pluck: 1.1, level: 0.15, octave: 1, delay: 0.35, reverb: 0.5 },
  marimba: { fm: { ratio: 4, depth: 0.9, decay: 0.05 }, attack: 0.003, pluck: 0.45, level: 0.09, octave: 1, delay: 0.25, reverb: 0.4 },
  musicBox: { fm: { ratio: 7, depth: 0.6, decay: 0.12 }, attack: 0.002, pluck: 0.9, level: 0.1, octave: 1, delay: 0.2, reverb: 0.35 },
  pizzicato: { wave: 'sawtooth', attack: 0.004, pluck: 0.2, cutoff: 900, sweep: 1800, level: 0.06, reverb: 0.25 },
  nylon: { wave: 'triangle', voices: 2, detune: 5, attack: 0.004, pluck: 0.75, cutoff: 1600, sweep: 2600, level: 0.085, octave: 1, delay: 0.22, reverb: 0.3 },
  softBass: { wave: 'triangle', attack: 0.012, release: 0.15, cutoff: 420, sweep: 300, level: 0.24 },
  upright: { wave: 'triangle', attack: 0.008, pluck: 0.75, cutoff: 500, sweep: 700, level: 0.27 },
  sawBass: { wave: 'sawtooth', attack: 0.004, pluck: 0.17, cutoff: 380, sweep: 900, level: 0.16 },
  bouncyBass: { wave: 'triangle', attack: 0.005, pluck: 0.36, cutoff: 700, sweep: 900, level: 0.26 },
};

/**
 * Toca una nota en `bus` ({ dry, delay, reverb }).
 * @param length duración en segundos hasta soltarla (los instrumentos `pluck` la ignoran)
 */
export function playNote(context, bus, name, { midi, time, length, velocity = 1 }) {
  const patch = PATCHES[name];
  const { attack, pluck, release = 0.1, level, octave = 0, voices = 1, cutoff } = patch;
  const hz = frequency(midi + octave * 12);
  const end = pluck ? time + attack + pluck * 1.4 : time + Math.max(length, attack) + release * 2.5;

  const envelope = context.createGain();
  const peak = level * velocity;
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(peak, time + attack);
  if (pluck) envelope.gain.setTargetAtTime(0, time + attack, pluck / 4);
  else envelope.gain.setTargetAtTime(0, time + Math.max(length, attack), release / 2);

  let input = envelope;
  if (cutoff) {
    input = context.createBiquadFilter();
    input.type = 'lowpass';
    input.Q.value = 1.1;
    input.frequency.setValueAtTime(Math.max(120, cutoff + (patch.sweep ?? 0) * velocity), time);
    input.frequency.setTargetAtTime(cutoff, time + attack, (pluck ?? 1) / 4);
    input.connect(envelope);
  }

  for (let i = 0; i < voices; i++) {
    const oscillator = context.createOscillator();
    oscillator.type = patch.wave ?? 'sine';
    oscillator.frequency.value = hz;
    if (voices > 1) oscillator.detune.value = (i / (voices - 1) - 0.5) * patch.detune;
    if (patch.fm) modulate(context, oscillator, hz, patch.fm, time, end);
    if (patch.vibrato) wobble(context, oscillator, patch.vibrato, time, end);
    oscillator.connect(input);
    oscillator.start(time);
    oscillator.stop(end);
  }

  envelope.connect(bus.dry);
  for (const effect of ['delay', 'reverb']) {
    if (!patch[effect]) continue;
    const send = context.createGain();
    send.gain.value = patch[effect];
    envelope.connect(send).connect(bus[effect]);
  }
}

function modulate(context, carrier, hz, { ratio, depth, decay }, time, end) {
  const modulator = context.createOscillator();
  const amount = context.createGain();
  modulator.frequency.value = hz * ratio;
  amount.gain.setValueAtTime(hz * depth, time);
  amount.gain.setTargetAtTime(hz * depth * 0.06, time, decay);
  modulator.connect(amount).connect(carrier.frequency);
  modulator.start(time);
  modulator.stop(end);
}

/** Vibrato que entra cuando la nota ya lleva un rato sonando. */
function wobble(context, oscillator, rate, time, end) {
  const lfo = context.createOscillator();
  const depth = context.createGain();
  lfo.frequency.value = rate;
  depth.gain.setValueAtTime(0, time + 0.15);
  depth.gain.linearRampToValueAtTime(9, time + 0.5);
  lfo.connect(depth).connect(oscillator.detune);
  lfo.start(time);
  lfo.stop(end);
}

/** Golpe de tono que cae: bombo, conga, gota. */
function thump(context, bus, time, { from, to, fall, decay, gain, reverb = 0 }) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.frequency.setValueAtTime(from, time);
  oscillator.frequency.exponentialRampToValueAtTime(to, time + fall);
  envelope.gain.setValueAtTime(gain, time);
  envelope.gain.exponentialRampToValueAtTime(0.001, time + decay);
  oscillator.connect(envelope).connect(bus.dry);
  if (reverb) {
    const send = context.createGain();
    send.gain.value = reverb;
    envelope.connect(send).connect(bus.reverb);
  }
  oscillator.start(time);
  oscillator.stop(time + decay);
}

const noises = new WeakMap();

function hiss(context, bus, time, { type, frequency: hz, q = 0.8, decay, gain, reverb = 0, hold = 0 }) {
  if (!noises.has(context)) {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(context, buffer);
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  source.buffer = noises.get(context);
  source.loop = true;
  filter.type = type;
  filter.frequency.value = hz;
  filter.Q.value = q;
  envelope.gain.setValueAtTime(gain, time);
  envelope.gain.setValueAtTime(gain, time + hold);
  envelope.gain.exponentialRampToValueAtTime(0.0008, time + hold + decay);
  source.connect(filter).connect(envelope).connect(bus.dry);
  if (reverb) {
    const send = context.createGain();
    send.gain.value = reverb;
    envelope.connect(send).connect(bus.reverb);
  }
  source.start(time, Math.random() * 0.9);
  source.stop(time + hold + decay);
}

/** Batería: (context, bus, tiempo, fuerza). */
export const DRUMS = {
  kick: (c, bus, time, v) => thump(c, bus, time, { from: 130, to: 44, fall: 0.09, decay: 0.32, gain: 0.5 * v }),
  snare(c, bus, time, v) {
    hiss(c, bus, time, { type: 'bandpass', frequency: 1900, decay: 0.17, gain: 0.2 * v, reverb: 0.3 });
    thump(c, bus, time, { from: 220, to: 160, fall: 0.05, decay: 0.1, gain: 0.12 * v });
  },
  /** Caja ochentera: reverberación cortada en seco. */
  gated(c, bus, time, v) {
    hiss(c, bus, time, { type: 'bandpass', frequency: 1500, q: 0.5, hold: 0.13, decay: 0.06, gain: 0.17 * v, reverb: 0.25 });
    thump(c, bus, time, { from: 240, to: 150, fall: 0.06, decay: 0.14, gain: 0.18 * v });
  },
  clap(c, bus, time, v) {
    for (const offset of [0, 0.012, 0.026]) {
      hiss(c, bus, time + offset, { type: 'bandpass', frequency: 1400, q: 1.2, decay: offset > 0.02 ? 0.14 : 0.02, gain: 0.2 * v, reverb: 0.25 });
    }
  },
  rim: (c, bus, time, v) => hiss(c, bus, time, { type: 'bandpass', frequency: 2300, q: 5, decay: 0.05, gain: 0.32 * v, reverb: 0.2 }),
  hat: (c, bus, time, v) => hiss(c, bus, time, { type: 'highpass', frequency: 8200, decay: 0.045, gain: 0.055 * v }),
  shaker: (c, bus, time, v) => hiss(c, bus, time, { type: 'bandpass', frequency: 6200, q: 1.4, decay: 0.07, gain: 0.07 * v }),
  /** Cascabeles: muchos tintineos muy agudos casi a la vez. */
  sleigh(c, bus, time, v) {
    for (const [offset, hz] of [[0, 7600], [0.012, 9100], [0.028, 8200]]) {
      hiss(c, bus, time + offset, { type: 'bandpass', frequency: hz, q: 9, decay: 0.11, gain: 0.15 * v, reverb: 0.2 });
    }
  },
  conga: (c, bus, time, v) => thump(c, bus, time, { from: 310, to: 205, fall: 0.04, decay: 0.2, gain: 0.16 * v, reverb: 0.25 }),
  drop: (c, bus, time, v) => thump(c, bus, time, { from: 500, to: 1300, fall: 0.07, decay: 0.12, gain: 0.05 * v, reverb: 0.9 }),
  /** Crepitar de disco: unos cuantos chasquidos repartidos por el compás. */
  vinyl(c, bus, time, v) {
    for (let i = 0; i < 7; i++) {
      hiss(c, bus, time + Math.random() * 2.8, { type: 'highpass', frequency: 3000, decay: 0.008, gain: 0.05 * v * Math.random() });
    }
  },
};
