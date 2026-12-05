# Reliquary's private data contract

These public **schema definitions contain no journal data**. Journal titles,
Markdown bodies, creation timestamps and preference snapshots are written only
to `at:space/{owner DID}/at.reliquary.journal/self`. Reliquary verifies
that the actual Space policy is exactly
`{"$type":"com.atproto.personalspace.policy"}` before opening or using it.
There is no public repository fallback. PDS operators can access the data:
Spaces provide access control, not end-to-end encryption.

The OAuth scope in `src/auth.ts` must agree with the hosted client metadata:

```
atproto space:at.reliquary.journal?authority=self&action=read_self&action=create&action=update&action=delete&manage=create
```

This grants owner-only reads, entry creation, updates and deletion, and creation
of the personal journal Space. It grants no public repository writes, Space
updates or deletion, member management, or reads of another account's records. The Space
declaration limits collections to `at.reliquary.entry` and
`at.reliquary.preferences`. Preferences are append-only snapshots;
the latest `createdAt` wins, with the URI breaking ties. Concurrent offline clocks
can affect this ordering. Preference snapshots include the theme and, when set,
an integer sidebar width from 320 to 560 pixels. Save the complete current
preferences together; omitted width remains absent for older records.

Entries retain their original `createdAt`. Optional `entryDate` controls journal
ordering and display without rewriting creation metadata; legacy entries fall
back to `createdAt`. Autosaves reuse a stable entry key. Spaces replacement is
unconditional, so simultaneous tabs are last-write-wins. Deletion accepts only
the exact owner's canonical entry URI and verifies the personal policy first.

Before hosted use:

1. Publish all three schema documents through an ATProto schema authority under
   the owner's control and verify NSID resolution. The relevant DNS delegation
   is `_lexicon.reliquary.at`; do not assume a parent namespace's
   delegation is sufficient.
2. Host `/oauth-client-metadata.json` with the exact production redirect URI and
   matching scope. Renew existing sessions after permission changes.
3. Confirm the user's PDS actually supports `com.atproto.space.*`, the personal
   policy, owner OAuth reads and these schemas. Unsupported or unauthorized
   responses block access and saving.
4. In Chrome, complete real OAuth, create an entry, reload, verify the title,
   Markdown and original timestamp, change the theme, and verify it survives a
   fresh session. Independently verify unauthenticated/other-account reads are
   rejected. Local mocked tests do not establish hosted support or privacy.

Do not log journal payloads or OAuth credentials. Do not publish journal records
as part of publishing schemas. Do not fetch remote image previews from journal
Markdown: the app's Content Security Policy blocks external image requests.

Wire contracts were checked against the installed `@atproto/lex-space` package's
`com.atproto.space.getSpace`, `createSpace`, `listRecords` and `createRecord`
definitions. The protocol is evolving; revalidate them when updating dependencies.
