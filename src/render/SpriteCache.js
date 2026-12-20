/**
 * Piezas costosas (degradados, sombras, brillos) dibujadas una sola vez a la resolución
 * de pantalla. Se vacía al cambiar el tamaño o el tema.
 */
export class SpriteCache {
  #sprites = new Map();
  #scale = 1;

  reset(scale) {
    this.#scale = scale;
    this.#sprites.clear();
  }

  /** Pinta `paint(ctx)` en el rectángulo de diseño dado, reutilizando lo ya dibujado. */
  draw(ctx, key, { x, y, w, h }, paint) {
    let sprite = this.#sprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = Math.max(1, Math.ceil(w * this.#scale));
      sprite.height = Math.max(1, Math.ceil(h * this.#scale));
      const target = sprite.getContext('2d');
      target.scale(sprite.width / w, sprite.height / h);
      target.translate(-x, -y);
      paint(target);
      this.#sprites.set(key, sprite);
    }
    ctx.drawImage(sprite, x, y, w, h);
  }
}
