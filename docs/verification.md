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

## Separate landing and login — December 4, 2026

Public `/` now has an editorial landing page; `/login/` contains only the ATProto sign-in form; `/journal/` restores the session and verifies the personal Space before showing the original journal layout. Root OAuth redirects remain compatible with existing metadata. Error recovery bypasses stale restored sessions when explicitly reauthorizing. Callback initialization is cached to avoid consuming an OAuth code twice under StrictMode.

37 application tests plus two metadata tests cover the journal, real composer, public landing links, no-shell signed-out gate, login and failed-session recovery, normalized handle submission, callback success/error, and StrictMode callback URL cleanup. TypeScript, formatting and static Next export pass. All three routes are static files; there is no backend.

Chrome verified landing → login, handle entry, direct signed-out journal → login, back-home navigation and mobile rendering with no JavaScript page errors or horizontal overflow. No real authorization was submitted. Compared `docs/landing-concept.png` against desktop/mobile captures with `view_image`: headline/copy, open hero/three-column layout, parchment/moss palette, serif/sans hierarchy, CTA contrast, dividers and spacing. Desktop checked at the concept's 1488×1056 native size; mobile at 390×844. The existing typeset flourish replaces the concept's botanical illustration intentionally, avoiding a new raster decoration. Login extends the same design system without journal chrome. Above-the-fold copy matches the concept except that intentional flourish.

Fixed the landing CTA foreground after visual review. Original authenticated layout retained; new shell guards and session-return behavior are covered by component tests. Live PDS and authorization acceptance prerequisites remain unchanged.

## Typography scale — December 4, 2026

The requested smaller typography supersedes the original concept's oversized type. Shared CSS tokens now use 1rem body/controls, 2rem headings, and a maximum 4rem desktop landing headline; the mobile headline is 2rem. Secondary captions are .875rem. Font sizing respects the browser's root preference. Removed obsolete inline-login welcome styles and allowed the journal header to wrap.

Chrome on the static build measured body, buttons, inputs and labels at 16px, headings at 32px, desktop display at 64px, and mobile display at 32px under default browser settings. Landing/login inspected at 1440×1000 and 390×844 without horizontal overflow. Journal/editor typography and header wrapping were checked using a temporary DOM style probe with the actual CSS, not a live signed-in session. Screenshots inspected with `view_image`; copy, palette and page structure retained. All 39 existing tests, formatting and static build including TypeScript pass. No new application behavior or storage change.

## Dark mode and login refinements — December 4, 2026

Public pages now follow the system color scheme on first paint and offer an accessible light/dark toggle. Client-side navigation shares the current choice. Public choices are ephemeral; no theme data is written to browser storage or cookies. Saved signed-in appearance preferences remain in the personal Space; an absent snapshot preserves the system/current theme rather than forcing light. Journal settings apply a preference only after its private write succeeds.

Dark tokens cover page/paper surfaces, text, borders, errors, inputs and auth gates. Tailwind's dark variant follows the explicit document theme, so a manual light choice also works while the OS is dark. A small prepaint script adopts the system scheme without a theme backend. Login field, submit and home link use Title Case. Login brand/tagline align horizontally with wrapping on narrow screens; landing feature text is centered.

46 application tests plus two metadata tests pass, with system defaults/changes, shared overrides, absent/saved/failed private preferences and toggle accessibility covered. Chrome verified the callback-error page in both modes at1222×854, client navigation preserving the public theme, system-default reset on reload, centered feature text at675×854 and no horizontal overflow at390×844. Screenshots inspected with `view_image`. No real OAuth or journal writes performed; signed-in preference behavior is tested with mocked private storage. TypeScript, formatting and static build pass.

## Geist Serif and neutral tracking — December 4, 2026

The official `geist@1.9.2` Regular serif (round-dot variant) is applied through Next's font integration and one shared site family. Headings, prose, controls, labels, metadata, Markdown and code inherit it. Existing type sizes remain unchanged. Tracking is 0 throughout, including component utility overrides, per the user's final correction. Font kerning uses the normal font-defined pairs. Synthetic weight/style preserves Markdown emphasis because the supplied face is regular weight.

The user permits requests to external font services. The available official package ships local files, so this implementation uses Next's local asset pipeline with the existing font CSP. Chrome confirmed the real Geist face loaded and is the computed family on headings, body, navigation, buttons, footer and login input; final computed tracking is neutral. Desktop 1222×854 and mobile 390×844 rendering checked without overflow, including dark mode. All 48 tests and formatting pass; production static build and TypeScript pass. No storage/auth changes.

## Autosave and settings review — 2026-12-05

- 62 tests pass, including serialized/debounced saves, in-flight edits, stable identity and creation time, partial drafts, explicit clearing, failed-write retries/unload protection, flush-before-navigation, old OAuth consent gating, private destination validation, and the real shared Markdown composer.
- Formatting and production static build (including TypeScript) pass.
- Isolated Chrome used the actual App and Settings components, Geist Serif assets and shared Markdown editor with an in-memory account adapter. No live journal content was written. Repeated autosave edits produce one entry; the editor remains usable. Writing measure is 70ch (~660px in the tested font), toolbar height 46px with centered controls. Settings checked at 1949, 901, 675 and 390px in light/dark: no horizontal overflow, visible select text, normal-width sign-out action.
- Private writes now use com.atproto.space.putRecord after policy verification. Existing sessions without action=update must sign in again. Simultaneous tabs/devices remain last-write-wins; there is no conditional-update API. Network failures retain text in the current tab; it is not backed up in browser storage.

## Consent renewal recovery — 2026-12-05

The reported message was the explicit old-grant gate, not a failed Northsky login response. Refresh preserves existing read/create grants. The recovery action now reads “Return to Sign In”; `/login/?reauth=1` skips stale-session restoration and explicitly passes `prompt: consent` to the SDK so the provider shows fresh permission review. The configured personal Space scope remains unchanged. Regression coverage verifies the prompt and stale-session bypass; all 62 tests, formatting and build pass. Authenticated Northsky browser inspection was blocked by automatic approval review; user consent completion remains manual. Tangled issue commenting remains unavailable until its expired CLI grant is renewed.


## Provider-normalized grant regression — 2026-12-05

The client incorrectly required the literal `authority=self` plus explicit `action=update` in returned token scopes. The official OAuth scope implementation resolves `self` to the account DID at token issuance, so the syntactic check could reject a valid newly authorized session. The check is removed: the session and PDS authorize owner-bound private operations, and exact personal Space policy verification remains unchanged. No public fallback, broader requested scope, or backend was added. Regression tests cover DID authorities, implicit actions, old read/create grants, rejected private writes with retained drafts, and failed policy verification. Returned scope strings are not used as an authorization oracle. Older release notes describing the client scope gate are superseded by this fix.

65 tests, formatting and production build pass. Isolated Chrome with a canonical owner-DID grant verified journal access, autosave and Settings without live private writes.

## Account typeahead — 2026-12-05

Integrated the canonical public `tech.waow.typeahead.searchActors` endpoint through a reusable account-only input. 71 tests, formatting and production build pass. Tests cover query debounce/normalization, no-credential requests, keyboard/pointer selection without premature form submission, Escape/reopening, aborts and late responses, invalid/duplicate results, query caching and rate-limit cooldown. Chrome on the static production build verified keyboard selection, six real service results, Escape dismissal and 390/1222px layouts without horizontal overflow. No OAuth flow was submitted. Journal text fields remain disconnected from public search.

## Flourish favicon and Title Case — 2026-12-05

Replaced the R favicon with a self-contained vector outline of the landing page's ❧ fallback glyph, with light/dark colors and a versioned icon URL to refresh cached favicons. The Geist Serif font does not contain this glyph, so the visible macOS fallback outline was used instead of embedding a font. Browser titles are now Reliquary — Your Private Journal, Sign In — Reliquary, and Your Journal — Reliquary. Login's main heading is A Moment, Just for You; other main headings already used Title Case. User-written titles and prose are unchanged.

## Shared editor package spacing — 2026-12-05

Upgraded to canonical @stygian/markdown-editor 0.1.2, source 07a37c8 on feature/block-spacing-alignment. The fix lives in the package, not Reliquary overrides: active/preview text surfaces have 12px horizontal and 8px vertical inset; grips follow actual first-line metrics, independent of wrapping/full-block height and desktop/mobile target sizes. Package 28 tests/types/lint/build pass. Chrome consumer checks at 1440/390px and preview font sizes 16/32/64 measured a maximum first-line grip error below 0.01px and 12px content inset, including active multiline text. Existing editor behavior and 71 Reliquary tests remain passing. Exact artifact provenance is recorded under vendor; the prior patched artifact remains as historical provenance. No live private test entry was written.

## Signed-in profile card — 2026-12-05

Added avatar, display name and handle beneath sidebar navigation. Public identity loads independently after verified private journal initialization; profile failures never gate the journal. The profile response must match the signed-in DID. Photos prefer the service's public PDS fallback (CDN avatars often lack browser CORS headers), use credential-free/no-referrer fetches, are restricted to bounded raster images, and render through revocable local blob URLs. Journal remote-image blocking and hosting CSP remain unchanged. Missing/failed photos use initials.

83 tests pass, including identity matching, invalid/foreign image URLs, bounded streamed downloads, raster MIME checks, failed profile/image loading, stale-load aborts, object-URL cleanup and card fallbacks. Formatting and production build including TypeScript pass. Chrome with public profile data and an in-memory journal loaded the actual avatar as a blob and checked 1440px desktop, 901×500 short desktop and 390px mobile in light/dark. Sidebar height stayed within the viewport and no horizontal overflow occurred. No private journal records were read or written by the fixture.

## Sidebar and unified editing refinement — 2026-12-05

Moved the journal heading/New Entry action above navigation and the profile card into a fixed bottom footer. Entry rows use a one-line title/snippet, compact creation time, roughly 90px height and 8px vertical gaps. Grid tracks use minmax(0,1fr) so long snippets cannot create internal horizontal overflow. The list scrolls independently while the header and footer stay visible; mobile stacks normally. Canvas and paper dark colors are now #181b16 and #22261e.

Removed the outer Markdown/Preview toggle. The shared editor already supports one active Markdown block with every other block rendered; activating a different block or focusing the title restores the former block's preview. Real-component tests cover switching, formatted rendering, blur and preserved Markdown autosave. Chrome with 20 synthetic entries checked 1460×854, 901×500 and 390×854: heading above tabs, bottom profile fully visible, 8px gaps, 89.6px rows, no sidebar/internal horizontal overflow. Single-block switching and autosave passed. No live private journal data was used.

## Entry management and resizable sidebar — 2026-12-05

Removed the visible Your Journal header and grouped New Entry/All Entries/Settings in one rail. The count is now a list summary so the controls fit even at minimum width. Separators are standalone 1px, zero-radius divs between entries; selection backgrounds retain their own corners.

Each entry has a separate Delete action and named permanent-delete confirmation. Deletion flushes pending saves, verifies the exact personal Space policy and owner-bound record URI, and only removes local state after the PDS succeeds. Refused delete access offers explicit consent renewal; it does not gate journal sign-in. The requested private Space scope adds action=delete.

Backdating edits optional entryDate and orders entries by that value, falling back to createdAt for older records. The actual Created timestamp is retained and remains visible. Date-only empty drafts do not create records or claim to be saved. Sidebar resizing supports pointer capture/cancel, keyboard steps/Home/End and private snapshot persistence; width-saving leaves writing enabled and theme changes preserve width.

117 tests, formatting, TypeScript and build pass. Chrome used the actual storage client against intercepted synthetic private-space responses: confirmed one deletion, verified assigned 2020 date with original 2026 creation time, restored a 488px width after reload, checked 320/560px bounds, same-row controls, straight separators and no overflow at 901×500 or mobile. No live private record was changed.

Published additive schema definitions and independently verified full public values: entry CID bafyreiacixpcmzu2qhbgvsh5clp3ldogdbkx3mn2engimljvbmqg6rjusu; preferences CID bafyreiebr7cqgxqzd2bda7rtwgsx4zsjp4ecq4isytnp7erw5ujxfiwptm. Required fields and existing property definitions were unchanged; Lexicon Garden refreshed both. These records contain only public schemas.
