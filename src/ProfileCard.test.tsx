// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ProfileCard } from "./ProfileCard";
afterEach(cleanup);
it("shows the requested account name, handle and local avatar, with an image failure fallback", () => {
  const { rerender } = render(
    <ProfileCard
      profile={{ displayName: "Sam Clemente", handle: "sam.example" }}
      avatar="blob:photo"
    />,
  );
  expect(screen.getByLabelText("Signed-in Account")).toBeTruthy();
  expect(screen.getByText("Sam Clemente")).toBeTruthy();
  expect(screen.getByText("@sam.example")).toBeTruthy();
  const image = document.querySelector("img")!;
  expect(image.getAttribute("src")).toBe("blob:photo");
  expect(image.getAttribute("alt")).toBe("");
  fireEvent.error(image);
  expect(screen.getByText("SC")).toBeTruthy();
  rerender(
    <ProfileCard
      profile={{ displayName: "Sam Clemente", handle: "sam.example" }}
      avatar="blob:new-photo"
    />,
  );
  expect(document.querySelector("img")?.getAttribute("src")).toBe(
    "blob:new-photo",
  );
});
it("never turns a remote avatar prop into an image request and handles unavailable identity", () => {
  const { rerender } = render(
    <ProfileCard
      profile={{ handle: "owner.example" }}
      avatar="https://tracker.example/image.png"
    />,
  );
  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByText("@owner.example")).toBeTruthy();
  rerender(<ProfileCard loading />);
  expect(screen.getByText("Loading Account Details…")).toBeTruthy();
  rerender(<ProfileCard />);
  expect(screen.getByText("Account details unavailable")).toBeTruthy();
});
