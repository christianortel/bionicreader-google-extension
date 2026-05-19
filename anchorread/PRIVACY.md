# AnchorRead Privacy

AnchorRead is designed as a local-first Chrome Extension.

## What AnchorRead Does Not Collect

- No account is required.
- No analytics are included.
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
- Temporary Reader Mode payload for a local file you choose to import.

The temporary Reader Mode payload is used so the extension page can display extracted content. It stays in local extension storage and is not sent to a server.

## Limited Use

AnchorRead uses page text, selected text, and imported local file text only to provide the user-facing reading features described in the extension. AnchorRead does not use this information for advertising, profiling, analytics, resale, or transfer to third parties.

## Clearing Local Data

You can clear local extension data through Chrome by removing the extension or clearing site and extension storage from Chrome settings.

## Future Features

Future optional cloud features, if ever added, must require clear opt-in.
