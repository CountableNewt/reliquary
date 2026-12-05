# Reliquary live deployment — December 4, 2026

## Project and canonical domain

- URL: https://reliquary.at
- Vercel project: `reliquary`, `prj_d7krgnxPuS1lq0Zky4f6c5e3d1t4`
- Team: Sam Clemente's Team, `team_bkhdFggoSZpUiLHe0aLuShOR`
- Canonical-domain deployment: `dpl_DHb1ci4yv3Sc2FKXq7JdceJoBfua`, source `c793bfb`
- Production config: `RELIQUARY_ORIGIN=https://reliquary.at`

The first deployment failed because Vercel's Next adapter expected server manifests inside the exported `out/` directory. Commit `05d4573` selects static hosting (`framework: null`) with the existing Next build and `out/`. Successful remote builds contain only static routes. No backend was added. The project is linked locally via ignored `.vercel/`; Tangled remains canonical and no GitHub mirror/native Git deployment connection was created.

Vercel verified the custom domain and HTTPS returns 200. The user added DNS through Marque; Vercel recommended A records `216.198.79.1` and `64.29.17.1`. Authority TXT `_lexicon.reliquary.at` is `did=did:plc:qy5pluw2bsuq2x6albsgkvx3`. All three authoritative nameservers and public resolvers confirmed the TXT; Lexicon Garden subsequently resolved all three schemas with the expected CIDs after negative caching cleared.

## Published public definitions

Only schema definitions were published. No journal entries, draft text or preferences were published publicly.

Owner: `did:plc:qy5pluw2bsuq2x6albsgkvx3`; collection `com.atproto.lexicon.schema`; record keys:

| Record key | Verified CID |
| --- | --- |
| `at.reliquary.entry` | `bafyreibo2y7jis723zpmb6p3mumhxoxfxjpx5li4noogmsj5flzu6zzgge` |
| `at.reliquary.preferences` | `bafyreicea42tyhhtqackzic3euag535wh6uyxdtiyzag66cipeukw5dwta` |
| `at.reliquary.journal` | `bafyreifopg63j6etznbgjkx44g7ebgslye7aj2msj2cvbp3dm3m3xrgod4` |

The current SDK validated all definitions before create-only publication with default server validation. Independent unauthenticated reads confirmed exact CIDs, owner URIs and full values. Earlier temporary `me.samclemente.reliquary.*` definitions remain as unused public schemas; they contain no user content and were not deleted. The running application uses only `at.reliquary.*`.

## Live checks

- Anonymous landing, login and public OAuth metadata are reachable. Metadata client ID and redirect URI match `https://reliquary.at`; scope requests only the app's personal Space.
- CSP, no-referrer and no-store headers verified. Geist font, desktop/mobile layouts, dark mode and signed-out journal redirect passed in isolated Chrome without page errors.
- Sign-in initiation reached Northsky's authorize page. The SDK recovered from its expected DPoP nonce challenge. The user completed credentials/consent in their own browser.
- The user's signed-in tab at `/journal/` displays the journal, an empty list and the composer. No credentials or tokens were read by the agent.
- Authenticated owner `getSpace` verified exactly `com.atproto.personalspace.policy` at `at:space/{owner}/at.reliquary.journal/self`. The same anonymous request returns 401 `AuthMissing`.
- No test entry was added by the agent. Live entry/preference save/reload and independent other-account rejection remain unverified; PDS operators remain trusted because Spaces are access control, not end-to-end encryption.

All 48 local tests, formatting, TypeScript and production static builds pass. The subsequent responsive refinement moves the journal's three-column breakpoint from 800px to 1200px; Chrome CSS probes verify three columns above 1200px and one below/at it. The signed-in user tab was previously 901px wide, demonstrating why the earlier breakpoint left too little editor width.

## Repeat deployment

```sh
vercel link --yes --scope sam-clemente-s-team --project reliquary
vercel deploy --prod --yes --scope sam-clemente-s-team --project reliquary
```

The production origin is already a project Config variable. Use the canonical custom domain for OAuth, not a deployment-specific alias. Keep generated metadata and `.env*` files out of Git. The known upstream OAuth/Zod advisory chain remains tracked in Tangled issue #2.

## Responsive follow-up deployed

Deployment `dpl_2tsFWgwNY9Nvik2oNx4oKY5EPr6C` (`https://reliquary-oyw1rmfie-sam-clemente-s-team.vercel.app`) serves source `5005c73` at `https://reliquary.at`. After checking that the user's composer was empty, the signed-in tab was refreshed and verified at its actual 901px width: computed grid is a single 901px column with no horizontal overflow. The journal session restored successfully and the live stacked layout was visually inspected. No entry was written or removed.

## Two-column follow-up

Source `347f069` replaces the three-column layout with navigation and entries in one sidebar beside the editor. Two columns remain above 900px; at 900px and below, the layout stacks. The sticky sidebar is exactly 100dvh, with a shrinking, independently scrolling entry section and fixed navigation/privacy sections. Short desktop windows use tighter spacing. Mobile list scrolling is scoped to the entry list so Markdown ordered lists are unaffected.

All 48 tests, formatting and production build passed. Chrome layout probes with 100 synthetic entries checked widths 390, 675, 900, 901, 1200 and 1440px, including a 901×500 viewport: desktop sidebar height matches the viewport, entry scrolling works, and there is no horizontal overflow. These are DOM/CSS probes, not private PDS writes.

Vercel deployment `dpl_HqhKMkWsRaugfjmSxekDsEFM9TKR` is READY and aliased to https://reliquary.at (unique URL https://reliquary-lrdzkfjve-sam-clemente-s-team.vercel.app).
