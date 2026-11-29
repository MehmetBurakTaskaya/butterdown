const number = (digits: number) =>
  new Intl.NumberFormat('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const fixed = [number(0), number(1), number(2), number(3)];

export const decimal = (value: number, digits = 1) => fixed[digits].format(value);

/** A height or distance: centimetres below a metre and a half, metres above. */
export function length(metres: number): string {
  if (metres < 1.495) return `${decimal(metres * 100, 0)} cm`;
  return `${decimal(metres, metres < 10 ? 2 : 1).replace(/\.?0+$/, '')} m`;
}

export function speed(metresPerSecond: number): string {
  if (metresPerSecond < 0.995) return `${decimal(metresPerSecond * 100, 0)} cm/s`;
  return `${decimal(metresPerSecond, 2).replace(/\.?0+$/, '')} m/s`;
}

export const millimetres = (metres: number) => `${decimal(metres * 1000, 1)} mm`;

export const seconds = (value: number, digits = 2) => `${decimal(value, digits)} s`;

export const percent = (share: number) => `${decimal(share * 100, 0)}%`;

export const degrees = (radians: number) => `${decimal((radians * 180) / Math.PI, 0)}°`;

/** Turns as a plain number: 0.55, 1.02. */
export const turns = (radians: number) => decimal(radians / (2 * Math.PI), 2);

export function turnsPhrase(radians: number): string {
  const value = radians / (2 * Math.PI);
  return `${decimal(value, 2)} of a turn`.replace(/^1\.00 of a turn$/, 'one full turn');
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
