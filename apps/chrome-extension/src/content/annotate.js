// Text-node splitting: replace a text node with a DocumentFragment where each
// detected reference span becomes an <a class="sg_autolink">, and the text
// between/around spans stays as plain text nodes. Never touches innerHTML, so
// sibling nodes, event listeners, and HTML-special characters are preserved.

import { toSlug } from 'scripture-guide';
import { versionAt, versionAfterQuote, versionUrl, versionChip } from './version.js';

// matches: [{ start, end, text, ref, verse_ids }] with offsets into
// textNode.nodeValue. `processed` (a WeakSet) records the plain text nodes we
// create so the scanner won't re-examine them.
// The text a badge replaced, when it differs from what the badge shows (a version chip).
const ORIGINAL_TEXT = 'data-sg-text';

export function annotateTextNode(textNode, matches, processed) {
  const parent = textNode.parentNode;
  if (!parent || !matches || !matches.length) return { links: [] };

  const doc = textNode.ownerDocument;
  const text = textNode.nodeValue;
  const frag = doc.createDocumentFragment();
  const links = [];
  const inAnchor = !!(parent.closest && parent.closest('a'));
  let cursor = 0;

  const addText = (str) => {
    if (!str) return;
    const t = doc.createTextNode(str);
    if (processed) processed.add(t);
    frag.appendChild(t);
  };

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    if (m.start < cursor || m.end > text.length || m.end <= m.start) continue; // overlap/bounds guard
    addText(text.slice(cursor, m.start));
    // A version named right after the reference ("James 2:13, NASB") joins the badge and picks
    // the translation, unless that text belongs to the next reference.
    // A version after a quotation that follows the reference sets the translation only.
    let end = m.end;
    let slug = null;
    const next = matches[i + 1];
    const fits = (len) => !next || m.end + len <= next.start;
    const version = versionAt(text.slice(m.end));
    if (version && fits(version.length)) { end = m.end + version.length; slug = version.slug; }
    else {
      const quoted = versionAfterQuote(text.slice(m.end));
      if (quoted && fits(quoted.end)) slug = quoted.slug;
    }
    const label = text.slice(m.start, m.end);
    const url = versionUrl(slug, toSlug(m.ref || label));
    let a;
    if (inAnchor) {
      // An <a> cannot nest in an <a>. The click handler in index.js opens data-href.
      a = doc.createElement('span');
      a.className = 'sg_autolink sg_inlink';
      a.setAttribute('role', 'link');
      a.setAttribute('tabindex', '0');
      a.setAttribute('data-href', url);
      a.textContent = label;
    } else {
      a = doc.createElement('a');
      a.className = 'sg_autolink';
      a.textContent = label;
      a.setAttribute('href', url);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
    if (end > m.end) {
      a.appendChild(versionChip(doc, version.name));
      a.setAttribute(ORIGINAL_TEXT, text.slice(m.start, end));
    }
    frag.appendChild(a);
    links.push(a);
    cursor = end;
  }
  addText(text.slice(cursor));

  parent.replaceChild(frag, textNode);
  return { links };
}

// Undo all annotations under `root`, restoring plain text (used when a site is
// disabled live). Merges the resulting adjacent text nodes.
export function removeAllAnnotations(root) {
  // Badges that replaced a site's own link are restored by removeAllReflinks instead
  const links = [...root.querySelectorAll('.sg_autolink:not(.sg_takeover)')];
  for (const a of links) {
    const parent = a.parentNode;
    if (!parent) continue;
    const original = a.getAttribute(ORIGINAL_TEXT) ?? a.textContent;
    parent.replaceChild(a.ownerDocument.createTextNode(original), a);
    parent.normalize();
  }
}
