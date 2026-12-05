// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeToggle } from "./ThemeToggle";
const theme = vi.hoisted(() => ({ theme: "light", setTheme: vi.fn() }));
vi.mock("./theme", () => ({ useTheme: () => theme }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  theme.theme = "light";
});
it("offers an accessible dark-mode toggle", () => {
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button", { name: "Switch to Dark Mode" }));
  expect(theme.setTheme).toHaveBeenCalledWith("dark");
});
it("offers a way back to light mode", () => {
  theme.theme = "dark";
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button", { name: "Switch to Light Mode" }));
  expect(theme.setTheme).toHaveBeenCalledWith("light");
});
