import { versionAt, versionAfterQuote, versionFromHref } from '../../src/content/version.js';
import { annotateTextNode } from '../../src/content/annotate.js';
import { takeOverAnchor, absorbVersion, applyLinkVersion, extendTakeover, removeAllReflinks } from '../../src/content/footnotes.js';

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

describe('versionFromHref', () => {
  test.each([
    ['https://www.biblegateway.com/passage/?search=James%202:14-26;&version=NASB', 'NASB'],
    ['https://www.biblegateway.com/passage/?search=John+3:16&version=esv;niv', 'ESV'],
    ['https://www.bible.com/bible/111/JHN.3.16.NIV', 'NIV'],
    ['https://biblehub.com/nasb/james/2-13.htm', 'NASB'],
    ['https://www.esv.org/John+3:16/', 'ESV'],
  ])('%s -> %s', (href, name) => {
    expect(versionFromHref(href)).toBe(name);
  });

  test.each([
    'https://www.biblegateway.com/passage/?search=Psalm+12%3A6-7&version=KJV',  // the default
    'https://www.biblegateway.com/passage/?search=Psalm+12',                    // none named
    'https://www.biblegateway.com/passage/?search=Psalm+12&version=XYZ',         // not one we serve
    'https://www.churchofjesuschrist.org/study/scriptures/dc-testament/dc/76?lang=eng',
    'not a url ::',
  ])('%s -> null', (href) => {
    expect(versionFromHref(href)).toBeNull();
  });
});

describe('version from the site link', () => {
  test('a badge opens the version its link named, with the chip', () => {
    document.body.innerHTML = '<p>(<a href="https://www.biblegateway.com/passage/?search=Mal+2:16&version=NASB">Mal 2:16</a>)</p>';
    const b = takeOverAnchor(document.querySelector('a'), { ref: 'Malachi 2:16' }, { stack: true });
    expect(applyLinkVersion(b)).toBe(true);
    expect(b.getAttribute('href')).toBe('https://scripture.guide/nasb/malachi.2.16');
    expect(b.querySelector('.sg_version').textContent).toBe('NASB');
  });

  test('merged links with different versions keep the default', () => {
    document.body.innerHTML = '<p><a href="https://www.biblegateway.com/?version=NASB">Mal 2:16</a>; ' +
      '<a href="https://www.biblegateway.com/?version=KJV">3:1</a></p>';
    const [a1, a2] = document.querySelectorAll('a');
    const b = takeOverAnchor(a1, { ref: 'Malachi 2:16' }, { stack: true });
    extendTakeover(b, a2, '3:1', 'Malachi 3:1');
    expect(applyLinkVersion(b)).toBe(false);
    expect(b.getAttribute('href')).toBe('https://scripture.guide/malachi.2.16;3.1');
  });

  test('a version written in the text wins', () => {
    document.body.innerHTML = '<p><a href="https://www.biblegateway.com/?version=NIV">James 2:13</a>, NASB</p>';
    const b = takeOverAnchor(document.querySelector('a'), { ref: 'James 2:13' }, { stack: true });
    absorbVersion(b);
    expect(applyLinkVersion(b)).toBe(false);
    expect(b.getAttribute('href')).toBe('https://scripture.guide/nasb/james.2.13');
  });
});
