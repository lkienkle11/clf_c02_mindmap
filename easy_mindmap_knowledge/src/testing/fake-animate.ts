/** Drive Svelte's Web Animations callbacks in DOM tests without waiting for real time. */
export function installFakeAnimate(): { finishAll(): void; restore(): void } {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  const pending = new Set<() => void>();

  const animate: typeof Element.prototype.animate = function (_keyframes, options) {
    const duration = typeof options === 'number' ? options : Number(options?.duration ?? 0);
    let resolveFinished!: (animation: Animation) => void;
    const animation = {
      onfinish: null as Animation['onfinish'],
      currentTime: 0,
      effect: null,
      cancel: () => pending.delete(finish),
      play() {},
      pause() {},
      finished: new Promise<Animation>((resolve) => { resolveFinished = resolve; }),
    };
    const result = animation as unknown as Animation;

    function finish() {
      if (!pending.delete(finish)) return;
      animation.currentTime = duration;
      resolveFinished(result);
      animation.onfinish?.call(result, new Event('finish') as AnimationPlaybackEvent);
    }

    pending.add(finish);
    // Svelte schedules a zero-duration animation before generating the actual keyframes.
    if (duration === 0) queueMicrotask(finish);
    return result;
  };

  Object.defineProperty(Element.prototype, 'animate', { configurable: true, writable: true, value: animate });

  return {
    finishAll() {
      for (const finish of pending) finish();
    },
    restore() {
      pending.clear();
      if (original) Object.defineProperty(Element.prototype, 'animate', original);
      else Reflect.deleteProperty(Element.prototype, 'animate');
    },
  };
}
