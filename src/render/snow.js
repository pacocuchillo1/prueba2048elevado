/**
 * Nieve amontonada sobre un borde horizontal, de `x` a `x + w`: lomo irregular por encima
 * de `y` y goterones por debajo. `depth` es lo que cuelga como mucho.
 */
export function snowCap(ctx, x, y, w, depth, seed = 0) {
  const wobble = (t, a, b) => 0.5 + 0.5 * Math.sin(t * a + seed) * Math.cos(t * b + seed * 1.7);
  const steps = Math.max(12, Math.round(w / (depth * 0.35)));
  const edge = (i) => Math.sin(Math.PI * Math.min(1, Math.min(i, steps - i) / (steps * 0.08))  / 2); // se afina en las puntas
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    ctx.lineTo(x + (w * i) / steps, y - depth * (0.18 + 0.4 * wobble(i, 0.21, 0.07)) * edge(i));
  }
  for (let i = steps; i >= 0; i--) {
    ctx.lineTo(x + (w * i) / steps, y + depth * (0.12 + 0.88 * wobble(i, 0.55, 0.23) ** 2) * edge(i));
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  const shade = ctx.createLinearGradient(0, y - depth * 0.6, 0, y + depth);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(0.55, '#f1f8ff');
  shade.addColorStop(1, '#b9d6ef');
  ctx.fillStyle = shade;
  ctx.fill();
}

/** Copo de seis brazos centrado en (0, 0). */
export function snowflake(ctx, radius, color, width = radius * 0.13) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const [dx, dy] = [Math.cos((i / 6) * Math.PI * 2), Math.sin((i / 6) * Math.PI * 2)];
    ctx.moveTo(0, 0);
    ctx.lineTo(dx * radius, dy * radius);
    for (const side of [-1, 1]) {
      ctx.moveTo(dx * radius * 0.55, dy * radius * 0.55);
      ctx.lineTo((dx * 0.82 - side * dy * 0.27) * radius, (dy * 0.82 + side * dx * 0.27) * radius);
    }
  }
  ctx.stroke();
}
