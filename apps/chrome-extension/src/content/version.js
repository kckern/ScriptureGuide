// A Bible version named right after a reference ("James 2:13, NASB", "John 3:16 (ESV)") picks
// the translation scripture.guide opens: /nasb/james.2.13. Abbreviations are matched in capitals
// only, as citations write them, so prose words ("net", "web") never match.

// Written abbreviation -> scripture.guide version slug (licenses/<ID>.yml)
const VERSIONS = {
  AMP: 'amp', AMPC: 'ampc', ASV: 'asv', CEB: 'ceb', CEV: 'cev', CSB: 'csb', ERV: 'erv',
  ESV: 'esv', GNT: 'gnt', GNV: 'gnv', GW: 'gw', HCSB: 'hcsb', ICB: 'icb', JST: 'jst',
  KJ21: 'kj21', KJV: 'kjv', MEV: 'mev', MSG: 'msg', NASB: 'nasb', NASB95: 'nasb',
  NASB1995: 'nasb', NASB2020: 'nasb', NET: 'net', NIRV: 'nirv', NIrV: 'nirv', NIV: 'niv',
  NKJV: 'nkjv', NLT: 'nlt', NLV: 'nlv', NOG: 'nog', NRSV: 'nrsv', NWT: 'nwt', RSV: 'rsv',
  TLB: 'tlb', TLV: 'tlv', WEB: 'web', WYC: 'wyc'
};
const NAMES = Object.keys(VERSIONS).sort((a, b) => b.length - a.length).join('|');
// ", NASB" or " NASB", or " (NASB)" with its closing bracket
const AFTER = new RegExp('^(?:\\s*,\\s*|\\s+)(' + NAMES + ')(?![\\w])|^\\s*\\(\\s*(' + NAMES + ')\\s*\\)');

// The version named at the start of `text`: { slug, length } (length of the text it covers),
// or null.
export function versionAt(text) {
  const m = AFTER.exec(text || '');
  if (!m) return null;
  const name = m[1] || m[2];
  return { slug: VERSIONS[name], name, length: m[0].length };
}

// The small chip naming the version inside a badge: "James 2:13 [NASB]". The comma or brackets
// around the version are dropped; the badge keeps the text as written for restoring.
export function versionChip(doc, name) {
  const chip = doc.createElement('span');
  chip.className = 'sg_version';
  chip.textContent = name;
  return chip;
}

// A quotation right after the reference, then the version in brackets:
// 1 Thess 5:19-21, "Do not quench the Spirit..." (ESV). The quote must open within a few
// characters of the reference and close within QUOTE_MAX characters. Returns { slug } or null;
// the version text is left where it is, outside the badge.
const QUOTE_MAX = 600;
const OPEN = /^[\s,:]{0,3}(["\u201c\u2018'])/;
const CLOSE = { '"': /"/, '\u201c': /\u201d|"/, '\u2018': /\u2019/, "'": /'(?![a-z])/ };
const BRACKETED = new RegExp('^[\\s.,;:!?]*\\(\\s*(' + NAMES + ')\\s*\\)');
export function versionAfterQuote(text) {
  const open = OPEN.exec(text || '');
  if (!open) return null;
  const body = text.slice(open[0].length, open[0].length + QUOTE_MAX);
  const close = CLOSE[open[1]].exec(body);
  if (!close) return null;
  const rest = body.slice(close.index + close[0].length);
  const v = BRACKETED.exec(rest);
  if (!v) return null;
  return { slug: VERSIONS[v[1]], end: open[0].length + close.index + close[0].length + v[0].length };
}

export function versionUrl(slug, refSlug) {
  return 'https://scripture.guide/' + (slug ? slug + '/' : '') + refSlug;
}

// The version a site's own link opens, read from its URL: biblegateway "?version=NASB",
// bible.com ".../JHN.3.16.NIV", biblehub "/nasb/...", esv.org. Returns the abbreviation
// ("NASB") or null. KJV, the default, counts as none.
const BY_LOWER = Object.fromEntries(Object.keys(VERSIONS).map((k) => [k.toLowerCase(), k]));
export function versionFromHref(href) {
  let url;
  try { url = new URL(href, 'https://example.invalid/'); } catch (e) { return null; }
  const host = url.hostname.replace(/^www\./, '');
  let name = null;
  if (host === 'biblegateway.com') name = (url.searchParams.get('version') || '').split(/[;,]/)[0];
  else if (host === 'bible.com') name = (/\.([A-Za-z][A-Za-z0-9]*)$/.exec(url.pathname) || [])[1];
  else if (host === 'biblehub.com') name = url.pathname.split('/')[1];
  else if (host === 'esv.org') name = 'ESV';
  const key = name && BY_LOWER[name.trim().toLowerCase()];
  return key && VERSIONS[key] !== 'kjv' ? key : null;
}

export function versionSlug(name) {
  return VERSIONS[name] || null;
}
