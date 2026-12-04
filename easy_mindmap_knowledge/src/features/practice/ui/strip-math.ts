export function slotAt(x: number, width: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(x / (width / count))));
}

// Use the mockup's neighbour weights, returning to the base scale at three slots.
const weights = [1, 0.45, 0.24, 0];

export function magnifyScale(distance: number): number {
  const offset = Math.abs(distance);
  if (offset >= 3) return 1;

  const nearer = Math.floor(offset);
  const fraction = offset - nearer;
  const weight = weights[nearer] + (weights[nearer + 1] - weights[nearer]) * fraction;
  return 1 + 0.8 * weight;
}
