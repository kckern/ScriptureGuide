// Existing <a> links whose text is a scripture reference (e.g. footnote links
// on scriptures.byu.edu) are left intact; we append a small 🔗 that opens the
// reference on scripture.guide. This avoids nesting anchors or hijacking the
// page's own links.

import { toSlug } from 'scripture-guide';
import { versionAt, versionAfterQuote, versionUrl, versionChip, versionFromHref, versionSlug } from './version.js';

export const MARK = 'data-sg-reflinked';

// External-link glyph (svg/link.svg), inlined with currentColor so it inherits
// the link colour and adapts to light/dark. Sized via CSS (.sg_reflink svg).
const ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M10.0002 5H8.2002C7.08009 5 6.51962 5 6.0918 5.21799C5.71547 5.40973 5.40973 5.71547 ' +
  '5.21799 6.0918C5 6.51962 5 7.08009 5 8.2002V15.8002C5 16.9203 5 17.4801 5.21799 17.9079C5.40973 ' +
  '18.2842 5.71547 18.5905 6.0918 18.7822C6.5192 19 7.07899 19 8.19691 19H15.8031C16.921 19 17.48 19 ' +
  '17.9074 18.7822C18.2837 18.5905 18.5905 18.2839 18.7822 17.9076C19 17.4802 19 16.921 19 15.8031V14M20 ' +
  '9V4M20 4H15M20 4L13 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
  'stroke-linejoin="round"/></svg>';

// Chain-link glyph for the icon that keeps a site's original link after we take the link over.
const ORIGINAL_LINK_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
  '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

// Build the icon element without innerHTML (Trusted-Types/CSP safe), falling
// back to a text glyph if SVG parsing is unavailable.
function makeIcon(doc, svgSource = ICON_SVG) {
  try {
    const parsed = new DOMParser().parseFromString(svgSource, 'image/svg+xml');
    const svg = parsed.documentElement;
    if (svg && svg.nodeName.toLowerCase() === 'svg' && !svg.querySelector('parsererror')) {
      return doc.importNode(svg, true);
    }
  } catch (e) { /* fall through */ }
  const span = doc.createElement('span');
  span.textContent = '🔗'; // 🔗
  return span;
}

// Link text that is only a chapter and verse ("40:8", "132:15-23, 29, 37", "12:13ff."). Sites that link each
// citation separately write "Isa 9:6-7; 40:8", so such a link takes its book from the link before it.
const BARE_CHAPTER_VERSE = /^\s*\d{1,3}:\d{1,3}(?:\s*[-\u2013\u2014]\s*\d{1,3})?(?:\s*,\s*\d{1,3}(?:\s*[-\u2013\u2014]\s*\d{1,3})?)*(?:\s*ff?\b)?[\s.,;)]*$/;
export function isBareChapterVerse(text) {
  return typeof text === 'string' && BARE_CHAPTER_VERSE.test(text);
}

// "12:13ff." ("and following") is read as 12:13 when parsing; the badge keeps the text as written.
export function withoutFollowing(text) {
  return text.trim().replace(/\s*ff?\b\.?(?=[\s,;)]*$)/, '');
}

// The book of a parsed reference: "Doctrine and Covenants 76:21" -> "Doctrine and Covenants".
export function bookOf(ref) {
  const m = /^(.*\D)\s+\d+(?::.*)?$/.exec((ref || '').trim());
  return m ? m[1].trim() : null;
}

// Is this an <a> worth checking: has a digit and a letter (cheap pre-filter),
// isn't one of our own elements, isn't already handled, and is short enough to
// be a reference rather than a paragraph. A bare chapter:verse link is a candidate
// too; collectAnchorGroups keeps it only when it continues a run.
export function isAnchorCandidate(a) {
  if (!a || a.tagName !== 'A') return false;
  if (a.classList.contains('sg_autolink') || a.classList.contains('sg_reflink') ||
      a.classList.contains('sg_origlink')) return false;
  if (a.hasAttribute(MARK)) return false;
  const t = a.textContent;
  if (!t || t.length > 60 || !/\d/.test(t)) return false;
  return /[A-Za-z]/.test(t) || isBareChapterVerse(t);
}

// Candidate anchors within `root`, including `root` itself when it is an anchor
// (querySelectorAll only returns descendants).
export function collectAnchorCandidates(root) {
  const out = isAnchorCandidate(root) ? [root] : [];
  for (const a of root.querySelectorAll('a')) if (isAnchorCandidate(a)) out.push(a);
  return out;
}

// True when anchor `b` follows anchor `a` with nothing between them but joiner
// text — ";", ",", "and", whitespace — so they read as one citation
// ("D&C 28:7; D&C 64:5"). An element in the gap breaks the run unless it only
// wraps joiner text (josephlied.com writes "<span>&nbsp;</span>"); so does a
// different parent.
const JOINER_GAP = /^[\s;,]*(?:and\b[\s;,]*)?$/i;
function adjacentByJoiner(a, b) {
  let n = a.nextSibling;
  let gap = '';
  while (n && n !== b) {
    if (n.nodeType === 3) gap += n.nodeValue;
    else if (n.nodeType === 1 && !n.firstElementChild && n.tagName !== 'A') gap += n.textContent;
    else return false; // a link or nested markup between -> not a plain run
    n = n.nextSibling;
  }
  if (n !== b) return false; // b is not a following sibling of a
  return JOINER_GAP.test(gap);
}

// Group candidate anchors into runs of back-to-back references separated only
// by joiners. Each run gets a single 🔗 (after its last anchor). Returns an
// array of arrays (singletons for lone references). A bare chapter:verse link
// with no named reference before it in its run has no book, so it is dropped.
export function collectAnchorGroups(root) {
  const anchors = collectAnchorCandidates(root);
  const groups = [];
  let i = 0;
  while (i < anchors.length) {
    const group = [anchors[i]];
    while (i + 1 < anchors.length && adjacentByJoiner(anchors[i], anchors[i + 1])) {
      group.push(anchors[++i]);
    }
    while (group.length && isBareChapterVerse(group[0].textContent)) group.shift();
    if (group.length) groups.push(group);
    i++;
  }
  return groups;
}

// Given an anchor and the references detected in its text, append one 🔗 that
// links to scripture.guide for all of them. Returns the created element (or
// null if there was nothing to link).
export function annotateAnchor(anchor, matches) {
  if (!matches || !matches.length) return null;
  // Idempotence is based on an existing 🔗 sibling, NOT the MARK attribute:
  // the caller (processGroup) marks every anchor in a run before annotating the
  // last one, so a MARK check here would always bail and never append.
  const next = anchor.nextElementSibling;
  if (next && next.classList && next.classList.contains('sg_reflink')) return null;
  anchor.setAttribute(MARK, 'true');

  const ref = matches.map((m) => m.ref).join('; ');
  const doc = anchor.ownerDocument;
  const link = doc.createElement('a');
  link.className = 'sg_reflink';
  link.setAttribute('href', 'https://scripture.guide/' + toSlug(ref));
  link.setAttribute('target', '_blank');
  link.setAttribute('rel', 'noopener noreferrer');
  link.setAttribute('title', 'Open ' + ref + ' in Scripture Guide');
  link.setAttribute('aria-label', 'Open ' + ref + ' in Scripture Guide');
  link.appendChild(makeIcon(anchor.ownerDocument));
  anchor.insertAdjacentElement('afterend', link);
  return link;
}

// A link whose whole text is one reference ("Acts 4:12", "(John 3:16).") can be taken over.
// Anything else in the link text (prose, a second reference) leaves the link alone.
const LEADING = /^[\s([{"'\u201c\u2018\u2014\u2013-]*$/;
const TRAILING = /^[\s)\]}.,;:"'\u201d\u2019\u2014\u2013-]*$/;
export function isWholeReference(text, match) {
  if (!match || typeof text !== 'string') return false;
  return LEADING.test(text.slice(0, match.start)) && TRAILING.test(text.slice(match.end));
}

// The site's link becomes one of our badges to scripture.guide. The site's original destination
// is kept as a small chain-link icon; a run of taken-over links shares one stack of those icons
// after the run (see stackOriginals). The replaced nodes are kept so removeAllReflinks can put
// them back.
// our badge -> { parts: the site's nodes it replaced, in order; originals: icon links; refs }
const takeovers = new WeakMap();

function originalIcon(anchor, ref) {
  const doc = anchor.ownerDocument;
  const label = 'Open the original link for ' + (ref || anchor.textContent.trim());
  const original = doc.createElement('a');
  original.className = 'sg_origlink';
  original.setAttribute('href', anchor.getAttribute('href') || '');
  if (anchor.hasAttribute('target')) original.setAttribute('target', anchor.getAttribute('target'));
  if (anchor.hasAttribute('rel')) original.setAttribute('rel', anchor.getAttribute('rel'));
  original.setAttribute('title', label);
  original.setAttribute('aria-label', label);
  original.appendChild(makeIcon(doc, ORIGINAL_LINK_SVG));
  return original;
}

export function takeOverAnchor(anchor, match, { stack = false } = {}) {
  const doc = anchor.ownerDocument;
  const text = anchor.textContent;
  const ref = match.ref || text.trim();
  const badge = doc.createElement('a');
  badge.className = 'sg_autolink sg_takeover';
  badge.textContent = text;
  badge.setAttribute('href', 'https://scripture.guide/' + toSlug(ref));
  badge.setAttribute('target', '_blank');
  badge.setAttribute('rel', 'noopener noreferrer');

  const original = originalIcon(anchor, match.ref);
  anchor.replaceWith(badge);
  if (!stack) badge.after(original);
  takeovers.set(badge, { parts: [anchor], originals: [original], refs: [ref],
    linkVersions: [versionFromHref(anchor.getAttribute('href') || '')] });
  return badge;
}

// Fold a continuation link ("40:8" after "Isa 9:6-7") and the joiner before it into `badge`, so
// "Isa 9:6-7; 40:8" is one link to both. `ref` is the continuation's own reference, without
// the book ("40:8"). Returns false (and changes nothing) unless the link follows the badge with
// only joiner nodes between.
export function extendTakeover(badge, anchor, ref, fullRef) {
  const t = takeovers.get(badge);
  if (!t) return false;
  const gap = [];
  let n = badge.nextSibling;
  while (n && n !== anchor) { gap.push(n); n = n.nextSibling; }
  if (n !== anchor) return false;
  badge.textContent += gap.map((g) => g.textContent).join('') + anchor.textContent;
  for (const g of gap) g.remove();
  t.parts.push(...gap, anchor);
  t.originals.push(originalIcon(anchor, fullRef));
  t.refs.push(ref);
  t.linkVersions.push(versionFromHref(anchor.getAttribute('href') || ''));
  anchor.remove();
  const combined = t.refs.join('; ');
  badge.setAttribute('href', 'https://scripture.guide/' + toSlug(combined));
  badge.setAttribute('title', combined);
  badge.classList.add('sg_merged');
  return true;
}

// A version named in the text right after a badge ("James 2:13</a>, NASB") moves into the
// badge and sets the translation of its link; one after a quotation that follows the badge
// ('Rom 11:29</a>: "..." (NASB)') sets the translation only. Returns true when either did.
export function absorbVersion(badge) {
  const t = takeovers.get(badge);
  const next = badge.nextSibling;
  if (!t || !next || next.nodeType !== 3) return false;
  const version = versionAt(next.nodeValue);
  if (!version) {
    const quoted = versionAfterQuote(next.nodeValue);
    if (!quoted) return false;
    badge.setAttribute('href', versionUrl(quoted.slug, toSlug(t.refs.join('; '))));
    return true;
  }
  const taken = next.nodeValue.slice(0, version.length);
  const rest = next.nodeValue.slice(version.length);
  badge.appendChild(versionChip(badge.ownerDocument, version.name));
  const kept = badge.ownerDocument.createTextNode(taken);
  t.parts.push(kept); // put back on removal
  if (rest) next.nodeValue = rest; else next.remove();
  badge.setAttribute('href', versionUrl(version.slug, toSlug(t.refs.join('; '))));
  return true;
}

// With no version in the text, the version the site's own links opened (biblegateway
// "?version=NASB") picks the translation and shows as the chip. Every link folded into the badge
// must name the same version; a mix, or any link without one, leaves the default.
export function applyLinkVersion(badge) {
  const t = takeovers.get(badge);
  if (!t || badge.querySelector('.sg_version')) return false;
  const name = t.linkVersions[0];
  if (!name || t.linkVersions.some((v) => v !== name)) return false;
  badge.appendChild(versionChip(badge.ownerDocument, name));
  badge.setAttribute('href', versionUrl(versionSlug(name), toSlug(t.refs.join('; '))));
  return true;
}

// Put the original-link icons of a run's badges together, overlapping, right after `after`
// (the run's last element). A single icon goes in on its own.
export function stackOriginals(badges, after) {
  const originals = badges.map((b) => takeovers.get(b)).filter(Boolean).flatMap((t) => t.originals);
  if (!originals.length || !after) return null;
  if (originals.length === 1) { after.after(originals[0]); return originals[0]; }
  const stack = after.ownerDocument.createElement('span');
  stack.className = 'sg_origstack';
  for (const o of originals) stack.appendChild(o);
  after.after(stack);
  return stack;
}

export function removeAllReflinks(root) {
  for (const badge of [...root.querySelectorAll('a.sg_takeover')]) {
    const t = takeovers.get(badge);
    if (!t) continue;
    for (const o of t.originals) o.remove();
    badge.replaceWith(...t.parts);
  }
  for (const el of [...root.querySelectorAll('.sg_origstack')]) el.remove();
  for (const el of [...root.querySelectorAll('a.sg_reflink')]) el.remove();
  for (const a of [...root.querySelectorAll('[' + MARK + ']')]) a.removeAttribute(MARK);
}
