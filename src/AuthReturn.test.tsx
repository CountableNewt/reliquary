// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import AuthReturn from "./AuthReturn";
const mocks = vi.hoisted(() => ({
  complete: vi.fn(),
  detect: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("./auth", () => ({
  completeOAuthCallback: mocks.complete,
  hasOAuthCallback: mocks.detect,
}));
vi.mock("./navigation", () => ({ navigate: mocks.navigate }));
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
});
it("does nothing on an ordinary landing visit", () => {
  mocks.detect.mockReturnValue(false);
  const { container } = render(<AuthReturn />);
  expect(container.textContent).toBe("");
  expect(mocks.complete).not.toHaveBeenCalled();
  expect(mocks.navigate).not.toHaveBeenCalled();
});
it("finishes a callback and navigates into the journal", async () => {
  mocks.detect.mockReturnValue(true);
  mocks.complete.mockResolvedValue({ session: {} });
  render(
    <StrictMode>
      <AuthReturn />
    </StrictMode>,
  );
  expect(screen.getByRole("status").closest("main")?.className).toContain(
    "auth-callback",
  );
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/journal/"));
  expect(mocks.navigate).toHaveBeenCalledTimes(1);
});
it("keeps the original callback intent when initialization strips the URL under StrictMode", async () => {
  window.history.replaceState(null, "", "/?code=one&state=two");
  mocks.detect.mockImplementation((location) =>
    location.search.includes("code="),
  );
  mocks.complete.mockImplementation(() => {
    window.history.replaceState(null, "", "/");
    return Promise.resolve({ session: {} });
  });
  render(
    <StrictMode>
      <AuthReturn />
    </StrictMode>,
  );
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/journal/"));
  expect(mocks.navigate).toHaveBeenCalledTimes(1);
});
it("routes a rejected OAuth callback to a recoverable login error", async () => {
  mocks.detect.mockReturnValue(true);
  mocks.complete.mockRejectedValue(new Error("invalid code"));
  render(<AuthReturn />);
  await waitFor(() =>
    expect(mocks.navigate).toHaveBeenCalledWith("/login/?error=callback"),
  );
});
