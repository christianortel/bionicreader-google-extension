# AnchorRead

AnchorRead is a privacy-first focus-reading Chrome Extension that turns long web pages into cleaner, calmer, easier-to-follow reading experiences.

Current release candidate: `1.0.0`

Approved positioning line:

> A privacy-first focus-reading layer that makes long web pages feel cleaner, calmer, and easier to follow.

## What AnchorRead Does

- Adds focus typography with bold anchors to readable webpage text.
- Offers an inline Focus Mode for normal webpages.
- Supports longer caption and comment text on social pages such as Instagram while avoiding obvious controls.
- Provides a distraction-free Reader Mode.
- Opens local text-based PDFs in Reader Mode when Chrome allows file URL access.
- Imports local TXT, Markdown, HTML text, DOCX, and basic XLSX files into Reader Mode.
- Includes presets, typography controls, progress display, and site rules.
- Processes readable text locally in your browser.

## What AnchorRead Does Not Claim

AnchorRead does not claim that everyone will read faster. It does not claim medical benefits, and it does not claim to treat any health, vision, learning, or cognitive condition.

## Privacy First

AnchorRead processes text locally in your browser. Page content is never sent to a server.

This MVP has no account system, no analytics, no backend, no tracking, and no remote API calls.

## MVP Features

- Manifest V3 Chrome Extension.
- Popup control panel.
- Inline Focus Mode with safe DOM scanning.
- Page restore when Focus Mode is disabled.
- Reader Mode extension page.
- Local file import page for supported text and Office files.
- Options page with persistent local settings.
- Presets for different reading preferences.
- Allowlist and blocklist site rules.
- Local-only storage.

## Installation

1. Download or clone the repo.
2. Open Chrome.
3. Go to `chrome://extensions`.
4. Enable Developer Mode.
5. Click Load unpacked.
6. Select the `anchorread` folder.
7. Pin the extension.

## How To Use

Open a normal article, blog post, documentation page, or similar webpage. Click the AnchorRead extension icon, then choose Enable Focus Mode to apply bold anchors inline. Choose Disable Focus Mode to restore the page.

Use Open Reader Mode to extract readable page content into AnchorRead's clean reading view. Selecting text before opening Reader Mode uses the selected text as the source.

Use Open Local File to import supported local files into Reader Mode. Supported release-candidate file types are TXT, Markdown, HTML text, DOCX, and basic XLSX sheet text.

## Settings Overview

- Anchor strength controls how much of each eligible word is bolded.
- Minimum word length and maximum anchor characters keep anchors restrained.
- Typography controls adjust font size, line height, paragraph width, and font family.
- Reader controls include theme, progress, and reading ruler.
- Site rules let you always enable or never enable AnchorRead on specific domains.
- Compatibility mode controls scanning breadth:
  - Conservative: article-style content only.
  - Balanced: article content plus conservative social captions/comments.
  - Broad site coverage: expands long-text scanning for harder sites while still skipping obvious controls and editors.

## Presets Overview

- Calm Focus: balanced anchors for everyday reading.
- Attention Focus: stronger anchors with a guided ruler option.
- Deep Reading: gentler anchors and wider spacing.
- Skim Mode: stronger anchors for scanning dense pages.
- Dyslexia-Friendly Style: larger text, wide spacing, and a readability-oriented font stack.
- Night Reading: dark theme for lower-light reading.

## Manual QA Checklist

1. Load extension unpacked in Chrome.
2. Popup opens.
3. Popup looks polished.
4. Enable Focus Mode on a normal article.
5. Paragraph text receives bold anchors.
6. Headings inside article can receive anchors.
7. Navigation is not transformed.
8. Buttons are not transformed.
9. Forms are not transformed.
10. Code blocks are not transformed.
11. Tables are not transformed by default.
12. Disable Focus Mode restores the page.
13. Repeated toggling does not double-bold text.
14. Wikipedia-like page works.
15. Blog/news page works.
16. Documentation page works without damaging code blocks.
17. Reader Mode opens.
18. Reader Mode extracts title and article content.
19. Reader Mode progress bar works.
20. Reader Mode controls work.
21. Settings persist after reload.
22. Presets apply correctly.
23. Allowlist/blocklist works.
24. Unsupported pages show a friendly message.
25. No network requests are made for page content.
26. Local text-based PDFs open in Reader Mode.
27. Local PDFs show a useful file access message if Chrome file URL access is disabled.
28. Instagram-style captions and longer comments receive anchors without transforming post buttons or navigation.
29. Local TXT, Markdown, HTML text, DOCX, and basic XLSX files open in Reader Mode.

## Known Limitations

- Reader Mode uses a lightweight extraction approach, so some complex sites may need selected text fallback.
- Social feed support is conservative. Very short captions, usernames, counts, and toolbar labels are intentionally skipped.
- PDF Reader Mode supports local text-based PDFs only. Scanned, image-only, and remote web PDFs need future support.
- XLSX support is a readable sheet text/table view, not spreadsheet editing.
- Inline Focus Mode cannot modify Chrome's built-in PDF viewer.
- EPUB, mobile, Safari, and cloud sync are outside this MVP.
- Chrome restricted pages cannot run extension content scripts.
- Local file pages require Chrome file URL access permission.

## Roadmap

- Better extraction heuristics.
- Import and export settings.
- Per-site typography overrides.
- Optional keyboard shortcuts.
- More reader themes.
- Optional cloud features only with clear opt-in.

## Developer Notes

The extension uses vanilla JavaScript, HTML, and CSS with no build step. Content scripts do safe text-node replacement using DOM APIs and keep an in-memory registry for restoration. Settings are stored with `chrome.storage.local`.

Release-candidate support includes local Office file parsing through browser-local ZIP/XML extraction. Office files are not uploaded anywhere.

Run release checks:

```powershell
node .\tests\run-tests.mjs
```

Create a Chrome Web Store upload ZIP:

```powershell
.\scripts\package.ps1
```

Core transformation examples:

- `reading` becomes `<strong class="ar-anchor">rea</strong>ding`
- `customizable` becomes `<strong class="ar-anchor">custo</strong>mizable`
- `email@example.com` remains unchanged
- `https://example.com` remains unchanged
- `2026` remains unchanged when number skipping is enabled
