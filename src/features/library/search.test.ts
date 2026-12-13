import { describe, expect, it } from 'vitest';
import { matchesSearchText } from './search';

describe('library search matching', () => {
  it('matches all words regardless of order or intervening words', () => {
    const name = 'Single floating wall shelf';
    expect(matchesSearchText(name, 'Single shelf')).toBe(true);
    expect(matchesSearchText(name, 'shelf single')).toBe(true);
    expect(matchesSearchText(name, 'wall single')).toBe(true);
    expect(matchesSearchText(name, 'shelf wall floating single')).toBe(true);
    expect(matchesSearchText(name, 'single table')).toBe(false);
  });

  it('matches hyphenated or punctuated names with or without punctuation', () => {
    expect(matchesSearchText('Single-shelf', 'single')).toBe(true);
    expect(matchesSearchText('Single-shelf', 'shelf')).toBe(true);
    expect(matchesSearchText('Single-shelf', 'single shelf')).toBe(true);
    expect(matchesSearchText('Single-shelf', 'shelf single')).toBe(true);
    expect(matchesSearchText('Single-shelf', 'single-shelf')).toBe(true);
    expect(matchesSearchText('Single-shelf', 'singleshelf')).toBe(true);
    expect(matchesSearchText('Arch-groove shoe cabinet', 'arch groove')).toBe(true);
    expect(matchesSearchText('Arch-groove shoe cabinet', 'cabinet arch')).toBe(true);
    expect(matchesSearchText('One-arm open-end sofa', 'open arm sofa')).toBe(true);
  });

  it('ignores Vietnamese diacritics and case', () => {
    expect(matchesSearchText('Kệ gỗ 1 tầng treo tường', 'ke go tang')).toBe(true);
    expect(matchesSearchText('Kệ gỗ 1 tầng treo tường', 'tuong ke')).toBe(true);
    expect(matchesSearchText('Đèn thả trần', 'den tran')).toBe(true);
  });

  it('does not join unrelated space-separated words into false positives', () => {
    expect(matchesSearchText('Pic a table', 'cat')).toBe(false);
  });

  it('matches everything when the query is empty or whitespace', () => {
    expect(matchesSearchText('Any furniture', '')).toBe(true);
    expect(matchesSearchText('Any furniture', '   ')).toBe(true);
  });
});
