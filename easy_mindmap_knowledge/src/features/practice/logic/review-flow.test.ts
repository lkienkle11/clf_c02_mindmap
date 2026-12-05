import { describe, expect, it } from 'vitest';
import {
	type ReviewPass,
	canOpenReview,
	filterPositions,
	hasExamTools,
	hasQuestionList,
	remainingCount,
	startPass,
	stepPass
} from './review-flow';

const answered = { selected: ['A'], flagged: false };
const open = { selected: [] as string[], flagged: false };

describe('canOpenReview', () => {
	it('is false while one question is unanswered', () => {
		expect(canOpenReview([answered, open, answered])).toBe(false);
	});

	it('is true when every question is answered', () => {
		expect(canOpenReview([answered, answered])).toBe(true);
	});
});

describe('remainingCount', () => {
	it('counts the unanswered questions', () => {
		expect(remainingCount([answered, open, open])).toBe(2);
		expect(remainingCount([answered])).toBe(0);
	});
});

describe('filterPositions', () => {
	const questions = [
		{ selected: ['A'], flagged: true },
		{ selected: [] as string[], flagged: false },
		{ selected: ['B'], flagged: false },
		{ selected: [] as string[], flagged: true }
	];

	it('returns every position for all', () => {
		expect(filterPositions(questions, 'all')).toEqual([0, 1, 2, 3]);
	});

	it('returns the unanswered positions for unanswered', () => {
		expect(filterPositions(questions, 'unanswered')).toEqual([1, 3]);
	});

	it('returns the flagged positions for flagged', () => {
		expect(filterPositions(questions, 'flagged')).toEqual([0, 3]);
	});
});

describe('startPass', () => {
	it('returns null for an empty list', () => {
		expect(startPass([], 'flagged')).toBeNull();
	});

	it('starts at the first item by default', () => {
		expect(startPass([2, 5, 9], 'flagged')).toEqual({
			filter: 'flagged',
			positions: [2, 5, 9],
			at: 0
		});
	});

	it('keeps its own copy of the positions', () => {
		const source = [2, 5, 9];
		const pass = startPass(source, 'all');
		source.push(11);
		source[0] = 7;
		expect(pass?.positions).toEqual([2, 5, 9]);
	});
});

describe('stepPass', () => {
	it('moves forward and back inside the pass', () => {
		const pass = startPass([2, 5, 9], 'all', 0);
		const next = stepPass(pass!, 1);
		expect(next).toEqual({ filter: 'all', positions: [2, 5, 9], at: 1 });
		expect(stepPass(next as ReviewPass, -1)).toEqual({
			filter: 'all',
			positions: [2, 5, 9],
			at: 0
		});
	});

	it('returns back-to-review when moving past the last item', () => {
		const pass = startPass([2, 5, 9], 'all', 2);
		expect(stepPass(pass!, 1)).toBe('back-to-review');
	});

	it('stays at the first item when moving before it', () => {
		const pass = startPass([2, 5, 9], 'all', 0);
		expect(stepPass(pass!, -1)).toEqual({ filter: 'all', positions: [2, 5, 9], at: 0 });
	});

	it('keeps the pass fixed when the source changes after it started', () => {
		const questions = [
			{ selected: [] as string[], flagged: true },
			{ selected: [] as string[], flagged: false },
			{ selected: [] as string[], flagged: true }
		];
		const pass = startPass(filterPositions(questions, 'flagged'), 'flagged');
		questions[0].flagged = false;
		questions[2].flagged = false;
		expect(pass?.positions).toEqual([0, 2]);
		expect(stepPass(pass!, 1)).toEqual({ filter: 'flagged', positions: [0, 2], at: 1 });
	});
});

describe('hasExamTools', () => {
	it.each([
		['practice', false],
		['review', false],
		['checkpoint', true],
		['capstone', true]
	] as const)('is %s -> %s', (mode, expected) => {
		expect(hasExamTools(mode)).toBe(expected);
	});
});

describe('hasQuestionList', () => {
	it.each([
		['practice', true],
		['review', false],
		['checkpoint', true],
		['capstone', true]
	] as const)('is %s -> %s', (mode, expected) => {
		expect(hasQuestionList(mode)).toBe(expected);
	});

	it('is false for review', () => {
		expect(hasQuestionList('review')).toBe(false);
	});
});
