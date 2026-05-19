# AnchorRead Chrome Extension

AnchorRead is a privacy-first focus-reading Chrome Extension that makes long web pages feel cleaner, calmer, and easier to follow.

The extension source lives in [`anchorread/`](anchorread/). The full technical README is here:

[`anchorread/README.md`](anchorread/README.md)

## Current Status

AnchorRead is a working v1.0.0 release-candidate extension. It currently supports:

- Inline Focus Mode for normal readable webpages.
- Bold-anchor focus typography with configurable strength.
- Reader Mode for extracted article content.
- Social caption/comment support on sites such as Instagram and X.
- Local text-based PDF Reader Mode.
- Local file import for TXT, Markdown, HTML text, DOCX, and basic XLSX.
- Presets, typography controls, themes, progress bar, reading ruler, and site rules.
- Local-only processing with no backend, no analytics, and no account system.

## Install For Local Testing

1. Open Chrome.
2. Go to `chrome://extensions`.
3. Enable Developer Mode.
4. Click Load unpacked.
5. Select the `anchorread` folder.
6. Pin AnchorRead.

## Developer Commands

From the `anchorread` folder:

```powershell
node .\tests\run-tests.mjs
```

Create a Chrome Web Store ZIP:

```powershell
.\scripts\package.ps1
```

The generated ZIP is written to `anchorread/dist/` and is ignored by git.

## Privacy

AnchorRead processes readable text locally in the browser. Page content is not sent to a server.

See [`anchorread/PRIVACY.md`](anchorread/PRIVACY.md).

## Store Readiness Notes

Before official Chrome Web Store upload:

- Bump `manifest.json` and `package.json` to `1.0.0`.
- Run the manual QA checklist in [`anchorread/README.md`](anchorread/README.md).
- Prepare screenshots and Chrome Web Store listing copy.
- Use a public privacy policy URL.
