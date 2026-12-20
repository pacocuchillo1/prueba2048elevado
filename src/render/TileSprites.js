import { ASSETS } from '../config.js';
import { theme } from './theme.js';
import { paintTile } from './tilePainter.js';

/** Sirve cada ficha ya dibujada al tamaño exacto de pantalla. */
export class TileSprites {
  /** Texturas ya cargadas, por nombre. */
  textures = {};
  #cache = new Map();
  #pixels = 1;

  /** Si una textura no carga, su ficha se queda con el color liso. */
  async load() {
    await Promise.all(Object.entries(ASSETS.textures).map(async ([name, url]) => {
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
        this.textures[name] = image;
      } catch {
        console.warn(`No se pudo cargar ${url}`);
      }
    }));
    this.clear();
  }

  /** @param {number} pixels lado de la ficha en píxeles físicos */
  setPixelSize(pixels) {
    this.#pixels = Math.max(1, Math.round(pixels));
    this.clear();
  }

  /** Obliga a redibujar las fichas (cambio de tema). */
  clear() {
    this.#cache.clear();
  }

  get(value) {
    if (!this.#cache.has(value)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = this.#pixels;
      paintTile(canvas.getContext('2d'), this.#pixels, value, theme, this.textures);
      this.#cache.set(value, canvas);
    }
    return this.#cache.get(value);
  }
}
