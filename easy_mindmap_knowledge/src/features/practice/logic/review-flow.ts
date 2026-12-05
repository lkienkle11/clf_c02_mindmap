/** Filters offered on the review page. */
export type ReviewFilter = 'all' | 'unanswered' | 'flagged';

/** A review pass: a frozen list of question positions and the index inside it. */
export interface ReviewPass {
	filter: ReviewFilter | 'single';
	positions: readonly number[];
	at: number;
}

/** The review page opens only when every question has an answer. */
export function canOpenReview(questions: readonly { selected: string[] }[]): boolean {
	return questions.every((q) => q.selected.length > 0);
}

/** How many questions still have no answer. */
export function remainingCount(questions: readonly { selected: string[] }[]): number {
	return questions.filter((q) => q.selected.length === 0).length;
}

/** Positions (indexes in question order) that match the review filter. */
export function filterPositions(
	questions: readonly { selected: string[]; flagged: boolean }[],
	filter: ReviewFilter
): number[] {
	const positions: number[] = [];
	questions.forEach((q, position) => {
		const keep =
			filter === 'all' ||
			(filter === 'unanswered' && q.selected.length === 0) ||
			(filter === 'flagged' && q.flagged);
		if (keep) positions.push(position);
	});
	return positions;
}

/** Starts a pass on a copy of the positions, so later changes to the questions do not reorder it. */
export function startPass(
	positions: number[],
	filter: ReviewFilter | 'single',
	startAt = 0
): ReviewPass | null {
	if (positions.length === 0) return null;
	const copy = Object.freeze([...positions]);
	const at = Math.min(Math.max(startAt, 0), copy.length - 1);
	return { filter, positions: copy, at };
}

/** Moves one item inside the pass. Past the last item it returns 'back-to-review'; before the first it stays put. */
export function stepPass(pass: ReviewPass, delta: 1 | -1): ReviewPass | 'back-to-review' {
	const next = pass.at + delta;
	if (next >= pass.positions.length) return 'back-to-review';
	return { ...pass, at: Math.max(next, 0) };
}

/** Checkpoint and Capstone show the flag, highlight and draw tools. */
export function hasExamTools(mode: 'practice' | 'review' | 'checkpoint' | 'capstone'): boolean {
	return mode === 'checkpoint' || mode === 'capstone';
}

/** Every mode except the daily review has the question list dialog. */
export function hasQuestionList(mode: 'practice' | 'review' | 'checkpoint' | 'capstone'): boolean {
	return mode !== 'review';
}
