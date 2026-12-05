// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAccountProfile } from "./useAccountProfile";
const mocks = vi.hoisted(() => ({ profile: vi.fn(), avatar: vi.fn() }));
vi.mock("./profile", () => ({
  loadAccountProfile: mocks.profile,
  loadAccountAvatar: mocks.avatar,
}));
const profile = {
  did: "did:plc:owner",
  handle: "owner.example",
  displayName: "Owner",
  avatar: "https://pds.example/avatar",
};
const create = vi.fn(() => "blob:avatar"),
  revoke = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  mocks.profile.mockResolvedValue(profile);
  mocks.avatar.mockResolvedValue(new Blob(["avatar"]));
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  create.mockReturnValue("blob:avatar");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("does no lookup before sign-in and revokes its avatar when the card unmounts", async () => {
  const { result, rerender, unmount } = renderHook(
    ({ did }: { did?: string }) => useAccountProfile(did),
    { initialProps: { did: undefined as string | undefined } },
  );
  expect(mocks.profile).not.toHaveBeenCalled();
  rerender({ did: profile.did });
  await waitFor(() => expect(result.current.avatar).toBe("blob:avatar"));
  unmount();
  expect(revoke).toHaveBeenCalledWith("blob:avatar");
});
it("keeps profile text usable when the image fails and recovers from profile failure", async () => {
  mocks.avatar.mockRejectedValue(new Error("CORS"));
  const { result, rerender } = renderHook(({ did }) => useAccountProfile(did), {
    initialProps: { did: profile.did },
  });
  await waitFor(() =>
    expect(result.current.profile?.handle).toBe("owner.example"),
  );
  expect(result.current.avatar).toBeUndefined();
  mocks.profile.mockRejectedValue(new Error("offline"));
  rerender({ did: "did:plc:other" });
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.profile).toBeUndefined();
});
it("aborts stale profile work and never creates a blob URL after unmount", async () => {
  let finish!: (value: Blob) => void;
  mocks.avatar.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { unmount } = renderHook(() => useAccountProfile(profile.did));
  await waitFor(() => expect(mocks.avatar).toHaveBeenCalled());
  const signal = mocks.profile.mock.calls[0][1];
  unmount();
  expect(signal.aborted).toBe(true);
  finish(new Blob(["avatar"]));
  await Promise.resolve();
  expect(create).not.toHaveBeenCalled();
});
