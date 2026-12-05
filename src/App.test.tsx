// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "./App";
const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  listEntries: vi.fn(),
  saveEntry: vi.fn(),
  getPreferences: vi.fn(),
  savePreferences: vi.fn(),
  navigate: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock("./auth", () => ({
  authClient: () => ({ initRestore: mocks.init, revoke: mocks.revoke }),
}));
vi.mock("./navigation", () => ({ navigate: mocks.navigate }));
vi.mock("./useAccountProfile", () => ({
  useAccountProfile: () => ({
    profile: {
      did: "did:plc:test",
      handle: "test.example",
      displayName: "Test Account",
    },
    loading: false,
  }),
}));
vi.mock("./storage", () => ({ openJournal: async () => mocks }));
vi.mock("@stygian/markdown-editor", () => ({
  MarkdownBlockEditor: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (s: string) => void;
  }) => (
    <textarea
      aria-label="Journal body"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
  BlockDocumentRenderer: ({ document }: { document: string }) => (
    <div>{document}</div>
  ),
  importMarkdownDocument: (body: string) => body,
}));
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  delete document.documentElement.dataset.theme;
  document.documentElement.classList.remove("dark");
  mocks.init.mockResolvedValue({
    session: {
      did: "did:plc:test",
      getTokenInfo: async () => ({
        scope:
          "atproto space:at.reliquary.journal?authority=self&action=update",
      }),
    },
  });
  mocks.saveEntry.mockImplementation(async (entry) => ({
    ...entry,
    id: entry.id.startsWith("at:space/")
      ? entry.id
      : `at:space/owner/at.reliquary.journal/self/owner/at.reliquary.entry/${entry.id}`,
  }));
  mocks.listEntries.mockResolvedValue([]);
  mocks.getPreferences.mockResolvedValue({ theme: "light" });
});
describe("journal workflow", () => {
  it("applies a saved private preference over the system theme", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    mocks.getPreferences.mockResolvedValue({ theme: "light" });
    render(<App />);
    await screen.findByLabelText("Entry Title");
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("light"),
    );
    vi.unstubAllGlobals();
  });
  it("keeps the system theme when there is no saved preference", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    mocks.getPreferences.mockResolvedValue(undefined);
    render(<App />);
    await screen.findByLabelText("Entry Title");
    expect(document.documentElement.dataset.theme).toBe("dark");
    vi.unstubAllGlobals();
  });
  it("revokes the session and returns to the separate login page on sign out", async () => {
    render(<App />);
    await screen.findByLabelText("Entry Title");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login/"));
    expect(mocks.revoke).toHaveBeenCalledWith("did:plc:test");
  });
  it("keeps the journal open with a recoverable error when sign out fails", async () => {
    mocks.revoke.mockRejectedValue(new Error("offline"));
    render(<App />);
    await screen.findByLabelText("Entry Title");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    await screen.findByRole("alert");
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Sign Out" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
  it("redirects signed-out visitors without rendering the journal shell", async () => {
    mocks.init.mockResolvedValue(undefined);
    render(<App />);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login/"));
    expect(screen.queryByRole("heading", { name: "Your Journal" })).toBeNull();
    expect(screen.queryByLabelText("Your ATProto handle")).toBeNull();
    expect(screen.queryByLabelText("Entry Title")).toBeNull();
  });
  it("puts the heading above navigation and the profile after the entries", async () => {
    render(<App />);
    await screen.findByLabelText("Entry Title");
    const heading = screen.getByRole("heading", {
      name: "Your Journal",
    });
    const navigation = screen.getByRole("navigation", {
      name: "Journal",
    });
    const profile = screen.getByLabelText("Signed-in Account");
    expect(
      heading.compareDocumentPosition(navigation) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      navigation.compareDocumentPosition(profile) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(profile.closest(".sidebar-footer")?.parentElement?.className).toBe(
      "journal-sidebar",
    );
  });
  it("autosaves while leaving the composer editable, then flushes before a new entry", async () => {
    render(<App />);
    const title = await screen.findByLabelText("Entry Title");
    fireEvent.change(title, { target: { value: "Quiet morning" } });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "Tea." },
    });
    await screen.findByText(
      "Saved to your private Space.",
      {},
      { timeout: 2500 },
    );
    expect((title as HTMLInputElement).value).toBe("Quiet morning");
    expect(mocks.saveEntry).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Quiet morning", body: "Tea." }),
    );
    fireEvent.change(title, { target: { value: "A little later" } });
    fireEvent.click(screen.getByRole("button", { name: "+ New Entry" }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
      ).toBe(""),
    );
    expect(mocks.saveEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "A little later" }),
    );
    expect(document.querySelectorAll("time[datetime]").length).toBe(2);
  });
  it("preserves writing and blocks switching after failed autosave, with an explicit retry", async () => {
    mocks.saveEntry.mockRejectedValue(new Error("offline"));
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Entry Title"), {
      target: { value: "Still here" },
    });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "Keep these words" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+ New Entry" }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
    ).toBe("Still here");
    expect(
      (screen.getByLabelText("Journal body") as HTMLTextAreaElement).value,
    ).toBe("Keep these words");
    mocks.saveEntry.mockImplementation(async (entry) => entry);
    fireEvent.click(screen.getByRole("button", { name: "Retry Save" }));
    await screen.findByText("Saved to your private Space.");
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("keeps newer typing when the current entry is clicked before autosave", async () => {
    const saved = {
      id: "existing",
      title: "Earlier",
      body: "Old words",
      createdAt: "2026-12-04T12:00:00Z",
    };
    mocks.listEntries.mockResolvedValue([saved]);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Earlier/ }));
    await screen.findByDisplayValue("Earlier");
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "New words" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Earlier/ }));
    expect(
      (screen.getByLabelText("Journal body") as HTMLTextAreaElement).value,
    ).toBe("New words");
  });
  it.each([
    "atproto space:at.reliquary.journal?authority=did:plc:test&action=update",
    "atproto space:at.reliquary.journal?authority=self",
    "atproto space:at.reliquary.journal?authority=self&action=read_self&action=create",
  ])(
    "opens the verified private journal without rejecting a provider scope representation: %s",
    async (scope) => {
      mocks.init.mockResolvedValue({
        session: { did: "did:plc:test", getTokenInfo: async () => ({ scope }) },
      });
      render(<App />);
      await screen.findByLabelText("Entry Title");
      expect(screen.queryByText(/Sign in again to allow/)).toBeNull();
      expect(mocks.saveEntry).not.toHaveBeenCalled();
    },
  );
  it("keeps refused PDS writes visibly unsaved without blocking journal sign-in", async () => {
    mocks.saveEntry.mockRejectedValue(new Error("InsufficientScope"));
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Entry Title"), {
      target: { value: "Retained" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+ New Entry" }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
    ).toBe("Retained");
    expect(screen.queryByText("Saved to your private Space.")).toBeNull();
    expect(screen.getByRole("button", { name: "Retry Save" })).toBeTruthy();
  });
  it("opens no composer when private storage cannot be verified", async () => {
    mocks.listEntries.mockRejectedValue(new Error("unsafe policy"));
    render(<App />);
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Entry Title")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Your Journal" })).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Return to Sign In" })
        .getAttribute("href"),
    ).toBe("/login/?reauth=1");
    expect(mocks.saveEntry).not.toHaveBeenCalled();
  });
  it("only applies a theme after its space write succeeds", async () => {
    render(<App />);
    await screen.findByLabelText("Entry Title");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    mocks.savePreferences.mockRejectedValue(new Error("offline"));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "dark" },
    });
    await screen.findByRole("alert");
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("light"),
    );
  });
});
