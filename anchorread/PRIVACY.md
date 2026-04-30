# AnchorRead Privacy

AnchorRead is designed as a local-first Chrome Extension.

## What the MVP Does Not Collect

- No account is required.
- No analytics are included in the MVP.
- No page text is collected.
- No browsing history is collected.
- No remote processing is used.
- No data is sold.

## Local Storage

AnchorRead stores settings locally in Chrome using `chrome.storage.local`.

Stored local data may include:

- Reading and typography settings.
- Preset choice.
- Site allowlist and blocklist rules.
- Temporary Reader Mode payload for the page you choose to open in Reader Mode.

The temporary Reader Mode payload is used so the extension page can display extracted content. It stays in local extension storage and is not sent to a server.

## Clearing Local Data

You can clear local extension data through Chrome by removing the extension or clearing site and extension storage from Chrome settings.

## Future Features

Future optional cloud features, if ever added, must require clear opt-in.
