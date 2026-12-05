// @vitest-environment jsdom
import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AccountInput } from "./AccountInput";
const actor = {
  did: "did:plc:alice",
  handle: "alice.example",
  displayName: "Alice",
};
const response = (actors: unknown[]) =>
  new Response(JSON.stringify({ actors }));
const fetcher = vi.fn();
function Field({ submit = vi.fn() }) {
  const [value, setValue] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="account">Account</label>
      <AccountInput id="account" value={value} onValueChange={setValue} />
      <button>Continue</button>
    </form>
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetcher);
  fetcher.mockReset();
  fetcher.mockResolvedValue(response([actor]));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function tick() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(350);
  });
}
function type(value: string) {
  const input = screen.getByRole("combobox");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  return input;
}
it("debounces and requests only public account search with no credentials or referrer", async () => {
  render(<Field />);
  type("a");
  await tick();
  expect(fetcher).not.toHaveBeenCalled();
  type("@al");
  type("@alice");
  expect(fetcher).not.toHaveBeenCalled();
  await tick();
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0];
  expect(url.searchParams.get("q")).toBe("alice");
  expect(url.searchParams.get("limit")).toBe("6");
  expect(url.origin).toBe("https://typeahead.waow.tech");
  expect(options).toMatchObject({
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "X-Client": "reliquary.at" },
  });
  expect(screen.getByRole("option").textContent).toBe("Alice@alice.example");
  expect(document.querySelector("img")).toBeNull();
});
it("selects with arrows and Enter without submitting, then permits ordinary submission", async () => {
  const submit = vi.fn();
  render(<Field submit={submit} />);
  const input = type("ali");
  await tick();
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(input.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option").id,
  );
  fireEvent.keyDown(input, { key: "Enter" });
  expect((input as HTMLInputElement).value).toBe("alice.example");
  expect(submit).not.toHaveBeenCalled();
  expect(input.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(submit).toHaveBeenCalledOnce();
});
it("supports pointer selection and Escape dismissal", async () => {
  render(<Field />);
  const input = type("ali");
  await tick();
  fireEvent.pointerDown(screen.getByRole("option"));
  fireEvent.click(screen.getByRole("option"));
  expect((input as HTMLInputElement).value).toBe("alice.example");
  type("ali");
  await tick();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(screen.getByRole("option").getAttribute("aria-selected")).toBe("true");
});
it("aborts stale requests and ignores late results even if the transport does not cancel", async () => {
  let finish!: (result: Response) => void;
  fetcher.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Field />);
  type("ali");
  await tick();
  const signal = fetcher.mock.calls[0][1].signal;
  type("bob");
  expect(signal.aborted).toBe(true);
  fetcher.mockResolvedValue(
    response([{ did: "did:plc:bob", handle: "bob.example" }]),
  );
  await tick();
  await act(async () => {
    finish(response([actor]));
  });
  expect(screen.queryByText("@alice.example")).toBeNull();
  expect(screen.getByText("@bob.example")).toBeTruthy();
});
it("keeps manual entry available on failures and honors a rate-limit cooldown", async () => {
  fetcher.mockResolvedValue(
    new Response("", { status: 429, headers: { "Retry-After": "60" } }),
  );
  render(<Field />);
  const input = type("ali");
  await tick();
  expect(screen.getByRole("status").textContent).toContain(
    "still enter your handle",
  );
  type("alice.example");
  await tick();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((input as HTMLInputElement).value).toBe("alice.example");
});
it("caches recent queries and filters malformed or duplicate actors", async () => {
  fetcher.mockResolvedValue(
    response([
      actor,
      actor,
      { did: "bad", handle: "x.example" },
      { did: "did:plc:no", handle: "handle.invalid" },
    ]),
  );
  render(<Field />);
  type("ali");
  await tick();
  expect(screen.getAllByRole("option")).toHaveLength(1);
  type("");
  type("ali");
  await tick();
  expect(fetcher).toHaveBeenCalledTimes(1);
  type("did:plc:alice");
  await tick();
  expect(fetcher).toHaveBeenCalledTimes(1);
});
