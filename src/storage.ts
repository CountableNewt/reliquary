import type { OAuthSession } from "@atproto/oauth-client-browser";

export const SPACE_TYPE = "at.reliquary.journal";
export const ENTRY_COLLECTION = "at.reliquary.entry";
export const PREFERENCES_COLLECTION = "at.reliquary.preferences";
const PERSONAL_POLICY = "com.atproto.personalspace.policy";

export interface Entry {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  entryDate?: string;
}
export interface Preferences {
  theme: "light" | "dark";
  sidebarWidth?: number;
}
type Json = Record<string, unknown>;

class SpaceError extends Error {
  constructor(readonly code: string) {
    super(
      "Your private journal could not be accessed. Check that your PDS supports Spaces and that you granted private journal access.",
    );
  }
}
const object = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const timestamp = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T/.test(value) &&
  Number.isFinite(Date.parse(value));
const recordKey = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[A-Za-z0-9._~:-]{1,512}$/.test(value) &&
  value !== "." &&
  value !== "..";
const sidebarWidth = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 320 &&
  value <= 560;

/** All journal data stays in an owner-bound personal Space; public repo APIs are never used. */
export async function openJournal(session: OAuthSession) {
  const owner = session.did;
  if (!/^did:[a-z]+:[A-Za-z0-9._:%-]+$/.test(owner))
    throw new Error("Invalid account identity");
  const space = `at:space/${owner}/${SPACE_TYPE}/self`;
  const uri = (collection: string, key: string) =>
    `${space}/${owner}/${collection}/${key}`;

  async function request(
    method: string,
    query?: Record<string, string>,
    body?: Json,
  ): Promise<Json> {
    const path = `/xrpc/com.atproto.space.${method}${query ? `?${new URLSearchParams(query)}` : ""}`;
    const response = await session.fetchHandler(
      path,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : { method: "GET", cache: "no-store" },
    );
    const result: unknown = await response.json().catch(() => null);
    if (!response.ok)
      throw new SpaceError(
        object(result) && typeof result.error === "string"
          ? result.error
          : "RequestFailed",
      );
    if (!object(result)) throw new Error("Invalid private journal response");
    return result;
  }

  async function verifyPolicy() {
    const result = await request("getSpace", { space });
    if (
      result.space !== space ||
      !object(result.policy) ||
      Object.keys(result.policy).length !== 1 ||
      result.policy.$type !== PERSONAL_POLICY
    ) {
      throw new Error(
        "Reliquary requires an owner-only personal Space. This journal was not opened.",
      );
    }
  }
  try {
    await verifyPolicy();
  } catch (error) {
    if (!(error instanceof SpaceError) || error.code !== "SpaceNotFound")
      throw error;
    try {
      const created = await request("createSpace", undefined, {
        spaceType: SPACE_TYPE,
        skey: "self",
        policy: { $type: PERSONAL_POLICY },
      });
      if (created.space !== space)
        throw new Error("Unexpected private Space destination");
    } catch (creationError) {
      if (
        !(creationError instanceof SpaceError) ||
        creationError.code !== "SpaceAlreadyExists"
      )
        throw creationError;
    }
    await verifyPolicy();
  }

  async function list(
    collection: string,
  ): Promise<{ id: string; value: Json }[]> {
    await verifyPolicy();
    const records: { id: string; value: Json }[] = [];
    const cursors = new Set<string>();
    const keys = new Set<string>();
    let cursor = "";
    do {
      const page = await request("listRecords", {
        space,
        repo: owner,
        collection,
        limit: "100",
        ...(cursor ? { cursor } : {}),
      });
      if (!Array.isArray(page.records))
        throw new Error("Invalid private journal records");
      for (const record of page.records) {
        if (
          !object(record) ||
          record.collection !== collection ||
          !recordKey(record.rkey) ||
          !object(record.value) ||
          record.value.$type !== collection ||
          typeof record.cid !== "string" ||
          !record.cid ||
          keys.has(record.rkey)
        ) {
          throw new Error("Invalid private journal record");
        }
        keys.add(record.rkey);
        records.push({ id: uri(collection, record.rkey), value: record.value });
      }
      if (page.cursor !== undefined && typeof page.cursor !== "string")
        throw new Error("Invalid private journal cursor");
      cursor = (page.cursor as string | undefined) ?? "";
      if (cursor && cursors.has(cursor))
        throw new Error("Private journal pagination did not advance");
      cursors.add(cursor);
    } while (cursor);
    return records;
  }

  async function create(
    collection: string,
    value: Json,
    stableKey?: string,
  ): Promise<string> {
    await verifyPolicy();
    const rkey = stableKey ?? crypto.randomUUID();
    const record = { $type: collection, ...value };
    let result: Json;
    try {
      result = await request("createRecord", undefined, {
        space,
        repo: owner,
        collection,
        rkey,
        record,
      });
    } catch (error) {
      if (
        !stableKey ||
        !(error instanceof SpaceError) ||
        error.code !== "RecordAlreadyExists"
      )
        throw error;
      // A response can be lost after the PDS commits. Adopt only the exact
      // owner-bound immutable entry, never an unrelated record at this key.
      result = await request("getRecord", {
        space,
        repo: owner,
        collection,
        rkey,
      });
      const existing = result.value;
      if (
        !object(existing) ||
        Object.keys(existing).length !== Object.keys(record).length ||
        Object.entries(record).some(([key, value]) => existing[key] !== value)
      ) {
        throw new Error(
          "An existing entry did not match this save. Your writing has been retained.",
        );
      }
    }
    if (
      result.uri !== uri(collection, rkey) ||
      typeof result.cid !== "string" ||
      !result.cid
    )
      throw new Error("Private journal write could not be verified");
    return result.uri;
  }

  return {
    async listEntries(): Promise<Entry[]> {
      const entries = (await list(ENTRY_COLLECTION)).map(({ id, value }) => {
        if (
          typeof value.title !== "string" ||
          !value.title.trim() ||
          value.title.length > 300 ||
          typeof value.body !== "string" ||
          value.body.length > 100_000 ||
          !timestamp(value.createdAt) ||
          (value.entryDate !== undefined && !timestamp(value.entryDate))
        )
          throw new Error("Invalid stored journal entry");
        return {
          id,
          title: value.title,
          // The published schema requires a nonempty string. A lone newline
          // represents an otherwise empty autosaved body without schema changes.
          body: value.body === "\n" ? "" : value.body,
          createdAt: value.createdAt,
          ...(value.entryDate !== undefined
            ? { entryDate: value.entryDate as string }
            : {}),
        };
      });
      return entries.sort(
        (a, b) =>
          Date.parse(b.entryDate ?? b.createdAt) -
            Date.parse(a.entryDate ?? a.createdAt) ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
          a.id.localeCompare(b.id),
      );
    },
    async saveEntry(input: Entry): Promise<Entry> {
      if (typeof input.id !== "string")
        throw new Error("Entry does not belong to this private journal.");
      const prefix = uri(ENTRY_COLLECTION, "");
      const isDraftKey =
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
          input.id,
        );
      const rkey = input.id.startsWith(prefix)
        ? input.id.slice(prefix.length)
        : isDraftKey
          ? input.id
          : undefined;
      if (!rkey || !recordKey(rkey))
        throw new Error("Entry does not belong to this private journal.");
      if (
        typeof input.title !== "string" ||
        typeof input.body !== "string" ||
        input.title.length > 300 ||
        input.body.length > 100_000 ||
        (!input.title.trim() && !input.body.trim() && isDraftKey) ||
        !timestamp(input.createdAt) ||
        (input.entryDate !== undefined && !timestamp(input.entryDate))
      )
        throw new Error("Add a title or body before saving your entry.");
      const title = input.title.trim() || "Untitled Entry";
      const body = input.body || "\n";
      await verifyPolicy();
      // Spaces offers unconditional replacement, not compare-and-swap. The UI
      // serializes this tab's writes; simultaneous tabs remain last-write-wins.
      const result = await request("putRecord", undefined, {
        space,
        repo: owner,
        collection: ENTRY_COLLECTION,
        rkey,
        record: {
          $type: ENTRY_COLLECTION,
          title,
          body,
          createdAt: input.createdAt,
          ...(input.entryDate !== undefined
            ? { entryDate: input.entryDate }
            : {}),
        },
      });
      if (
        result.uri !== uri(ENTRY_COLLECTION, rkey) ||
        typeof result.cid !== "string" ||
        !result.cid
      ) {
        throw new Error("Private journal write could not be verified");
      }
      return {
        id: result.uri,
        title,
        body: body === "\n" ? "" : body,
        createdAt: input.createdAt,
        ...(input.entryDate !== undefined
          ? { entryDate: input.entryDate }
          : {}),
      };
    },
    async deleteEntry(id: string): Promise<void> {
      const prefix = uri(ENTRY_COLLECTION, "");
      const rkey =
        typeof id === "string" && id.startsWith(prefix)
          ? id.slice(prefix.length)
          : undefined;
      if (!rkey || !recordKey(rkey))
        throw new Error("Entry does not belong to this private journal.");
      await verifyPolicy();
      // deleteRecord ensures absence even on repeated deletion. There is no
      // conditional deletion field in the Spaces contract.
      const result = await request("deleteRecord", undefined, {
        space,
        repo: owner,
        collection: ENTRY_COLLECTION,
        rkey,
      });
      if (Object.keys(result).length !== 0)
        throw new Error("Private journal deletion could not be verified");
    },
    async createEntry(input: Omit<Entry, "id">): Promise<Entry> {
      if (
        !input.title.trim() ||
        input.title.length > 300 ||
        !input.body.trim() ||
        input.body.length > 100_000 ||
        !timestamp(input.createdAt) ||
        (input.entryDate !== undefined && !timestamp(input.entryDate))
      )
        throw new Error("Add a title and body before saving your entry.");
      const value = {
        title: input.title.trim(),
        body: input.body,
        createdAt: input.createdAt,
        ...(input.entryDate !== undefined
          ? { entryDate: input.entryDate }
          : {}),
      };
      // Including the draft's original creation timestamp distinguishes entries
      // while preserving identity when the same save is retried after a timeout.
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(value)),
      );
      const key = `entry-${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
      return { id: await create(ENTRY_COLLECTION, value, key), ...value };
    },
    async getPreferences(): Promise<Preferences | undefined> {
      const preferences = (await list(PREFERENCES_COLLECTION))
        .map((record) => {
          if (
            (record.value.theme !== "light" && record.value.theme !== "dark") ||
            !timestamp(record.value.createdAt) ||
            (record.value.sidebarWidth !== undefined &&
              !sidebarWidth(record.value.sidebarWidth))
          )
            throw new Error("Invalid stored journal preferences");
          return {
            ...record,
            createdAt: record.value.createdAt,
            theme: record.value.theme as Preferences["theme"],
            ...(record.value.sidebarWidth !== undefined
              ? { sidebarWidth: record.value.sidebarWidth as number }
              : {}),
          };
        })
        .sort(
          (a, b) =>
            Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
            b.id.localeCompare(a.id),
        );
      return preferences[0]
        ? {
            theme: preferences[0].theme,
            ...(preferences[0].sidebarWidth !== undefined
              ? { sidebarWidth: preferences[0].sidebarWidth }
              : {}),
          }
        : undefined;
    },
    async savePreferences(preferences: Preferences): Promise<void> {
      if (preferences.theme !== "light" && preferences.theme !== "dark")
        throw new Error("Invalid journal theme");
      if (
        preferences.sidebarWidth !== undefined &&
        !sidebarWidth(preferences.sidebarWidth)
      )
        throw new Error("Invalid journal sidebar width");
      // Immutable snapshots avoid claiming conditional updates that Spaces cannot provide.
      await create(PREFERENCES_COLLECTION, {
        theme: preferences.theme,
        ...(preferences.sidebarWidth !== undefined
          ? { sidebarWidth: preferences.sidebarWidth }
          : {}),
        createdAt: new Date().toISOString(),
      });
    },
  };
}
