# Reliquary

A quiet, private journal powered by ATProto personal Spaces. Next.js App Router + TypeScript + shadcn/ui + Tailwind CSS 4, with the existing `@stygian/markdown-editor` composer vendored with provenance. Next exports static frontend assets and the browser talks directly to the PDS. No application backend is needed; any future backend must use Go functions in a container.

## Run

Node 22.12+ (or 24+) and npm:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000 in Chrome. The public landing lives at `/`, sign-in at `/login/`, and the authenticated journal at `/journal/`. Signed-out journal visits redirect to login before rendering journal content. Use the numeric loopback address for OAuth. Sign in with an ATProto handle; no account password is collected by Reliquary.

```sh
npm test
npm run typecheck
npm run format:check
npm run build
```

## Data and privacy

Entry titles, Markdown bodies, creation times and appearance preferences live only in an owner-bound personal Space. The client checks its exact personal policy before each operation, rejects unexpected destinations and never falls back to a public repository. All pages of entries are loaded and sorted newest first. Entries autosave after a short typing pause and remain editable. Saves use a stable record identity, preserve creation timestamps, and serialize writes within this tab. Navigation waits for pending writes; failed saves retain writing with a retry action and unload warning. Simultaneous tabs or devices use last-write-wins because Spaces does not provide conditional updates. Preferences use immutable snapshots. Entries can be backdated through a separate assigned date while their real creation timestamps remain unchanged. Deletion asks for confirmation, waits for pending saves and removes only the owner-bound private record. Existing sessions may need renewed private delete consent. The PDS authorizes each operation; provider-normalized OAuth scope strings do not gate journal access. Sessions without update access can still read their journal, and refused saves retain writing with a visible retry state.

Unsaved writing lives in tab memory and is lost on close after a warning. No journal content is stored in localStorage or IndexedDB. The OAuth SDK uses browser storage for authorization sessions and identity caches; these are authentication infrastructure, not journal content/preferences. No analytics, external fonts, image uploads, or remote Markdown images. CSP blocks external image fetches. External links open only through user interaction, with a no-referrer policy.

Spaces protect against public access; **they are not end-to-end encrypted**. The PDS operator and authorized apps remain trusted. Use a trusted Spaces-capable PDS. Do not treat local simulated tests as proof of live privacy.

## Deployment and live testing

The app is live at https://reliquary.at in the Vercel `reliquary` project (Sam Clemente's Team). The `at.reliquary.*` schemas are published and `_lexicon.reliquary.at` delegates to the publisher DID. See [live deployment evidence](docs/live-deployment-2026-12-04.md) for deployment IDs, CIDs and acceptance results. Follow [the Lexicon and OAuth setup](lexicons/README.md) when provisioning another environment. Never publish journal content while publishing schemas.

`next.config.ts` uses `output: "export"`; `npm run build` creates `out/`. `vercel.json` uses the static hosting preset (`framework: null`) and serves that output and applies CSP, no-referrer and framing protections. OAuth returns to `/` for compatibility, then continues to `/journal/`; callback failures return to `/login/` with a recoverable error. There are no API routes, Server Actions, middleware, journal proxies or deployed Node/Go backend processes. Next and Node are build/development tools only. Any future backend must be Go functions packaged in a container for Vercel.

Set `RELIQUARY_ORIGIN` to the exact public HTTPS origin at build time, or let Vercel supply its deployment-specific `VERCEL_URL`. `scripts/oauth-metadata.mjs` generates `/oauth-client-metadata.json` into `public/` before Next exports it. This contains only public app registration, never journal content or user preferences. With neither variable, local builds omit that file; loopback OAuth still works. Set the origin separately per environment so preview metadata matches its own URL. Production has `RELIQUARY_ORIGIN=https://reliquary.at`; use that canonical domain for sign-in, because other aliases do not match its OAuth metadata.

The original shared Markdown composer remains intact, with shadcn Button, Input, Field, NativeSelect, Alert and Empty components. Warm paper and evening themes map to semantic Tailwind tokens. The Markdown image resolver returns an empty URL so remote images remain blocked even during local development; hosting CSP adds another layer.

## Verification and limitations

See [verification](docs/verification.md). Authenticated journal opening, owner-only Space policy and anonymous read denial are verified live; entry/preference round trips and other-account denial remain outstanding. npm currently reports transitive advisories through the ATProto OAuth SDK's Zod 3 dependency; a major-version override would break its API and has not been forced. Resolve/review before production. Dependencies are locked for reproducibility.

## Appearance

The public pages follow the system light/dark setting and offer a header toggle. That choice is held only in the current client session and resets to the system on a full reload. Signed-in journal appearance is saved through the toolbar or Settings to the private ATProto Space. With no saved preference, the system/current theme is retained. No theme preferences are stored in browser storage or cookies.

Typography uses official Geist Serif Regular throughout, with zero tracking, responsive sizes and Title Case interface headings. The official font package is served through Next's local font asset pipeline.

At 768px and wider, the sidebar opens alongside the editor by default. Toggle it from the toolbar to give the editor more room. Below 768px, All Entries opens a full-page list. Return to Entry or Escape restores the current draft.

Account inputs use [typeahead.waow.tech](https://typeahead.waow.tech/llms.txt) for public handle/display-name suggestions. The reusable `AccountInput` currently serves sign-in, with keyboard/pointer selection, debouncing, aborting stale queries, bounded in-memory caching and rate-limit cooldown. Manual handles and DIDs still work when search fails. Search requests omit credentials and referrers; suggestion rows do not load profile images. Journal titles and bodies are never sent to this search service.

The signed-in sidebar profile card loads public identity metadata independently from journal access. It shows the account photo, display name and handle, with initials when the photo is missing or fails. Photos use a CORS-compatible public PDS blob URL where available and are fetched without credentials or referrers, limited to 2MiB raster images, displayed through a temporary blob URL and revoked on account changes/unmount. The journal's remote-image resolver and hosting image CSP remain unchanged. Profile service failures never block the composer.

The sidebar groups entries by month, with New Entry above the list and Settings beside the account card. Select the date above the entry title to edit it. Journal Options shows the original creation time. A draggable divider and arrow/Home/End keys resize it from 320–560px on desktop. Width preferences save in the private Space and restore on reload. The composer uses the shared editor's per-block editing: inactive blocks remain rendered, only the selected block exposes Markdown, and blur restores its preview. There is no page-wide Preview mode. Dark mode uses a deeper canvas and paper palette.

## License

MIT © [Sam Clemente](https://samclemente.me) — see [LICENSE](LICENSE).
