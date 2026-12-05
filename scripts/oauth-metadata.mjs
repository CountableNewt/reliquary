import { writeFile, rm } from "node:fs/promises";

// Build-time public metadata only. No backend or journal payloads are involved.
export function oauthMetadata(origin) {
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("RELIQUARY_ORIGIN must be a bare HTTPS origin");
  }
  const base = url.origin;
  return {
    client_id: `${base}/oauth-client-metadata.json`,
    client_name: "Reliquary",
    client_uri: base,
    redirect_uris: [`${base}/`],
    scope:
      "atproto space:at.reliquary.journal?authority=self&action=read_self&action=create&action=update&action=delete&manage=create",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    application_type: "web",
    dpop_bound_access_tokens: true,
  };
}

if (
  process.argv[1] &&
  import.meta.url === new URL(process.argv[1], "file:").href
) {
  const target = new URL(
    "../public/oauth-client-metadata.json",
    import.meta.url,
  );
  const origin =
    process.env.RELIQUARY_ORIGIN ||
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`);
  if (origin)
    await writeFile(
      target,
      JSON.stringify(oauthMetadata(origin), null, 2) + "\n",
    );
  else await rm(target, { force: true });
}
