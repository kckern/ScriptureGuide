import { versionAt, versionAfterQuote } from '../../src/content/version.js';
import { annotateTextNode } from '../../src/content/annotate.js';
import { takeOverAnchor, absorbVersion, removeAllReflinks } from '../../src/content/footnotes.js';

describe('versionAt', () => {
  test.each([
    [', NASB). God', 'nasb', 6],
    [' NIV and', 'niv', 4],
    [' (ESV) says', 'esv', 6],
    [', NASB95;', 'nasb', 8],
    [' NIrV', 'nirv', 5],
  ])('%j -> %s', (text, slug, length) => {
    expect(versionAt(text)).toMatchObject({ slug, length });
  });

  test.each([', net gain', ' web page', ', NASA', ' NIVA', '; NASB', ' (ESV', 'NASB'])('%j is not a version', (text) => {
    expect(versionAt(text)).toBeNull();
  });
});

describe('version in plain text', () => {
  test('joins the badge and opens that translation', () => {
    document.body.innerHTML = '<p>x</p>';
    const p = document.querySelector('p');
    const text = '"For judgment" (James 2:13, NASB). God';
    p.firstChild.nodeValue = text;
    const start = text.indexOf('James');
    const { links } = annotateTextNode(p.firstChild, [{ start, end: start + 10, ref: 'James 2:13' }]);
    expect(links[0].firstChild.nodeValue).toBe('James 2:13');
    expect(links[0].querySelector('.sg_version').textContent).toBe('NASB');
    expect(links[0].getAttribute('href')).toBe('https://scripture.guide/nasb/james.2.13');
    expect(p.textContent).toBe('"For judgment" (James 2:13NASB). God');
    require('../../src/content/annotate.js').removeAllAnnotations(document.body);
    expect(p.textContent).toBe(text);
  });

  test('a reference with no version is unchanged', () => {
    document.body.innerHTML = '<p>x</p>';
    const p = document.querySelector('p');
    p.firstChild.nodeValue = 'see John 3:16, net of it';
    const { links } = annotateTextNode(p.firstChild, [{ start: 4, end: 13, ref: 'John 3:16' }]);
    expect(links[0].textContent).toBe('John 3:16');
    expect(links[0].getAttribute('href')).toBe('https://scripture.guide/john.3.16');
  });
});

describe('version after a taken-over link', () => {
  test('moves into the badge, and comes back out on removal', () => {
    document.body.innerHTML = '<p>(<a href="/j">James 2:13</a>, NASB). God</p>';
    const b = takeOverAnchor(document.querySelector('a'), { ref: 'James 2:13' });
    b.nextSibling.remove(); // the icon placed right after; absorb runs before icons in the real flow
    expect(absorbVersion(b)).toBe(true);
    expect(b.firstChild.nodeValue).toBe('James 2:13');
    expect(b.querySelector('.sg_version').textContent).toBe('NASB');
    expect(b.getAttribute('href')).toBe('https://scripture.guide/nasb/james.2.13');
    expect(document.querySelector('p').textContent).toBe('(James 2:13NASB). God');
    removeAllReflinks(document);
    expect(document.querySelector('p').textContent).toBe('(James 2:13, NASB). God');
    expect(document.querySelector('p a').getAttribute('href')).toBe('/j');
  });
});

describe('versionAfterQuote', () => {
  test.each([
    [', \u201cDo not quench the Spirit. Do not despise prophecies, but test everything; hold fast what is good\u201d (ESV). I say', 'esv'],
    [': "for the gifts and calling of God are irrevocable" (NASB).\u00a0If this', 'nasb'],
    [' "Jesus wept." (KJV)', 'kjv'],
  ])('%j -> %s', (text, slug) => {
    expect(versionAfterQuote(text).slug).toBe(slug);
  });

  test.each([
    ['. He said "hello" (ESV)'],                         // the quote does not open right after
    [', "an open quote never closed (ESV)'],
    [', "quoted" and then later (ESV)'],                  // version not right after the quote
    [', "' + 'x'.repeat(700) + '" (ESV)'],               // too long to be the verse
    [', "quoted" (NASA)'],
  ])('%j -> null', (text) => {
    expect(versionAfterQuote(text)).toBeNull();
  });
});

test('plain text: the quote stays outside the badge, the link opens the version', () => {
  document.body.innerHTML = '<p>x</p>';
  const p = document.querySelector('p');
  const text = 'Paul tells us in 1 Thessalonians 5:19\u201321, \u201cDo not quench the Spirit.\u201d (ESV). I say';
  p.firstChild.nodeValue = text;
  const start = text.indexOf('1 Thess');
  const end = text.indexOf(',', start);
  const { links } = annotateTextNode(p.firstChild, [{ start, end, ref: '1 Thessalonians 5:19-21' }]);
  expect(links[0].textContent).toBe('1 Thessalonians 5:19\u201321');
  expect(links[0].getAttribute('href')).toBe('https://scripture.guide/esv/1.thessalonians.5.19-21');
  expect(p.textContent).toBe(text);
});

test('a bracketed version becomes the chip, and removal restores the brackets', () => {
  document.body.innerHTML = '<p>x</p>';
  const p = document.querySelector('p');
  p.firstChild.nodeValue = 'see John 3:16 (ESV) here';
  const { links } = annotateTextNode(p.firstChild, [{ start: 4, end: 13, ref: 'John 3:16' }]);
  expect(links[0].firstChild.nodeValue).toBe('John 3:16');
  expect(links[0].querySelector('.sg_version').textContent).toBe('ESV');
  expect(p.textContent).toBe('see John 3:16ESV here');
  require('../../src/content/annotate.js').removeAllAnnotations(document.body);
  expect(p.textContent).toBe('see John 3:16 (ESV) here');
});
