// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import Landing from "./Landing";
afterEach(cleanup);
it("shows the public landing and directs both entry points to the separate login page", () => {
  render(<Landing />);
  expect(
    screen.getByRole("heading", { name: "Keep a Little of Today." }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Sign In" }).getAttribute("href"),
  ).toMatch(/^\/login\/?$/);
  expect(
    screen
      .getByRole("link", { name: "Open Your Journal" })
      .getAttribute("href"),
  ).toMatch(/^\/login\/?$/);
  const sample = screen.getByRole("article", { name: "Sample Journal Entry" });
  expect(
    within(sample).getByRole("heading", {
      level: 2,
      name: "The Long Way Home",
    }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: /Switch to .* Mode/ }),
  ).toBeTruthy();
  expect(screen.getByText(/Only you and the apps you authorize/)).toBeTruthy();
  expect(screen.queryByRole("textbox")).toBeNull();
});
