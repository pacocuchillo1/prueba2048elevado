/**
 * Una canción por tema, escrita como datos para Track.js.
 *
 *  key, scale   tónica (MIDI) y escala; acordes y melodías son grados, con 1 = tónica
 *  a, b         dos partes de 4 compases: `chords` y `lead` (8 corcheas por compás;
 *               número = nota, '-' = se alarga, '.' = silencio)
 *  bass, arp    16 pasos por compás; el número es el grado dentro del acorde (1, 3, 5, 7, 8)
 *  drums        16 pasos por compás: 'x' golpe, 'o' golpe suave
 *  swing        retraso de los pasos impares, en fracción de paso
 *  duck         cuánto baja el colchón con cada bombo
 */
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

export const SONGS = {
  /** Electrónica soñadora. */
  aurora: {
    bpm: 86, key: 57, scale: MINOR, swing: 0.08, duck: 0.35, gain: 0.85,
    a: { chords: [1, 6, 3, 7], lead: '5 - - 3 4 - 5 - | 8 - - 7 5 - - - | 5 - - 3 4 - 5 - | 4 - 2 - - - . .' },
    b: { chords: [4, 6, 1, 7], lead: '8 - 9 - 10 - 8 - | 10 - - 9 8 - - - | 7 - 8 - 5 - 3 - | 4 - - 2 - - . .' },
    instruments: { pad: 'warmPad', lead: 'bell', bass: 'softBass', arp: 'glass' },
    bass: '1 . . . . . 1 . . . 5 . . . 8 .',
    arp: '1 . 5 . 8 . 3 . 7 . 5 . 8 . 3 .',
    drums: { kick: 'x.....o.x.......', snare: '....x.......x...', hat: 'o.o.o.oxo.o.o.ox' },
  },
  /** Lo-fi con aire de jazz. */
  classic: {
    bpm: 78, key: 53, scale: MAJOR, swing: 0.3, duck: 0.15, gain: 1,
    a: { chords: [2, 5, 1, 6], lead: '. 6 5 4 6 - - . | . 5 4 2 5 - - . | . 3 5 7 5 - 3 - | 6 - - 5 3 - . .' },
    b: { chords: [4, 3, 2, 5], lead: '8 - 6 - 4 - . 6 | 7 - 5 - 3 - . 5 | 6 - 4 - 2 - 3 4 | 5 - - - 2 - . .' },
    instruments: { chords: 'rhodes', lead: 'vibes', bass: 'upright', arp: 'rhodes' },
    comp: 'x . . . . . x . . . . x . . . .',
    bass: '1 . . . 3 . . . 5 . . . 3 . . 7',
    drums: { kick: 'x.....x...x.....', rim: '....x.......x..o', hat: 'x.o.x.o.x.o.x.o.', vinyl: 'x...............' },
  },
  /** Synthwave de carretera nocturna. */
  neon: {
    bpm: 108, key: 52, scale: MINOR, swing: 0, duck: 0.55, gain: 1,
    a: { chords: [1, 6, 3, 7], lead: '1 - 5 - 4 3 - 2 | 1 - - - 3 4 5 - | 7 - 5 - 4 3 - 5 | 4 - - 2 - - . .' },
    b: { chords: [6, 7, 1, 1], lead: '8 - - 7 8 - 10 - | 9 - - 7 4 - 7 - | 8 - - 5 3 - 5 - | 8 - - - - - . .' },
    instruments: { pad: 'sawPad', lead: 'synthLead', bass: 'sawBass', arp: 'square' },
    bass: '1 1 8 1 1 1 8 1 1 1 8 1 1 1 8 1',
    arp: '1 3 5 8 5 3 1 3 5 8 5 3 1 3 5 8',
    drums: { kick: 'x...x...x...x...', gated: '....x.......x...', hat: '..x...x...x...xo' },
  },
  /** Marimbas bajo el agua. */
  ocean: {
    bpm: 74, key: 50, scale: MAJOR, swing: 0.12, duck: 0.1, gain: 0.8,
    a: { chords: [1, 4, 6, 5], lead: '3 - 5 - 8 - - 5 | 6 - 8 - 6 - - 4 | 5 - 3 - 8 - - 6 | 5 - 2 - - - . .' },
    b: { chords: [4, 1, 2, 5], lead: '8 - - 6 4 - 6 - | 5 - - 3 1 - 3 - | 4 - 6 - 8 - 9 - | 7 - 5 - - - . .' },
    instruments: { pad: 'waterPad', lead: 'kalimba', bass: 'softBass', arp: 'marimba' },
    bass: '1 . . . . . . . 5 . . . . . . .',
    arp: '1 . . 5 . . 8 . . 5 . . 3 . 5 .',
    drums: { kick: 'x.........o.....', shaker: 'o.x.o.x.o.x.o.x.', drop: '......x.......x.' },
  },
  /** Cajita de música saltarina. */
  candy: {
    bpm: 118, key: 60, scale: MAJOR, swing: 0.1, duck: 0.2, gain: 1.15,
    a: { chords: [1, 5, 6, 4], lead: '5 . 5 6 5 . 3 . | 2 . 5 . 7 . 5 . | 8 . 8 7 6 . 3 . | 4 . 6 . 5 4 . .' },
    b: { chords: [4, 5, 3, 6], lead: '6 . 8 . 6 5 4 . | 5 . 7 . 5 4 2 . | 3 . 5 . 7 . 5 . | 6 - 5 - 3 - . .' },
    instruments: { chords: 'pizzicato', lead: 'musicBox', bass: 'bouncyBass', arp: 'pizzicato' },
    comp: '. . . . x . . . . . . . x . . .',
    bass: '1 . . . . . 5 . 1 . . . 5 . 3 .',
    drums: { kick: 'x.......x.......', clap: '....x.......x...', shaker: 'x.o.x.o.x.o.x.oo' },
  },
  /**
   * Villancicos tradicionales, de dominio público: el estribillo y la estrofa de
   * «Jingle Bells» (J. Pierpont, 1857), a dos compases del original por cada uno de aquí.
   */
  christmas: {
    bpm: 94, key: 55, scale: MAJOR, swing: 0.06, duck: 0.15, gain: 1,
    a: { chords: [1, 1, 4, 5], lead: '3 3 3 - 3 3 3 - | 3 5 1 2 3 - - . | 4 4 4 4 4 3 3 3 | 3 2 2 3 2 - 5 .' },
    b: { chords: [1, 4, 5, 1], lead: '5 10 9 8 5 - - . | 5 10 9 8 6 - - . | 6 11 10 9 7 - - . | 12 12 11 9 10 - - .' },
    instruments: { pad: 'warmPad', chords: 'pizzicato', lead: 'musicBox', bass: 'upright', arp: 'glass' },
    comp: '. . x . . . x . . . x . . . x .',
    bass: '1 . . . 5 . . . 1 . . . 5 . 3 .',
    arp: '1 . 3 . 5 . 8 . 5 . 3 . 5 . 8 .',
    drums: { kick: 'x.......x.......', rim: '....x.......x...', sleigh: 'x.o.x.o.x.o.x.oo' },
  },
};
