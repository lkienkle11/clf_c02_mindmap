// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNodeSqliteExecutor, translatePlaceholders } from '@/testing/node-sqlite-executor';
import type { SqlExecutor } from '../sql-executor';
import type { AttemptQuestionRow, AttemptRow, QuestionStat, Stroke } from '../records';
import { createLessonProgressRepo } from './lesson-progress';
import { createAttemptsRepo } from './attempts';
import { createQuestionStatsRepo } from './question-stats';
import { createSettingsRepo } from './settings';

let db: SqlExecutor;
beforeEach(async () => {
  db = await createNodeSqliteExecutor();
});

const attempt = (over: Partial<AttemptRow> = {}): AttemptRow => ({
  id: 'a1',
  kind: 'practice',
  topicId: 't1',
  status: 'in_progress',
  startedAt: 1000,
  submittedAt: null,
  submitReason: null,
  reviewAllowed: true,
  clock: { mode: 'freeze', limitMs: 600000, remainingMs: 590000, deadlineAt: null, onHidden: 'freeze', onReport: 'freeze' },
  heartbeatAt: 1500,
  scorePct: null,
  passed: null,
  groupIndex: null,
  plannedCount: null,
  unansweredDisplay: 'reveal',
  helpMode: 'off',
  ...over,
});
const questions = (attemptId = 'a1'): AttemptQuestionRow[] => [
  { attemptId, position: 0, questionId: 'q1', optionOrder: ['B', 'A', 'C'], selected: [], isCorrect: null, unscored: false, revealed: false, eliminated: [], flagged: false, highlights: [], strokes: [] },
  { attemptId, position: 1, questionId: 'q2', optionOrder: ['D', 'C', 'A', 'B'], selected: ['A'], isCorrect: null, unscored: false, revealed: false, eliminated: [], flagged: false, highlights: [], strokes: [] },
];

describe('translatePlaceholders', () => {
  it('maps $n to numbered ? params', () => {
    expect(translatePlaceholders('SELECT * FROM t WHERE a = $1 AND b = $2')).toBe(
      'SELECT * FROM t WHERE a = ?1 AND b = ?2',
    );
  });
  it('lets repositories use $n against node:sqlite', async () => {
    await db.execute('INSERT INTO settings (key, value) VALUES ($1, $2)', ['k', 'v']);
    expect(await db.select('SELECT value FROM settings WHERE key = $1', ['k'])).toEqual([{ value: 'v' }]);
  });
});

describe('migration', () => {
  it('can run twice without error', async () => {
    const { readFileSync } = await import('node:fs');
    const sql = readFileSync('src-tauri/migrations/0001_init.sql', 'utf8');
    await expect(db.execute(sql)).resolves.toBeUndefined();
  });
});

describe('lessonProgress', () => {
  it('markRead twice is fine and readIds lists ids', async () => {
    const repo = createLessonProgressRepo(db);
    await repo.markRead('l1', 10);
    await repo.markRead('l1', 20);
    await repo.markRead('l2', 30);
    expect(await repo.readIds()).toEqual(new Set(['l1', 'l2']));
  });
});

describe('attempts', () => {
  it.each(['questionsOf', 'questionsOfMany'] as const)('%s round-trips unscored true and false', async (reader) => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions().map((q, i) => ({ ...q, unscored: i === 0 })));
    const rows = reader === 'questionsOf' ? await repo.questionsOf('a1') : (await repo.questionsOfMany(['a1'])).get('a1')!;
    expect(rows.map((q) => q.unscored)).toEqual([true, false]);
  });

  it.each(['questionsOf', 'questionsOfMany'] as const)('%s defaults an omitted unscored flag to false', async (reader) => {
    const repo = createAttemptsRepo(db);
    const row = { attemptId: 'a1', position: 0, questionId: 'q1', optionOrder: ['A'], selected: [], isCorrect: null };
    // Older runtime callers can omit the now-required field.
    await repo.create(attempt(), [row as unknown as AttemptQuestionRow]);
    const rows = reader === 'questionsOf' ? await repo.questionsOf('a1') : (await repo.questionsOfMany(['a1'])).get('a1')!;
    expect(rows.map((q) => q.unscored)).toEqual([false]);
  });

  it('round-trips helpMode, revealed and eliminated', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(
      attempt({ helpMode: 'powers' }),
      questions().map((q, i) => ({ ...q, revealed: i === 0, eliminated: i === 1 ? ['B', 'C'] : [] })),
    );
    expect((await repo.findInProgress())?.attempt.helpMode).toBe('powers');
    const rows = await repo.questionsOf('a1');
    expect(rows.map((q) => q.revealed)).toEqual([true, false]);
    expect(rows.map((q) => q.eliminated)).toEqual([[], ['B', 'C']]);
  });

  it('saveReveal sets revealed on one question', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt({ helpMode: 'reveal' }), questions());
    await repo.saveReveal('a1', 1);
    expect((await repo.questionsOf('a1')).map((q) => q.revealed)).toEqual([false, true]);
  });

  it('saveElimination writes eliminated and selected together', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt({ helpMode: 'powers' }), questions());
    await repo.saveElimination('a1', 1, ['B', 'C'], []);
    const rows = await repo.questionsOf('a1');
    expect(rows[1].eliminated).toEqual(['B', 'C']);
    expect(rows[1].selected).toEqual([]);
    expect(rows[0].eliminated).toEqual([]);
  });

  it('saveFlag stores and loads flagged', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.saveFlag('a1', 1, true);
    expect((await repo.questionsOf('a1')).map((q) => q.flagged)).toEqual([false, true]);
    await repo.saveFlag('a1', 1, false);
    expect((await repo.questionsOf('a1')).map((q) => q.flagged)).toEqual([false, false]);
  });

  it('saveHighlights round-trips ranges', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    const ranges = [{ part: 'stem', start: 2, end: 8 }, { part: 'B', start: 0, end: 3 }];
    await repo.saveHighlights('a1', 1, ranges);
    expect((await repo.questionsOf('a1')).map((q) => q.highlights)).toEqual([[], ranges]);
  });

  it('saveStrokes round-trips strokes', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    const strokes: Stroke[] = [{ points: [[0.1, 0.2], [0.3, 0.4]] }];
    await repo.saveStrokes('a1', 1, strokes);
    expect((await repo.questionsOf('a1')).map((q) => q.strokes)).toEqual([[], strokes]);
  });

  it.each([
    ['strokes', '[{"points":[[0.1'],
    ['strokes', 'null'],
    ['strokes', '{}'],
    ['strokes', '"x"'],
    ['highlights', '[{"part":"stem","start":2'],
    ['highlights', 'null'],
    ['highlights', '{}'],
    ['highlights', '"x"'],
  ] as const)('warns and loads invalid %s JSON (%s) as an empty array while preserving other fields', async (field, invalidJson) => {
    const repo = createAttemptsRepo(db);
    const row: AttemptQuestionRow = {
      ...questions()[1],
      isCorrect: true,
      unscored: true,
      revealed: true,
      eliminated: ['B'],
      flagged: true,
      highlights: [{ part: 'stem', start: 2, end: 8 }],
      strokes: [{ points: [[0.1, 0.2], [0.3, 0.4]] }],
    };
    await repo.create(attempt(), [row]);
    await db.execute(`UPDATE attempt_questions SET ${field} = $1 WHERE attempt_id = $2 AND position = $3`, [
      invalidJson, row.attemptId, row.position,
    ]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await repo.questionsOf('a1')).toEqual([{ ...row, [field]: [] }]);
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        `Invalid ${field} JSON for attempt "${row.attemptId}" at position ${row.position}`,
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('new rows load with flagged false and empty arrays', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), []);
    await db.execute(
      `INSERT INTO attempt_questions (attempt_id, position, question_id, option_order)
       VALUES ('a1', 0, 'q1', '["A"]')`,
    );
    const rows = await repo.questionsOf('a1');
    expect(rows.map(({ flagged, highlights, strokes }) => ({ flagged, highlights, strokes }))).toEqual([
      { flagged: false, highlights: [], strokes: [] },
    ]);
  });

  it('stores and reads back clock.onHidden', async () => {
    const repo = createAttemptsRepo(db);
    const a = attempt();
    await repo.create({ ...a, clock: { ...a.clock, onHidden: 'run' } }, questions());
    expect((await repo.findInProgress())?.attempt.clock.onHidden).toBe('run');
  });

  it('saveClock persists a changed onHidden', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.saveClock('a1', { ...attempt().clock, onHidden: 'run' }, 2000);
    expect((await repo.findInProgress())?.attempt.clock.onHidden).toBe('run');
  });

  it('stores and reads back clock.onReport', async () => {
    const repo = createAttemptsRepo(db);
    const a = attempt();
    await repo.create({ ...a, clock: { ...a.clock, onReport: 'run' } }, questions());
    expect((await repo.findInProgress())?.attempt.clock.onReport).toBe('run');
  });

  it('saveClock persists a changed onReport', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    expect((await repo.findInProgress())?.attempt.clock.onReport).toBe('freeze');
    await repo.saveClock('a1', { ...attempt().clock, onReport: 'run' }, 2000);
    expect((await repo.findInProgress())?.attempt.clock.onReport).toBe('run');
  });

  it("a pre-existing attempt row reads back onReport 'freeze'", async () => {
    await db.execute(
      `INSERT INTO attempts (id, kind, status, started_at, review_allowed, clock_mode)
       VALUES ('raw', 'practice', 'in_progress', 1, 1, 'freeze')`,
    );
    expect((await createAttemptsRepo(db).findInProgress())?.attempt.clock.onReport).toBe('freeze');
  });

  it('stores and reads back unansweredDisplay', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt({ unansweredDisplay: 'answersOnly' }), questions());
    expect((await repo.findInProgress())?.attempt.unansweredDisplay).toBe('answersOnly');
  });

  it("a pre-existing attempt row reads back unansweredDisplay 'reveal'", async () => {
    await db.execute(
      `INSERT INTO attempts (id, kind, status, started_at, review_allowed, clock_mode)
       VALUES ('raw', 'practice', 'in_progress', 1, 1, 'freeze')`,
    );
    expect((await createAttemptsRepo(db).findInProgress())?.attempt.unansweredDisplay).toBe('reveal');
  });

  it("a row inserted without the column reads back 'freeze'", async () => {
    await db.execute(
      `INSERT INTO attempts (id, kind, status, started_at, review_allowed, clock_mode)
       VALUES ('raw', 'practice', 'in_progress', 1, 1, 'freeze')`,
    );
    expect((await createAttemptsRepo(db).findInProgress())?.attempt.clock.onHidden).toBe('freeze');
  });

  it('create inserts questions first: a failure midway leaves no in_progress attempt', async () => {
    let calls = 0;
    const flaky: SqlExecutor = {
      select: (sql, params) => db.select(sql, params),
      execute: async (sql, params) => {
        calls += 1;
        if (calls === 2) throw new Error('killed midway');
        return db.execute(sql, params);
      },
    };
    const repo = createAttemptsRepo(flaky);
    await expect(repo.create(attempt(), questions())).rejects.toThrow('killed midway');
    expect(await createAttemptsRepo(db).findInProgress()).toBeNull();
  });

  it('findInProgress breaks started_at ties by id DESC', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt({ id: 'a1' }), questions('a1'));
    await repo.create(attempt({ id: 'a2' }), questions('a2'));
    expect((await repo.findInProgress())!.attempt.id).toBe('a2');
  });

  it('create then findInProgress restores everything exactly', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    const found = await repo.findInProgress();
    expect(found).not.toBeNull();
    expect(found!.attempt).toEqual(attempt());
    expect(found!.questions).toEqual(questions());
  });

  it('round-trips a run clock and null topic', async () => {
    const repo = createAttemptsRepo(db);
    const a = attempt({
      kind: 'review',
      topicId: null,
      reviewAllowed: false,
      clock: { mode: 'run', limitMs: null, remainingMs: null, deadlineAt: null, onHidden: 'freeze', onReport: 'freeze' },
      heartbeatAt: null,
    });
    await repo.create(a, questions());
    expect((await repo.findInProgress())!.attempt).toEqual(a);
  });

  it('round-trips a checkpoint attempt with groupIndex and plannedCount', async () => {
    const repo = createAttemptsRepo(db);
    const a = attempt({ kind: 'checkpoint', topicId: null, reviewAllowed: false, groupIndex: 2, plannedCount: 40 });
    await repo.create(a, questions());
    expect((await repo.findInProgress())!.attempt).toEqual(a);
  });

  it('findInProgress returns null when none', async () => {
    expect(await createAttemptsRepo(db).findInProgress()).toBeNull();
  });

  it('saveAnswer overwrites', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.saveAnswer('a1', 1, ['B', 'C']);
    await repo.saveAnswer('a1', 1, ['D']);
    const qs = await repo.questionsOf('a1');
    expect(qs[1].selected).toEqual(['D']);
    expect(qs[0].selected).toEqual([]);
  });

  it('saveClock persists clock and heartbeat', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    const clock = { mode: 'run' as const, limitMs: 1000, remainingMs: null, deadlineAt: 99999, onHidden: 'freeze' as const, onReport: 'run' as const };
    await repo.saveClock('a1', clock, 2222);
    const a = (await repo.findInProgress())!.attempt;
    expect(a.clock).toEqual(clock);
    expect(a.heartbeatAt).toBe(2222);
  });

  it('markSubmitted applies grades and updates the attempt', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.markSubmitted('a1', {
      scorePct: 50,
      passed: false,
      reason: 'timeout',
      at: 5000,
      grades: [
        { position: 0, isCorrect: true, selected: ['B'] },
        { position: 1, isCorrect: false, selected: ['C', 'D'] },
      ],
    });
    const qs = await repo.questionsOf('a1');
    expect(qs.map((q) => q.isCorrect)).toEqual([true, false]);
    expect(qs.map((q) => q.selected)).toEqual([['B'], ['C', 'D']]);
    const [row] = await repo.listSubmitted();
    expect(row).toMatchObject({
      id: 'a1',
      status: 'submitted',
      submittedAt: 5000,
      submitReason: 'timeout',
      scorePct: 50,
      passed: false,
    });
    expect(await repo.findInProgress()).toBeNull();
  });

  it('discard removes the attempt and all its questions', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.create(attempt({ id: 'a2' }), questions('a2'));
    await repo.discard('a1');
    expect(await db.select('SELECT * FROM attempts WHERE id = $1', ['a1'])).toEqual([]);
    expect(await db.select('SELECT * FROM attempt_questions WHERE attempt_id = $1', ['a1'])).toEqual([]);
    expect(await repo.questionsOf('a2')).toHaveLength(2);
  });

  it('discard deletes the attempt row first: a failure on the question rows leaves no visible attempt', async () => {
    const repo = createAttemptsRepo({
      select: (sql, params) => db.select(sql, params),
      execute: async (sql, params) => {
        if (sql.includes('DELETE FROM attempt_questions')) throw new Error('disk');
        return db.execute(sql, params);
      },
    });
    await repo.create(attempt(), questions());
    await expect(repo.discard('a1')).rejects.toThrow('disk');
    expect(await repo.findInProgress()).toBeNull();
    await createAttemptsRepo(db).discard('a1'); // retry is idempotent and removes the orphans
    expect(await db.select('SELECT * FROM attempt_questions WHERE attempt_id = $1', ['a1'])).toEqual([]);
  });

  it('questionsOfMany returns each attempt\'s rows in position order, and nothing for unknown ids', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt(), questions());
    await repo.create(attempt({ id: 'a2' }), questions('a2'));
    await repo.create(attempt({ id: 'a3' }), questions('a3'));
    const got = await repo.questionsOfMany(['a2', 'a1', 'nope']);
    expect([...got.keys()].sort()).toEqual(['a1', 'a2', 'nope']);
    expect(got.get('a1')).toEqual(await repo.questionsOf('a1'));
    expect(got.get('a2')!.map((q) => q.position)).toEqual([0, 1]);
    expect(got.get('nope')).toEqual([]);
  });

  it('questionsOfMany makes one query per 500 ids and none for an empty list', async () => {
    const selects: { sql: string; n: number }[] = [];
    const repo = createAttemptsRepo({
      execute: (q, p) => db.execute(q, p),
      select: (q, p) => { selects.push({ sql: q, n: p?.length ?? 0 }); return db.select(q, p); },
    });
    expect((await repo.questionsOfMany([])).size).toBe(0);
    expect(selects).toEqual([]);
    const ids = Array.from({ length: 1001 }, (_, i) => `x${i}`);
    await repo.questionsOfMany(ids);
    expect(selects.map((s) => s.n)).toEqual([500, 500, 1]);
    expect(selects[0].sql).toContain('IN ($1, $2');
    expect(selects[0].sql).toContain('$500)');
  });

  it('listGradedAnswers returns graded rows of submitted attempts only', async () => {
    const repo = createAttemptsRepo(db);
    // in progress: a graded row must still not count, the attempt is not submitted
    await repo.create(attempt({ id: 'a1' }), [{ ...questions('a1')[0], isCorrect: true }]);
    await repo.create(attempt({ id: 'a2' }), questions('a2'));
    await repo.markSubmitted('a2', {
      scorePct: 50, passed: false, reason: 'manual', at: 9,
      grades: [{ position: 0, isCorrect: false, selected: ['B'] }], // position 1 stays ungraded
    });
    expect(await repo.listGradedAnswers()).toEqual([{ questionId: 'q1', isCorrect: false }]);
  });

  it('listSubmitted excludes in_progress attempts', async () => {
    const repo = createAttemptsRepo(db);
    await repo.create(attempt({ id: 'a1' }), questions('a1'));
    await repo.create(attempt({ id: 'a2' }), questions('a2'));
    await repo.markSubmitted('a2', { scorePct: 100, passed: true, reason: 'manual', at: 9, grades: [] });
    const list = await repo.listSubmitted();
    expect(list.map((a) => a.id)).toEqual(['a2']);
    expect(list[0].passed).toBe(true);
  });
});

describe('questionStats', () => {
  const stat = (over: Partial<QuestionStat> = {}): QuestionStat => ({
    questionId: 'q1',
    topicId: 't1',
    box: 1,
    dueAt: 100,
    timesSeen: 1,
    timesCorrect: 1,
    lastSeenAt: 50,
    lastCorrect: true,
    ...over,
  });
  it('get returns null when missing', async () => {
    expect(await createQuestionStatsRepo(db).get('nope')).toBeNull();
  });
  it('upsert is idempotent and overwrites', async () => {
    const repo = createQuestionStatsRepo(db);
    await repo.upsert(stat());
    await repo.upsert(stat());
    expect(await repo.listAll()).toEqual([stat()]);
    await repo.upsert(stat({ box: 3, lastCorrect: false, topicId: null }));
    expect(await repo.get('q1')).toEqual(stat({ box: 3, lastCorrect: false, topicId: null }));
    expect(await repo.listAll()).toHaveLength(1);
  });
});

describe('settings', () => {
  it('round-trips and overwrites', async () => {
    const repo = createSettingsRepo(db);
    expect(await repo.get('language')).toBeNull();
    await repo.set('language', 'vi');
    await repo.set('language', 'en');
    await repo.set('review_prompt_last_shown_date', '2026-11-02');
    expect(await repo.get('language')).toBe('en');
    expect(await repo.get('review_prompt_last_shown_date')).toBe('2026-11-02');
  });
});
