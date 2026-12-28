// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarResize } from "./SidebarResize";

class TestPointerEvent extends MouseEvent {
  readonly pointerId: number;
  readonly isPrimary: boolean;
  constructor(type: string, options: PointerEventInit = {}) {
    super(type, options);
    this.pointerId = options.pointerId ?? 1;
    this.isPrimary = options.isPrimary ?? true;
  }
}

beforeEach(() => vi.stubGlobal("PointerEvent", TestPointerEvent));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(width = 336, disabled = false) {
  const onChange = vi.fn();
  const onCommit = vi.fn();
  const view = render(
    <SidebarResize
      width={width}
      onChange={onChange}
      onCommit={onCommit}
      disabled={disabled}
    />,
  );
  const separator = screen.getByRole("separator", { name: "Resize Sidebar" });
  const captured = new Set<number>();
  Object.assign(separator, {
    setPointerCapture: vi.fn((id: number) => captured.add(id)),
    hasPointerCapture: vi.fn((id: number) => captured.has(id)),
    releasePointerCapture: vi.fn((id: number) => captured.delete(id)),
  });
  return { ...view, separator, onChange, onCommit };
}

function down(element: HTMLElement, clientX = 100) {
  fireEvent.pointerDown(element, { pointerId: 7, button: 0, clientX });
}
function move(clientX: number, pointerId = 7) {
  fireEvent.pointerMove(document, { pointerId, clientX });
}
function up(clientX: number) {
  fireEvent.pointerUp(document, { pointerId: 7, clientX });
}

describe("sidebar pointer resizing", () => {
  it("resizes from the visible width when a saved width exceeds the available space", () => {
    const onCommit = vi.fn();
    render(
      <SidebarResize
        width={540}
        maxWidth={400}
        onChange={vi.fn()}
        onCommit={onCommit}
      />,
    );
    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-valuenow")).toBe("400");
    expect(separator.getAttribute("aria-valuemax")).toBe("400");
    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    expect(onCommit.mock.calls[0][0]).toBeLessThan(400);
    fireEvent.keyDown(separator, { key: "End" });
    expect(onCommit).toHaveBeenLastCalledWith(400);
  });
  it("reports moves immediately and commits the latest width once despite unchanged props", () => {
    const { separator, onChange, onCommit } = setup();
    down(separator);
    move(120);
    move(160);
    expect(onChange.mock.calls).toEqual([[356], [396]]);
    expect(onCommit).not.toHaveBeenCalled();
    up(160);
    up(160);
    expect(onCommit.mock.calls).toEqual([[396]]);
    expect(separator.releasePointerCapture).toHaveBeenCalledWith(7);
    fireEvent.lostPointerCapture(separator, { pointerId: 7 });
    move(200);
    expect(onChange.mock.calls).toEqual([[356], [396]]);
  });

  it.each([
    [1000, 560],
    [-1000, 320],
  ])("clamps a pointer at %ipx to %ipx", (pointerX, expected) => {
    const { separator, onChange, onCommit } = setup(400);
    down(separator);
    move(pointerX);
    up(pointerX);
    expect(onChange).toHaveBeenLastCalledWith(expected);
    expect(onCommit).toHaveBeenCalledWith(expected);
  });

  it("rounds widths and ignores events from another pointer", () => {
    const { separator, onChange, onCommit } = setup(336.3);
    down(separator);
    move(110, 8);
    expect(onChange).not.toHaveBeenCalled();
    move(100.8);
    up(100.8);
    expect(onCommit).toHaveBeenCalledWith(337);
  });

  it.each(["pointerCancel", "lostPointerCapture"] as const)(
    "restores the starting width without committing on %s",
    (event) => {
      const { separator, onChange, onCommit } = setup();
      down(separator);
      move(170);
      fireEvent[event](event === "pointerCancel" ? document : separator, {
        pointerId: 7,
      });
      expect(onChange.mock.calls).toEqual([[406], [336]]);
      up(170);
      move(200);
      expect(onChange).toHaveBeenCalledTimes(2);
      expect(onCommit).not.toHaveBeenCalled();
    },
  );

  it("preserves document dragging if capture is unavailable and cleans up on unmount", () => {
    const { separator, onChange, onCommit, unmount } = setup();
    separator.setPointerCapture = vi.fn(() => {
      throw new Error("capture unavailable");
    });
    down(separator);
    move(120);
    expect(onChange).toHaveBeenCalledWith(356);
    unmount();
    move(160);
    up(160);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("cancels an in-flight drag if resizing becomes disabled", () => {
    const { separator, onChange, onCommit, rerender } = setup();
    down(separator);
    move(150);
    rerender(
      <SidebarResize
        width={386}
        onChange={onChange}
        onCommit={onCommit}
        disabled
      />,
    );
    expect(onChange).toHaveBeenLastCalledWith(336);
    up(150);
    expect(onCommit).not.toHaveBeenCalled();
  });
});

describe("sidebar keyboard resizing", () => {
  it("exposes the accessible width range and commits each keyboard adjustment", () => {
    const { separator, onChange, onCommit } = setup();
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.getAttribute("aria-valuemin")).toBe("320");
    expect(separator.getAttribute("aria-valuemax")).toBe("560");
    expect(separator.getAttribute("aria-valuenow")).toBe("336");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    fireEvent.keyDown(separator, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    fireEvent.keyDown(separator, { key: "ArrowLeft", shiftKey: true });
    fireEvent.keyDown(separator, { key: "Home" });
    fireEvent.keyDown(separator, { key: "End" });
    expect(onChange.mock.calls).toEqual([
      [344],
      [376],
      [368],
      [336],
      [320],
      [560],
    ]);
    expect(onCommit.mock.calls).toEqual(onChange.mock.calls);
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    fireEvent.keyDown(separator, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledTimes(6);
  });

  it("ignores pointer and keyboard input when disabled", () => {
    const { separator, onChange, onCommit } = setup(336, true);
    expect(separator.tabIndex).toBe(-1);
    expect(separator.getAttribute("aria-disabled")).toBe("true");
    down(separator);
    move(180);
    up(180);
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    fireEvent.keyDown(separator, { key: "End" });
    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });
});
