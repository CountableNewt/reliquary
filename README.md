# Reliquary

A quiet, private journal powered by ATProto personal Spaces. React + TypeScript + Vite, with the existing `@stygian/markdown-editor` composer vendored with provenance.

## Run

Node 22.12+ (or 24+) and npm:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173 in Chrome. Use the numeric loopback address for OAuth. Sign in with an ATProto handle; no account password is collected by Reliquary.

```sh
npm test
npm run typecheck
npm run format:check
npm run build
```

## Data and privacy

Entry titles, Markdown bodies, creation times and appearance preferences live only in an owner-bound personal Space. The client checks its exact personal policy before each operation, rejects unexpected destinations and never falls back to a public repository. All pages of entries are loaded and sorted newest first. Entry records are immutable; preferences use immutable snapshots. This initial version supports creation and reading, not editing/deletion of saved entries.

Unsaved writing lives in tab memory and is lost on close after a warning. No journal content is stored in localStorage or IndexedDB. The OAuth SDK uses browser storage for authorization sessions and identity caches; these are authentication infrastructure, not journal content/preferences. No analytics, external fonts, image uploads, or remote Markdown images. CSP blocks external image fetches. External links open only through user interaction, with a no-referrer policy.

Spaces protect against public access; **they are not end-to-end encrypted**. The PDS operator and authorized apps remain trusted. Use a trusted Spaces-capable PDS. Do not treat local simulated tests as proof of live privacy.

## Before live use

Follow [the Lexicon and OAuth setup](lexicons/README.md): publish the three schemas under the owned namespace, serve real origin-specific OAuth metadata, verify PDS support, complete OAuth, and independently test unauthorized reads. No deployment or schema publication has been performed. Never publish journal content while publishing schemas.

For production, serve the CSP in `index.html` as an HTTP header too, add `frame-ancestors 'none'`, and disable caching for the app document. Host `/oauth-client-metadata.json` with the exact scope in `src/auth.ts`, HTTPS origin and redirect `/`, `application_type: web`, `grant_types: [authorization_code, refresh_token]`, `response_types: [code]`, `token_endpoint_auth_method: none`, and `dpop_bound_access_tokens: true`.

## Verification and limitations

See [verification](docs/verification.md). Live PDS acceptance is outstanding. npm currently reports transitive advisories through the ATProto OAuth SDK's Zod 3 dependency; a major-version override would break its API and has not been forced. Resolve/review before production. Dependencies are locked for reproducibility.
