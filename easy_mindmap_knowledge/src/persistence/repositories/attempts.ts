import type { SqlExecutor } from '../sql-executor';
import type { AttemptQuestionRow, AttemptRow, ClockState, HelpMode, HighlightRange, Stroke, UnansweredDisplay } from '../records';

interface AttemptDb {
  id: string;
  kind: AttemptRow['kind'];
  topic_id: string | null;
  status: AttemptRow['status'];
  started_at: number;
  submitted_at: number | null;
  submit_reason: AttemptRow['submitReason'];
  review_allowed: number;
  time_limit_ms: number | null;
  clock_mode: ClockState['mode'];
  clock_on_hidden: ClockState['onHidden'];
  clock_on_report: ClockState['onReport'];
  remaining_ms: number | null;
  deadline_at: number | null;
  heartbeat_at: number | null;
  score_pct: number | null;
  passed: number | null;
  group_index: number | null;
  planned_count: number | null;
  unanswered_display: UnansweredDisplay;
  help_mode: HelpMode;
}

interface QuestionDb {
  attempt_id: string;
  position: number;
  question_id: string;
  option_order: string;
  selected: string;
  is_correct: number | null;
  unscored: number;
  revealed: number;
  eliminated: string;
  flagged: number;
  highlights: string;
  strokes: string;
}

const bool = (v: number | null): boolean | null => (v === null ? null : v === 1);

const toAttempt = (r: AttemptDb): AttemptRow => ({
  id: r.id,
  kind: r.kind,
  topicId: r.topic_id,
  status: r.status,
  startedAt: r.started_at,
  submittedAt: r.submitted_at,
  submitReason: r.submit_reason,
  reviewAllowed: r.review_allowed === 1,
  clock: { mode: r.clock_mode, onHidden: r.clock_on_hidden, onReport: r.clock_on_report, limitMs: r.time_limit_ms, remainingMs: r.remaining_ms, deadlineAt: r.deadline_at },
  heartbeatAt: r.heartbeat_at,
  scorePct: r.score_pct,
  passed: bool(r.passed),
  groupIndex: r.group_index,
  plannedCount: r.planned_count,
  unansweredDisplay: r.unanswered_display,
  helpMode: r.help_mode,
});

const toQuestion = (r: QuestionDb): AttemptQuestionRow => {
  let highlights: unknown;
  try {
    highlights = JSON.parse(r.highlights);
  } catch {
    // Handle a parse error through the same fallback as a non-array value.
  }
  if (!Array.isArray(highlights)) {
    console.warn(`Invalid highlights JSON for attempt "${r.attempt_id}" at position ${r.position}`);
    highlights = [];
  }

  let strokes: unknown;
  try {
    strokes = JSON.parse(r.strokes);
  } catch {
    // Handle a parse error through the same fallback as a non-array value.
  }
  if (!Array.isArray(strokes)) {
    console.warn(`Invalid strokes JSON for attempt "${r.attempt_id}" at position ${r.position}`);
    strokes = [];
  }

  return {
    attemptId: r.attempt_id,
    position: r.position,
    questionId: r.question_id,
    optionOrder: JSON.parse(r.option_order) as string[],
    selected: JSON.parse(r.selected) as string[],
    isCorrect: bool(r.is_correct),
    unscored: r.unscored === 1,
    revealed: r.revealed === 1,
    eliminated: JSON.parse(r.eliminated) as string[],
    flagged: r.flagged === 1,
    highlights: highlights as HighlightRange[],
    strokes: strokes as Stroke[],
  };
};

/** The attempt row is gone, so nothing can be submitted or kept; callers must not report a result. */
export class AttemptMissingError extends Error {
  constructor(attemptId: string) {
    super(`Attempt "${attemptId}" no longer exists`);
    this.name = 'AttemptMissingError';
  }
}

export interface SubmitInput {
  scorePct: number;
  passed: boolean;
  reason: 'manual' | 'timeout';
  at: number;
  /** `selected` is written with the grade so a graded row can never show nothing chosen. */
  grades: { position: number; isCorrect: boolean; selected: string[] }[];
}

export interface RegradeInput {
  attemptId: string;
  grades: { position: number; isCorrect: boolean }[];
  scorePct: number;
  passed: boolean;
}

export function createAttemptsRepo(db: SqlExecutor) {
  async function questionsOf(attemptId: string): Promise<AttemptQuestionRow[]> {
    const rows = await db.select<QuestionDb>(
      'SELECT * FROM attempt_questions WHERE attempt_id = $1 ORDER BY position',
      [attemptId],
    );
    return rows.map(toQuestion);
  }

  /** Most ids per `IN (...)` query, well under SQLite's bound-parameter limit. */
  const CHUNK = 500;

  /** Rows of many attempts with one query per 500 ids; every requested id gets an entry (maybe empty). */
  async function questionsOfMany(attemptIds: string[]): Promise<Map<string, AttemptQuestionRow[]>> {
    const ids = [...new Set(attemptIds)];
    const out = new Map<string, AttemptQuestionRow[]>(ids.map((id) => [id, []]));
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const marks = chunk.map((_, j) => `$${j + 1}`).join(', ');
      const rows = await db.select<QuestionDb>(
        `SELECT * FROM attempt_questions WHERE attempt_id IN (${marks}) ORDER BY attempt_id, position`,
        chunk,
      );
      for (const r of rows) out.get(r.attempt_id)?.push(toQuestion(r));
    }
    return out;
  }

  return {
    questionsOf,
    questionsOfMany,

    /**
     * Questions first, attempt row LAST: a kill midway can leave orphan question rows
     * (invisible, no attempt row) but never an in_progress attempt with missing questions.
     */
    async create(a: AttemptRow, questions: AttemptQuestionRow[]): Promise<void> {
      for (const q of questions) {
        await db.execute(
          `INSERT INTO attempt_questions
             (attempt_id, position, question_id, option_order, selected, is_correct, unscored, revealed, eliminated, flagged, highlights, strokes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            a.id, q.position, q.questionId, JSON.stringify(q.optionOrder), JSON.stringify(q.selected),
            q.isCorrect === null ? null : q.isCorrect ? 1 : 0,
            q.unscored ? 1 : 0, q.revealed ? 1 : 0, JSON.stringify(q.eliminated ?? []),
            q.flagged ? 1 : 0, JSON.stringify(q.highlights ?? []), JSON.stringify(q.strokes ?? []),
          ],
        );
      }
      await db.execute(
        `INSERT INTO attempts
           (id, kind, topic_id, status, started_at, submitted_at, submit_reason, review_allowed,
            time_limit_ms, clock_mode, remaining_ms, deadline_at, heartbeat_at, score_pct, passed, clock_on_hidden, group_index, planned_count, clock_on_report, unanswered_display, help_mode)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
        [
          a.id, a.kind, a.topicId, a.status, a.startedAt, a.submittedAt, a.submitReason,
          a.reviewAllowed ? 1 : 0, a.clock.limitMs, a.clock.mode, a.clock.remainingMs, a.clock.deadlineAt,
          a.heartbeatAt, a.scorePct, a.passed === null ? null : a.passed ? 1 : 0, a.clock.onHidden, a.groupIndex, a.plannedCount, a.clock.onReport, a.unansweredDisplay, a.helpMode,
        ],
      );
    },

    async saveAnswer(attemptId: string, position: number, selected: string[]): Promise<void> {
      await db.execute('UPDATE attempt_questions SET selected = $1 WHERE attempt_id = $2 AND position = $3', [
        JSON.stringify(selected), attemptId, position,
      ]);
    },

    async saveReveal(attemptId: string, position: number): Promise<void> {
      await db.execute('UPDATE attempt_questions SET revealed = 1 WHERE attempt_id = $1 AND position = $2', [attemptId, position]);
    },

    async saveElimination(attemptId: string, position: number, eliminated: string[], selected: string[]): Promise<void> {
      await db.execute('UPDATE attempt_questions SET eliminated = $1, selected = $2 WHERE attempt_id = $3 AND position = $4', [
        JSON.stringify(eliminated), JSON.stringify(selected), attemptId, position,
      ]);
    },

    async saveFlag(attemptId: string, position: number, flagged: boolean): Promise<void> {
      await db.execute('UPDATE attempt_questions SET flagged = $1 WHERE attempt_id = $2 AND position = $3', [
        flagged ? 1 : 0, attemptId, position,
      ]);
    },

    async saveHighlights(attemptId: string, position: number, ranges: HighlightRange[]): Promise<void> {
      await db.execute('UPDATE attempt_questions SET highlights = $1 WHERE attempt_id = $2 AND position = $3', [
        JSON.stringify(ranges), attemptId, position,
      ]);
    },

    async saveStrokes(attemptId: string, position: number, strokes: Stroke[]): Promise<void> {
      await db.execute('UPDATE attempt_questions SET strokes = $1 WHERE attempt_id = $2 AND position = $3', [
        JSON.stringify(strokes), attemptId, position,
      ]);
    },

    async saveClock(attemptId: string, clock: ClockState, heartbeatAt: number | null): Promise<void> {
      await db.execute(
        `UPDATE attempts SET clock_mode = $1, time_limit_ms = $2, remaining_ms = $3, deadline_at = $4,
           heartbeat_at = $5, clock_on_hidden = $6, clock_on_report = $7 WHERE id = $8`,
        [clock.mode, clock.limitMs, clock.remainingMs, clock.deadlineAt, heartbeatAt, clock.onHidden, clock.onReport, attemptId],
      );
    },

    /** Grades first, attempt row LAST, so a crash midway leaves it in_progress. */
    async markSubmitted(attemptId: string, s: SubmitInput): Promise<void> {
      for (const g of s.grades) {
        await db.execute('UPDATE attempt_questions SET is_correct = $1, selected = $2 WHERE attempt_id = $3 AND position = $4', [
          g.isCorrect ? 1 : 0, JSON.stringify(g.selected), attemptId, g.position,
        ]);
      }
      await db.execute(
        `UPDATE attempts SET status = 'submitted', submitted_at = $1, submit_reason = $2,
           score_pct = $3, passed = $4 WHERE id = $5`,
        [s.at, s.reason, s.scorePct, s.passed ? 1 : 0, attemptId],
      );
      // UPDATEs on a vanished row affect nothing and do not throw; verify instead of reporting a phantom submit.
      const rows = await db.select<{ status: string }>('SELECT status FROM attempts WHERE id = $1', [attemptId]);
      if (rows[0]?.status !== 'submitted') throw new AttemptMissingError(attemptId);
    },

    /** Not atomic: grade rows are written first and the attempt row last. An interruption in between leaves a stale score, which reconcileAnswers repairs at the next start by comparing the stored score with the one recomputed from the rows. */
    async applyRegrade(changes: RegradeInput[]): Promise<void> {
      for (const change of changes) {
        const rows = await db.select<{ status: string }>('SELECT status FROM attempts WHERE id = $1', [change.attemptId]);
        if (rows[0]?.status !== 'submitted') continue;
        for (const grade of change.grades) {
          await db.execute('UPDATE attempt_questions SET is_correct = $1 WHERE attempt_id = $2 AND position = $3', [
            grade.isCorrect ? 1 : 0, change.attemptId, grade.position,
          ]);
        }
        await db.execute('UPDATE attempts SET score_pct = $1, passed = $2 WHERE id = $3', [
          change.scorePct, change.passed ? 1 : 0, change.attemptId,
        ]);
      }
    },

    async exists(attemptId: string): Promise<boolean> {
      const rows = await db.select<{ id: string }>('SELECT id FROM attempts WHERE id = $1', [attemptId]);
      return rows.length > 0;
    },

    async findInProgress(): Promise<{ attempt: AttemptRow; questions: AttemptQuestionRow[] } | null> {
      const rows = await db.select<AttemptDb>(
        "SELECT * FROM attempts WHERE status = 'in_progress' ORDER BY started_at DESC, id DESC LIMIT 1",
      );
      if (!rows[0]) return null;
      return { attempt: toAttempt(rows[0]), questions: await questionsOf(rows[0].id) };
    },

    /**
     * Attempt row FIRST: a failure before it changes nothing (the attempt stays whole and usable), a
     * failure after it leaves only invisible orphan question rows, which a retry removes.
     */
    async discard(attemptId: string): Promise<void> {
      await db.execute('DELETE FROM attempts WHERE id = $1', [attemptId]);
      await db.execute('DELETE FROM attempt_questions WHERE attempt_id = $1', [attemptId]);
    },

    async listSubmitted(): Promise<AttemptRow[]> {
      const rows = await db.select<AttemptDb>(
        "SELECT * FROM attempts WHERE status = 'submitted' ORDER BY submitted_at, id",
      );
      return rows.map(toAttempt);
    },

    /** Graded answers of submitted attempts only: in-progress attempts and ungraded rows are not history. */
    async listGradedAnswers(): Promise<{ questionId: string; isCorrect: boolean }[]> {
      const rows = await db.select<{ question_id: string; is_correct: number }>(
        `SELECT q.question_id, q.is_correct FROM attempt_questions q
           JOIN attempts a ON a.id = q.attempt_id
          WHERE a.status = 'submitted' AND q.is_correct IS NOT NULL`,
      );
      return rows.map((r) => ({ questionId: r.question_id, isCorrect: r.is_correct === 1 }));
    },
  };
}
export type AttemptsRepo = ReturnType<typeof createAttemptsRepo>;
