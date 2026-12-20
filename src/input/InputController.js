const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};

const SWIPE_THRESHOLD = 24; // px CSS

/** Traduce teclado y swipe a 'left' | 'right' | 'up' | 'down'. */
export class InputController {
  /** El último gesto fue un swipe: el botón en el que acabe no debe tomarlo por una pulsación. */
  swiped = false;

  /** @param surfaces elementos sobre los que puede empezar un swipe */
  constructor(surfaces, { onMove, isEnabled }) {
    window.addEventListener('keydown', (event) => {
      const dir = KEYS[event.code];
      this.swiped = false;
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
      // Flechas y espacio moverían la página que contiene el juego, también cuando no se puede jugar.
      if (dir || (event.code === 'Space' && event.target === document.body)) event.preventDefault();
      if (!dir || !isEnabled()) return;
      // Un botón ya pulsado conservaría el foco, con su marco dibujado, durante la partida.
      document.activeElement?.blur();
      if (!event.repeat) onMove(dir);
    });

    let swipe = null;
    const end = (event) => {
      if (event.pointerId === swipe?.id) swipe = null;
    };

    for (const surface of surfaces) {
      surface.addEventListener('pointerdown', (event) => {
        // El mismo puntero otra vez: se soltó fuera de la ventana y no llegó el aviso.
        if ((swipe && swipe.id !== event.pointerId) || event.button !== 0) return;
        this.swiped = false;
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      });
    }
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== swipe?.id) return;
      if (!event.buttons) {
        swipe = null;
        return;
      }
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
      swipe = null; // un movimiento por gesto
      this.swiped = true;
      if (!isEnabled()) return;
      if (Math.abs(dx) > Math.abs(dy)) onMove(dx > 0 ? 'right' : 'left');
      else onMove(dy > 0 ? 'down' : 'up');
    });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // El menú del navegador (clic derecho o pulsación larga) interrumpiría el gesto.
    window.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}
