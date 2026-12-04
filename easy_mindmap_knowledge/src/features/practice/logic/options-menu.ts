import type { HelpMode } from '@/persistence/records';
import { HELP_USES, type HelpRefusal } from './help';

export type MenuItemId = 'knowledge' | 'reveal' | 'eliminate';

export interface OptionsMenuItem {
  id: MenuItemId;
  labelKey: string;
  labelParams?: Record<string, number>;
  uses?: string;
  disabledReasonKey: string | null;
}

const REFUSAL_REASON_KEYS: Record<Exclude<HelpRefusal, 'off'>, string> = {
  noneLeft: 'practice.help.noneLeft',
  revealed: 'practice.help.blockedRevealed',
  noWrong: 'practice.help.noWrong',
  already: 'practice.help.alreadyRevealed',
};

function refusalReasonKey(refusal: HelpRefusal | null, alreadyKey: string): string | null {
  if (refusal === null || refusal === 'off') return null;
  if (refusal === 'already') return alreadyKey;
  return REFUSAL_REASON_KEYS[refusal];
}

/** Build the ordered options-menu items and their disabled reasons for the active question. */
export function optionsMenuItems(input: {
  hideKnowledge: boolean;
  allowReview: boolean;
  isReview: boolean;
  knowledgeTopicId: string | null;
  helpMode: HelpMode;
  revealRefusal: HelpRefusal | null;
  eliminateRefusal: HelpRefusal | null;
  helpLeft: { reveal: number; eliminate: number };
}): OptionsMenuItem[] {
  const items: OptionsMenuItem[] = [];

  if (!input.hideKnowledge) {
    items.push({
      id: 'knowledge',
      labelKey: 'practice.reviewKnowledge',
      disabledReasonKey: !input.allowReview
        ? 'practice.reviewDisabled'
        : input.isReview && input.knowledgeTopicId === null
          ? 'review.noLesson'
          : null,
    });
  }

  if (input.helpMode === 'reveal') {
    items.push({
      id: 'reveal',
      labelKey: 'practice.help.reveal',
      disabledReasonKey: refusalReasonKey(input.revealRefusal, 'practice.help.alreadyRevealed'),
    });
  } else if (input.helpMode === 'powers') {
    items.push(
      {
        id: 'reveal',
        labelKey: 'practice.help.revealShort',
        uses: `${input.helpLeft.reveal}/${HELP_USES}`,
        disabledReasonKey: refusalReasonKey(input.revealRefusal, 'practice.help.alreadyRevealed'),
      },
      {
        id: 'eliminate',
        labelKey: 'practice.help.eliminateShort',
        uses: `${input.helpLeft.eliminate}/${HELP_USES}`,
        disabledReasonKey: refusalReasonKey(input.eliminateRefusal, 'practice.help.alreadyEliminated'),
      },
    );
  }

  return items;
}
