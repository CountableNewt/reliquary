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
  it("autosaves repeated edits to one owner-bound record while preserving its creation timestamp", async () => {
    const writes: Record<string, unknown>[] = [];
    const { session } = account((url, init) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      expect(url.pathname).toBe("/xrpc/com.atproto.space.putRecord");
      const payload = JSON.parse(init!.body as string);
      writes.push(payload);
      return json({
        uri: `${space}/${did}/${ENTRY_COLLECTION}/${payload.rkey}`,
        cid: "bafytest",
      });
    });
    const store = await openJournal(session);
    const draft = {
      id: "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
      title: "First",
      body: "Thought",
      createdAt: "2026-12-05T12:00:00.000Z",
    };
    const first = await store.saveEntry(draft);
    const second = await store.saveEntry({
      ...first,
      body: "A revised thought",
    });
    expect(first.id).toBe(`${space}/${did}/${ENTRY_COLLECTION}/${draft.id}`);
    expect(second.id).toBe(first.id);
    expect(writes.map((write) => write.rkey)).toEqual([draft.id, draft.id]);
    expect(writes[1]).toMatchObject({
      space,
      repo: did,
      collection: ENTRY_COLLECTION,
      record: {
        title: "First",
        body: "A revised thought",
        createdAt: draft.createdAt,
      },
    });
    expect(writes.every((write) => !("swapRecord" in write))).toBe(true);
  });

  it.each([
    { title: "A title", body: "", storedTitle: "A title", storedBody: "\n" },
    {
      title: "",
      body: "Only a thought",
      storedTitle: "Untitled Entry",
      storedBody: "Only a thought",
    },
  ])(
    "autosaves incomplete drafts within the published schema: $storedTitle",
    async ({ title, body, storedTitle, storedBody }) => {
      let saved: Record<string, unknown> = {};
      const { session } = account((url, init) => {
        if (url.pathname.endsWith("getSpace")) return json(personal);
        saved = JSON.parse(init!.body as string);
        return json({
          uri: `${space}/${did}/${ENTRY_COLLECTION}/${saved.rkey}`,
          cid: "bafytest",
        });
      });
      const result = await (
        await openJournal(session)
      ).saveEntry({
        id: "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
        title,
        body,
        createdAt: "2026-12-05T12:00:00Z",
      });
      expect(saved.record).toMatchObject({
        $type: ENTRY_COLLECTION,
        title: storedTitle,
        body: storedBody,
      });
      expect(result.body).toBe(body);
    },
  );

  it("rejects foreign destinations and entirely blank drafts before any write", async () => {
    const { session, fetchHandler } = account(() => json(personal));
    const store = await openJournal(session);
    const draft = {
      title: "Thought",
      body: "",
      createdAt: "2026-12-05T12:00:00Z",
    };
    for (const id of [
      "at://public/other/key",
      `${space}/did:plc:someoneelse/${ENTRY_COLLECTION}/key`,
      `${space}/${did}/${PREFERENCES_COLLECTION}/key`,
      `${space}/${did}/${ENTRY_COLLECTION}/nested/key`,
      "not-a-uuid",
    ]) {
      await expect(store.saveEntry({ ...draft, id })).rejects.toThrow("belong");
    }
    await expect(
      store.saveEntry({
        ...draft,
        id: "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
        title: " ",
      }),
    ).rejects.toThrow("title or body");
    expect(fetchHandler).toHaveBeenCalledTimes(1);
  });

  it("fails closed if policy verification fails before an autosave", async () => {
    let valid = true;
    const { session, fetchHandler } = account(() =>
      valid ? json(personal) : json({ error: "MethodNotFound" }, 404),
    );
    const store = await openJournal(session);
    valid = false;
    await expect(
      store.saveEntry({
        id: "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
        title: "Private",
        body: "",
        createdAt: "2026-12-05T12:00:00Z",
      }),
    ).rejects.toThrow("private journal");
    expect(
      fetchHandler.mock.calls.every(([path]) =>
        path.includes("com.atproto.space.getSpace"),
      ),
    ).toBe(true);
  });

  it("rejects an autosave receipt for an unexpected destination", async () => {
    const { session } = account((url) =>
      url.pathname.endsWith("getSpace")
        ? json(personal)
        : json({ uri: "at://public/wrong", cid: "bafytest" }),
    );
    const store = await openJournal(session);
    await expect(
      store.saveEntry({
        id: "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
        title: "Private",
        body: "",
        createdAt: "2026-12-05T12:00:00Z",
      }),
    ).rejects.toThrow("verified");
  });

  it("reads the schema-compatible blank-body sentinel as an empty draft body", async () => {
    const entry = stored("existing", "A title", "2026-12-05T12:00:00Z");
    entry.value.body = "\n";
    const { session } = account((url) =>
      json(url.pathname.endsWith("getSpace") ? personal : { records: [entry] }),
    );
    expect((await (await openJournal(session)).listEntries())[0].body).toBe("");
  });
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

  it("leaves the theme unset before any preference snapshot exists", async () => {
    const { session } = account((url) =>
      json(url.pathname.endsWith("getSpace") ? personal : { records: [] }),
    );
    expect(await (await openJournal(session)).getPreferences()).toBeUndefined();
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

it("persists explicit clearing of an existing entry without changing its identity", async () => {
  let payload: { rkey?: string; record?: { body?: string } } = {};
  const { session } = account((url, init) => {
    if (url.pathname.endsWith("getSpace")) return json(personal);
    payload = JSON.parse(init!.body as string);
    return json({
      uri: `${space}/${did}/${ENTRY_COLLECTION}/${payload.rkey}`,
      cid: "bafytest",
    });
  });
  const id = `${space}/${did}/${ENTRY_COLLECTION}/existing`;
  const saved = await (
    await openJournal(session)
  ).saveEntry({ id, title: "", body: "", createdAt: "2026-12-04T12:00:00Z" });
  expect(saved).toMatchObject({ id, title: "Untitled Entry", body: "" });
  expect(payload.record?.body).toBe("\n");
});

it("orders backdated entries by entry date while retaining legacy creation metadata", async () => {
  const legacy = stored("legacy", "Legacy", "2026-12-04T12:00:00Z");
  const backdated = {
    ...stored("backdated", "Backdated", "2026-12-05T12:00:00Z"),
    value: {
      ...stored("backdated", "Backdated", "2026-12-05T12:00:00Z").value,
      entryDate: "2026-11-01T12:00:00Z",
    },
  };
  const sameDate = {
    ...stored("tie", "Tie", "2026-12-05T10:00:00Z"),
    value: {
      ...stored("tie", "Tie", "2026-12-05T10:00:00Z").value,
      entryDate: legacy.value.createdAt,
    },
  };
  const { session } = account((url) =>
    json(
      url.pathname.endsWith("getSpace")
        ? personal
        : { records: [backdated, legacy, sameDate] },
    ),
  );
  const rows = await (await openJournal(session)).listEntries();
  expect(rows.map((row) => row.title)).toEqual(["Tie", "Legacy", "Backdated"]);
  expect(rows[2]).toMatchObject({
    createdAt: "2026-12-05T12:00:00Z",
    entryDate: "2026-11-01T12:00:00Z",
  });
  expect(rows[1]).not.toHaveProperty("entryDate");
});

it("preserves createdAt and optional entryDate in updates and legacy creation", async () => {
  const writes: Record<string, unknown>[] = [];
  const { session } = account((url, init) => {
    if (url.pathname.endsWith("getSpace")) return json(personal);
    const payload = JSON.parse(init!.body as string);
    writes.push(payload);
    return json({
      uri: `${space}/${did}/${ENTRY_COLLECTION}/${payload.rkey}`,
      cid: "bafytest",
    });
  });
  const store = await openJournal(session);
  const input = {
    title: "Earlier moment",
    body: "A memory",
    createdAt: "2026-12-05T12:00:00Z",
    entryDate: "2026-10-01T12:00:00Z",
  };
  expect(
    await store.saveEntry({
      ...input,
      id: `${space}/${did}/${ENTRY_COLLECTION}/existing`,
    }),
  ).toMatchObject(input);
  expect(await store.createEntry(input)).toMatchObject(input);
  await store.createEntry({
    title: "Legacy",
    body: "A thought",
    createdAt: input.createdAt,
  });
  expect(writes[0].record).toMatchObject(input);
  expect(writes[1].record).toMatchObject(input);
  expect(writes[2].record).not.toHaveProperty("entryDate");
});

it("rejects malformed optional entry dates before writing or rendering", async () => {
  const { session, fetchHandler } = account((url) =>
    json(
      url.pathname.endsWith("getSpace")
        ? personal
        : {
            records: [
              {
                ...stored("invalid", "Wrong date", "2026-12-05T12:00:00Z"),
                value: {
                  ...stored("invalid", "Wrong date", "2026-12-05T12:00:00Z")
                    .value,
                  entryDate: "yesterday",
                },
              },
            ],
          },
    ),
  );
  const store = await openJournal(session);
  await expect(
    store.saveEntry({
      id: `${space}/${did}/${ENTRY_COLLECTION}/existing`,
      title: "Thought",
      body: "Memory",
      createdAt: "2026-12-05T12:00:00Z",
      entryDate: "yesterday",
    }),
  ).rejects.toThrow("title or body");
  expect(fetchHandler).toHaveBeenCalledTimes(1);
  await expect(store.listEntries()).rejects.toThrow("stored journal entry");
});

it("deletes only the canonical private entry and supports repeat deletion", async () => {
  const payloads: unknown[] = [];
  const { session, fetchHandler } = account((url, init) => {
    if (url.pathname.endsWith("getSpace")) return json(personal);
    expect(url.pathname).toBe("/xrpc/com.atproto.space.deleteRecord");
    payloads.push(JSON.parse(init!.body as string));
    return json({});
  });
  const store = await openJournal(session);
  const id = `${space}/${did}/${ENTRY_COLLECTION}/existing`;
  await store.deleteEntry(id);
  await store.deleteEntry(id);
  expect(payloads).toEqual(
    Array(2).fill({
      space,
      repo: did,
      collection: ENTRY_COLLECTION,
      rkey: "existing",
    }),
  );
  expect(
    fetchHandler.mock.calls.every(([path]) =>
      path.includes("com.atproto.space."),
    ),
  ).toBe(true);
});

it("rejects deletion of draft keys, foreign destinations, and malformed entry keys", async () => {
  const { session, fetchHandler } = account(() => json(personal));
  const store = await openJournal(session);
  for (const id of [
    "e1b76a2d-2a11-4a14-b9de-89a2bc878b1a",
    "at://public/wrong/key",
    `${space}/did:plc:someoneelse/${ENTRY_COLLECTION}/key`,
    `${space}/${did}/${PREFERENCES_COLLECTION}/key`,
    `${space}/${did}/${ENTRY_COLLECTION}/nested/key`,
    `${space}/${did}/${ENTRY_COLLECTION}/..`,
  ]) {
    await expect(store.deleteEntry(id)).rejects.toThrow("belong");
  }
  expect(fetchHandler).toHaveBeenCalledTimes(1);
});

it("stops deletion when private policy verification fails or the endpoint denies access", async () => {
  let policyValid = true;
  let denied = false;
  const { session, fetchHandler } = account((url) => {
    if (url.pathname.endsWith("getSpace"))
      return json({
        ...personal,
        policy: policyValid
          ? personal.policy
          : { $type: "com.atproto.memberspace.policy" },
      });
    return denied
      ? json({ error: "AuthRequired" }, 403)
      : json({ unexpected: true });
  });
  const store = await openJournal(session);
  const id = `${space}/${did}/${ENTRY_COLLECTION}/existing`;
  policyValid = false;
  await expect(store.deleteEntry(id)).rejects.toThrow("owner-only");
  expect(fetchHandler).toHaveBeenCalledTimes(2);
  policyValid = true;
  denied = true;
  await expect(store.deleteEntry(id)).rejects.toThrow("private journal");
  denied = false;
  await expect(store.deleteEntry(id)).rejects.toThrow(
    "deletion could not be verified",
  );
  expect(
    fetchHandler.mock.calls.every(([path]) =>
      path.includes("com.atproto.space."),
    ),
  ).toBe(true);
});

it.each([320, 440, 560])(
  "round-trips a full preference snapshot with sidebar width %s",
  async (width) => {
    let record: Record<string, unknown> | undefined;
    const { session } = account((url, init) => {
      if (url.pathname.endsWith("getSpace")) return json(personal);
      if (url.pathname.endsWith("listRecords"))
        return json({
          records: [
            {
              collection: PREFERENCES_COLLECTION,
              rkey: "prefs",
              cid: "bafytest",
              value: record,
            },
          ],
        });
      const payload = JSON.parse(init!.body as string);
      record = payload.record;
      return json({
        uri: `${space}/${did}/${PREFERENCES_COLLECTION}/${payload.rkey}`,
        cid: "bafytest",
      });
    });
    const store = await openJournal(session);
    await store.savePreferences({ theme: "dark", sidebarWidth: width });
    expect(await store.getPreferences()).toEqual({
      theme: "dark",
      sidebarWidth: width,
    });
  },
);

it.each([319, 561, 400.5, NaN, Infinity])(
  "rejects invalid sidebar width %s before writing",
  async (sidebarWidth) => {
    const { session, fetchHandler } = account(() => json(personal));
    const store = await openJournal(session);
    await expect(
      store.savePreferences({ theme: "light", sidebarWidth }),
    ).rejects.toThrow("sidebar width");
    expect(fetchHandler).toHaveBeenCalledTimes(1);
  },
);

it("rejects invalid stored sidebar widths without silently replacing preferences", async () => {
  const { session } = account((url) =>
    json(
      url.pathname.endsWith("getSpace")
        ? personal
        : {
            records: [
              {
                collection: PREFERENCES_COLLECTION,
                rkey: "prefs",
                cid: "bafytest",
                value: {
                  $type: PREFERENCES_COLLECTION,
                  theme: "light",
                  createdAt: "2026-12-05T12:00:00Z",
                  sidebarWidth: 100,
                },
              },
            ],
          },
    ),
  );
  await expect((await openJournal(session)).getPreferences()).rejects.toThrow(
    "stored journal preferences",
  );
});
