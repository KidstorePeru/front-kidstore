/** El código dentro de lo que se pegó («Pedido 8001. Tu código es 482 913»); null si ahí no hay ninguno. */
export function findCode(text: string): string | null {
  const whole = /(?:^|\D)(\d{6})(?!\d)/.exec(text);
  if (whole) return whole[1];
  // Con espacios o guiones («482-913»), pero no un trozo de un número más largo (un celular: «983 454 837»).
  const runs = (text.match(/\d(?:[ \u00a0-]?\d)*/g) ?? []).map((r) => r.replace(/\D/g, ""));
  const spaced = runs.find((r) => r.length === 6);
  if (spaced) return spaced;
  return runs.length === 1 && runs[0].length < 6 && /^[\d\s-]+$/.test(text) ? runs[0] : null;
}

/** Lo que queda en el campo al escribir. El teclado del celular a veces mete el código completo detrás de lo ya escrito. */
export function typedCode(raw: string, before: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length - before.length < 6) return digits.slice(0, 6);
  return findCode(raw) ?? digits.slice(-6);
}
