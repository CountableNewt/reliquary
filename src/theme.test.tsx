// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ThemeProvider, useTheme } from "./theme";
let change: ((event: MediaQueryListEvent) => void) | undefined;
let dark = true;
function Probe() {
  const { theme, setTheme } = useTheme();
  return (
    <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      {theme}
    </button>
  );
}
beforeEach(() => {
  delete document.documentElement.dataset.theme;
  document.documentElement.classList.remove("dark");
  dark = true;
  change = undefined;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: dark,
      addEventListener: (_event: string, listener: typeof change) => {
        change = listener;
      },
      removeEventListener: vi.fn(),
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("adopts system dark mode and synchronizes the document", () => {
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  expect(screen.getByRole("button").textContent).toBe("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(document.documentElement.classList.contains("dark")).toBe(true);
});
it("follows system changes until an explicit choice is made", () => {
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  act(() => change?.({ matches: false } as MediaQueryListEvent));
  expect(document.documentElement.dataset.theme).toBe("light");
  fireEvent.click(screen.getByRole("button"));
  expect(document.documentElement.dataset.theme).toBe("dark");
  act(() => change?.({ matches: false } as MediaQueryListEvent));
  expect(document.documentElement.dataset.theme).toBe("dark");
});
it("shares a manual toggle between consumers without persisting it", () => {
  const persist = vi.spyOn(Storage.prototype, "setItem");
  render(
    <ThemeProvider>
      <Probe />
      <Probe />
    </ThemeProvider>,
  );
  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(
    screen.getAllByRole("button").map((button) => button.textContent),
  ).toEqual(["light", "light"]);
  expect(persist).not.toHaveBeenCalled();
  persist.mockRestore();
});
it("adopts the prepaint document theme after hydration", () => {
  document.documentElement.dataset.theme = "light";
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  expect(screen.getByRole("button").textContent).toBe("light");
});
it("supports an isolated consumer without a provider", () => {
  render(<Probe />);
  expect(screen.getByRole("button").textContent).toBe("dark");
  fireEvent.click(screen.getByRole("button"));
  expect(document.documentElement.dataset.theme).toBe("light");
});
