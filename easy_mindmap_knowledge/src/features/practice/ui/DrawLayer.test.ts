import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/svelte';
import { renderWithI18n } from '@/testing/render-with-i18n';
import { makeQuestion } from '@/testing/fixtures';
import type { PracticeSession, SessionQuestion } from '../index';
import QuestionPanel from './QuestionPanel.svelte';
import DrawLayer from './DrawLayer.svelte';

const mockCtx = {
  clearRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  setTransform: vi.fn(),
  strokeStyle: '',
  lineWidth: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
};

let rectSpy: ReturnType<typeof vi.spyOn>;
let ctxSpy: ReturnType<typeof vi.spyOn>;
let setCaptureSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  rectSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 400,
    height: 200,
    right: 400,
    bottom: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);
  ctxSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx as unknown as CanvasRenderingContext2D);
  if (!HTMLCanvasElement.prototype.setPointerCapture) {
    HTMLCanvasElement.prototype.setPointerCapture = () => {};
  }
  setCaptureSpy = vi.spyOn(HTMLCanvasElement.prototype, 'setPointerCapture').mockImplementation(() => {});
});

afterEach(() => {
  rectSpy.mockRestore();
  ctxSpy.mockRestore();
  setCaptureSpy.mockRestore();
});

describe('DrawLayer', () => {
  it('a pen drag adds one normalised stroke', async () => {
    const onchange = vi.fn();
    const { container } = render(DrawLayer, { strokes: [], active: true, tool: 'pen', onchange });
    const canvas = container.querySelector('canvas')!;

    await fireEvent.pointerDown(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 200, clientY: 100, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 200, clientY: 100, pointerId: 1 });

    expect(onchange).toHaveBeenCalledOnce();
    expect(onchange).toHaveBeenCalledWith([{ points: [[0.1, 0.1], [0.5, 0.25]] }]);
  });

  it('an eraser drag over a stroke removes it', async () => {
    const onchange = vi.fn();
    const initial = [{ points: [[0.1, 0.1], [0.9, 0.1]] as [number, number][] }];
    const { container } = render(DrawLayer, { strokes: initial, active: true, tool: 'eraser', onchange });
    const canvas = container.querySelector('canvas')!;

    await fireEvent.pointerDown(canvas, { clientX: 200, clientY: 40, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 204, clientY: 40, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 204, clientY: 40, pointerId: 1 });

    expect(onchange).toHaveBeenCalledOnce();
    expect(onchange).toHaveBeenCalledWith([]);
  });

  it('inactive layer ignores pointer events', async () => {
    const onchange = vi.fn();
    const { container } = render(DrawLayer, { strokes: [], active: false, tool: 'pen', onchange });
    const canvas = container.querySelector('canvas')!;

    expect(canvas.className).toContain('pointer-events-none');

    await fireEvent.pointerDown(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 200, clientY: 100, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 200, clientY: 100, pointerId: 1 });

    expect(onchange).not.toHaveBeenCalled();
  });

  it('a pen drag over an option does not answer it', async () => {
    const select = vi.fn().mockResolvedValue(undefined);
    const session = { select, questions: [] } as unknown as PracticeSession;
    const options = ['A', 'B', 'C', 'D'].map((k) => ({ key: k, text: `Opt ${k}` }));
    const item: SessionQuestion = {
      position: 1,
      questionId: 'q1',
      optionOrder: ['A', 'B', 'C', 'D'],
      multi: false,
      selected: [],
      unscored: false,
      revealed: false,
      eliminated: [],
      flagged: false,
      highlights: [],
      strokes: [],
    };
    const question = makeQuestion({ options, correct: ['A'] });

    const wrapper = document.createElement('div');
    wrapper.className = 'relative';
    document.body.appendChild(wrapper);

    try {
      renderWithI18n(QuestionPanel, { session, item, question, onannounce: vi.fn() }, 'en');
      // Mount DrawLayer in the same wrapper as QuestionPanel's sibling
      const onchange = vi.fn();
      const { container } = render(DrawLayer, { target: wrapper, props: { strokes: [], active: true, tool: 'pen', onchange } });
      const canvas = container.querySelector('canvas')!;

      await fireEvent.pointerDown(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
      await fireEvent.pointerMove(canvas, { clientX: 200, clientY: 100, pointerId: 1 });
      await fireEvent.pointerUp(canvas, { clientX: 200, clientY: 100, pointerId: 1 });

      expect(select).not.toHaveBeenCalled();
      expect(onchange).toHaveBeenCalledOnce();
    } finally {
      wrapper.remove();
    }
  });

  it('skips pointer events when canvas width or height is 0', async () => {
    rectSpy.mockReturnValue({
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      right: 0,
      bottom: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    const onchange = vi.fn();
    const { container } = render(DrawLayer, { strokes: [], active: true, tool: 'pen', onchange });
    const canvas = container.querySelector('canvas')!;

    await fireEvent.pointerDown(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 200, clientY: 100, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 200, clientY: 100, pointerId: 1 });

    expect(onchange).not.toHaveBeenCalled();
  });

  it('eraser drag from a point left of a stroke to a point right of it in one move removes that stroke', async () => {
    const onchange = vi.fn();
    const initial = [{ points: [[0.5, 0.1], [0.5, 0.3]] as [number, number][] }];
    const { container } = render(DrawLayer, { strokes: initial, active: true, tool: 'eraser', onchange });
    const canvas = container.querySelector('canvas')!;

    await fireEvent.pointerDown(canvas, { clientX: 160, clientY: 80, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 240, clientY: 80, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 240, clientY: 80, pointerId: 1 });

    expect(onchange).toHaveBeenCalledOnce();
    expect(onchange).toHaveBeenCalledWith([]);
  });

  it('a second pointerdown during a pen drag does not reset or drop the stroke in progress', async () => {
    const onchange = vi.fn();
    const { container } = render(DrawLayer, { strokes: [], active: true, tool: 'pen', onchange });
    const canvas = container.querySelector('canvas')!;

    await fireEvent.pointerDown(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
    await fireEvent.pointerMove(canvas, { clientX: 120, clientY: 80, pointerId: 1 });
    await fireEvent.pointerDown(canvas, { clientX: 300, clientY: 100, pointerId: 2 });
    await fireEvent.pointerMove(canvas, { clientX: 200, clientY: 100, pointerId: 1 });
    await fireEvent.pointerUp(canvas, { clientX: 200, clientY: 100, pointerId: 1 });

    expect(onchange).toHaveBeenCalledOnce();
    expect(onchange).toHaveBeenCalledWith([{ points: [[0.1, 0.1], [0.3, 0.2], [0.5, 0.25]] }]);
  });
});
