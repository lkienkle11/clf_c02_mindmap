<script lang="ts">
  import type { Stroke } from '@/persistence/records';
  import { normalisePoint, strokeHit, thinStroke } from '@/features/practice/logic/strokes';
  import { cn } from '@/ui/cn';
  import type { DrawTool } from './ExamToolRow.svelte';

  interface Props {
    strokes: Stroke[];
    active: boolean;
    tool: DrawTool;
    onchange: (strokes: Stroke[]) => void;
  }

  let { strokes, active, tool, onchange }: Props = $props();

  let canvasEl: HTMLCanvasElement | undefined;
  let drawing = false;
  let activePointerId: number | null = null;
  let draftPoints: [number, number][] = [];
  let erasing = false;
  let lastErasePoint: [number, number] | null = null;
  let workingStrokes: Stroke[] = [];
  let eraseChanged = false;
  const HIT_RADIUS = 0.01;

  function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, width: number): void {
    const { points } = stroke;
    if (points.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0] * width, points[0][1] * width);
    if (points.length === 1) {
      ctx.lineTo(points[0][0] * width + 0.01, points[0][1] * width);
    } else {
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0] * width, points[i][1] * width);
      }
    }
    ctx.stroke();
  }

  function redraw(): void {
    const canvas = canvasEl;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const color = getComputedStyle(canvas).color;
    if (color) ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const list = erasing ? workingStrokes : strokes;
    for (const s of list) drawStroke(ctx, s, rect.width);
    if (draftPoints.length > 0) drawStroke(ctx, { points: draftPoints }, rect.width);
  }

  function syncSize(): void {
    const canvas = canvasEl;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    redraw();
  }

  function attachCanvas(canvas: HTMLCanvasElement): () => void {
    canvasEl = canvas;
    syncSize();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => syncSize());
      observer.observe(canvas.parentElement ?? canvas);
    }
    return () => {
      observer?.disconnect();
      if (canvasEl === canvas) canvasEl = undefined;
    };
  }

  $effect(() => {
    void strokes;
    redraw();
  });

  function pointerPoint(e: PointerEvent): [number, number] | null {
    const canvas = canvasEl;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return normalisePoint(e.clientX - rect.left, e.clientY - rect.top, rect.width);
  }

  function eraseSegment(from: [number, number], to: [number, number]): void {
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.ceil(dist / HIT_RADIUS));
    let next = workingStrokes;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sample: [number, number] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      next = next.filter((s) => !strokeHit(s, sample, HIT_RADIUS));
    }
    if (next.length !== workingStrokes.length) {
      workingStrokes = next;
      eraseChanged = true;
      redraw();
    }
  }

  function onpointerdown(e: PointerEvent): void {
    if (!active || activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = pointerPoint(e);
    if (!p) return;

    activePointerId = e.pointerId;
    try {
      canvasEl?.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not have an active pointer id.
    }

    if (tool === 'pen') {
      drawing = true;
      draftPoints = [p];
      redraw();
    } else {
      erasing = true;
      lastErasePoint = p;
      workingStrokes = strokes.filter((s) => !strokeHit(s, p, HIT_RADIUS));
      eraseChanged = workingStrokes.length !== strokes.length;
      if (eraseChanged) redraw();
    }
  }

  function onpointermove(e: PointerEvent): void {
    if (!active || e.pointerId !== activePointerId) return;
    const p = pointerPoint(e);
    if (!p) return;

    if (drawing) {
      draftPoints.push(p);
      redraw();
    } else if (erasing) {
      eraseSegment(lastErasePoint ?? p, p);
      lastErasePoint = p;
    }
  }

  function finishPointer(e: PointerEvent): void {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    try {
      if (canvasEl?.hasPointerCapture?.(e.pointerId)) canvasEl.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was not active.
    }

    if (drawing) {
      drawing = false;
      const p = pointerPoint(e);
      const last = draftPoints[draftPoints.length - 1];
      if (p && (!last || p[0] !== last[0] || p[1] !== last[1])) {
        draftPoints.push(p);
      }
      const thinned = thinStroke(draftPoints);
      draftPoints = [];
      if (thinned.length > 0) onchange([...strokes, { points: thinned }]);
      redraw();
    } else if (erasing) {
      const p = pointerPoint(e);
      if (p) eraseSegment(lastErasePoint ?? p, p);
      lastErasePoint = null;
      erasing = false;
      const changed = eraseChanged;
      const next = workingStrokes;
      workingStrokes = [];
      eraseChanged = false;
      if (changed) onchange(next);
      redraw();
    }
  }

  function cancelPointer(e: PointerEvent): void {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    drawing = false;
    draftPoints = [];
    erasing = false;
    lastErasePoint = null;
    workingStrokes = [];
    eraseChanged = false;
    redraw();
  }
</script>

<canvas
  data-testid="draw-layer"
  aria-hidden="true"
  class={cn(
    'absolute inset-0 z-1 size-full select-none text-primary',
    active ? (tool === 'eraser' ? 'pointer-events-auto touch-none cursor-cell' : 'pointer-events-auto touch-none cursor-crosshair') : 'pointer-events-none',
  )}
  {@attach attachCanvas}
  {onpointerdown}
  {onpointermove}
  onpointerup={finishPointer}
  onpointercancel={cancelPointer}
></canvas>
