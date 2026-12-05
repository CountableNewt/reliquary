# Autosave and Settings deployment — 2026-12-05

Source `7ed3857` on `feature/private-journal` is deployed to https://reliquary.at through Vercel project `reliquary`, team `sam-clemente-s-team`. Deployment `dpl_14ePYE8rY1JitYeL9N8CbktLudDp` is READY; unique URL https://reliquary-h297sso7c-sam-clemente-s-team.vercel.app.

The release adds private debounced autosave and editable entries, keeps creation timestamps and stable identities, retains failed edits with retry/unload protection, and flushes before navigation. It also applies browser copy feedback, a compact aligned toolbar, 70ch writing width and rebuilt responsive Settings.

62 tests, formatting, TypeScript and production static build pass. Chrome verified the actual components and Geist Serif with an isolated in-memory account at desktop/mobile sizes in light/dark; no live journal test record was written. Live Chrome checks confirm signed-out journal navigation reaches login, updated origin-bound metadata requests only the personal Space (including `action=update`), and no page errors occur.

Existing read/create-only sessions need to sign in again to approve private update access. The app detects this before opening the journal and provides a renewal link. Live autosave to the user's PDS awaits that renewed consent; no credentials were entered by the agent. Simultaneous device/tab edits remain last-write-wins because Spaces has no conditional writes. Failed writing is retained in the current tab, not browser storage.

The final Tangled issue comment could not be posted because the CLI's OAuth refresh returned `invalid_grant`; the implementation progress comment was posted earlier. Git-over-SSH pushes remain successful. This release note retains the completion evidence until the Tangled CLI grant is renewed.

## Fresh-session false rejection fixed

Source `8562518` removes the literal OAuth scope-string gate that rejected provider-normalized owner-DID grants. Owner-bound Space policy checks and PDS authorization remain authoritative. Deployment `dpl_7kcbLhtunuoC1bwwmSYTDpQ1YfSP` is READY at https://reliquary.at (unique URL https://reliquary-1ufyuhtkz-sam-clemente-s-team.vercel.app). This supersedes the earlier instruction that merely renewing consent would clear the client gate.

65 tests, formatting and production build pass. Chrome with a simulated canonical DID grant verified journal opening, autosave and Settings. No live private entry was written, and the user's actual restored session remains for user acceptance. Tangled issue commenting is still blocked by its expired CLI grant; this release note records the regression and fix on the same feature branch.

## Typeahead, favicon, titles and shared editor release

Application source `32c35e8` is READY at https://reliquary.at in deployment `dpl_FRw4PJmZAdWiAmYBAjFHuQUP8SzH` (unique URL https://reliquary-1lh7k5t2m-sam-clemente-s-team.vercel.app). This includes account-only typeahead, the outlined ❧ favicon, Title Case browser/page headings, and the vendored shared editor 0.1.2 fix. The previous waypoint for the public UI changes was `c7d2cb1`, deployment `dpl_B5JChfXsjNTgiRXkcfUUUHC1chkQ`.

Production Chrome checked six real account suggestions, keyboard selection without submitting sign-in, outlined/versioned favicon, and all three browser titles. Local Chrome verified desktop/mobile and first-line editor geometry; 71 app tests and 28 package tests pass, along with formatting, types, lint where configured, and builds. Production assets contain the measured first-line alignment implementation. No live private journal record was written.

The canonical package source is `07a37c86170970466fc78721579151530aa560c2`, reviewed in https://tangled.org/samclemente.me/markdown-editor/pulls/3. Tangled does not expose a native draft flag through the installed CLI, so the review-only PR is titled Draft and explicitly excludes merging/publishing. It is not merged or released to npm. The exact vendored artifact and provenance are committed in Reliquary. The existing unrelated later-block textarea labeling defect is tracked separately in the package's issue #2.

## Signed-in profile card release

Source `b817e4d` is READY at https://reliquary.at in deployment `dpl_8xUpeWkfMVoQNPSogNjm8BDW5BMj` (unique URL https://reliquary-lofsipvbi-sam-clemente-s-team.vercel.app). The sidebar shows the signed-in account's public avatar, display name and handle without blocking journal access. Credential-free public image fetches produce temporary local blob URLs; journal image restrictions and OAuth scopes remain unchanged.

83 app tests, formatting, TypeScript and production build pass. Chrome verified the actual public photo and account details through an isolated in-memory journal, desktop/mobile/short-height layout and theme behavior. Production assets contain the profile component. No private journal content was used by verification.

## Sidebar, block editing and darker theme release

Source `51cc450` is READY at https://reliquary.at in deployment `dpl_J79egqzWjpADzFWWaeR2ZfoRbwwg` (unique URL https://reliquary-i9vh5ww08-sam-clemente-s-team.vercel.app). The heading/action precede tabs, the account card anchors the sidebar footer, and compact entry cards have8px gaps without long-text overflow. The shared block editor always renders; only the active block exposes Markdown, with no separate full-page Preview toggle. Dark canvas/paper are #181b16/#22261e.

85 tests, formatting, TypeScript and production build pass. Isolated Chrome with synthetic entries verified sidebar order/height/scrolling,89.6px cards,8px gaps, one-active-block editing and autosave across desktop/mobile/short viewports. Live Chrome verified the darker theme, and production assets contain the new sidebar markup without the old global toggle. No live private journal data was used by verification.

## Entry management and sidebar resizing release

Source `e1e8e6a` is READY at https://reliquary.at in deployment `dpl_AaXxVrEKeoAmDyNe6GPGXPwENNVd` (unique URL https://reliquary-i4emak2o6-sam-clemente-s-team.vercel.app). New Entry/All Entries/Settings share one rail; separators are independent straight divs. Each entry supports confirmed private deletion and an assigned Entry Date for backdating while retaining its actual Created timestamp. A desktop divider and keyboard controls resize the sidebar from 320–560px, persisted in private preferences without freezing the composer.

117 tests, formatting, TypeScript and production build pass. Chrome exercised the actual storage client against intercepted synthetic private-space responses, including deletion confirmation, retained creation metadata, chronological backdating, width restore after reload, minimum/maximum sizes and mobile hiding of the resize handle. Published public schemas add only optional entryDate/sidebarWidth fields and were independently read back. Production assets and OAuth metadata contain the new controls and action=delete. No live private journal record was changed; existing sessions may need the offered consent renewal before their first deletion.

## Full-row highlights and metadata consent release

Source `c664267` is READY at https://reliquary.at in deployment `dpl_8tj6GNQt3KCW3WwxLGfjwwKvJViZ` (unique URL https://reliquary-fag471w1m-sam-clemente-s-team.vercel.app). Selection, hover and keyboard focus highlight the entire entry row, including the separate delete control. Public and browser OAuth metadata share one definition. New authorization carries the exact metadata through SDK-protected state; only a matching callback records consent for that account. Legacy or changed metadata requires fresh sign-in without comparing provider-normalized scopes. A restored session or metadata change during authorization cannot stamp new consent.

121 tests (119 Vitest and 2 metadata), formatting, TypeScript and production build pass. Isolated Chrome verified full-row states in both themes and live journal-to-sign-in navigation. Production assets contain both changes. Existing users intentionally need one fresh sign-in after this release; actual account consent remains for user acceptance. No live private journal record was changed. Tangled issue #1 records the implementation and validation.

## OpenGraph card release

Source `3310d4d` is READY at https://reliquary.at in deployment `dpl_2Cj3kuDnygxgi8RVnBbQBqW2AqiR` (unique URL https://reliquary-c9g5c7apk-sam-clemente-s-team.vercel.app). The static 1200×630 PNG uses Geist Serif, the flourish and cream/moss brand styling. Root OpenGraph and Twitter summary_large_image tags include its absolute URL, dimensions and alt text; no private data is used. Source artwork lives in scripts/opengraph.html.

121 tests, formatting, TypeScript and production build pass. Chrome rendered and visually verified the artwork. All three live pages expose the social tags, and the deployed image is image/png with the expected dimensions and exact source bytes. Tangled issue #1 records the work.
