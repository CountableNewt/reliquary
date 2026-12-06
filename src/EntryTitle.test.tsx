// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EntryTitle } from "./EntryTitle";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("preserves long titles and grows or shrinks to the content height", () => {
  const change = vi.fn();
  const { rerender } = render(<EntryTitle value="Short" onChange={change} />);
  const title = screen.getByLabelText("Entry Title") as HTMLTextAreaElement;
  expect(title.tagName).toBe("TEXTAREA");
  expect(title.maxLength).toBe(300);
  Object.defineProperty(title, "scrollHeight", {
    configurable: true,
    get: () => (title.value.length > 20 ? 120 : 40),
  });
  rerender(<EntryTitle value={"A long title ".repeat(15)} onChange={change} />);
  expect(title.style.height).toBe("120px");
  fireEvent.change(title, { target: { value: "Edited title" } });
  expect(change).toHaveBeenCalledWith("Edited title");
  fireEvent.change(title, { target: { value: "Pasted\ntitle" } });
  expect(change).toHaveBeenLastCalledWith("Pasted title");
  rerender(<EntryTitle value="Short again" onChange={change} />);
  expect(title.style.height).toBe("40px");
});
it("refits when the editor width changes and disconnects on unmount", () => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  let resize = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  const { unmount } = render(
    <EntryTitle value="A title" onChange={() => {}} />,
  );
  const title = screen.getByLabelText("Entry Title") as HTMLTextAreaElement;
  vi.spyOn(title, "getBoundingClientRect").mockReturnValue({
    width: 200,
  } as DOMRect);
  Object.defineProperty(title, "scrollHeight", { value: 80 });
  resize();
  expect(title.style.height).toBe("80px");
  unmount();
  expect(disconnect).toHaveBeenCalled();
});
