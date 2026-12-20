import { checkBlank, checkEnum, isEssayId, ratingToAttempt, suggest } from './check';

describe('essay checks', () => {
  it('blank: same word with or without diacritics, hamza or «ال»', () => {
    expect(checkBlank('اقامة', 'إقامة')).toBe(true);
    expect(checkBlank(' الإقامة ', 'إقامة')).toBe(true);
    expect(checkBlank('امتناعا', 'امتناعاً')).toBe(true);
    expect(checkBlank('107', '107')).toBe(true);
    expect(checkBlank('تقديم', 'إقامة')).toBe(false);
    expect(checkBlank('', 'إقامة')).toBe(false);
  });

  it('enum: finds the points written, in any order and wording', () => {
    const points = ['الأوراق المتفق عليها', 'السندات الرسمية', 'السندات العادية المعترف بها', 'الاستكتاب أمام المحكمة'];
    expect(checkEnum('السندات الرسمية\nالاستكتاب\nالاوراق المتفق عليها', points)).toEqual([true, true, false, false]);
    expect(checkEnum('الاوراق المتفق عليها، السندات الرسمية، السندات العادية المعترف بها، الاستكتاب امام المحكمة', points)).toEqual([true, true, true, true]);
    // one line cannot count for two points
    expect(checkEnum('السندات', ['السندات الرسمية', 'السندات العادية']).filter(Boolean)).toHaveLength(1);
    expect(checkEnum('', points)).toEqual([false, false, false, false]);
  });

  it('suggested rating and how it is stored', () => {
    expect(suggest([true, true])).toBe('knew');
    expect(suggest([true, false])).toBe('partial');
    expect(suggest([true, false, false])).toBe('no');
    expect(ratingToAttempt('knew')).toEqual({ chosen: 0, correct: true });
    expect(ratingToAttempt('partial')).toEqual({ chosen: 1, correct: false });
    expect(isEssayId('ithbat:3:e2')).toBe(true);
    expect(isEssayId('ithbat:abc123')).toBe(false);
  });
});
