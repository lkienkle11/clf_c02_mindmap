import { describe, expect, it } from 'vitest';
import { optionsMenuItems, type OptionsMenuItem } from './options-menu';

type OptionsMenuInput = Parameters<typeof optionsMenuItems>[0];

const baseInput: OptionsMenuInput = {
  hideKnowledge: false,
  allowReview: true,
  isReview: false,
  knowledgeTopicId: 'iam',
  helpMode: 'off',
  revealRefusal: 'off',
  eliminateRefusal: 'off',
  helpLeft: { reveal: 3, eliminate: 3 },
};

describe('optionsMenuItems', () => {
  it.each<{ name: string; input: Partial<OptionsMenuInput>; want: OptionsMenuItem[] }>([
    {
      name: 'practice with show-answer',
      input: { helpMode: 'reveal', revealRefusal: null },
      want: [
        { id: 'knowledge', labelKey: 'practice.reviewKnowledge', disabledReasonKey: null },
        { id: 'reveal', labelKey: 'practice.help.reveal', disabledReasonKey: null },
      ],
    },
    {
      name: 'practice, review denied, show-answer off',
      input: { allowReview: false, helpMode: 'off' },
      want: [
        { id: 'knowledge', labelKey: 'practice.reviewKnowledge', disabledReasonKey: 'practice.reviewDisabled' },
      ],
    },
    {
      name: 'daily review, topic with no lesson',
      input: { isReview: true, knowledgeTopicId: null, helpMode: 'off' },
      want: [
        { id: 'knowledge', labelKey: 'practice.reviewKnowledge', disabledReasonKey: 'review.noLesson' },
      ],
    },
    {
      name: 'checkpoint powers 3/3',
      input: {
        hideKnowledge: true,
        allowReview: false,
        knowledgeTopicId: null,
        helpMode: 'powers',
        revealRefusal: null,
        eliminateRefusal: null,
        helpLeft: { reveal: 3, eliminate: 3 },
      },
      want: [
        { id: 'reveal', labelKey: 'practice.help.revealShort', uses: '3/3', disabledReasonKey: null },
        { id: 'eliminate', labelKey: 'practice.help.eliminateShort', uses: '3/3', disabledReasonKey: null },
      ],
    },
    {
      name: 'checkpoint powers after reveal on this question',
      input: {
        hideKnowledge: true,
        allowReview: false,
        knowledgeTopicId: null,
        helpMode: 'powers',
        revealRefusal: 'already',
        eliminateRefusal: 'revealed',
        helpLeft: { reveal: 2, eliminate: 3 },
      },
      want: [
        {
          id: 'reveal',
          labelKey: 'practice.help.revealShort',
          uses: '2/3',
          disabledReasonKey: 'practice.help.alreadyRevealed',
        },
        {
          id: 'eliminate',
          labelKey: 'practice.help.eliminateShort',
          uses: '3/3',
          disabledReasonKey: 'practice.help.blockedRevealed',
        },
      ],
    },
    {
      name: 'checkpoint powers with noneLeft, noWrong, and already eliminated',
      input: {
        hideKnowledge: true,
        allowReview: false,
        knowledgeTopicId: null,
        helpMode: 'powers',
        revealRefusal: 'noneLeft',
        eliminateRefusal: 'noWrong',
        helpLeft: { reveal: 0, eliminate: 1 },
      },
      want: [
        {
          id: 'reveal',
          labelKey: 'practice.help.revealShort',
          uses: '0/3',
          disabledReasonKey: 'practice.help.noneLeft',
        },
        {
          id: 'eliminate',
          labelKey: 'practice.help.eliminateShort',
          uses: '1/3',
          disabledReasonKey: 'practice.help.noWrong',
        },
      ],
    },
    {
      name: 'capstone / checkpoint without helps',
      input: { hideKnowledge: true, allowReview: false, knowledgeTopicId: null, helpMode: 'off' },
      want: [],
    },
  ])('$name', ({ input, want }) => {
    expect(optionsMenuItems({ ...baseInput, ...input })).toEqual(want);
  });

  it('gives an already-eliminated refusal its own reason, and keeps the reveal reason for reveal', () => {
    const items = optionsMenuItems({
      ...baseInput,
      hideKnowledge: true,
      allowReview: false,
      knowledgeTopicId: null,
      helpMode: 'powers',
      revealRefusal: 'already',
      eliminateRefusal: 'already',
      helpLeft: { reveal: 2, eliminate: 2 },
    });
    expect(items.find((item) => item.id === 'eliminate')?.disabledReasonKey).toBe(
      'practice.help.alreadyEliminated',
    );
    expect(items.find((item) => item.id === 'reveal')?.disabledReasonKey).toBe('practice.help.alreadyRevealed');
  });
});
