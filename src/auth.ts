import {
  BrowserOAuthClient,
  oauthClientMetadataSchema,
} from "@atproto/oauth-client-browser";
import metadata from "./oauth-metadata.json";
export const scope = metadata.scope;
let client: BrowserOAuthClient | undefined;
let callbackPromise: ReturnType<BrowserOAuthClient["init"]> | undefined;

export function hasOAuthCallback(location: { search: string; hash: string }) {
  return [
    location.search.replace(/^\?/, ""),
    location.hash.replace(/^#/, ""),
  ].some((value) => {
    const params = new URLSearchParams(value);
    return params.has("code") || (params.has("error") && params.has("state"));
  });
}

/** StrictMode can mount twice; an OAuth authorization code must be consumed once. */
export function completeOAuthCallback() {
  return (callbackPromise ??= authClient()
    .init()
    .then((result) => {
      if (!result || result.state !== metadataVersion()) return undefined;
      localStorage.setItem(sessionKey(result.session.did), metadataVersion());
      return result;
    }));
}
export function authClient() {
  if (client) return client;
  const origin = window.location.origin;
  const loopback = window.location.hostname === "127.0.0.1";
  client = new BrowserOAuthClient({
    handleResolver: "https://bsky.social",
    clientMetadata: oauthClientMetadataSchema.parse({
      client_id: loopback
        ? `http://localhost?redirect_uri=${encodeURIComponent(origin + "/")}&scope=${encodeURIComponent(scope)}`
        : origin + "/oauth-client-metadata.json",
      ...metadata,
      client_uri: loopback ? undefined : origin,
      redirect_uris: [origin + "/"],
    }),
  });
  return client;
}

const sessionKey = (did: string) => `reliquary.oauth.metadata:${did}`;

function metadataVersion() {
  return JSON.stringify(authClient().clientMetadata);
}

/** Consent belongs to the metadata used to start authorization, not returned scopes. */
export async function restoreOAuthSession() {
  const result = await authClient().initRestore();
  if (!result) return undefined;
  if (
    localStorage.getItem(sessionKey(result.session.did)) !== metadataVersion()
  ) {
    return undefined;
  }
  return result;
}

export async function startOAuthSignIn(handle: string) {
  return authClient().signInRedirect(handle, {
    prompt: "consent",
    state: metadataVersion(),
  });
}
