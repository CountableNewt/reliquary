# Initial verification — December 4, 2026

## Automated checks

21 application tests cover personal policy rejection, exact owner/destination checks, pagination and repeated cursors, malformed records, immutable entry/preferences writes, created timestamps, saved entry rendering, failed-save draft preservation, in-flight draft locking, idempotent lost-response retries and failed-preference preservation. Two additional Node tests validate public OAuth metadata origins and scopes (23 tests total). TypeScript, production static Next.js build and formatting checks pass. The real shared composer is tested with the final shadcn controls, including Markdown preview/save and remote-image suppression.

## Chrome

Connected Chrome DevTools could not start because its profile was already in use; CUA Chrome was unavailable. Used the Playwright skill with an isolated installed Chrome instance instead. Before the stack migration, a browser-only route supplied a synthetic OAuth session and simulated XRPC responses; no bypass or demo session is shipped in the application.

Verified: add a block using the real shared composer, write title/Markdown, preview bold text, return to writing, save, display saved entry and original creation timestamp, select from list, start a fresh entry, change light/dark preferences, return to list. Observed 16 simulated calls, all under `/xrpc/com.atproto.space.*`. At 390×844, no horizontal overflow. Desktop at 1440×1000. Live OAuth and real PDS persistence/unauthorized-read rejection remain unverified.

After migration, Chrome loaded the actual production Next.js static export (no server runtime) with the production CSP applied to its document response by the test harness. Verified hydration, shadcn input/button presence and handle editing at 1440×1000 and 390×844, no JavaScript page errors and no horizontal overflow. The final shared-composer workflow is covered by integration tests against the real editor and mocked personal storage. Live PDS acceptance remains outstanding.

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

## Stack and hosting

Next.js 16.5 App Router, official shadcn/ui Radix components and Tailwind CSS 4/PostCSS. Next uses Webpack because Turbopack worker ports are unavailable in this environment. Both routes (`/` and `/_not-found`) export static assets into `out/`. No Next API routes, server actions, Go services or container backend are deployed. Journal OAuth/XRPC runs only in the browser. Origin-bound OAuth metadata is generated during the build; security headers live in `vercel.json`. Production metadata generation was tested with a synthetic origin, then removed by the final local build with no origin configured.

## Production gate

Publish/resolve schemas, host OAuth metadata and security headers, resolve/review dependency advisories, complete live acceptance with a Spaces-capable PDS, and independently verify unauthenticated and other-account read denial before trusting real journal content to the app.
