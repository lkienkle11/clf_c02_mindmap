import type { Services } from '@/app/composition';
import { AttemptMissingError } from '@/persistence';
import type { AttemptQuestionRow, AttemptRow, ClockState, HelpMode, UnansweredDisplay } from '@/persistence';
import type { HighlightRange, Stroke } from '@/persistence/records';
import { mergeRanges } from './logic/highlight-ranges';
import { advanceFreeze, isExpired, pauseForReport, remainingAt, resolveOnResume, settleHidden as settleClockHidden, startClock } from './logic/attempt-clock';
import { eliminateCheck, pickEliminations, revealCheck, usesLeft } from './logic/help';
import type { HelpQuestion } from './logic/help';
import { gradeQuestion, passThresholdPct } from './logic/grading';
import { attemptScore } from './logic/regrade';
import { buildPool, planAttempt } from './logic/pick-questions';
import type { PlannedQuestion } from './logic/pick-questions';
import { validateQuestionCount } from './logic/question-count';
import { makeRng, shuffle } from '@/random/seeded-random';
import { CorruptAttemptError, InvalidExamInputError, InvalidQuestionCountError, KnowledgeNotAllowedError, NoQuestionsError } from './errors';
import { saveLastOptions } from './options';
import type { PracticeOptions } from './options';

export interface SubmitResult {
  scorePct: number;
  correct: number;
  total: number;
  passed: boolean;
  items: { questionId: string; selected: string[]; correct: string[]; isCorrect: boolean; unscored: boolean; explanation?: string; optionOrder?: string[] }[];
}

export interface SessionQuestion {
  position: number;
  questionId: string;
  optionOrder: string[];
  multi: boolean;
  selected: string[];
  unscored: boolean;
  /** The answer was revealed during the attempt. */
  revealed: boolean;
  /** Option keys removed by the eliminate power. */
  eliminated: string[];
  /** Marked by the user for a later look (checkpoint and Capstone). */
  flagged: boolean;
  /** Yellow highlight ranges over the stem and options, merged. */
  highlights: HighlightRange[];
  /** Freehand strokes drawn over the question. */
  strokes: Stroke[];
}

type Reason = 'manual' | 'timeout';
const CLOCK_SAVE_EVERY_MS = 5000;
/**
 * Most elapsed time one tick may charge in FREEZE mode. Ticks come once a second, so a longer gap means
 * the app was suspended or asleep; that counts as an app problem and the clock stands still (spec 4.3).
 * Run mode derives time from the deadline and needs no cap.
 */
export const FREEZE_MAX_TICK_MS = 3000;

/** Stands in for a key of a question whose eliminate is in flight; the help checks only count it. */
const PENDING_KEY = '?';

const view = (q: SessionQuestion): SessionQuestion =>
  Object.freeze({
    ...q,
    optionOrder: Object.freeze([...q.optionOrder]) as string[],
    selected: Object.freeze([...q.selected]) as string[],
    eliminated: Object.freeze([...q.eliminated]) as string[],
    highlights: Object.freeze(q.highlights.map((r) => Object.freeze({ ...r }))) as HighlightRange[],
    strokes: Object.freeze(q.strokes.map((s) => Object.freeze({ points: Object.freeze(s.points.map((p) => Object.freeze([p[0], p[1]]))) }))) as unknown as Stroke[],
  });

/**
 * One practice attempt. Time comes only from `services.now()` (never Date.now) so tests and
 * resume logic are deterministic. The session never imports AppState: the UI passes
 * `onSubmitted` (normally `appState.refresh`).
 */
export class PracticeSession {
  readonly attemptId: string;
  readonly kind: AttemptRow['kind'];
  readonly topicId: string | null;
  readonly allowReview: boolean;
  /** The checkpoint group of an exam attempt; null for every other kind. */
  readonly groupIndex: number | null;
  /** What the results show for questions left unanswered; fixed when the attempt starts. */
  readonly unansweredDisplay: UnansweredDisplay;
  /** Exam help of the attempt; fixed when the attempt starts. */
  readonly helpMode: HelpMode;

  // $state.raw + frozen items: components cannot mutate selections and bypass persistence.
  #questions = $state.raw<readonly SessionQuestion[]>([]);
  #index = $state(0);
  #remainingMs = $state<number | null>(null);
  #submitted = $state(false);
  #result = $state.raw<SubmitResult | null>(null);
  #knowledgeOpen = $state(false);
  #submitReason = $state<Reason | null>(null);
  /** True while the report dialog is open on a timed attempt; never persisted, so a resumed attempt starts closed. */
  #reportOpen = $state(false);

  #clock: ClockState;
  #sinceSave = 0;
  /** Set synchronously when submit/exit begins so no further mutation or timeout can interleave. */
  #closed = false;
  /** Set synchronously by exit(); permanent. Nothing may write to a discarded attempt. */
  #exited = false;
  #exitPromise: Promise<void> | null = null;
  #inflight: Promise<SubmitResult> | null = null;
  /** Help saves in flight, by position: the power being saved. Plain state, never reactive. */
  #helpPending = new Map<number, 'reveal' | 'eliminate'>();

  private constructor(
    private readonly services: Services,
    private readonly onSubmitted: () => Promise<void>,
    attempt: AttemptRow,
    questions: AttemptQuestionRow[],
    clock: ClockState,
  ) {
    this.attemptId = attempt.id;
    this.kind = attempt.kind;
    this.topicId = attempt.topicId;
    this.allowReview = attempt.reviewAllowed;
    this.groupIndex = attempt.groupIndex;
    this.unansweredDisplay = attempt.unansweredDisplay;
    this.helpMode = attempt.helpMode;
    this.#clock = clock;
    this.#remainingMs = remainingAt(clock, services.now());
    const byId = new Map(services.catalog.questions.map((q) => [q.id, q]));
    this.#questions = questions.map((q) =>
      view({
        position: q.position,
        questionId: q.questionId,
        optionOrder: q.optionOrder,
        multi: byId.get(q.questionId)?.multi ?? false,
        selected: q.selected,
        unscored: q.unscored,
        revealed: q.revealed,
        eliminated: q.eliminated,
        flagged: q.flagged,
        highlights: q.highlights,
        strokes: q.strokes,
      }),
    );
  }

  get questions(): readonly SessionQuestion[] { return this.#questions; }
  /** Uses of each help power left in this attempt. */
  get helpLeft(): { reveal: number; eliminate: number } { return usesLeft(this.#questions); }
  get index(): number { return this.#index; }
  get remainingMs(): number | null { return this.#remainingMs; }
  get submitted(): boolean { return this.#submitted; }
  get result(): SubmitResult | null { return this.#result; }
  get knowledgeOpen(): boolean { return this.#knowledgeOpen; }
  get reportOpen(): boolean { return this.#reportOpen; }
  /** Why the attempt is (being) submitted; set by the first submit request, cleared if that submit fails. */
  get submitReason(): Reason | null { return this.#submitReason; }

  static async start(
    services: Services,
    topicId: string,
    options: PracticeOptions,
    onSubmitted: () => Promise<void>,
  ): Promise<PracticeSession> {
    const pool = buildPool(services.catalog, topicId);
    if (pool.length === 0) throw new NoQuestionsError(topicId);
    // Only the integer and minimum rules apply here: a count above the pool is clamped below, so a small topic still starts.
    const requested = validateQuestionCount(options.questionCount, Number.POSITIVE_INFINITY);
    if (!requested.ok) throw new InvalidQuestionCountError(requested.reason);
    const count = Math.min(requested.count, pool.length);
    const now = services.now();
    // Shuffles happen exactly once, here; resume replays the stored order.
    const plan = planAttempt(pool, count, makeRng(now % 0x100000000));
    const clock = startClock(options.limitMs, options.clockMode, now, options.onHidden, options.onReport);
    const attempt: AttemptRow = {
      id: services.newId(), kind: 'practice', topicId, status: 'in_progress', startedAt: now,
      submittedAt: null, submitReason: null, reviewAllowed: options.allowReview, clock,
      heartbeatAt: now, scorePct: null, passed: null, groupIndex: null, plannedCount: count, unansweredDisplay: options.unansweredDisplay, helpMode: options.showAnswer ? 'reveal' : 'off',
    };
    const rows: AttemptQuestionRow[] = plan.map((p, position) => ({
      attemptId: attempt.id, position, questionId: p.questionId, optionOrder: p.optionOrder,
      selected: [], isCorrect: null, unscored: false, revealed: false, eliminated: [],
      flagged: false, highlights: [], strokes: [],
    }));
    await saveLastOptions(services.repos.settings, options);
    await services.repos.attempts.create(attempt, rows);
    return new PracticeSession(services, onSubmitted, attempt, rows, clock);
  }

  /**
   * Starts a review batch: questions in the GIVEN order (the plan already shuffled them), options
   * shuffled once and stored, no time limit, no topic. Leaves `practice_last_options` alone.
   */
  static async startReview(
    services: Services,
    questionIds: string[],
    onSubmitted: () => Promise<void>,
  ): Promise<PracticeSession> {
    if (questionIds.length === 0) throw new NoQuestionsError('review');
    const dup = questionIds.find((id, i) => questionIds.indexOf(id) !== i);
    if (dup !== undefined) throw new Error(`Duplicate question id "${dup}" in review batch`);
    const byId = new Map(services.catalog.questions.map((q) => [q.id, q]));
    const now = services.now();
    const rng = makeRng(now % 0x100000000);
    const rows: AttemptQuestionRow[] = [];
    const id = services.newId();
    questionIds.forEach((questionId, position) => {
      const q = byId.get(questionId);
      if (!q) throw new Error(`Unknown question id "${questionId}" in review batch`);
      const keys = q.options.map((o) => o.key);
      rows.push({
        attemptId: id, position, questionId, optionOrder: q.orderDependent ? keys : shuffle(keys, rng),
        selected: [], isCorrect: null, unscored: false, revealed: false, eliminated: [],
        flagged: false, highlights: [], strokes: [],
      });
    });
    const clock = startClock(null, 'freeze', now, 'freeze');
    const attempt: AttemptRow = {
      id, kind: 'review', topicId: null, status: 'in_progress', startedAt: now,
      submittedAt: null, submitReason: null, reviewAllowed: true, clock,
      heartbeatAt: now, scorePct: null, passed: null, groupIndex: null, plannedCount: null, unansweredDisplay: 'reveal', helpMode: 'off',
    };
    await services.repos.attempts.create(attempt, rows);
    return new PracticeSession(services, onSubmitted, attempt, rows, clock);
  }

  /**
   * Starts an exam-mode attempt (checkpoint or Capstone): questions and option order exactly as PLANNED,
   * no knowledge review, a run clock that keeps running while the tab is hidden. Leaves
   * `practice_last_options` alone. Unanswered questions are graded wrong at submit, as always.
   */
  static async startExam(
    services: Services,
    input: {
      kind: 'checkpoint' | 'practice';
      topicId: string | null;
      groupIndex: number | null;
      plan: PlannedQuestion[];
      unscoredIds?: ReadonlySet<string>;
      limitMs: number;
      /** Checkpoint only: the attempt uses the two help powers. Ignored for every other kind. */
      help?: boolean;
    },
    onSubmitted: () => Promise<void>,
  ): Promise<PracticeSession> {
    // Reject combinations that cannot be stored or restored before anything is written.
    if (input.kind === 'checkpoint' && input.groupIndex === null) throw new InvalidExamInputError('checkpoint without a group index');
    if (input.kind === 'practice' && input.groupIndex !== null) throw new InvalidExamInputError('practice exam with a group index');
    if (input.kind === 'practice' && input.topicId === null) throw new InvalidExamInputError('practice exam without a topic');
    if (input.plan.length === 0) throw new NoQuestionsError(input.topicId ?? input.kind);
    const now = services.now();
    const clock = startClock(input.limitMs, 'run', now, 'run', 'run');
    const id = services.newId();
    const attempt: AttemptRow = {
      id, kind: input.kind, topicId: input.topicId, status: 'in_progress', startedAt: now,
      submittedAt: null, submitReason: null, reviewAllowed: false, clock,
      heartbeatAt: now, scorePct: null, passed: null, groupIndex: input.groupIndex, plannedCount: input.plan.length, unansweredDisplay: 'reveal',
      helpMode: input.kind === 'checkpoint' && input.help === true ? 'powers' : 'off',
    };
    const rows: AttemptQuestionRow[] = input.plan.map((p, position) => ({
      attemptId: id, position, questionId: p.questionId, optionOrder: [...p.optionOrder],
      selected: [], isCorrect: null, unscored: input.unscoredIds?.has(p.questionId) ?? false, revealed: false, eliminated: [],
      flagged: false, highlights: [], strokes: [],
    }));
    await services.repos.attempts.create(attempt, rows);
    return new PracticeSession(services, onSubmitted, attempt, rows, clock);
  }

  static async resume(
    services: Services,
    found: { attempt: AttemptRow; questions: AttemptQuestionRow[] },
    onSubmitted: () => Promise<void>,
  ): Promise<{ session: PracticeSession; autoSubmit: boolean }> {
    const { attempt } = found;
    const questions = [...found.questions].sort((a, b) => a.position - b.position);
    if (questions.length === 0) throw new CorruptAttemptError('no questions');
    if (questions.some((q, i) => q.position !== i)) throw new CorruptAttemptError('positions are not 0..n-1');
    const known = new Set(services.catalog.questions.map((q) => q.id));
    if (questions.some((q) => !known.has(q.questionId))) throw new CorruptAttemptError('unknown question');
    if (attempt.kind === 'practice' && attempt.topicId === null) throw new CorruptAttemptError('practice attempt without topic');
    if (attempt.kind === 'checkpoint' && attempt.groupIndex === null) throw new CorruptAttemptError('checkpoint attempt without group');
    if (attempt.kind === 'practice' || attempt.kind === 'checkpoint') {
      // plannedCount is the count drawn at start (already clamped to the pool). Null marks an attempt that
      // predates the column; it cannot be checked, so it is not.
      if (attempt.plannedCount !== null && questions.length < attempt.plannedCount) throw new CorruptAttemptError('partial attempt');
    }
    const now = services.now();
    const resolved = resolveOnResume(attempt.clock, now, attempt.heartbeatAt ?? attempt.startedAt);
    const session = new PracticeSession(services, onSubmitted, attempt, questions, resolved.state);
    return { session, autoSubmit: resolved.autoSubmit };
  }

  goTo(index: number): void {
    if (this.#closed || this.#exited) return;
    if (!Number.isInteger(index) || index < 0 || index >= this.#questions.length) return;
    this.#index = index;
  }

  async select(position: number, keys: string[]): Promise<void> {
    if (this.#closed || this.#exited) return;
    const prev = this.#questions[position];
    if (!prev) return;
    // An eliminated key is not an answer: it is dropped before the single-choice cut.
    const allowed = keys.filter((key) => !prev.eliminated.includes(key));
    const selected = prev.multi ? allowed : allowed.slice(0, 1);
    const next = view({ ...prev, selected });
    this.#questions = this.#questions.with(position, next);
    try {
      await this.services.repos.attempts.saveAnswer(this.attemptId, position, selected);
    } catch (e) {
      // Keep memory equal to the DB: restore only `selected` on the CURRENT question, unless a newer select
      // already replaced ours; other fields (an annotation may have replaced the object) are kept.
      const current = this.#questions[position];
      if (current && JSON.stringify(current.selected) === JSON.stringify(next.selected)) {
        this.#questions = this.#questions.with(position, view({ ...current, selected: prev.selected }));
      }
      throw e;
    }
  }

  /** Flips the flag of one question. Optimistic, rolled back on a failed save (as `select`). */
  async toggleFlag(position: number): Promise<void> {
    await this.#annotate(position, (prev) => ({ flagged: !prev.flagged }), (next) =>
      this.services.repos.attempts.saveFlag(this.attemptId, position, next.flagged));
  }

  /** Replaces the highlight ranges of one question; stores them merged. */
  async setHighlights(position: number, ranges: HighlightRange[]): Promise<void> {
    await this.#annotate(position, () => ({ highlights: mergeRanges(ranges) }), (next) =>
      this.services.repos.attempts.saveHighlights(this.attemptId, position, [...next.highlights]));
  }

  /** Replaces the freehand strokes of one question. */
  async setStrokes(position: number, strokes: Stroke[]): Promise<void> {
    await this.#annotate(position, () => ({ strokes }), (next) =>
      this.services.repos.attempts.saveStrokes(this.attemptId, position, next.strokes.map((s) => ({ points: s.points.map((p) => [p[0], p[1]] as [number, number]) }))));
  }

  /**
   * Optimistic annotation update: no-op when closed/exited or the position is missing. On a failed save, each
   * field this call changed goes back to its previous value on the CURRENT question, unless a newer change to
   * that field already replaced it; every other field of the current question is kept.
   */
  async #annotate(
    position: number,
    change: (prev: SessionQuestion) => Partial<Pick<SessionQuestion, 'flagged' | 'highlights' | 'strokes'>>,
    save: (next: SessionQuestion) => Promise<void>,
  ): Promise<void> {
    if (this.#closed || this.#exited) return;
    const prev = this.#questions[position];
    if (!prev) return;
    const changed = change(prev);
    const next = view({ ...prev, ...changed });
    this.#questions = this.#questions.with(position, next);
    try {
      await save(next);
    } catch (e) {
      const current = this.#questions[position];
      if (current) {
        const undo: Partial<Pick<SessionQuestion, 'flagged' | 'highlights' | 'strokes'>> = {};
        // `view` copies arrays on every replace, so "still holds the value this call set" is a value comparison.
        const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
        if ('flagged' in changed && current.flagged === next.flagged) undo.flagged = prev.flagged;
        if ('highlights' in changed && same(current.highlights, next.highlights)) undo.highlights = prev.highlights;
        if ('strokes' in changed && same(current.strokes, next.strokes)) undo.strokes = prev.strokes;
        if (Object.keys(undo).length > 0) this.#questions = this.#questions.with(position, view({ ...current, ...undo }));
      }
      throw e;
    }
  }

  /**
   * The questions as the help checks count them. A save in flight has already spent its use, so a pending
   * reveal counts as revealed and a pending eliminate as eliminated.
   */
  #helpCounts(): HelpQuestion[] {
    return this.#questions.map((q, position) => {
      const pending = this.#helpPending.get(position);
      return {
        revealed: q.revealed || pending === 'reveal',
        eliminated: q.eliminated.length > 0 || pending !== 'eliminate' ? q.eliminated : [PENDING_KEY],
      };
    });
  }

  /**
   * Shows the answer of one question. Persist first: memory changes only after the save succeeded, so a failed
   * save has nothing to undo. A refusal (help off, already revealed, no uses left, a save of this question in
   * flight) resolves silently.
   */
  async reveal(position: number): Promise<void> {
    if (this.#closed || this.#exited) return;
    const prev = this.#questions[position];
    if (!prev || this.#helpPending.has(position)) return;
    if (revealCheck(this.helpMode, prev, this.#helpCounts()) !== null) return;
    this.#helpPending.set(position, 'reveal');
    try {
      await this.services.repos.attempts.saveReveal(this.attemptId, position);
      const current = this.#questions[position];
      if (current) this.#questions = this.#questions.with(position, view({ ...current, revealed: true }));
    } finally {
      this.#helpPending.delete(position);
    }
  }

  /**
   * Removes two wrong options of one question. Persist first, as reveal does: the keys and the new selection
   * are computed from the item now; memory takes them only after the save succeeded, from the item as it is
   * then, so a selection made during the save is kept. Only the eliminated keys leave the selection. A refusal
   * resolves silently.
   */
  async eliminate(position: number): Promise<void> {
    if (this.#closed || this.#exited) return;
    const prev = this.#questions[position];
    if (!prev || this.#helpPending.has(position)) return;
    const correct = this.services.catalog.questions.find((q) => q.id === prev.questionId)?.correct ?? [];
    const wrongCount = prev.optionOrder.filter((key) => !correct.includes(key)).length;
    if (eliminateCheck(this.helpMode, prev, this.#helpCounts(), wrongCount) !== null) return;
    const eliminated = pickEliminations(prev.optionOrder, correct, makeRng((this.services.now() + position) % 0x100000000));
    const dropEliminated = (keys: readonly string[]): string[] => keys.filter((key) => !eliminated.includes(key));
    this.#helpPending.set(position, 'eliminate');
    try {
      await this.services.repos.attempts.saveElimination(this.attemptId, position, eliminated, dropEliminated(prev.selected));
      const current = this.#questions[position];
      if (current) {
        this.#questions = this.#questions.with(position, view({ ...current, eliminated, selected: dropEliminated(current.selected) }));
      }
    } finally {
      this.#helpPending.delete(position);
    }
  }

  /** Advance the clock. Not re-entrant-safe by design: UI calls it from one interval. */
  async tick(elapsedMs: number): Promise<void> {
    if (this.#closed || this.#exited || this.#clock.limitMs === null) return;
    const now = this.services.now();
    const frozen = this.#clock.mode === 'freeze';
    // A gap above the cap means the app was suspended, not that the user was reading a report; it is never forgiven.
    const capped = Math.min(Math.max(0, elapsedMs), FREEZE_MAX_TICK_MS);
    const paused = this.#reportOpen && this.#clock.onReport === 'freeze';
    let charged: number;
    if (paused) {
      // Visible time only (SessionTimer skips ticks while hidden); hidden time still follows onHidden via settleHidden.
      this.#clock = pauseForReport(this.#clock, capped);
      if (!frozen) this.#clock = { ...this.#clock, remainingMs: remainingAt(this.#clock, now) };
      charged = frozen ? 0 : capped; // a run clock's moved deadline must reach the periodic save; a freeze clock did not change
    } else if (frozen) {
      charged = capped;
      this.#clock = advanceFreeze(this.#clock, charged);
    } else {
      charged = elapsedMs;
      this.#clock = { ...this.#clock, remainingMs: remainingAt(this.#clock, now) };
    }
    this.#remainingMs = remainingAt(this.#clock, now);
    if (isExpired(this.#clock, now)) {
      await this.submit('timeout');
      return;
    }
    this.#sinceSave += Math.max(0, charged);
    if (this.#sinceSave >= CLOCK_SAVE_EVERY_MS) await this.flushClock();
  }

  /** Apply the tab-switch policy for `hiddenMs` the page spent hidden, then persist or time out. */
  async settleHidden(hiddenMs: number): Promise<void> {
    if (this.#closed || this.#exited || this.#clock.limitMs === null) return;
    const now = this.services.now();
    this.#clock = settleClockHidden(this.#clock, hiddenMs);
    this.#remainingMs = remainingAt(this.#clock, now);
    if (isExpired(this.#clock, now)) {
      await this.submit('timeout');
      return;
    }
    await this.flushClock();
  }

  async flushClock(): Promise<void> {
    if (this.#closed || this.#exited || this.#clock.limitMs === null) return;
    this.#sinceSave = 0;
    await this.services.repos.attempts.saveClock(this.attemptId, this.#clock, this.services.now());
  }

  /**
   * The report dialog opened. On a timed attempt whose `onReport` is 'freeze' the clock stops charging visible
   * time until `endReport`. No-op for an untimed, submitted, or exited attempt.
   */
  beginReport(): void {
    if (this.#closed || this.#exited || this.#clock.limitMs === null) return;
    this.#reportOpen = true;
  }

  endReport(): void {
    this.#reportOpen = false;
  }

  openKnowledge(): void {
    if (!this.allowReview) throw new KnowledgeNotAllowedError();
    if (this.#closed || this.#exited) return;
    this.#knowledgeOpen = true; // the clock is deliberately not paused
  }

  closeKnowledge(): void {
    this.#knowledgeOpen = false;
  }

  submit(reason: Reason): Promise<SubmitResult> {
    if (this.#result) return Promise.resolve(this.#result);
    if (this.#inflight) return this.#inflight;
    if (this.#exited) return Promise.reject(new Error('Session was exited'));
    if (this.#closed) return Promise.reject(new Error('Session is closed'));
    this.#closed = true;
    this.#submitReason = reason;
    const run = this.#doSubmit(reason).finally(() => {
      this.#inflight = null;
    });
    this.#inflight = run;
    return run;
  }

  async #doSubmit(reason: Reason): Promise<SubmitResult> {
    const byId = new Map(this.services.catalog.questions.map((q) => [q.id, q]));
    const items: SubmitResult['items'] = this.#questions.map((sq) => {
      const cq = byId.get(sq.questionId);
      const correct = cq?.correct ?? [];
      return {
        questionId: sq.questionId,
        selected: [...sq.selected],
        correct: [...correct],
        isCorrect: gradeQuestion(correct, sq.selected),
        unscored: sq.unscored,
        optionOrder: [...sq.optionOrder],
        ...(cq?.explanation !== undefined ? { explanation: cq.explanation } : {}),
      };
    });
    const scored = items.filter((i) => i.unscored === false);
    const total = scored.length;
    const correctCount = scored.filter((i) => i.isCorrect).length;
    const { scorePct, passed } = attemptScore(correctCount, total, passThresholdPct(this.topicId));
    const result: SubmitResult = {
      scorePct,
      correct: correctCount,
      total,
      passed,
      items,
    };
    try {
      await this.services.repos.attempts.markSubmitted(this.attemptId, {
        scorePct: result.scorePct,
        passed: result.passed,
        reason,
        at: this.services.now(),
        grades: items.map((it, position) => ({ position, isCorrect: it.isCorrect, selected: it.selected })),
      });
    } catch (e) {
      // Nothing was committed as submitted; allow a retry, but never resurrect an exited session.
      if (!this.#exited) {
        this.#closed = false;
        this.#submitReason = null;
      }
      throw e;
    }
    // From here the attempt IS submitted in the DB. Expose the result before any follow-up
    // work so a failure below cannot hide it; the error is still rethrown. Stats are a cache
    // rebuilt from history, and startup reconcile repairs them if rebuild or refresh failed.
    this.#result = result;
    this.#submitted = true;
    this.#knowledgeOpen = false;
    // Both follow-ups always run so UI state refreshes even if the stats rebuild failed; first error wins.
    let failure: { error: unknown } | null = null;
    try {
      await this.services.rebuildStats(items.map((i) => i.questionId));
    } catch (error) {
      failure = { error };
    }
    try {
      await this.onSubmitted();
    } catch (error) {
      failure ??= { error };
    }
    if (failure) throw failure.error;
    return result;
  }

  /**
   * Leave and discard. If a submit is in flight we wait for it to settle first (the user chose to
   * leave, so the attempt is then discarded anyway) and do NOT expose its result: the attempt no
   * longer exists, so `result` is cleared and stats are rebuilt without it. After a completed
   * submit, exit() is a no-op: the submitted attempt is history and must be kept.
   *
   * After a rejected discard the attempt row is re-checked. If it still exists nothing meaningful was
   * deleted, so the session is restored (answerable and submittable, or still showing a committed
   * result) and exit() may be called again. If the row is gone (half-failed discard) the session stays
   * exited, exit() rejects with AttemptMissingError, and a retry removes the leftover question rows.
   */
  exit(): Promise<void> {
    if (this.#exitPromise) return this.#exitPromise;
    if (this.#result && !this.#inflight) return Promise.resolve();
    this.#exited = true;
    this.#knowledgeOpen = false;
    this.#exitPromise = (async () => {
      const pending = this.#inflight;
      if (pending) await pending.catch(() => {});
      const kept = this.#result;
      this.#result = null;
      this.#submitted = false;
      try {
        await this.services.repos.attempts.discard(this.attemptId);
      } catch (e) {
        this.#exitPromise = null;
        // If the check itself fails, assume the row survived (restore, as before).
        const stillThere = await this.services.repos.attempts.exists(this.attemptId).catch(() => true);
        if (!stillThere) throw new AttemptMissingError(this.attemptId); // stays exited: not answerable
        this.#exited = false;
        if (kept) {
          // The submit committed before the discard failed: it is history now, show it.
          this.#result = kept;
          this.#submitted = true;
        } else {
          // A submit that failed while we waited left the session closed; reopen it for a retry.
          this.#closed = false;
          this.#submitReason = null;
        }
        throw e;
      }
      if (kept) {
        // The attempt was submitted for a moment: drop its contribution to the stats cache.
        await this.services.rebuildStats(kept.items.map((i) => i.questionId));
        await this.onSubmitted();
      }
    })();
    return this.#exitPromise;
  }
}
