"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { Input } from "./components/ui/input";
import "./account-input.css";

type Actor = { did: string; handle: string; displayName?: string };
type Props = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
};
type Search = {
  query: string;
  actors: Actor[];
  status: "loading" | "ready" | "error";
};
const queryFor = (value: string) => value.trim().replace(/^@/, "");
const searchable = (query: string) =>
  query.length >= 2 && query.length <= 253 && !query.startsWith("did:");

/** Public account lookup only. Never attach this to journal text fields. */
export function AccountInput({
  value,
  onValueChange,
  disabled,
  onKeyDown,
  onFocus,
  onBlur,
  onClick,
  ...props
}: Props) {
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const cache = useRef(new Map<string, { actors: Actor[]; expires: number }>());
  const retryAfter = useRef(0);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(-1);
  const [search, setSearch] = useState<Search>();
  const query = queryFor(value);
  const result = search?.query === query ? search : undefined;
  const open = focused && !dismissed && !disabled && searchable(query);
  const actors = result?.actors ?? [];

  useEffect(() => {
    if (!focused || dismissed || disabled || !searchable(query)) return;
    const cached = cache.current.get(query);
    if (cached && cached.expires > Date.now()) {
      setSearch({ query, actors: cached.actors, status: "ready" });
      return;
    }
    if (retryAfter.current > Date.now()) {
      setSearch({ query, actors: [], status: "error" });
      return;
    }
    let current = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearch({ query, actors: [], status: "loading" });
      try {
        const url = new URL(
          "https://typeahead.waow.tech/xrpc/tech.waow.typeahead.searchActors",
        );
        url.searchParams.set("q", query);
        url.searchParams.set("limit", "6");
        const response = await fetch(url, {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          headers: { "X-Client": "reliquary.at" },
        });
        if (response.status === 429) {
          const delay = Number(response.headers.get("Retry-After") || 60);
          retryAfter.current =
            Date.now() +
            (Number.isFinite(delay) ? Math.min(300, Math.max(1, delay)) : 60) *
              1000;
        }
        if (!response.ok) throw new Error("Account search unavailable");
        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== "object" ||
          !Array.isArray((data as { actors?: unknown }).actors)
        )
          throw new Error("Invalid account search");
        const seen = new Set<string>();
        const actors = (data as { actors: unknown[] }).actors
          .filter((actor): actor is Actor => {
            if (!actor || typeof actor !== "object") return false;
            const row = actor as Partial<Actor>;
            if (
              typeof row.did !== "string" ||
              !/^did:[a-z]+:[A-Za-z0-9._:%-]+$/.test(row.did) ||
              typeof row.handle !== "string" ||
              row.handle.length > 253 ||
              !/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(row.handle) ||
              row.handle === "handle.invalid" ||
              seen.has(row.did)
            )
              return false;
            seen.add(row.did);
            return true;
          })
          .slice(0, 6)
          .map(({ did, handle, displayName }) => ({
            did,
            handle,
            displayName:
              typeof displayName === "string"
                ? displayName.slice(0, 200)
                : undefined,
          }));
        if (current) {
          if (cache.current.size >= 32)
            cache.current.delete(cache.current.keys().next().value!);
          cache.current.set(query, { actors, expires: Date.now() + 60_000 });
          setSearch({ query, actors, status: "ready" });
          setActive(-1);
        }
      } catch {
        if (current && !controller.signal.aborted)
          setSearch({ query, actors: [], status: "error" });
      }
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, focused, dismissed, disabled]);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  function choose(actor: Actor) {
    onValueChange(actor.handle);
    setDismissed(true);
    setActive(-1);
  }
  return (
    <div className="account-input">
      <Input
        {...props}
        value={value}
        disabled={disabled}
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && actors[active] ? `${listId}-${active}` : undefined
        }
        onClick={(event) => {
          setDismissed(false);
          onClick?.(event);
        }}
        onChange={(event) => {
          onValueChange(event.target.value);
          setDismissed(false);
          setActive(-1);
        }}
        onFocus={(event) => {
          setFocused(true);
          setDismissed(false);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          setActive(-1);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            setDismissed(true);
            setActive(-1);
            return;
          }
          if (
            (event.key === "ArrowDown" || event.key === "ArrowUp") &&
            actors.length
          ) {
            event.preventDefault();
            setDismissed(false);
            setActive((index) =>
              event.key === "ArrowDown"
                ? (index + 1) % actors.length
                : index <= 0
                  ? actors.length - 1
                  : index - 1,
            );
          } else if (event.key === "Enter" && open && actors[active]) {
            event.preventDefault();
            choose(actors[active]);
          }
        }}
      />
      {open && (
        <div className="account-suggestions">
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label="Account Suggestions"
          >
            {actors.map((actor, index) => (
              <li
                key={actor.did}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={active === index}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(actor)}
              >
                {actor.displayName && <strong>{actor.displayName}</strong>}
                <span>@{actor.handle}</span>
              </li>
            ))}
          </ul>
          <p role="status" aria-live="polite">
            {!result || result.status === "loading"
              ? "Searching accounts…"
              : result.status === "error"
                ? "Search is unavailable. You can still enter your handle."
                : actors.length
                  ? "Use ↑ and ↓ to choose an account."
                  : "No matches. You can still enter your handle."}
          </p>
        </div>
      )}
    </div>
  );
}
