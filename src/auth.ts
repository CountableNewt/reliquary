import { BrowserOAuthClient } from "@atproto/oauth-client-browser";
export const scope =
  "atproto space:at.reliquary.journal?authority=self&action=read_self&action=create&action=update&action=delete&manage=create";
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
  return (callbackPromise ??= authClient().init());
}
export function authClient() {
  if (client) return client;
  const origin = window.location.origin;
  const loopback = window.location.hostname === "127.0.0.1";
  client = new BrowserOAuthClient({
    handleResolver: "https://bsky.social",
    clientMetadata: {
      client_id: loopback
        ? `http://localhost?redirect_uri=${encodeURIComponent(origin + "/")}&scope=${encodeURIComponent(scope)}`
        : origin + "/oauth-client-metadata.json",
      client_name: "Reliquary",
      client_uri: loopback ? undefined : origin,
      redirect_uris: [origin + "/"],
      scope,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      application_type: "web",
      dpop_bound_access_tokens: true,
    },
  });
  return client;
}
