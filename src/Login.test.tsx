// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import Login from "./Login";
const mocks = vi.hoisted(() => ({
  restore: vi.fn(),
  redirect: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("./auth", () => ({
  restoreOAuthSession: mocks.restore,
  startOAuthSignIn: mocks.redirect,
}));
vi.mock("./navigation", () => ({ navigate: mocks.navigate }));
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/login/");
  mocks.restore.mockResolvedValue(undefined);
});
describe("separate login page", () => {
  it("offers recovery when session initialization throws synchronously", async () => {
    mocks.restore.mockImplementation(() => {
      throw new Error("client unavailable");
    });
    render(<Login />);
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("ATProto Handle") as HTMLInputElement).disabled,
    ).toBe(false);
  });
  it("allows explicit reauthorization without redirecting the stale session back to the journal", async () => {
    window.history.replaceState(null, "", "/login/?reauth=1");
    mocks.restore.mockResolvedValue({ session: { did: "did:plc:owner" } });
    render(<Login />);
    await waitFor(() =>
      expect(
        (screen.getByLabelText("ATProto Handle") as HTMLInputElement).disabled,
      ).toBe(false),
    );
    expect(mocks.restore).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("ATProto Handle"), {
      target: { value: "sam.example" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(mocks.redirect).toHaveBeenCalledWith("sam.example"),
    );
  });
  it("offers sign-in without any journal shell and submits the normalized handle", async () => {
    render(<Login />);
    const input = await screen.findByLabelText("ATProto Handle");
    await waitFor(() =>
      expect((input as HTMLInputElement).disabled).toBe(false),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Open Your Journal" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Back to Home" }).getAttribute("href"),
    ).toBe("/");
    expect(
      screen.getByRole("button", { name: /Switch to .* Mode/ }),
    ).toBeTruthy();
    fireEvent.change(input, { target: { value: "  sam.example  " } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(mocks.redirect).toHaveBeenCalledWith("sam.example"),
    );
  });
  it("redirects an existing session to the journal", async () => {
    mocks.restore.mockResolvedValue({ session: { did: "did:plc:owner" } });
    render(<Login />);
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith("/journal/"),
    );
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
  it("shows a recoverable callback error and lets the owner retry", async () => {
    window.history.replaceState(null, "", "/login/?error=callback");
    render(<Login />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Continue",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
  });
  it("retains the handle when starting sign-in fails", async () => {
    mocks.redirect.mockRejectedValue(new Error("offline"));
    render(<Login />);
    const input = screen.getByLabelText("ATProto Handle") as HTMLInputElement;
    await waitFor(() => expect(input.disabled).toBe(false));
    fireEvent.change(input, { target: { value: "sam.example" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("alert");
    expect(input.value).toBe("sam.example");
  });
});
