import { lookupReference, findReferences } from '../../dist/scriptures.mjs';

// "Eph 3:20-1" writes only the end digits that change: 3:20-21. Expanded only when the end is
// shorter than the start, the result moves forward, and the verse exists in that chapter.
describe('lookupReference - elided range ends', () => {
  test.each([
    ['Eph 3:20-1', 'Ephesians 3:20-21'],
    ['D&C 76:50-8, 95', 'Doctrine and Covenants 76:50-58; 76:95'],
    ['Ps 119:105-12', 'Psalms 119:105-112'],
    ['Ps 119:98-2', 'Psalms 119:98-102'],      // rolls over to the next hundred
    ['Gen 1:26-8', 'Genesis 1:26-28'],
    ['Alma 32:21-3', 'Alma 32:21-23'],
  ])('%s -> %s', (input, ref) => {
    expect(lookupReference(input).ref).toBe(ref);
  });

  test.each([
    ['Gen 1:9-1', 'Genesis 1:9'],            // same length, backwards: a typo
    ['Gen 1:20-15', 'Genesis 1:20'],         // same length, backwards: a typo
    ['Eph 3:20-5', 'Ephesians 3:20'],        // 3:25 does not exist
    ['Gen 1:31-2', 'Genesis 1:31'],          // 1:32 does not exist
    ['Ps 23:5-1', 'Psalms 23:5'],            // single-digit start: nothing to elide
  ])('%s stays %s', (input, ref) => {
    expect(lookupReference(input).ref).toBe(ref);
  });

  test('ordinary ranges are unchanged', () => {
    expect(lookupReference('Eph 3:20-21').ref).toBe('Ephesians 3:20-21');
    expect(lookupReference('Gen 1:31-2:3').ref).toBe('Genesis 1:31-2:3');
    expect(lookupReference('Gen 1:1-5, 10').ref).toBe('Genesis 1:1-5; 1:10');
  });

  test('detection keeps the elided text as written and links the full range', () => {
    const [m] = findReferences('see Eph 3:20-1 for this');
    expect(m.text).toBe('Eph 3:20-1');
    expect(m.ref).toBe('Ephesians 3:20-21');
    expect(m.verse_ids.length).toBe(2);
  });
});
