# Initial verification — December 4, 2026

## Automated checks

19 tests cover personal policy rejection, exact owner/destination checks, pagination and repeated cursors, malformed records, immutable entry/preferences writes, created timestamps, saved entry rendering, failed-save draft preservation, in-flight draft locking, idempotent lost-response retries and failed-preference preservation. TypeScript, production build and formatting checks run locally.

## Chrome

Connected Chrome DevTools could not start because its profile was already in use; CUA Chrome was unavailable. Used the Playwright skill with an isolated installed Chrome instance instead. A browser-only route supplied a synthetic OAuth session and simulated XRPC responses; no bypass or demo session is shipped in the application.

Verified: add a block using the real shared composer, write title/Markdown, preview bold text, return to writing, save, display saved entry and original creation timestamp, select from list, start a fresh entry, change light/dark preferences, return to list. Observed 16 simulated calls, all under `/xrpc/com.atproto.space.*`. At 390×844, no horizontal overflow. Desktop at 1440×1000. Live OAuth and real PDS persistence/unauthorized-read rejection remain unverified.

## Visual comparison

Concept: `docs/design-concept.png` (1488×1056). Inspected concept and desktop/mobile Chrome screenshots with `view_image`. Desktop browser used 1440×1000 rather than exact native size.

| Point | Result / intentional deviation |
| --- | --- |
| Palette | Warm parchment, umber text, moss actions retained; no raster paper texture. |
| Layout | Three-column navigation/list/writing surface retained; mobile stacks naturally. |
| Typography | Serif wordmark, titles and journal prose; sans controls and timestamps. |
| Spacing | Open writing surface, thin dividers, quiet rows, anchored save action retained. |
| Composer | Existing shared block editor retained in place of concept's invented inline toolbar. |
| Copy/data | Actual empty/sign-in states replace concept sample entries; helper/privacy copy added to explain real behavior. Core labels retained. |
| Assets | No decorative raster assets shipped; code-native UI. |

Fixed OAuth handle-resolver initialization and Tailwind scanning of shared editor styles. Removed redundant post-save fetch so a failed refresh cannot encourage a duplicate entry. Reviewed above-the-fold copy: only the intentional empty/sign-in/privacy/editor adaptations listed above. Visual direction verified with those explicit differences; no clipped or overflowing controls observed.

## Production gate

Publish/resolve schemas, host OAuth metadata and security headers, resolve/review dependency advisories, complete live acceptance with a Spaces-capable PDS, and independently verify unauthenticated and other-account read denial before trusting real journal content to the app.
