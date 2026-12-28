"use client";

import { useEffect, useId, useState } from "react";
import { Input } from "./components/ui/input";

export function localEntryDate(value: string) {
  const date = new Date(value);
  const part = (n: number) => String(n).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`;
}

export function EntryDateField({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(() => localEntryDate(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText(localEntryDate(value));
    setInvalid(false);
  }, [value]);
  return (
    <div className="entry-date-field">
      <label htmlFor={id} className="sr-only">
        Entry Date
      </label>
      <time aria-hidden="true" dateTime={value}>
        {new Date(value).toLocaleDateString(undefined, { dateStyle: "full" })}
      </time>
      <Input
        id={id}
        type="datetime-local"
        value={text}
        disabled={disabled}
        required
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const date = new Date(next);
          if (
            next &&
            event.target.validity.valid &&
            Number.isFinite(date.getTime())
          ) {
            setInvalid(false);
            onChange(date.toISOString());
          }
        }}
        onBlur={() => {
          if (!text) {
            setInvalid(true);
            setText(localEntryDate(value));
          }
        }}
      />
      {invalid && (
        <span id={`${id}-error`} role="status">
          Choose a valid entry date.
        </span>
      )}
    </div>
  );
}
