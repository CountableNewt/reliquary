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
  createEntry: vi.fn(),
  getPreferences: vi.fn(),
  savePreferences: vi.fn(),
}));
vi.mock("./auth", () => ({ authClient: () => ({ init: mocks.init }) }));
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
  mocks.init.mockResolvedValue({ session: { did: "did:plc:test" } });
  mocks.listEntries.mockResolvedValue([]);
  mocks.getPreferences.mockResolvedValue({ theme: "light" });
});
describe("journal workflow", () => {
  it("locks the draft while its saved snapshot is in flight", async () => {
    render(<App />);
    const title = await screen.findByLabelText("Entry title");
    fireEvent.change(title, { target: { value: "Stay still" } });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "A snapshot" },
    });
    let finish!: (value: unknown) => void;
    mocks.createEntry.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
    expect(title.closest("fieldset")?.disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: /New entry/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    finish({
      id: "entry-1",
      title: "Stay still",
      body: "A snapshot",
      createdAt: new Date().toISOString(),
    });
    await screen.findByRole("heading", { name: "Stay still" });
  });
  it("keeps save disabled until a title and body exist, then saves and displays the timestamp", async () => {
    render(<App />);
    const title = await screen.findByLabelText("Entry title");
    const save = screen.getByRole("button", { name: "Save entry" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(title, { target: { value: "Quiet morning" } });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "A warm cup of tea." },
    });
    mocks.createEntry.mockImplementation(async (input) => {
      mocks.listEntries.mockResolvedValue([{ id: "entry-1", ...input }]);
      return { id: "entry-1", ...input };
    });
    fireEvent.click(save);
    await screen.findByRole("heading", { name: "Quiet morning" });
    expect(mocks.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Quiet morning",
        body: "A warm cup of tea.",
        createdAt: expect.any(String),
      }),
    );
    expect(document.querySelectorAll("time[datetime]").length).toBe(2);
  });
  it("preserves unsaved writing after a failed save", async () => {
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Entry title"), {
      target: { value: "Still here" },
    });
    fireEvent.change(screen.getByLabelText("Journal body"), {
      target: { value: "Keep these words" },
    });
    mocks.createEntry.mockRejectedValue(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Entry title") as HTMLInputElement).value,
    ).toBe("Still here");
    expect(
      (screen.getByLabelText("Journal body") as HTMLTextAreaElement).value,
    ).toBe("Keep these words");
  });
  it("opens no composer when private storage cannot be verified", async () => {
    mocks.listEntries.mockRejectedValue(new Error("unsafe policy"));
    render(<App />);
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Entry title")).toBeNull();
    expect(mocks.createEntry).not.toHaveBeenCalled();
  });
  it("only applies a theme after its space write succeeds", async () => {
    render(<App />);
    await screen.findByLabelText("Entry title");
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
