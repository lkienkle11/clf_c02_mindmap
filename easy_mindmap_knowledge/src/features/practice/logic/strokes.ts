import type { Stroke } from '../../../persistence/records';

type Point = [number, number];

export function normalisePoint(x: number, y: number, width: number): Point {
  return [Math.round(x / width * 10000) / 10000, Math.round(y / width * 10000) / 10000];
}

export function thinStroke(points: readonly Point[], minDist = 0.004): Point[] {
  if (points.length <= 1) return [...points];
  const kept = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const last = kept[kept.length - 1];
    if (Math.hypot(points[i][0] - last[0], points[i][1] - last[1]) >= minDist) kept.push(points[i]);
  }
  kept.push(points[points.length - 1]);
  return kept;
}

export function strokeHit(stroke: Stroke, point: Point, radius: number): boolean {
  const points = stroke.points;
  if (points.length === 1) return Math.hypot(point[0] - points[0][0], point[1] - points[0][1]) <= radius;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared)) : 0;
    if (Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy) <= radius) return true;
  }
  return false;
}
