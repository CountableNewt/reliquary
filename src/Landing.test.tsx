// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import Landing from "./Landing";
afterEach(cleanup);
it("shows the public landing and directs both entry points to the separate login page", () => {
  render(<Landing />);
  expect(
    screen.getByRole("heading", { name: "Keep a little of today." }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Sign in" }).getAttribute("href"),
  ).toMatch(/^\/login\/?$/);
  expect(
    screen
      .getByRole("link", { name: "Open your journal" })
      .getAttribute("href"),
  ).toMatch(/^\/login\/?$/);
  expect(screen.queryByRole("heading", { name: "Your journal" })).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
});
