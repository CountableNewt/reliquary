// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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
  expect(screen.queryByRole("heading", { name: "Your journal" })).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
});
