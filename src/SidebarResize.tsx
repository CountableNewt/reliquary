"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import "./sidebar-resize.css";

export const SIDEBAR_MIN_WIDTH = 320;
export const SIDEBAR_MAX_WIDTH = 560;

function boundedWidth(value: number, maxWidth: number) {
  return Math.min(
    maxWidth,
    Math.max(
      SIDEBAR_MIN_WIDTH,
      Math.round(Number.isFinite(value) ? value : SIDEBAR_MIN_WIDTH),
    ),
  );
}

type SidebarResizeProps = {
  width: number;
  maxWidth?: number;
  onChange: (width: number) => void;
  onCommit: (width: number) => void;
  disabled?: boolean;
};

type DragSession = {
  pointerId: number;
  startX: number;
  startWidth: number;
  lastWidth: number;
  element: HTMLDivElement;
  cleanup: () => void;
};

function releaseCapture(session: DragSession) {
  try {
    if (session.element.hasPointerCapture?.(session.pointerId)) {
      session.element.releasePointerCapture(session.pointerId);
    }
  } catch {
    // Capture can already have been released by the browser or removed element.
  }
}

export function SidebarResize({
  width,
  maxWidth = SIDEBAR_MAX_WIDTH,
  onChange,
  onCommit,
  disabled = false,
}: SidebarResizeProps) {
  const hintId = useId();
  const drag = useRef<DragSession | null>(null);
  const latestWidth = useRef(boundedWidth(width, maxWidth));
  const callbacks = useRef({ onChange, onCommit });
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    callbacks.current = { onChange, onCommit };
    if (!drag.current) latestWidth.current = boundedWidth(width, maxWidth);
  }, [onChange, onCommit, width, maxWidth]);

  function stop(session: DragSession) {
    drag.current = null;
    session.cleanup();
    releaseCapture(session);
    setDragging(false);
  }

  function cancelDrag() {
    const session = drag.current;
    if (!session) return;
    latestWidth.current = session.startWidth;
    stop(session);
    callbacks.current.onChange(session.startWidth);
  }

  useLayoutEffect(() => {
    if (disabled) cancelDrag();
  }, [disabled]);

  useEffect(
    () => () => {
      const session = drag.current;
      if (session) {
        drag.current = null;
        session.cleanup();
        releaseCapture(session);
      }
    },
    [],
  );

  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      disabled ||
      event.button !== 0 ||
      event.isPrimary === false ||
      drag.current
    )
      return;
    event.preventDefault();
    const element = event.currentTarget;
    element.focus({ preventScroll: true });
    const ownerDocument = element.ownerDocument;
    const session: DragSession = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: latestWidth.current,
      lastWidth: latestWidth.current,
      element,
      cleanup: () => {
        ownerDocument.removeEventListener("pointermove", move);
        ownerDocument.removeEventListener("pointerup", finish);
        ownerDocument.removeEventListener("pointercancel", cancel);
      },
    };

    function move(pointer: PointerEvent) {
      if (drag.current !== session || pointer.pointerId !== session.pointerId)
        return;
      pointer.preventDefault();
      session.lastWidth = boundedWidth(
        session.startWidth + pointer.clientX - session.startX,
        maxWidth,
      );
      latestWidth.current = session.lastWidth;
      callbacks.current.onChange(session.lastWidth);
    }

    function finish(pointer: PointerEvent) {
      if (drag.current !== session || pointer.pointerId !== session.pointerId)
        return;
      stop(session);
      // Read the drag's latest value, not props from before React committed it.
      callbacks.current.onCommit(session.lastWidth);
    }

    function cancel(pointer: PointerEvent) {
      if (pointer.pointerId === session.pointerId) cancelDrag();
    }

    drag.current = session;
    setDragging(true);
    ownerDocument.addEventListener("pointermove", move, { passive: false });
    ownerDocument.addEventListener("pointerup", finish);
    ownerDocument.addEventListener("pointercancel", cancel);
    try {
      element.setPointerCapture?.(event.pointerId);
    } catch {
      // Document listeners preserve resizing if pointer capture is unavailable.
    }
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 32 : 8;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = latestWidth.current - step;
        break;
      case "ArrowRight":
        next = latestWidth.current + step;
        break;
      case "Home":
        next = SIDEBAR_MIN_WIDTH;
        break;
      case "End":
        next = maxWidth;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (disabled || drag.current) return;
    next = boundedWidth(next, maxWidth);
    if (next === latestWidth.current) return;
    latestWidth.current = next;
    callbacks.current.onChange(next);
    callbacks.current.onCommit(next);
  }

  return (
    <div
      className="sidebar-resize"
      role="separator"
      aria-label="Resize Sidebar"
      aria-orientation="vertical"
      aria-valuemin={SIDEBAR_MIN_WIDTH}
      aria-valuemax={maxWidth}
      aria-valuenow={boundedWidth(width, maxWidth)}
      aria-describedby={hintId}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      data-dragging={dragging || undefined}
      onPointerDown={startDrag}
      onKeyDown={resizeWithKeyboard}
      onLostPointerCapture={(event) => {
        if (drag.current?.pointerId === event.pointerId) cancelDrag();
      }}
    >
      <span className="sidebar-resize-hint" id={hintId}>
        Use arrow keys to resize. Hold Shift for larger steps. Home and End
        choose the narrowest and widest sidebar.
      </span>
    </div>
  );
}

export default SidebarResize;
