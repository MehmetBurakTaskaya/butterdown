import type { Body, DropParams } from './types';

/**
 * Centre of mass and radius of gyration of bread plus a thin butter layer on one face.
 * Only the ratio of the two masses enters: the total mass cancels out of every equation.
 */
export function bodyOf(params: DropParams): Body {
  const { length, thickness, mass, butter, butterUp } = params;
  const total = mass + butter;
  // Shift of the centre of mass from the middle of the bread towards the buttered face.
  const shift = total > 0 ? (butter * thickness) / 2 / total : 0;
  const bread = (length * length + thickness * thickness) / 12 + shift * shift;
  const layer = (length * length) / 12 + (thickness / 2 - shift) ** 2;
  const k2 = total > 0 ? (mass * bread + butter * layer) / total : bread;
  return {
    a: length / 2,
    thickness,
    e: thickness / 2 + (butterUp ? shift : -shift),
    k2,
  };
}
