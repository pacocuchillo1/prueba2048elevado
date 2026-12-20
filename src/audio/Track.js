import { DRUMS, playNote } from './instruments.js';

const STEPS = 16;
const PART_BARS = 4;

/**
 * Estructura, en bloques de 4 compases: se presenta la melodía, crece, respira y vuelve.
 * `thin` deja solo bombo y platillos.
 */
const ARRANGEMENT = [
  { part: 'a', lead: true, arp: true },
  { part: 'a', arp: true, bass: true, drums: 'thin' },
  { part: 'a', lead: true, bass: true, drums: 'full' },
  { part: 'a', lead: true, arp: true, bass: true, drums: 'full' },
  { part: 'b', lead: true, bass: true, drums: 'full' },
  { part: 'b', lead: true, arp: true, bass: true, drums: 'full' },
  { part: 'a', arp: true, drums: 'thin' },
  { part: 'b', lead: true, bass: true },
  { part: 'a', lead: true, arp: true, bass: true, drums: 'full' },
];
const THIN = new Set(['kick', 'hat', 'shaker', 'vinyl', 'sleigh']);
/** El bucle vuelve a entrar aquí: la introducción solo suena una vez. */
const LOOP_FROM = 1;

const split = (pattern) => pattern.replaceAll('|', ' ').trim().split(/\s+/);

/** Una canción sonando, con sus propias mezcla y cola de efectos. */
export class Track {
  #context;
  #song;
  #bus;
  #pad;
  #patterns;
  #step = 0;
  #nextTime;

  /** @param reverb nodo de reverberación compartido */
  constructor(context, destination, reverb, song, startTime) {
    this.#context = context;
    this.#song = song;
    this.#nextTime = startTime;

    this.output = context.createGain();
    this.output.gain.value = song.gain;
    this.output.connect(destination);
    const reverbSend = context.createGain();
    reverbSend.connect(reverb);

    // Eco de corchea con puntillo, cada vez más apagado.
    const delay = context.createDelay(1);
    const feedback = context.createGain();
    const tone = context.createBiquadFilter();
    delay.delayTime.value = this.#stepLength * 3;
    feedback.gain.value = 0.36;
    tone.type = 'lowpass';
    tone.frequency.value = 2400;
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(this.output);

    this.#bus = { dry: this.output, delay, reverb: reverbSend };
    this.#pad = context.createGain();
    this.#pad.connect(this.output);
    this.#patterns = {
      a: split(song.a.lead),
      b: split(song.b.lead),
      bass: split(song.bass),
      arp: song.arp && split(song.arp),
      comp: song.comp && split(song.comp),
    };
    this.reverbSend = reverbSend;
  }

  get #stepLength() {
    return 60 / this.#song.bpm / 4;
  }

  /** Programa todo lo que suena antes de `time`. */
  scheduleUntil(time) {
    const now = this.#context.currentTime;
    // Tras un atasco largo se sigue desde ahora en vez de tocar lo perdido de golpe.
    if (this.#nextTime < now) this.#nextTime = now + 0.05;
    while (this.#nextTime < time) {
      const swing = this.#step % 2 ? this.#song.swing * this.#stepLength : 0;
      this.#playStep(this.#step, this.#nextTime + swing);
      this.#nextTime += this.#stepLength;
      this.#step++;
    }
  }

  /** Se desvanece y se desconecta. */
  fadeOut(seconds) {
    const { currentTime } = this.#context;
    for (const { gain } of [this.output, this.reverbSend]) gain.setTargetAtTime(0, currentTime, seconds / 3);
    setTimeout(() => {
      this.output.disconnect();
      this.reverbSend.disconnect();
    }, seconds * 2000);
  }

  #playStep(step, time) {
    const { instruments, drums } = this.#song;
    const bar = Math.floor(step / STEPS);
    const beat = step % STEPS;
    let block = Math.floor(bar / PART_BARS);
    if (block >= ARRANGEMENT.length) {
      block = LOOP_FROM + ((block - ARRANGEMENT.length) % (ARRANGEMENT.length - LOOP_FROM));
    }
    const layers = ARRANGEMENT[block];
    const partBar = bar % PART_BARS;
    const root = this.#song[layers.part].chords[partBar];
    const length = this.#stepLength;

    if (layers.drums) this.#playDrums(drums, beat, time, { thin: layers.drums === 'thin', fill: partBar === PART_BARS - 1 });

    if (instruments.pad && beat === 0) {
      const bus = { ...this.#bus, dry: this.#pad };
      for (const midi of this.#voicing(root)) {
        playNote(this.#context, bus, instruments.pad, { midi, time, length: length * STEPS * 0.96 });
      }
    }
    if (this.#patterns.comp?.[beat] === 'x') {
      this.#voicing(root).forEach((midi, i) => {
        // Las notas del acorde entran rasgueadas, no en bloque.
        playNote(this.#context, this.#bus, instruments.chords, { midi, time: time + i * 0.012, length: length * 4, velocity: beat ? 0.75 : 1 });
      });
    }
    if (layers.bass) {
      const midi = this.#chordNote(root, this.#patterns.bass[beat]);
      if (midi !== null) playNote(this.#context, this.#bus, instruments.bass, { midi: lowBass(midi), time, length: length * 2.5 });
    }
    if (layers.arp && this.#patterns.arp) {
      const midi = this.#chordNote(root, this.#patterns.arp[beat]);
      const velocity = (beat % 4 ? 0.7 : 1) * (0.85 + Math.random() * 0.3) * (layers.lead ? 0.65 : 1);
      if (midi !== null) playNote(this.#context, this.#bus, instruments.arp, { midi: fold(midi), time, length, velocity });
    }
    if (layers.lead && beat % 2 === 0) this.#playLead(this.#patterns[layers.part], partBar * 8 + beat / 2, time);
  }

  #playLead(notes, index, time) {
    const degree = Number(notes[index]);
    if (!degree) return;
    let eighths = 1;
    while (notes[index + eighths] === '-') eighths++;
    playNote(this.#context, this.#bus, this.#song.instruments.lead, {
      midi: this.#degree(degree),
      time,
      length: eighths * this.#stepLength * 2 * 0.92,
      velocity: index % 4 === 0 ? 1 : 0.82,
    });
  }

  #playDrums(drums, beat, time, { thin, fill }) {
    for (const [name, pattern] of Object.entries(drums)) {
      if (thin && !THIN.has(name)) continue;
      const hit = pattern[beat];
      if (hit === '.') continue;
      const velocity = (hit === 'x' ? 1 : 0.5) * (0.9 + Math.random() * 0.2);
      DRUMS[name](this.#context, this.#bus, time, velocity);
      if (name === 'kick') this.#duck(time);
    }
    // Remate al final de cada parte.
    if (fill && !thin && (beat === 13 || beat === 15)) {
      const accent = Object.keys(drums).find((name) => !THIN.has(name));
      DRUMS[accent](this.#context, this.#bus, time, 0.45);
    }
  }

  /** El colchón se aparta un instante para dejar pasar el bombo. */
  #duck(time) {
    const { gain } = this.#pad;
    gain.setTargetAtTime(1 - this.#song.duck, time, 0.01);
    gain.setTargetAtTime(1, time + 0.09, 0.12);
  }

  /** Nota MIDI de un grado de la escala; pasa de octava a partir del 8. */
  #degree(degree) {
    const { key, scale } = this.#song;
    const index = degree - 1;
    return key + Math.floor(index / scale.length) * 12 + scale[index % scale.length];
  }

  /** Nota `token` (1, 3, 5, 7, 8) del acorde sobre el grado `root`, o null si es silencio. */
  #chordNote(root, token) {
    return token === '.' ? null : this.#degree(root + Number(token) - 1);
  }

  /** Acorde de séptima en una octava fija: los cambios se mueven lo mínimo. */
  #voicing(root) {
    return [1, 3, 5, 7].map((note) => fold(this.#degree(root + note - 1)));
  }
}

const fold = (midi) => 55 + ((((midi - 55) % 12) + 12) % 12);
/** Bajo entre Mi2 y Re#3: más grave no se oiría en un móvil. */
const lowBass = (midi) => 40 + ((((midi - 40) % 12) + 12) % 12);
