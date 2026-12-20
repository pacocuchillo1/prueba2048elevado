import { ASSETS } from '../config.js';

const images = new Map();

/** Carga los símbolos vectoriales. Si alguno falla, el juego sigue sin ese dibujo. */
export async function loadIcons() {
  await Promise.all(ASSETS.icons.names.map(async (name) => {
    const image = new Image();
    image.src = `${ASSETS.icons.path}${name}.svg`;
    try {
      await image.decode();
      images.set(name, image);
    } catch {
      console.warn(`No se pudo cargar ${image.src}`);
    }
  }));
}

/** Dibuja un símbolo centrado en (0, 0) dentro de un cuadrado de lado `size`. */
export function drawIcon(ctx, name, size) {
  const image = images.get(name);
  if (image) ctx.drawImage(image, -size / 2, -size / 2, size, size);
}
