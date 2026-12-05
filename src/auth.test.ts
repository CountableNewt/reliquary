// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  restore: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("@atproto/oauth-client-browser", () => ({
  oauthClientMetadataSchema: { parse: (value: unknown) => value },
  BrowserOAuthClient: class {
    init = mocks.init;
    initRestore = mocks.restore;
    signInRedirect = mocks.redirect;
    clientMetadata = { scope: "original" };
  },
}));
import {
  authClient,
  startOAuthSignIn,
  restoreOAuthSession,
  completeOAuthCallback,
  hasOAuthCallback,
} from "./auth";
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
  const result = {
    session: { did: "did:plc:owner" },
    state: JSON.stringify(authClient().clientMetadata),
  };
  mocks.init.mockResolvedValue(result);
  await startOAuthSignIn("owner.test");
  const first = completeOAuthCallback();
  expect(completeOAuthCallback()).toBe(first);
  expect(await first).toBe(result);
  expect(mocks.init).toHaveBeenCalledTimes(1);
  mocks.restore.mockResolvedValue(result);
  expect(await restoreOAuthSession()).toBe(result);
});

it("requires new consent for legacy or changed metadata, accepts fresh consent without scope comparisons", async () => {
  localStorage.clear();
  const result = {
    session: { did: "did:plc:owner" },
    state: JSON.stringify(authClient().clientMetadata),
  };
  mocks.restore.mockResolvedValue(result);
  expect(await restoreOAuthSession()).toBeUndefined();
  await startOAuthSignIn("owner.test");
  expect(mocks.redirect).toHaveBeenCalledWith("owner.test", {
    prompt: "consent",
    state: JSON.stringify(authClient().clientMetadata),
  });
  localStorage.setItem(
    "reliquary.oauth.metadata:did:plc:owner",
    JSON.stringify(authClient().clientMetadata),
  );
  expect(await restoreOAuthSession()).toBe(result);
  localStorage.setItem(
    "reliquary.oauth.metadata:did:plc:owner",
    "older metadata",
  );
  expect(await restoreOAuthSession()).toBeUndefined();
});

it("does not approve metadata changed while authorization was in flight", async () => {
  vi.resetModules();
  localStorage.clear();
  const auth = await import("./auth");
  await auth.startOAuthSignIn("owner.test");

  mocks.init.mockResolvedValue({
    session: { did: "did:plc:owner" },
    state: "old metadata",
  });
  await auth.completeOAuthCallback();
  expect(await auth.restoreOAuthSession()).toBeUndefined();
});

it("does not stamp a restored session when init receives a malformed callback", async () => {
  vi.resetModules();
  localStorage.clear();
  const auth = await import("./auth");
  mocks.init.mockResolvedValue({ session: { did: "did:plc:owner" } });
  expect(await auth.completeOAuthCallback()).toBeUndefined();
  expect(await auth.restoreOAuthSession()).toBeUndefined();
});
