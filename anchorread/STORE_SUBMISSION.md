# AnchorRead Chrome Web Store Submission Notes

## Short Description

A privacy-first focus-reading layer for cleaner, calmer web reading.

## Single Purpose

AnchorRead helps users transform readable webpage text and supported local files into a cleaner reading experience with focus typography, Reader Mode, typography controls, presets, and local-only processing.

## Full Description

AnchorRead is a privacy-first focus-reading Chrome Extension that makes long web pages feel cleaner, calmer, and easier to follow.

Use AnchorRead to:

- Enable Focus Mode on readable webpages.
- Apply bold-anchor focus typography to article text, documentation, and longer social captions/comments.
- Open a distraction-free Reader Mode.
- Adjust anchor strength, font size, line height, paragraph width, font family, theme, and reading ruler.
- Use presets such as Calm Focus, Attention Focus, Deep Reading, Skim Mode, Dyslexia-Friendly Style, and Night Reading.
- Open local text-based PDFs and supported local files in Reader Mode.

Privacy:

AnchorRead processes readable text locally in your browser. Page text, selected text, and imported local files are not sent to a server. AnchorRead has no account system, no analytics, no tracking, no backend, and no remote API calls.

Supported local files:

- TXT
- Markdown
- HTML text
- DOCX
- Basic XLSX sheet text
- Local text-based PDFs

Limitations:

- Inline Focus Mode cannot modify Chrome internal pages or Chrome's built-in PDF viewer.
- Scanned or image-only PDFs need future OCR support.
- Spreadsheet support is a readable sheet text view, not spreadsheet editing.

## Permission Justifications

### storage

Used to save local extension settings, presets, site allowlist/blocklist rules, and temporary Reader Mode payloads. Data stays in `chrome.storage.local`.

### activeTab

Used when the user opens the popup to identify and communicate with the current tab for Focus Mode, Reader Mode extraction, and unsupported-page handling.

### Host permission: <all_urls>

Required so the content script can run on user-selected webpages and apply Focus Mode to readable text across sites. AnchorRead does not send page content to any server.

## Data Disclosure Guidance

AnchorRead does not collect, sell, transfer, or remotely process user data. It locally processes page text, selected text, and imported local file text only for the reading features the user invokes.

## Reviewer Test Instructions

1. Load the uploaded extension.
2. Open a normal article or documentation page.
3. Click the AnchorRead toolbar icon.
4. Click Enable Focus Mode and confirm readable text receives bold anchors.
5. Click Disable Focus Mode and confirm the page restores.
6. Open Reader Mode from the popup and confirm article content renders.
7. Test a social site caption or comment with Focus Mode.
8. Open Options and test presets, typography controls, compatibility mode, and site rules.
9. Open Local File and import a TXT, DOCX, or XLSX file.
10. Confirm no account, analytics, or remote service is required.

## Assets Needed Before Submission

- 128x128 icon: included in `assets/icons/icon128.png`.
- Screenshots:
  - Popup
  - Focus Mode on an article
  - Focus Mode on a social caption/comment
  - Reader Mode
  - Options page or local file import
- Public privacy policy URL.
