export type AccountProfile = {
  did: string;
  handle: string;
  displayName: string;
  avatar?: string;
};

/** Public identity metadata only. Never use the journal's authenticated fetcher. */
export async function loadAccountProfile(
  did: string,
  signal: AbortSignal,
): Promise<AccountProfile> {
  const url = new URL(
    "https://typeahead.waow.tech/xrpc/app.bsky.actor.getProfile",
  );
  url.searchParams.set("actor", did);
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "X-Client": "reliquary.at" },
  });
  if (!response.ok) throw new Error("Profile unavailable");
  const value: unknown = await response.json();
  if (!value || typeof value !== "object") throw new Error("Invalid profile");
  const row = value as Record<string, unknown>;
  if (
    row.did !== did ||
    typeof row.handle !== "string" ||
    row.handle.length > 253 ||
    !/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(row.handle) ||
    row.handle === "handle.invalid"
  )
    throw new Error("Invalid account identity");
  let avatar: string | undefined;
  // The service supplies a public PDS blob fallback with CORS support; many
  // AppView CDN avatars cannot be fetched from a browser without credentials.
  for (const candidate of [row.avatarFallback, row.avatar]) {
    if (typeof candidate !== "string") continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password)
        continue;
      if (
        candidate === row.avatarFallback &&
        (parsed.pathname !== "/xrpc/com.atproto.sync.getBlob" ||
          parsed.searchParams.get("did") !== did ||
          !parsed.searchParams.get("cid"))
      )
        continue;
      avatar = parsed.href;
      break;
    } catch {
      /* Use initials for an invalid image URL. */
    }
  }
  return {
    did,
    handle: row.handle,
    displayName:
      typeof row.displayName === "string" && row.displayName.trim()
        ? row.displayName.slice(0, 300)
        : row.handle,
    avatar,
  };
}

/** Fetch the requested account avatar without widening journal image permissions. */
export async function loadAccountAvatar(
  url: string,
  signal: AbortSignal,
): Promise<Blob> {
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  const maximum = 2 * 1024 * 1024;
  if (
    !response.ok ||
    !/^image\/(png|jpeg|webp|gif|avif)(?:;|$)/i.test(
      response.headers.get("Content-Type") ?? "",
    ) ||
    Number(response.headers.get("Content-Length")) > maximum
  )
    throw new Error("Avatar unavailable");
  // Bound downloads even when the remote server omits Content-Length.
  if (!response.body) throw new Error("Avatar unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new Error("Avatar too large");
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw new Error("Empty avatar");
  return new Blob(chunks, {
    type: response.headers.get("Content-Type")!.split(";")[0],
  });
}
