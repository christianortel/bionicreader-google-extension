# AnchorRead 1.1.0

Update the existing AnchorRead draft. Keep the category Accessibility and the language English.

## Summary from manifest

A privacy-first focus-reading layer for cleaner, calmer web reading.

## Store description

AnchorRead adds a bold beginning to words so you can follow a line of text while keeping the original page in view.

Turn on Focus Mode for the current page or set a site to always or never use it. Adjust how much of each word is bold, choose a preset and preview your changes. Choose conservative, balanced or broad coverage for articles, documentation and longer feed posts.

Open Reader Mode for a quieter layout. Jump between headings, adjust the font and spacing, choose a light, paper or dark theme, and follow your place with a reading ruler and progress bar.

Select a passage and right-click to read just those words. You can also paste text or open a local document. AnchorRead reads text from PDFs, DOCX, basic XLSX sheets, CSV, TSV, TXT, Markdown and HTML.

Reading happens on your device. No account, analytics or remote processing. Settings stay in this browser and Reader content is held in memory for the session.

Some sites and browser pages restrict extensions. For very large documents, select a section. PDFs need selectable text. Spreadsheets open as rows of text. Document layout, calculations and images are not reproduced.

## Single purpose

AnchorRead makes web and document text easier to follow with customizable word emphasis and a focused reading view.

## Storage

Saves preferences and site rules in local extension storage. Holds the current reading material separately for each Reader tab in memory using session storage, including across tab refreshes. Clears that session copy when the tab closes.

## Active tab

Identifies the page a user invokes AnchorRead on so the popup can distinguish local PDF files, restricted tabs and ordinary pages and direct reading actions to the selected tab.

## Context menus

Adds a single command for selected text so readers can open just the highlighted passage in AnchorRead.

## Host permissions

Content scripts need HTTP and HTTPS page access to format text, respond to newly loaded passages and apply automatic site rules on user-selected sites. File URL access allows reading local webpages and opening a local text PDF from its tab when the user opts into file access in Chrome. No extension service receives this content.

## Privacy

No remote code. All libraries and icons ship inside the package. The extension processes user-selected material locally. The publisher should verify the disclosures and three limited-use certifications before submission.

[Public policy](https://github.com/christianortel/bionicreader-google-extension/blob/main/anchorread/PRIVACY.md)

## Reviewer instructions

No credentials are needed. Open a Wikipedia article in a fresh tab. Use the toolbar popup to turn Focus Mode on, adjust strength, then turn it off. Select a paragraph and use the context menu to open AnchorRead. Refresh Reader, try the theme, copy and font controls. Open Settings to preview a different preset. Use Open file or Paste text to read a short local text file or a passage. Chrome's internal pages restrict inline formatting. The file picker does not require file URL access.

## Package and artwork

Upload the versioned ZIP from anchorread/dist. Run the packaged browser tests, then `node tooling/artwork.mjs` from the repository root. Use reader, focus, night, settings and import from output/playwright for the five screenshots, promo for the small tile and marquee for the wide tile. Only the extension files and privacy document are packaged. Keep test fixtures and store screenshots outside the ZIP.
