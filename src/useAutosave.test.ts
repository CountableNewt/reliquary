// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAutosave } from "./useAutosave";
import type { Entry } from "./storage";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const tick = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800);
  });
};
it("debounces typing and writes successive edits to the same identity and timestamp", async () => {
  vi.useFakeTimers();
  const save = vi.fn(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  act(() => result.current.change({ title: "A" }));
  act(() => result.current.change({ body: "Thought" }));
  expect(save).not.toHaveBeenCalled();
  await tick();
  const first = save.mock.calls[0][0];
  act(() => result.current.change({ body: "Another thought" }));
  await tick();
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[1][0]).toMatchObject({
    id: first.id,
    createdAt: first.createdAt,
    body: "Another thought",
  });
});
it("serializes writes and flushes typing that arrives during an in-flight save", async () => {
  vi.useFakeTimers();
  let finish!: (entry: Entry) => void;
  const save = vi
    .fn()
    .mockImplementationOnce(
      (entry: Entry) =>
        new Promise<Entry>((resolve) => {
          finish = () => resolve(entry);
        }),
    )
    .mockImplementation(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  act(() => result.current.change({ body: "First" }));
  await tick();
  act(() => result.current.change({ body: "Newest" }));
  await tick();
  expect(save).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish(save.mock.calls[0][0]);
  });
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[1][0].body).toBe("Newest");
  expect(result.current.draft.body).toBe("Newest");
  expect(result.current.status).toBe("saved");
});
it("keeps failed changes dirty, guards unloading, and retries with the same key", async () => {
  const save = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementation(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  act(() => result.current.change({ body: "Stay" }));
  await act(async () => {
    expect(await result.current.flush()).toBe(false);
  });
  const warning = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(warning);
  expect(warning.defaultPrevented).toBe(true);
  await act(async () => {
    expect(await result.current.flush()).toBe(true);
  });
  expect(save.mock.calls[0][0].id).toBe(save.mock.calls[1][0].id);
  const clean = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(clean);
  expect(clean.defaultPrevented).toBe(false);
});
it("does not create empty new entries and preserves an opened entry's creation time", async () => {
  const save = vi.fn(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  await act(async () => {
    await result.current.flush();
  });
  expect(save).not.toHaveBeenCalled();
  const existing = {
    id: "existing",
    title: "Earlier",
    body: "Words",
    createdAt: "2026-12-04T12:00:00Z",
  };
  act(() => result.current.open(existing));
  act(() => result.current.change({ title: "Updated" }));
  await act(async () => {
    await result.current.flush();
  });
  expect(save).toHaveBeenCalledWith({ ...existing, title: "Updated" });
});

it("adopts the saved identity without losing a cleared or edited in-flight draft", async () => {
  let finish!: (entry: Entry) => void;
  const save = vi
    .fn()
    .mockImplementationOnce(
      (entry: Entry) =>
        new Promise<Entry>((resolve) => {
          finish = () => resolve({ ...entry, id: "canonical" });
        }),
    )
    .mockImplementation(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  act(() => result.current.change({ body: "First" }));
  let pending!: Promise<boolean>;
  act(() => {
    pending = result.current.flush();
  });
  act(() => result.current.change({ body: "" }));
  await act(async () => {
    finish(save.mock.calls[0][0]);
    await pending;
  });
  expect(save.mock.calls[1][0]).toMatchObject({ id: "canonical", body: "" });
  expect(result.current.draft.body).toBe("");
  expect(result.current.status).toBe("saved");
});

it("saves backdating on an existing entry and skips date-only empty new drafts", async () => {
  const save = vi.fn(async (entry: Entry) => entry);
  const { result } = renderHook(() => useAutosave(save, vi.fn()));
  act(() => result.current.change({ entryDate: "2020-01-01T00:00:00Z" }));
  await act(async () => {
    await result.current.flush();
  });
  expect(save).not.toHaveBeenCalled();
  expect(result.current.status).toBe("idle");
  const existing = {
    id: "canonical",
    title: "Past",
    body: "Words",
    createdAt: "2026-12-05T12:00:00Z",
  };
  act(() => result.current.open(existing));
  act(() => result.current.change({ entryDate: "2020-01-02T00:00:00Z" }));
  await act(async () => {
    await result.current.flush();
  });
  expect(save).toHaveBeenCalledWith({
    ...existing,
    entryDate: "2020-01-02T00:00:00Z",
  });
});
