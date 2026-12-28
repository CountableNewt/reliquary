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
  deleteEntry: vi.fn(),
  getPreferences: vi.fn(),
  savePreferences: vi.fn(),
  navigate: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock("./auth", () => ({
  restoreOAuthSession: mocks.init,
  authClient: () => ({ revoke: mocks.revoke }),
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
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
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
  it("groups entries by their assigned month and year without repeating headers", async () => {
    mocks.listEntries.mockResolvedValue([
      {
        id: "one",
        title: "One",
        body: "First",
        createdAt: "2026-12-15T12:00:00Z",
      },
      {
        id: "two",
        title: "Two",
        body: "Second",
        createdAt: "2026-12-10T12:00:00Z",
      },
      {
        id: "three",
        title: "Three",
        body: "Backdated",
        createdAt: "2026-12-05T12:00:00Z",
        entryDate: "2026-11-12T12:00:00Z",
      },
      {
        id: "four",
        title: "Four",
        body: "Older",
        createdAt: "2025-12-10T12:00:00Z",
      },
    ]);
    const { container } = render(<App />);
    await screen.findByRole("heading", { name: "December 2026" });
    expect(
      [...container.querySelectorAll(".entry-month")].map(
        (el) => el.textContent,
      ),
    ).toEqual(["December 2026", "November 2026", "December 2025"]);
    expect(container.querySelector(".list-caption")?.textContent).toMatch(
      /All Entries\s*4/,
    );
    expect(
      screen.getByRole("button", { name: "Delete Entry: Three" }),
    ).toBeTruthy();
  });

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
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith("/login/?reauth=1"),
    );
    expect(screen.queryByRole("heading", { name: "Your Journal" })).toBeNull();
    expect(screen.queryByLabelText("Your ATProto handle")).toBeNull();
    expect(screen.queryByLabelText("Entry Title")).toBeNull();
  });
  it("keeps creation in the rail and settings beside the account", async () => {
    render(<App />);
    await screen.findByLabelText("Entry Title");
    expect(
      screen.getByRole("button", { name: /New Entry$/ }).closest(".rail"),
    ).toBeTruthy();
    const footer = screen
      .getByLabelText("Signed-in Account")
      .closest(".sidebar-footer");
    expect(
      footer?.contains(screen.getByRole("button", { name: "Settings" })),
    ).toBe(true);
  });

  it("hides and restores the desktop sidebar without interrupting writing", async () => {
    const { container } = render(<App />);
    const body = await screen.findByLabelText("Journal body");
    const sidebar = container.querySelector("aside")!;
    fireEvent.change(body, { target: { value: "In progress" } });
    fireEvent.click(screen.getByRole("button", { name: "Hide Sidebar" }));
    expect(sidebar.hidden).toBe(true);
    expect(
      screen.queryByRole("separator", { name: "Resize Sidebar" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show Sidebar" }));
    expect(sidebar.hidden).toBe(false);
    expect(screen.getByDisplayValue("In progress")).toBe(body);
  });

  it("saves the toolbar theme choice to the private Space", async () => {
    render(<App />);
    await screen.findByLabelText("Entry Title");
    fireEvent.click(
      screen.getByRole("button", { name: "Switch to Dark Mode" }),
    );
    await waitFor(() =>
      expect(mocks.savePreferences).toHaveBeenCalledWith(
        expect.objectContaining({ theme: "dark" }),
      ),
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("dark"),
    );
  });

  it("switches between full-page entries and the draft on narrow screens", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 767px)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    mocks.listEntries.mockResolvedValue([
      {
        id: "one",
        title: "One",
        body: "First",
        createdAt: "2026-12-01T12:00:00Z",
      },
    ]);
    const { container } = render(<App />);
    await screen.findByLabelText("Entry Title");
    const sidebar = container.querySelector("aside")!;
    const main = screen.getByRole("main");
    const openEntries = () =>
      fireEvent.click(screen.getByRole("button", { name: "All Entries" }));
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "My draft" },
    });
    expect(sidebar.hidden).toBe(true);
    openEntries();
    expect(sidebar.hidden).toBe(false);
    expect(main.hidden).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Return to Entry" }));
    expect(main.hidden).toBe(false);
    expect(screen.getByDisplayValue("My draft")).toBeTruthy();

    openEntries();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(sidebar.hidden).toBe(true);
    expect(main.hidden).toBe(false);
    expect(screen.getByDisplayValue("My draft")).toBeTruthy();

    openEntries();
    fireEvent.click(screen.getByRole("button", { name: /^One/ }));
    await screen.findByDisplayValue("One");
    expect(sidebar.hidden).toBe(true);
    expect(main.hidden).toBe(false);
  });
  it("autosaves while leaving the composer editable, then flushes before a new entry", async () => {
    render(<App />);
    const title = await screen.findByLabelText("Entry Title");
    fireEvent.change(title, { target: { value: "Quiet morning" } });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "Tea." },
    });
    await screen.findByText("Saved", {}, { timeout: 2500 });
    expect((title as HTMLInputElement).value).toBe("Quiet morning");
    expect(mocks.saveEntry).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Quiet morning", body: "Tea." }),
    );
    fireEvent.change(title, { target: { value: "A little later" } });
    fireEvent.click(screen.getByRole("button", { name: /New Entry$/ }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
      ).toBe(""),
    );
    expect(mocks.saveEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "A little later" }),
    );
    expect(document.querySelectorAll(".entry time[datetime]").length).toBe(1);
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
    fireEvent.click(screen.getByRole("button", { name: /New Entry$/ }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
    ).toBe("Still here");
    expect(
      (screen.getByLabelText("Journal body") as HTMLTextAreaElement).value,
    ).toBe("Keep these words");
    mocks.saveEntry.mockImplementation(async (entry) => entry);
    fireEvent.click(screen.getByRole("button", { name: "Retry Save" }));
    await screen.findByText("Saved");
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
    fireEvent.click(await screen.findByRole("button", { name: /^Earlier/ }));
    await screen.findByDisplayValue("Earlier");
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "New words" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Earlier/ }));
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
    fireEvent.click(screen.getByRole("button", { name: /New Entry$/ }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
    ).toBe("Retained");
    expect(screen.queryByText("Saved")).toBeNull();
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

describe("entry management", () => {
  const row = {
    id: "at:space/owner/at.reliquary.journal/self/owner/at.reliquary.entry/existing",
    title: "Earlier",
    body: "Words",
    createdAt: "2026-12-05T12:00:00Z",
  };
  it("renders rows without separators and cancels deletion without a private write", async () => {
    mocks.listEntries.mockResolvedValue([
      row,
      { ...row, id: row.id + "2", title: "Other" },
    ]);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<App />);
    await screen.findByLabelText("Entry Title");
    expect(document.querySelector(".entry-separator")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Entry: Earlier" }),
    );
    expect(mocks.deleteEntry).not.toHaveBeenCalled();
  });
  it("highlights the shared row containing both selection and deletion controls", async () => {
    mocks.listEntries.mockResolvedValue([row]);
    render(<App />);
    const select = await screen.findByRole("button", { name: /^Earlier/ });
    fireEvent.click(select);
    await screen.findByDisplayValue("Earlier");
    const container = select.closest(".entry-row")!;
    expect(container.classList.contains("chosen")).toBe(true);
    expect(
      container.contains(
        screen.getByRole("button", { name: "Delete Entry: Earlier" }),
      ),
    ).toBe(true);
    expect(select.classList.contains("chosen")).toBe(false);
  });
  it("waits for pending writes before deleting the active entry and resetting the composer", async () => {
    mocks.listEntries.mockResolvedValue([row]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /^Earlier/ }));
    await screen.findByDisplayValue("Earlier");
    let finish!: (entry: unknown) => void;
    mocks.saveEntry.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "New words" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Entry: Earlier" }),
    );
    expect(mocks.deleteEntry).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.saveEntry).toHaveBeenCalled());
    finish({ ...row, body: "New words" });
    await waitFor(() => expect(mocks.deleteEntry).toHaveBeenCalledWith(row.id));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Entry Title") as HTMLInputElement).value,
      ).toBe(""),
    );
    expect(screen.queryByRole("button", { name: /^Earlier/ })).toBeNull();
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("Earlier"),
    );
  });
  it("keeps failed deletions visible and offers fresh consent for refused delete access", async () => {
    mocks.listEntries.mockResolvedValue([row]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.deleteEntry.mockRejectedValue(
      Object.assign(new Error("scope"), { code: "InsufficientScope" }),
    );
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Entry: Earlier" }),
    );
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: /^Earlier/ })).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Approve Private Delete Access" })
        .getAttribute("href"),
    ).toBe("/login/?reauth=1");
  });
  it("backdates an entry while retaining its real creation time", async () => {
    mocks.listEntries.mockResolvedValue([row]);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /^Earlier/ }));
    await screen.findByDisplayValue("Earlier");
    fireEvent.change(screen.getByLabelText("Entry Date"), {
      target: { value: "2020-01-02T10:30" },
    });
    await screen.findByText("Saved", {}, { timeout: 2500 });
    await waitFor(
      () =>
        expect(mocks.saveEntry).toHaveBeenCalledWith(
          expect.objectContaining({
            createdAt: row.createdAt,
            entryDate: new Date("2020-01-02T10:30").toISOString(),
          }),
        ),
      { timeout: 2500 },
    );
    expect(
      document.querySelector("details .created-time")?.getAttribute("datetime"),
    ).toBe(row.createdAt);
  });
  it("keeps writing enabled while a sidebar width preference is saving", async () => {
    let finish!: () => void;
    mocks.savePreferences.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<App />);
    const title = await screen.findByLabelText("Entry Title");
    fireEvent.keyDown(
      screen.getByRole("separator", { name: "Resize Sidebar" }),
      { key: "ArrowRight" },
    );
    await waitFor(() => expect(mocks.savePreferences).toHaveBeenCalled());
    expect(title.closest("fieldset")?.disabled).toBe(false);
    finish();
    await waitFor(() =>
      expect(
        screen
          .getByRole("separator", { name: "Resize Sidebar" })
          .getAttribute("aria-disabled"),
      ).toBeNull(),
    );
  });
  it("restores sidebar width and preserves it when changing themes", async () => {
    mocks.getPreferences.mockResolvedValue({
      theme: "light",
      sidebarWidth: 440,
    });
    render(<App />);
    await screen.findByLabelText("Entry Title");
    expect(
      (document.querySelector(".app") as HTMLElement).style.getPropertyValue(
        "--sidebar-width",
      ),
    ).toBe("440px");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "dark" },
    });
    await waitFor(() =>
      expect(mocks.savePreferences).toHaveBeenCalledWith({
        theme: "dark",
        sidebarWidth: 440,
      }),
    );
  });
});
