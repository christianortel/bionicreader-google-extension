# AnchorRead 1.1.0

AnchorRead adds visual emphasis to the beginnings of words. Reader Mode provides a separate, customizable reading view. Reading comfort is individual, and the extension makes no medical or speed guarantees.

## Install

1. Download or clone the repository.
2. In Chrome 140 or newer, open `chrome://extensions`.
3. Enable Developer mode and click **Load unpacked**.
4. Select the `anchorread` directory containing the manifest.
5. Pin the book icon and open a new tab. Refresh existing webpages after extension updates.

## Reading modes

- **Focus Mode** applies to the current page. Toggle it off to restore the original text. Alt+Shift+F also toggles Focus where Chrome allows the shortcut.
- **Reader Mode** opens a selection or extracted article. Try Alt+Shift+R or right-click a selection and choose **Read selection in AnchorRead**. Chrome shortcuts can be reassigned at `chrome://extensions/shortcuts`.
- **Open file** accepts a document through the picker or drag and drop. **Paste text** works with passages copied from other apps and restricted viewers.
- Reader supports heading navigation, clean copy, light, paper and dark themes, a progress bar, reading ruler, font controls and returning to the source. Text remains selectable.

## Preferences

Settings includes an interactive preview. Change the strength, minimum word length, maximum emphasized characters and weight. Skip numbers, links, capitals or code-like tokens. Reader has its own font, size, line height and column width controls. Presets apply a starting configuration.

| Preset | Style |
| --- | --- |
| Calm Focus | Balanced spacing and emphasis |
| Attention Focus | Stronger anchors and a ruler |
| Deep Reading | Wider spacing and lighter emphasis |
| Skim Mode | Compact spacing and heavier emphasis |
| Dyslexia-Friendly Style | Larger Verdana-based typography and a ruler |
| Night Reading | Dark background |

Conservative coverage targets semantic reading elements. Balanced adds prose in article and discussion containers, including social captions. Broad checks longer passages in other containers. The scanner skips forms, interactive controls, editors, code and ordinary tables. Hacker News headline links have a dedicated exception. Some open shadow roots and same-origin frames are supported. Dynamic text is processed in batches. Book-length pages use viewport-based formatting.

Focus is off by default. Always on and Never on rules include subdomains. The most specific rule wins. Returning a site to Default removes its explicit rule. Rules govern inline formatting. Reader remains available independently. Version 1.0 could set global activation when toggling a single page. The upgrade resets that legacy flag while keeping explicit site rules.

## Files and limits

| Format | Reading behavior |
| --- | --- |
| PDF | Selectable text only. Choose a local file or use a local PDF tab with Chrome file access. Download online PDFs first. Up to 400 pages. |
| TXT, Markdown, HTML | Plain text, including Markdown punctuation. HTML is reduced to text. |
| DOCX | Main document paragraphs. Complex layout, headers and embedded objects may be omitted. |
| XLSX | Stored values from visible sheets, up to 32 sheets and 256 columns. No calculation or editing. Dates may appear as numbers. |
| CSV, TSV | Delimited rows with quoted values preserved. |

The picker accepts up to 25 MB, with a 3 MB limit for text inputs and additional limits on expanded Office XML. Reading sessions are capped at 400,000 text characters and share Chrome's session storage quota. Split large files or select a shorter passage. Password-protected files, scanned images, canvas editors, closed shadow roots and cross-origin iframe content have limited or no direct support. Large or unusual pages may need a selection or manual paste. Formatting can change line wrapping. For a site that rebuilds its own text, turn off Focus and refresh if necessary.

## Privacy

[Read the privacy policy](PRIVACY.md). Settings and rules are local. Reader sessions use per-tab memory storage. The reader omits remote media and opens source links only on request. No analytics, remote processing, accounts or cloud sync.

## Release QA

- Try a clean install and reload an existing install. Check global preferences, explicit site rules, a subdomain override, keyboard shortcuts and reset.
- Toggle Focus repeatedly on an article, a documentation page and a feed. Check selection, links, scroll, editors, forms, tables, code and newly appended text. Try navigation away and back.
- Exercise the popup and settings with keyboard only, at increased zoom and in dark mode. Check the Reader outline, progress, ruler, appearance, copy and original-page controls.
- Open two Readers, refresh both and verify separate content. Close one and confirm its session key is removed. Verify session clearing and restart behavior.
- Try all listed file types, malformed files, protected PDFs, restricted pages and paste. Inspect extension requests for unexpected external resources.
- Review the packaged build, privacy policy, store assets and disclosures together. Test the installed store version again after review.

## Developer notes

Chrome loads the checked-in extension directly. No runtime install, CDN or server is needed. The tooling directory outside this folder contains pinned packaging and test dependencies. See the root README for commands. The browser test loads the extracted distribution ZIP into temporary Chromium and uses local fixtures. It writes screenshots to output/playwright. Run `node tooling/live.mjs` separately from the repository root for a signed-out network smoke test. It reports counts and errors, without recording page text. Results depend on availability, consent screens and regional blocking.

Run `node tooling/vendor.mjs` after a dependency update to refresh the packaged Mozilla Readability, PDF.js, Papa Parse and Lucide assets and licenses. PDF.js runs locally with scripting and WebAssembly decoding disabled. Office ZIP entries use bounded browser decompression. The ZIP includes only manifest, runtime source, vendor libraries, icons and privacy policy.

A default anchor turns `reading` into `<strong class="ar-anchor">rea</strong>ding`. Unicode segmentation keeps graphemes intact. Connected Arabic and Syriac words are left unchanged.
