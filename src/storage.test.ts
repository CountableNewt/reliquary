import { describe, expect, it, vi } from "vitest";
import type { OAuthSession } from "@atproto/oauth-client-browser";
import {
  ENTRY_COLLECTION,
  openJournal,
  PREFERENCES_COLLECTION,
  SPACE_TYPE,
} from "./storage";

const did = "did:plc:testowner";
const space = `at:space/${did}/${SPACE_TYPE}/self`;
const personal = {
  space,
  policy: { $type: "com.atproto.personalspace.policy" },
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
function account(
  handler: (url: URL, init?: RequestInit) => Response | Promise<Response>,
) {
  const fetchHandler = vi.fn((path: string, init?: RequestInit) =>
    handler(new URL(path, "https://pds.test"), init),
  );
  return {
    session: { did, fetchHandler } as unknown as OAuthSession,
    fetchHandler,
  };
}
function stored(key: string, title: string, createdAt: string) {
  return {
    collection: ENTRY_COLLECTION,
    rkey: key,
    cid: "bafytest",
    value: {
      $type: ENTRY_COLLECTION,
      title,
      body: "A quiet thought.",
      createdAt,
    },
  };
}

describe("private journal storage", () => {
  it("creates a missing personal Space and verifies its actual policy", async () => {
    let exists = false;
    const { session, fetchHandler } = account((url, init) => {
      if (url.pathname.endsWith("getSpace"))
        return exists ? json(personal) : json({ error: "SpaceNotFound" }, 404);
      expect(JSON.parse(init!.body as string)).toEqual({
        spaceType: SPACE_TYPE,
        skey: "self",
        policy: personal.policy,
      });
      exists = true;
      return json({ space });
    });
    await openJournal(session);
    expect(fetchHandler).toHaveBeenCalledTimes(3);
  });

  it.each(["MethodNotFound", "AuthRequired", "Forbidden"])(
    "fails closed for %s without any public request or creation",
    async (error) => {
      const { session, fetchHandler } = account(() => json({ error }, 403));
      await expect(openJournal(session)).rejects.toThrow("private journal");
      expect(fetchHandler).toHaveBeenCalledTimes(1);
      expect(fetchHandler.mock.calls[0][0]).toContain(
        "com.atproto.space.getSpace",
      );
    },
  );

  it.each([
    { $type: "com.atproto.memberspace.policy" },
    { $type: "com.atproto.personalspace.policy", public: true },
  ])("rejects non-personal or ambiguous policies", async (policy) => {
    const { session } = account(() => json({ space, policy }));
    await expect(openJournal(session)).rejects.toThrow("owner-only");
  });

  it("rejects a personal policy returned for another destination", async () => {
    const { session } = account(() =>
      json({
        ...personal,
        space: "at:space/did:plc:someoneelse/other.space/self",
      }),
    );
    await expect(openJournal(session)).rejects.toThrow("owner-only");
  });

  it("paginates every entry and sorts by creation timestamp", async () => {
    const { session, fetchHandler } = account((url) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      expect(url.searchParams.get("space")).toBe(space);
      expect(url.searchParams.get("repo")).toBe(did);
      expect(url.searchParams.get("collection")).toBe(ENTRY_COLLECTION);
      return url.searchParams.has("cursor")
        ? json({
            records: [stored("second", "Newer", "2026-12-04T12:00:00.000Z")],
          })
        : json({
            records: [stored("first", "Older", "2026-12-03T12:00:00.000Z")],
            cursor: "next",
          });
    });
    const journal = await openJournal(session);
    expect((await journal.listEntries()).map((e) => e.title)).toEqual([
      "Newer",
      "Older",
    ]);
    expect(
      fetchHandler.mock.calls.every(([path]) =>
        path.includes("com.atproto.space."),
      ),
    ).toBe(true);
  });

  it("rejects repeating pagination cursors and records from other collections", async () => {
    let invalid = false;
    const { session } = account((url) =>
      url.pathname.endsWith("getSpace")
        ? json(personal)
        : json({
            records: invalid
              ? [
                  {
                    ...stored("first", "Thought", "2026-12-04T12:00:00Z"),
                    collection: "other.collection",
                  },
                ]
              : [],
            cursor: "loop",
          }),
    );
    const journal = await openJournal(session);
    await expect(journal.listEntries()).rejects.toThrow("pagination");
    invalid = true;
    await expect(journal.listEntries()).rejects.toThrow("record");
  });

  it("writes title, Markdown body and creation time only into the private destination", async () => {
    let payload: Record<string, unknown> = {};
    const { session } = account((url, init) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      expect(url.pathname).toBe("/xrpc/com.atproto.space.createRecord");
      payload = JSON.parse(init!.body as string);
      return json({
        uri: `${space}/${did}/${payload.collection}/${payload.rkey}`,
        cid: "bafytest",
      });
    });
    const journal = await openJournal(session);
    const entry = await journal.createEntry({
      title: "  Evening  ",
      body: "**Rest.**",
      createdAt: "2026-12-04T12:00:00.000Z",
    });
    expect(payload).toMatchObject({
      space,
      repo: did,
      collection: ENTRY_COLLECTION,
      record: {
        $type: ENTRY_COLLECTION,
        title: "Evening",
        body: "**Rest.**",
        createdAt: entry.createdAt,
      },
    });
    expect(entry.title).toBe("Evening");
  });

  it("rejects invalid input before sending a write and rejects a mismatched write receipt", async () => {
    const { session, fetchHandler } = account((url) =>
      url.pathname.endsWith("getSpace")
        ? json(personal)
        : json({ uri: "at://public/wrong", cid: "bafytest" }),
    );
    const journal = await openJournal(session);
    await expect(
      journal.createEntry({
        title: "",
        body: "thought",
        createdAt: new Date().toISOString(),
      }),
    ).rejects.toThrow("title");
    expect(fetchHandler).toHaveBeenCalledTimes(1);
    await expect(
      journal.createEntry({
        title: "Thought",
        body: "thought",
        createdAt: new Date().toISOString(),
      }),
    ).rejects.toThrow("verified");
  });

  it("stores preferences as immutable private records and reads the latest snapshot", async () => {
    let saved: Record<string, unknown> | undefined;
    const { session } = account((url, init) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      if (url.pathname.endsWith("listRecords"))
        return json({
          records: [
            {
              collection: PREFERENCES_COLLECTION,
              rkey: "one",
              cid: "bafy1",
              value: {
                $type: PREFERENCES_COLLECTION,
                theme: "dark",
                createdAt: "2026-12-04T12:00:00Z",
              },
            },
            {
              collection: PREFERENCES_COLLECTION,
              rkey: "two",
              cid: "bafy2",
              value: {
                $type: PREFERENCES_COLLECTION,
                theme: "light",
                createdAt: "2026-12-03T12:00:00Z",
              },
            },
          ],
        });
      saved = JSON.parse(init!.body as string);
      return json({
        uri: `${space}/${did}/${saved!.collection}/${saved!.rkey}`,
        cid: "bafytest",
      });
    });
    const journal = await openJournal(session);
    expect(await journal.getPreferences()).toEqual({ theme: "dark" });
    await journal.savePreferences({ theme: "light" });
    expect(saved).toMatchObject({
      space,
      collection: PREFERENCES_COLLECTION,
      record: { theme: "light" },
    });
  });

  it("uses the light theme before any preference snapshot exists", async () => {
    const { session } = account((url) =>
      json(url.pathname.endsWith("getSpace") ? personal : { records: [] }),
    );
    expect(await (await openJournal(session)).getPreferences()).toEqual({
      theme: "light",
    });
  });

  it("reuses a committed entry after a lost response and rejects mismatched retry data", async () => {
    let committed: Record<string, unknown> | undefined;
    let mismatch = false;
    const keys: unknown[] = [];
    const { session } = account((url, init) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      if (url.pathname.endsWith("getRecord")) {
        expect(url.searchParams.get("space")).toBe(space);
        expect(url.searchParams.get("repo")).toBe(did);
        expect(url.searchParams.get("rkey")).toBe(committed!.rkey);
        return json({
          uri: `${space}/${did}/${ENTRY_COLLECTION}/${committed!.rkey}`,
          cid: "bafytest",
          value: mismatch
            ? { ...(committed!.record as object), body: "Unrelated content" }
            : committed!.record,
        });
      }
      const payload = JSON.parse(init!.body as string);
      keys.push(payload.rkey);
      if (committed) return json({ error: "RecordAlreadyExists" }, 400);
      committed = payload;
      throw new TypeError("Response lost after commit");
    });
    const journal = await openJournal(session);
    const draft = {
      title: "Evening",
      body: "A quiet thought.",
      createdAt: "2026-12-04T12:00:00.000Z",
    };
    await expect(journal.createEntry(draft)).rejects.toThrow("Response lost");
    const saved = await journal.createEntry(draft);
    expect(saved).toMatchObject(draft);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    mismatch = true;
    await expect(journal.createEntry(draft)).rejects.toThrow("did not match");
  });
});
