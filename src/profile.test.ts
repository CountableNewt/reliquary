import { afterEach, expect, it, vi } from "vitest";
import { loadAccountProfile, loadAccountAvatar } from "./profile";
const did = "did:plc:owner";
const fallback = `https://pds.example/xrpc/com.atproto.sync.getBlob?did=${did}&cid=bafytest`;
const signal = new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());
it("loads only the signed-in public identity and prefers its CORS-compatible PDS avatar", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        did,
        handle: "owner.example",
        displayName: "Owner",
        avatar: "https://cdn.example/avatar.jpg",
        avatarFallback: fallback,
      }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(await loadAccountProfile(did, signal)).toEqual({
    did,
    handle: "owner.example",
    displayName: "Owner",
    avatar: fallback,
  });
  expect(fetcher.mock.calls[0][0].searchParams.get("actor")).toBe(did);
  expect(fetcher.mock.calls[0][1]).toEqual({
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "X-Client": "reliquary.at" },
  });
});
it("rejects a different account identity instead of showing another person's profile", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ did: "did:plc:other", handle: "other.example" }),
        ),
      ),
  );
  await expect(loadAccountProfile(did, signal)).rejects.toThrow("identity");
});
it("falls back to the handle and ignores unsafe or mismatched avatar URLs", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          did,
          handle: "owner.example",
          avatar: "javascript:bad",
          avatarFallback: fallback.replace(did, "did:plc:other"),
        }),
      ),
    ),
  );
  expect(await loadAccountProfile(did, signal)).toEqual({
    did,
    handle: "owner.example",
    displayName: "owner.example",
    avatar: undefined,
  });
});
it("fetches raster avatars without account credentials or journal referrers", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    new Response(new Uint8Array([1, 2, 3]), {
      headers: { "Content-Type": "image/png" },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const blob = await loadAccountAvatar(fallback, signal);
  expect(blob.type).toBe("image/png");
  expect(blob.size).toBe(3);
  expect(fetcher).toHaveBeenCalledWith(fallback, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
});
it.each(["image/svg+xml", "text/html"])(
  "rejects non-raster avatar type %s",
  async (type) => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("bad", { headers: { "Content-Type": type } }),
        ),
    );
    await expect(loadAccountAvatar(fallback, signal)).rejects.toThrow(
      "Avatar unavailable",
    );
  },
);
it("bounds streamed image data even if Content-Length is absent", async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1));
    },
    cancel,
  });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(body, { headers: { "Content-Type": "image/jpeg" } }),
      ),
  );
  await expect(loadAccountAvatar(fallback, signal)).rejects.toThrow(
    "too large",
  );
  expect(cancel).toHaveBeenCalled();
});
