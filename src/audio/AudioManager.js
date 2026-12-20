import { storage } from '../platform/storage.js';
import { Music } from './Music.js';

/** La música queda por debajo de los efectos. */
const MUSIC_GAIN = 0.9;

/** Volumen maestro, efectos sintetizados y música. */
export class AudioManager {
  #context = null;
  #master = null;
  #music = null;
  #suspended = false;
  #platformMuted = false;
  #theme = 'aurora';

  constructor() {
    this.muted = storage.get('muted', false);
    // Quien ya tenía el sonido quitado no debe encontrarse música al actualizar.
    this.musicOn = storage.get('music', !this.muted);
    this.volume = storage.get('volume', 0.6);
    // Los navegadores solo permiten audio tras un gesto del usuario.
    const unlock = () => this.#ensureContext();
    window.addEventListener('pointerup', unlock);
    window.addEventListener('keydown', unlock);
  }

  setMuted(muted) {
    this.muted = muted;
    storage.set('muted', muted);
  }

  setMusicOn(on) {
    this.musicOn = on;
    storage.set('music', on);
    this.#apply();
  }

  /** La canción acompaña al tema visual. */
  setTheme(id) {
    this.#theme = id;
    this.#music?.setSong(id);
  }

  setVolume(volume) {
    this.volume = volume;
    storage.set('volume', volume);
    this.#apply();
  }

  /** Silencio forzado (anuncio o pérdida de foco), sin tocar la preferencia del jugador. */
  setSuspended(suspended) {
    this.#suspended = suspended;
    this.#apply();
  }

  /** Silencio que exige CrazyGames: manda sobre los ajustes del juego. */
  setPlatformMuted(muted) {
    this.#platformMuted = muted;
    this.#apply();
  }

  merge(points) {
    const step = Math.min(Math.log2(points), 14);
    this.#tone({ from: 220 + step * 40, to: 260 + step * 48, duration: 0.11, gain: 0.22 });
  }

  lost() {
    this.#tone({ from: 240, to: 70, duration: 0.5, gain: 0.35, type: 'triangle' });
  }

  unlock() {
    this.#tone({ from: 440, to: 880, duration: 0.25, gain: 0.25 });
  }

  tick() {
    this.#tone({ from: 1300, to: 700, duration: 0.03, gain: 0.12, type: 'triangle' });
  }

  spinReady() {
    this.#arpeggio([659, 880, 1109]);
  }

  prize() {
    this.#arpeggio([523, 659, 784, 1047]);
  }

  get #silent() {
    return this.#suspended || this.#platformMuted;
  }

  #ensureContext() {
    if (!this.#context && window.AudioContext) {
      this.#context = new AudioContext();
      this.#master = this.#context.createGain();
      this.#master.connect(this.#context.destination);
      this.#music = new Music(this.#context, this.#master);
      this.#music.setSong(this.#theme);
    }
    this.#apply();
  }

  #apply() {
    if (!this.#context) return;
    this.#master.gain.value = this.#silent ? 0 : this.volume;
    // Suspender el contexto congela su reloj: la música sigue luego donde estaba.
    if (this.#silent) this.#context.suspend();
    else if (this.#context.state !== 'running') this.#context.resume();

    const { gain } = this.#music.output;
    gain.setTargetAtTime(this.musicOn ? MUSIC_GAIN : 0, this.#context.currentTime, 0.15);
    if (this.musicOn) this.#music.start();
    else this.#music.stop();
  }

  #arpeggio(notes) {
    notes.forEach((note, i) => this.#tone({ from: note, to: note, duration: 0.28, gain: 0.16, delay: i * 0.09 }));
  }

  #tone({ from, to, duration, gain, type = 'sine', delay = 0 }) {
    if (!this.#context || this.muted || this.#silent) return;
    const start = this.#context.currentTime + delay;
    const oscillator = this.#context.createOscillator();
    const envelope = this.#context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(envelope).connect(this.#master);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}
