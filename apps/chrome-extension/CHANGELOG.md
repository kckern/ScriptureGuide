# scripture-guide-chrome-extension

## 2.2.13

### Patch Changes

- 3b92b00: A badge that replaces a site's link opens the version that link named (biblegateway "version=NASB", bible.com, biblehub, esv.org), shown as the chip.

## 2.2.12

### Patch Changes

- 28a3674: The version after a reference shows as a small outlined chip inside the badge ("James 2:13 NASB"), in place of the comma or brackets around it.

## 2.2.11

### Patch Changes

- 9b4550a: A run of linked citations becomes one badge. A Bible version after a reference ("James 2:13, NASB", "(ESV)" after a quoted verse) opens that translation. Badges and icon stacks no longer make a line taller.

## 2.2.10

### Patch Changes

- 0dad9cf: A range end written with only the digits that change reads as the full range: "Eph 3:20-1" is 3:20-21 and "Ps 119:105-12" is 105-112. It expands only when the end is shorter than the start and the verse exists, so "Gen 1:9-1" and "Eph 3:20-5" stay as the first verse.
- Updated dependencies [0dad9cf]
  - scripture-guide@1.1.8

## 2.2.9

### Patch Changes

- 5db4072: A linked citation and the bare links that continue it ("Isa 9:6-7; 40:8") become one Scripture Guide link.

## 2.2.8

### Patch Changes

- eeec228: A run of separately linked citations ("Isa 9:6-7; 40:8") now links the bare "40:8" with the book from the link before it. The site's own links for a run collect into one stack of icons at the end of the run.

## 2.2.7

### Patch Changes

- 6fe28a3: References inside post titles and previews now link on Reddit and other sites that wrap a whole card in one link. Product titles on shopping pages are skipped.
- Updated dependencies [6fe28a3]
  - scripture-guide@1.1.7

## 2.2.6

### Patch Changes

- 7e7cba4: Product names like "Gen2" or "Rev 3.0" are no longer turned into Bible links.
- Updated dependencies [7e7cba4]
  - scripture-guide@1.1.6

## 2.2.5

### Patch Changes

- 097f605: Fewer false links: headlines like "Wood Is 4,300 Years Old" no longer turn "Is 4,300" into an Isaiah reference.
- Updated dependencies [097f605]
  - scripture-guide@1.1.5

## 2.2.4

### Patch Changes

- e589401: References in lists and ranges written with dashes like "Ex 20:1−17" are linked correctly.
- Updated dependencies [e589401]
  - scripture-guide@1.1.4

## 2.2.3

### Patch Changes

- e1b16d0: Fewer false links: labels like "L3" or "lu 3" are no longer badged as scripture, while "L 3:16", "Lk 21" and "Luke 3" still are.

## 2.2.2

### Patch Changes

- c000fcf: Clicked reference badges no longer show a blue focus ring; keyboard focus shows a thin brown outline instead.

## 2.2.1

### Patch Changes

- f5013a0: A badge that reaches the end of a line moves to the next line whole instead of breaking into two open-ended pieces.

## 2.2.0

### Minor Changes

- 1f25f2c: Reference badges use the Goudy Scripture font, the same typeface as scripture.guide.

## 2.1.1

### Patch Changes

- 16c8a72: A link on the page whose whole text is a scripture reference (for example jw.org's "Acts 4:12") now becomes a Scripture Guide badge, with a small chain-link icon after it that keeps the site's original link. Before, these were only marked by a faint icon and looked as if they had not been detected. Links with other words in them keep the icon. Turning the extension off for a site restores the original links.

## 2.1.0

### Minor Changes

- 5377bbb: Pages no longer freeze while references are detected. Text is parsed in chunks of at most 2 KB in the background service worker, with a fallback to the page thread. A page that is still too heavy switches to simpler detection, then pauses, with a "‖" badge and a Resume button in the popup, and the site starts lighter on later visits for a week. Text far down the page is parsed as it nears the screen, and text that keeps changing is re-parsed at most every 3 seconds. The `sg` address-bar keyword now searches scripture.guide when the text is not a reference, and Enter opens in the current tab (Alt+Enter for a new one).

### Patch Changes

- c3f9263: Rebuild on scripture-guide 1.0.98, picking up the 1.0.94-1.0.98 detection fixes (fewer prose false positives, implied chapter:verse binding).
- 06aabc2: Build scripture.guide links with `toSlug` from scripture-guide instead of a local copy.
- Updated dependencies [06aabc2]
- Updated dependencies [0dad274]
- Updated dependencies [39be84c]
- Updated dependencies [0dc442a]
- Updated dependencies [21a4fa3]
  - scripture-guide@1.1.0
