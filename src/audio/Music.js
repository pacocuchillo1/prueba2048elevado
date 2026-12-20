import { SONGS } from './songs.js';
import { Track } from './Track.js';

const LOOKAHEAD = 0.35;
const TICK_MS = 100;
const FADE = 0.9;

/**
 * Música generada en tiempo real: sin archivos que descargar ni licencias.
 * Cada tema tiene su canción (songs.js); al cambiar, una se funde con la otra.
 */
export class Music {
  #context;
  #mix;
  #reverb;
  #track = null;
  #song = null;
  #timer = 0;

  constructor(context, destination) {
    this.#context = context;
    this.output = context.createGain();
    this.output.connect(destination);
    // Pega la mezcla y evita picos cuando todo coincide.
    this.#mix = context.createDynamicsCompressor();
    this.#mix.threshold.value = -16;
    this.#mix.ratio.value = 3;
    this.#mix.connect(this.output);
    this.#reverb = context.createConvolver();
    this.#reverb.buffer = impulse(context, 2.4);
    this.#reverb.connect(this.#mix);
  }

  setSong(id) {
    if (id === this.#song) return;
    this.#song = id;
    this.#track?.fadeOut(FADE);
    this.#track = new Track(this.#context, this.#mix, this.#reverb, SONGS[id], this.#context.currentTime + 0.15);
  }

  /** Si el contexto se suspende, su reloj se para y la música espera con él. */
  start() {
    if (this.#timer) return;
    this.#timer = setInterval(() => this.schedule(this.#context.currentTime + LOOKAHEAD), TICK_MS);
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = 0;
  }

  schedule(until) {
    this.#track?.scheduleUntil(until);
  }
}

/** Reverberación sintética: ruido que se apaga. */
function impulse(context, seconds) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
  }
  return buffer;
}
