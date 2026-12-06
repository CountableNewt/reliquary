"use client";

import { useLayoutEffect, useRef } from "react";

export function EntryTitle({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let active = true;
    const fit = () => {
      if (!active) return;
      element.style.height = "0px";
      element.style.height = `${element.scrollHeight}px`;
    };
    fit();
    let frame = 0;
    let width = element.getBoundingClientRect().width;
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            const nextWidth = element.getBoundingClientRect().width;
            if (nextWidth !== width) {
              width = nextWidth;
              cancelAnimationFrame(frame);
              frame = requestAnimationFrame(fit);
            }
          });
    observer?.observe(element);
    void document.fonts?.ready.then(fit);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="title"
      aria-label="Entry Title"
      placeholder="Give Today a Title…"
      rows={1}
      maxLength={300}
      value={value}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing)
          event.preventDefault();
      }}
      onChange={(event) =>
        onChange(event.target.value.replace(/[\r\n]+/g, " "))
      }
    />
  );
}
