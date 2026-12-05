# Autosave and Settings deployment — 2026-12-05

Source `7ed3857` on `feature/private-journal` is deployed to https://reliquary.at through Vercel project `reliquary`, team `sam-clemente-s-team`. Deployment `dpl_14ePYE8rY1JitYeL9N8CbktLudDp` is READY; unique URL https://reliquary-h297sso7c-sam-clemente-s-team.vercel.app.

The release adds private debounced autosave and editable entries, keeps creation timestamps and stable identities, retains failed edits with retry/unload protection, and flushes before navigation. It also applies browser copy feedback, a compact aligned toolbar, 70ch writing width and rebuilt responsive Settings.

62 tests, formatting, TypeScript and production static build pass. Chrome verified the actual components and Geist Serif with an isolated in-memory account at desktop/mobile sizes in light/dark; no live journal test record was written. Live Chrome checks confirm signed-out journal navigation reaches login, updated origin-bound metadata requests only the personal Space (including `action=update`), and no page errors occur.

Existing read/create-only sessions need to sign in again to approve private update access. The app detects this before opening the journal and provides a renewal link. Live autosave to the user's PDS awaits that renewed consent; no credentials were entered by the agent. Simultaneous device/tab edits remain last-write-wins because Spaces has no conditional writes. Failed writing is retained in the current tab, not browser storage.

The final Tangled issue comment could not be posted because the CLI's OAuth refresh returned `invalid_grant`; the implementation progress comment was posted earlier. Git-over-SSH pushes remain successful. This release note retains the completion evidence until the Tangled CLI grant is renewed.
