/** Utilidades de color. Todo se maneja en '#rrggbb' para poder mezclar y añadir alfa. */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (values) =>
  `#${values.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;

export function mix(from, to, t) {
  const b = channels(to);
  return toHex(channels(from).map((v, i) => v + (b[i] - v) * t));
}
export const lighten = (hex, t) => mix(hex, '#ffffff', t);
export const darken = (hex, t) => mix(hex, '#000000', t);

export function alpha(hex, a) {
  return `rgba(${channels(hex).join(', ')}, ${a})`;
}

export function hsl(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return toHex([0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  }));
}
