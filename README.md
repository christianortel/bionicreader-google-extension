# AnchorRead

A privacy-first Chrome extension for reading articles, selected passages, social posts and local documents. It emphasizes word beginnings on the page and offers a separate Reader with adjustable typography.

**Version 1.1.0** is prepared for Chrome Web Store review.

- [Install and use the extension](anchorread/README.md)
- [Privacy policy](anchorread/PRIVACY.md)
- [Submission notes](anchorread/STORE_SUBMISSION.md)
- [Report an issue](https://github.com/christianortel/bionicreader-google-extension/issues)

## Try it locally

Open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the [anchorread](anchorread/) directory. Pin the book icon, open a new webpage and try Focus Mode. Existing tabs may need refreshing after an update.

## Develop and verify

The unpacked extension includes its runtime dependencies. For the browser tests and ZIP packaging install the pinned development tools from the repository root.

```powershell
npm ci --prefix tooling --ignore-scripts
npm --prefix tooling exec -- playwright install chromium
npm --prefix anchorread test
npm --prefix anchorread run package
npm --prefix anchorread run test:browser
node tooling/artwork.mjs
```

See [developer notes](anchorread/README.md#developer-notes) for browser coverage, live checks and dependency updates.
