// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  listEntries: vi.fn(),
  saveEntry: vi.fn(),
  getPreferences: vi.fn(),
  savePreferences: vi.fn(),
}));
vi.mock("./auth", () => ({
  restoreOAuthSession: async () => ({
    session: {
      did: "did:plc:test",
      getTokenInfo: async () => ({
        scope:
          "atproto space:at.reliquary.journal?authority=self&action=update",
      }),
    },
  }),
}));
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
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.listEntries.mockResolvedValue([]);
  mocks.getPreferences.mockResolvedValue({ theme: "light" });
});

it("uses the real shared Markdown composer with shadcn controls to save an entry", async () => {
  render(<App />);
  fireEvent.change(await screen.findByLabelText("Entry Title"), {
    target: { value: "A quiet moment" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add Block" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Markdown" }), {
    target: { value: "A **small** joy." },
  });
  fireEvent.blur(screen.getByRole("textbox", { name: "Markdown" }));
  expect(screen.getByText("small").tagName).toBe("STRONG");
  mocks.saveEntry.mockImplementation(async (input) => ({
    id: "one",
    ...input,
  }));
  await screen.findByText(
    "Saved to your private Space.",
    {},
    { timeout: 2500 },
  );
  expect(mocks.saveEntry).toHaveBeenCalledWith(
    expect.objectContaining({ body: "A **small** joy." }),
  );
  expect(document.querySelector('[data-slot="button"]')).not.toBeNull();
});

it("never renders a remote image from a stored journal entry", async () => {
  mocks.listEntries.mockResolvedValue([
    {
      id: "one",
      title: "No tracking",
      body: "![remote](https://tracker.example/image.png)",
      createdAt: "2026-12-04T20:00:00.000Z",
    },
  ]);
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /^No tracking/ }));
  await screen.findByDisplayValue("No tracking");
  expect(document.querySelectorAll("img").length).toBe(0);
});

it("opens only the selected block as Markdown and keeps other blocks rendered", async () => {
  mocks.saveEntry.mockImplementation(async (entry) => entry);
  const user = userEvent.setup();
  mocks.listEntries.mockResolvedValue([
    {
      id: "one",
      title: "Two thoughts",
      body: "A **small** joy.\n\nAnother *quiet* thought.",
      createdAt: "2026-12-05T12:00:00Z",
    },
  ]);
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /^Two thoughts/ }));
  await screen.findByDisplayValue("Two thoughts");
  expect(screen.queryByRole("button", { name: "Preview" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Keep Writing" })).toBeNull();
  const rows = document.querySelectorAll('[data-testid="markdown-block-row"]');
  await user.click(rows[0].querySelector('[data-block-content="preview"]')!);
  expect(document.querySelectorAll(".editor textarea")).toHaveLength(1);
  expect(
    (document.querySelector(".editor textarea") as HTMLTextAreaElement).value,
  ).toBe("A **small** joy.");
  expect(rows[1].querySelector("em")?.textContent).toBe("quiet");
  fireEvent.change(document.querySelector(".editor textarea")!, {
    target: { value: "A **small** joy, edited." },
  });
  await user.click(rows[1].querySelector('[data-block-content="preview"]')!);
  expect(document.querySelectorAll(".editor textarea")).toHaveLength(1);
  expect(
    (document.querySelector(".editor textarea") as HTMLTextAreaElement).value,
  ).toBe("Another *quiet* thought.");
  expect(rows[0].querySelector("strong")?.textContent).toBe("small");
  await user.click(screen.getByLabelText("Entry Title"));
  expect(document.querySelectorAll(".editor textarea")).toHaveLength(0);
  await screen.findByText(
    "Saved to your private Space.",
    {},
    { timeout: 2500 },
  );
  expect(mocks.saveEntry).toHaveBeenCalledWith(
    expect.objectContaining({
      body: "A **small** joy, edited.\n\nAnother *quiet* thought.",
    }),
  );
});
