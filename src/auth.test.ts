// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock("@atproto/oauth-client-browser", () => ({
  BrowserOAuthClient: class {
    init = mocks.init;
  },
}));
import { completeOAuthCallback, hasOAuthCallback } from "./auth";
it("recognizes query and fragment OAuth responses without activating on ordinary landing parameters", () => {
  expect(
    hasOAuthCallback({
      search: "?code=one&state=two&iss=https%3A%2F%2Fpds.test",
      hash: "",
    }),
  ).toBe(true);
  expect(hasOAuthCallback({ search: "", hash: "#code=one&state=two" })).toBe(
    true,
  );
  expect(
    hasOAuthCallback({ search: "?error=access_denied&state=two", hash: "" }),
  ).toBe(true);
  expect(
    hasOAuthCallback({ search: "?error=unrelated", hash: "#journal" }),
  ).toBe(false);
  expect(hasOAuthCallback({ search: "", hash: "" })).toBe(false);
});
it("consumes an authorization callback only once across duplicate mounts", async () => {
  const result = { session: { did: "did:plc:owner" } };
  mocks.init.mockResolvedValue(result);
  const first = completeOAuthCallback();
  expect(completeOAuthCallback()).toBe(first);
  expect(await first).toBe(result);
  expect(mocks.init).toHaveBeenCalledTimes(1);
});
